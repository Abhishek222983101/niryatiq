/**
 * Deadlines (SPEC §9.1) and the DLN findings (SPEC §6.3). Everything is derived from the truth record; the `deadlines` table is a cache that
 * `syncDeadlines` refreshes. Time is product time (`core/clock`), so the demo clock offset moves every "time left" at once.
 *
 *   si_cutoff           ship.si_cutoff                                   booking (BKG)
 *   lc_latest_shipment  ref.lc_latest_shipment, end of that day (IST)    LC field 44C
 *   lc_presentation     min(etd + 21 days, ref.lc_expiry)                UCP 600 Art 14(c) + LC expiry
 *   supplier_90d        ref.supplier_invoice_date + 90 days              only when the supplier GST rate is 0.1 % (SUP-001)
 *   rodtep_end          2026-12-31, only when RoDTEP is claimed          CBIC Circular 55/2026
 *   realisation         export date (LEO, else ETD) + 9 months           FEMA / RBI
 */
import { and, eq, inArray, notInArray } from "drizzle-orm";
import type { Db, DbOrTx } from "@/lib/db/client";
import { deadlines, findings, shipments } from "@/lib/db/schema";
import { getFacts } from "@/lib/core/facts";
import { now } from "@/lib/core/clock";
import { newId } from "@/lib/core/ids";
import { FactView } from "@/lib/platform/factview";
import { reconcileFindings, type FindingDraft } from "@/lib/platform/findings-out";
import { cost } from "@/lib/agents/customs/rates";
import { fobInr } from "@/lib/agents/customs/estimate";
import type { z } from "zod";
import type { DeadlineDto as DeadlineSchema } from "@/lib/platform/schemas";
type DeadlineDto = z.infer<typeof DeadlineSchema>;

export const DEADLINE_CODES = ["si_cutoff", "lc_latest_shipment", "lc_presentation", "supplier_90d", "rodtep_end", "realisation"] as const;
export type DeadlineCode = (typeof DEADLINE_CODES)[number];

export const DEADLINE_LABEL: Record<DeadlineCode, string> = {
  si_cutoff: "SI cut-off", lc_latest_shipment: "LC latest shipment", lc_presentation: "LC presentation", supplier_90d: "Supplier 90-day clock", rodtep_end: "RoDTEP ends", realisation: "Export proceeds due",
};
/** how far ahead each deadline turns "soon" (hours) */
const SOON_H: Record<DeadlineCode, number> = { si_cutoff: 24, lc_latest_shipment: 72, lc_presentation: 5 * 24, supplier_90d: 14 * 24, rodtep_end: 14 * 24, realisation: 30 * 24 };
export const RODTEP_END_DATE = "2026-12-31";

export type DeadlineSpec = { code: DeadlineCode; label: string; dueAt: Date; source: string };

const IST = "+05:30";
/** a plain date means "until the end of that day in India" */
const endOfDay = (d: string): Date => new Date(`${d.slice(0, 10)}T23:59:59${IST}`);
const isDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}/.test(s);
const addDays = (d: Date, n: number): Date => new Date(d.getTime() + n * 86_400_000);
function addMonths(isoDate: string, n: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

export function computeDeadlines(view: FactView): DeadlineSpec[] {
  const out: DeadlineSpec[] = [];
  const push = (code: DeadlineCode, dueAt: Date | null, source: string) => { if (dueAt && !Number.isNaN(dueAt.getTime())) out.push({ code, label: DEADLINE_LABEL[code], dueAt, source }); };
  const cutoff = view.str("ship.si_cutoff");
  if (cutoff) push("si_cutoff", new Date(cutoff), "booking confirmation");
  const latest = view.str("ref.lc_latest_shipment");
  if (isDate(latest)) push("lc_latest_shipment", endOfDay(latest), "LC field 44C");
  const etd = view.str("ship.etd");
  const expiry = view.str("ref.lc_expiry");
  if (view.has("ref.lc_no") || isDate(expiry)) {
    const candidates = [isDate(etd) ? addDays(endOfDay(etd), 21) : null, isDate(expiry) ? endOfDay(expiry) : null].filter((x): x is Date => !!x);
    if (candidates.length) push("lc_presentation", new Date(Math.min(...candidates.map((d) => d.getTime()))), "UCP 600 Art 14(c): 21 days after shipment, never after LC expiry");
  }
  const supDate = view.str("ref.supplier_invoice_date");
  if (isDate(supDate) && Number(view.str("ref.supplier_gst_rate")) === 0.1) push("supplier_90d", addDays(endOfDay(supDate), 90), "Notification 40/2017-CT(Rate): export within 90 days of the supplier invoice");
  if (view.list("comp.schemes").map((s) => s.toUpperCase()).includes("RODTEP")) push("rodtep_end", endOfDay(RODTEP_END_DATE), "CBIC Circular 55/2026");
  const exportDate = view.str("ship.leo_date") ?? etd;
  if (isDate(exportDate)) push("realisation", endOfDay(addMonths(exportDate, 9)), "FEMA / RBI: realise export proceeds within 9 months");
  return out;
}

export function deadlineState(code: string, dueAt: Date, at: Date = now()): "ok" | "soon" | "overdue" {
  const ms = dueAt.getTime() - at.getTime();
  if (ms < 0) return "overdue";
  const soon = (SOON_H as Record<string, number>)[code] ?? 48;
  return ms <= soon * 3_600_000 ? "soon" : "ok";
}

const labelOf = (code: string): string => (DEADLINE_LABEL as Record<string, string>)[code] ?? code.replace(/_/g, " ");

/** Refresh the cache rows for the six codes this module owns. Rows with other codes (older seeds) are left alone. */
export async function syncDeadlines(db: DbOrTx, shipmentId: string): Promise<DeadlineSpec[]> {
  const view = new FactView(await getFacts(db, shipmentId));
  const specs = computeDeadlines(view);
  for (const s of specs) {
    // one atomic upsert on (shipment, code): a select-then-insert lost the race when two syncs ran together (found by the e2e run, 13 Dec)
    await db.insert(deadlines).values({ id: newId("deadline"), shipmentId, code: s.code, dueAt: s.dueAt, source: s.source })
      .onConflictDoUpdate({ target: [deadlines.shipmentId, deadlines.code], set: { dueAt: s.dueAt, source: s.source, computedAt: now() } });
  }
  const keep = specs.map((s) => s.code);
  await db.delete(deadlines).where(and(eq(deadlines.shipmentId, shipmentId), inArray(deadlines.code, [...DEADLINE_CODES]), keep.length ? notInArray(deadlines.code, keep) : undefined));
  return specs;
}

/** Names used by the canned fixture and the UI for the same three deadlines. Read-side only: nothing is rewritten. */
export const LEGACY_CODES: Record<string, DeadlineCode> = { "DLN-001": "si_cutoff", "DLN-002": "lc_presentation", "DLN-003": "realisation" };

export async function listDeadlines(db: DbOrTx, orgId: string, opts: { shipmentRef?: string } = {}): Promise<DeadlineDto[]> {
  const ships = await db.select({ id: shipments.id, ref: shipments.ref, isHistory: shipments.isHistory, status: shipments.status }).from(shipments)
    .where(and(eq(shipments.orgId, orgId), opts.shipmentRef ? eq(shipments.ref, opts.shipmentRef) : eq(shipments.isHistory, false)));
  const live = ships.filter((s) => opts.shipmentRef || s.status !== "closed");
  const at = now();
  const out: DeadlineDto[] = [];
  for (const s of live) {
    await syncDeadlines(db, s.id);
    const rows = await db.select().from(deadlines).where(eq(deadlines.shipmentId, s.id));
    // Canned fixtures and the UI name three of these DLN-001..003. The same deadline is listed once, under its real code (the synced row wins);
    // anything that is not one of the six known deadlines is left out, so a finding id can never show up as a deadline.
    const byCode = new Map<string, { row: typeof rows[number]; synced: boolean }>();
    for (const r of rows) {
      const code = LEGACY_CODES[r.code] ?? r.code;
      if (!(DEADLINE_CODES as readonly string[]).includes(code)) continue;
      const synced = r.code === code;
      const have = byCode.get(code);
      if (!have || (synced && !have.synced)) byCode.set(code, { row: r, synced });
    }
    for (const [code, { row }] of byCode) out.push({ code, label: labelOf(code), dueAt: row.dueAt.toISOString(), source: row.source, state: deadlineState(code, row.dueAt, at), shipmentRef: s.ref });
  }
  return out.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

// ------------------------------------------------------------------ DLN findings (producer: dispatcher)
export const DLN_RULE_IDS = ["DLN-001", "DLN-002", "DLN-003"] as const;
const hoursText = (h: number): string => (h < 1 ? "under 1" : String(Math.round(h)));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** d-Mon-yyyy in India time, without depending on the runtime's locale data */
const dayText = (d: Date): string => { const x = new Date(d.getTime() + 330 * 60_000); return `${x.getUTCDate()}-${MONTHS[x.getUTCMonth()]}-${x.getUTCFullYear()}`; };

export function deadlineFindingDrafts(view: FactView, specs: DeadlineSpec[], at: Date, openBlockers: number): FindingDraft[] {
  const drafts: FindingDraft[] = [];
  const by = new Map(specs.map((s) => [s.code, s]));
  const cutoff = by.get("si_cutoff");
  if (cutoff) {
    const h = (cutoff.dueAt.getTime() - at.getTime()) / 3_600_000;
    if (h < 24) {
      const days = cost("roll_over_days");
      drafts.push({
        ruleId: "DLN-001", severity: h < 6 && openBlockers > 0 ? "blocker" : "warning", factKeys: ["ship.si_cutoff"],
        message: h >= 0 ? `SI cut-off in ${hoursText(h)} h.` : `SI cut-off passed ${hoursText(-h)} h ago.`,
        impact: { delayDays: days.value, basis: `Missing the cut-off rolls the cargo to the next sailing: about ${days.value} days (illustrative constant).`, verified: days.verified },
        source: { label: "Booking confirmation", verified: true },
      });
    }
  }
  const pres = by.get("lc_presentation");
  if (pres && view.str("terms.payment") === "LC") {
    const d = (pres.dueAt.getTime() - at.getTime()) / 86_400_000;
    if (d < 5) {
      const fob = view.has("totals.amount") ? fobInr(Number(view.raw("totals.amount")), view.str("totals.currency") ?? "USD") : null;
      const w = cost("lc_refusal_weight");
      drafts.push({
        ruleId: "DLN-002", severity: "warning", factKeys: ["ship.etd", "ref.lc_expiry"], message: `Present LC documents by ${dayText(pres.dueAt)} (21 days after shipment).`,
        impact: { ...(fob ? { inr: Math.round(fob.inr * w.value * 100) / 100 } : {}), basis: `Refusal risk: FOB x ${w.value * 100} % (assumed weight)`, verified: false },
        source: { label: "UCP 600 Art 14(c)", verified: false },
      });
    }
  }
  const real = by.get("realisation");
  if (real) {
    const d = (real.dueAt.getTime() - at.getTime()) / 86_400_000;
    if (d < 30) drafts.push({ ruleId: "DLN-003", severity: "info", factKeys: ["ship.etd"], message: `Payment due by ${dayText(real.dueAt)} (9 months from export).`, impact: { basis: "FEMA / RBI realisation period", verified: true }, source: { label: "FEMA / RBI (07-FINALE/08-SOURCES)", verified: true } });
  }
  return drafts;
}

/** The deadline part of `dispatcher.evaluate`: refresh the cache and write DLN-001..003. Returns the specs for the ladder. */
export async function evaluateDeadlines(db: Db, p: { orgId: string; shipmentId: string }, at: Date = now()): Promise<{ specs: DeadlineSpec[]; created: string[]; resolved: string[] }> {
  const view = new FactView(await getFacts(db, p.shipmentId));
  const specs = await syncDeadlines(db, p.shipmentId);
  // blockers other than DLN-001 itself: a deadline finding must not justify its own escalation
  const blockers = await db.select({ ruleId: findings.ruleId }).from(findings).where(and(eq(findings.shipmentId, p.shipmentId), eq(findings.status, "open"), eq(findings.severity, "blocker")));
  const drafts = deadlineFindingDrafts(view, specs, at, blockers.filter((b) => b.ruleId !== "DLN-001").length);
  const r = await reconcileFindings(db, { orgId: p.orgId, shipmentId: p.shipmentId, producer: "dispatcher", ruleIds: DLN_RULE_IDS, drafts });
  return { specs, created: r.created, resolved: r.resolved };
}
