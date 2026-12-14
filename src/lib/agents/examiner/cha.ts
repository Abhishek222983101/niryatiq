/**
 * CHA back-check (SPEC §9.8, D-F23 single-file exception; T1's examiner calls it when a `CHK` document has been read).
 * The CHA's draft checklist is compared with the VERIFIED record, not with the other documents (the Examiner leaves CHK out of its cross-document rules, D-F90).
 *   CHA-001 (blocker): a checklist field disagrees with the record. One finding per field kind (both items' units are one finding).
 *   SCH-001 (blocker): a scheme we claim has no claim line on the checklist. RoDTEP cannot be changed after EGM, so this is the costly one.
 * Findings are written for the producer "examiner"/CHA only through `reconcileFindings`; the fix is ONE `send_cha_corrections` action (24 h), never an email on its own.
 */
import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { actions, documents, findings, observations, shipments } from "@/lib/db/schema";
import { createAction } from "@/lib/core/approvals";
import { agent, appendEvent } from "@/lib/core/events";
import { getFacts } from "@/lib/core/facts";
import { enqueue } from "@/lib/core/jobs";
import { sha256Hex } from "@/lib/core/hash";
import { NqError } from "@/lib/core/errors";
import type { Evidence } from "@/lib/core/types";
import { compareObservation, templateKey } from "@/lib/canon/fields";
import { FactView } from "@/lib/platform/factview";
import { reconcileFindings, type FindingDraft, type ReconcileResult } from "@/lib/platform/findings-out";
import { cost, SCHEME_LABEL, type Scheme } from "@/lib/agents/customs/rates";
import { estimateIncentives } from "@/lib/agents/customs/estimate";
import { formatInr } from "@/lib/core/money";
import type { Correction } from "@/lib/channels/email-templates";

export const CHA_RULE_IDS = ["CHA-001", "SCH-001"] as const;
const CHA_ACTION_TTL_MIN = 24 * 60;

const FIELD_LABEL: Record<string, string> = {
  "exporter.name": "Exporter name", "exporter.address": "Exporter address", "exporter.iec": "IEC", "exporter.gstin": "GSTIN", "exporter.ad_code": "AD code", "buyer.name": "Buyer name", "consignee.name": "Consignee name",
  "ref.invoice_no": "Invoice number", "ref.invoice_date": "Invoice date", "ref.gst_invoice_no": "GST invoice number", "terms.incoterm": "Incoterm", "ship.port_loading": "Port of loading", "ship.port_discharge": "Port of discharge",
  "totals.qty": "Total quantity", "totals.amount": "Invoice value", "totals.currency": "Currency", "totals.packages": "Packages", "totals.gross_kg": "Gross weight", "totals.net_kg": "Net weight",
  "lines[i].hs_code": "HS code", "lines[i].description": "Description of goods", "lines[i].qty": "Quantity", "lines[i].uqc": "Unit (UQC)", "lines[i].unit_price": "Unit price", "lines[i].amount": "Item value", "lines[i].style_no": "Style number",
};
const labelOf = (key: string): string => FIELD_LABEL[templateKey(key)] ?? key;

/** "DRAWBACK (DBK)" / "RoSCTL" / "RODTEP claim" -> scheme codes */
export function schemesIn(value: unknown, raw?: string): Set<Scheme> {
  const text = [...(Array.isArray(value) ? value.map(String) : value == null ? [] : [String(value)]), raw ?? ""].join(" ").toUpperCase();
  const out = new Set<Scheme>();
  if (/\bDBK\b|DRAWBACK/.test(text)) out.add("DBK");
  if (/ROSCTL/.test(text)) out.add("ROSCTL");
  if (/RODTEP/.test(text)) out.add("RODTEP");
  return out;
}
const verifiedSchemes = (list: string[]): Scheme[] => list.map((s) => s.toUpperCase()).filter((s): s is Scheme => s === "DBK" || s === "ROSCTL" || s === "RODTEP");

function whereOf(e: Evidence | undefined, file: string): string {
  if (!e) return file;
  if (e.kind === "cell") return `${file} ${e.sheet}!${e.ref}`;
  if (e.kind === "pdf" || e.kind === "image") return `${file} page ${e.page}`;
  return `${file} line ${e.line + 1}`;
}

export type ChaResult = { findings: ReconcileResult; corrections: Correction[]; actionId: string | null; compared: number };

/** An observation that only a real checklist carries: a scheme line or a line item. */
export const isChecklistContent = (o: { factKey: string }): boolean => o.factKey === "comp.schemes" || o.factKey.startsWith("lines[");

export async function checkChaChecklist(db: Db, p: { orgId: string; shipmentId: string; documentId: string }): Promise<ChaResult> {
  const [doc] = await db.select().from(documents).where(and(eq(documents.id, p.documentId), eq(documents.orgId, p.orgId))).limit(1);
  if (!doc || doc.shipmentId !== p.shipmentId) throw new NqError("E_NOT_FOUND");
  if (doc.docType !== "CHK") throw new NqError("E_VALIDATION", "That document is not a CHA checklist.");
  const [ship] = await db.select({ ref: shipments.ref }).from(shipments).where(eq(shipments.id, p.shipmentId)).limit(1);
  const obs = await db.select().from(observations).where(eq(observations.documentId, p.documentId));
  // a checklist with no checklist contents (the e-mail it came in, a cover note) proves nothing: no units, no scheme lines.
  // Without this guard every claimed scheme would read as "missing" (13 Dec, live SHP-119).
  if (!obs.some(isChecklistContent)) return { findings: { created: [], reopened: [], resolved: [], kept: [] }, corrections: [], actionId: null, compared: 0 };
  const factRows = await getFacts(db, p.shipmentId);
  const settled = new FactView(factRows.filter((f) => f.status !== "proposed")); // only verified or locked facts can be disagreed with
  const view = new FactView(factRows);
  const drafts: FindingDraft[] = [];
  const rows: Array<Correction & { ruleId: string }> = [];

  // ---- CHA-001: field by field against the verified record (schemes are SCH-001's job)
  type Miss = { key: string; obsId: string; chaRaw: string; truthRaw: string; where: string };
  const groups = new Map<string, Miss[]>();
  let compared = 0;
  for (const o of obs) {
    if (o.factKey === "comp.schemes" || !settled.has(o.factKey)) continue;
    const ref = settled.map.get(o.factKey)!;
    const v = compareObservation(o.factKey, { raw: o.raw, value: o.value }, { value: ref.value, raw: String(ref.value) });
    if (v === "unavailable") continue;
    compared++;
    if (v !== "mismatch") continue;
    const g = groups.get(templateKey(o.factKey)) ?? [];
    g.push({ key: o.factKey, obsId: o.id, chaRaw: o.raw, truthRaw: view.str(o.factKey) ?? String(ref.value), where: whereOf((o.evidence as Evidence[])?.[0], doc.fileName) });
    groups.set(templateKey(o.factKey), g);
  }
  const q = cost("query_delay_days"), det = cost("detention_per_day_inr"), dem = cost("demurrage_per_day_inr");
  for (const [tk, miss] of groups) {
    const chaVals = [...new Set(miss.map((m) => m.chaRaw))], truthVals = [...new Set(miss.map((m) => m.truthRaw))];
    const chaText = chaVals.join(", "), truthText = truthVals.join(", ");
    drafts.push({
      ruleId: "CHA-001", severity: "blocker", factKeys: miss.map((m) => m.key), observationIds: miss.map((m) => m.obsId),
      message: `The CHA checklist says ${chaText}; your verified record says ${truthText}.`,
      impact: { inr: q.value * (det.value + dem.value), delayDays: q.value, basis: `A customs query costs about ${q.value} days of detention and demurrage (illustrative constants)`, verified: q.verified && det.verified && dem.verified },
      source: { label: "Verified record vs the CHA checklist", verified: true },
    });
    rows.push({ ruleId: "CHA-001", field: miss.length > 1 ? `${labelOf(tk)} (items ${miss.map((m) => (Number(m.key.match(/\[(\d+)\]/)?.[1]) + 1) || "").join(" and ")})` : labelOf(miss[0].key), chaValue: chaText, correctValue: truthText, evidence: miss[0].where });
  }

  // ---- SCH-001: every claimed scheme needs a claim line
  const claimed = settled.has("comp.schemes") ? verifiedSchemes(settled.list("comp.schemes")) : [];
  const onChk = new Set<Scheme>();
  const schemeObs = obs.filter((o) => o.factKey === "comp.schemes");
  for (const o of schemeObs) for (const s of schemesIn(o.value, o.raw)) onChk.add(s);
  const lines = view.lines().filter((l) => l.hs8 && l.amountMinor != null);
  const currency = view.str("totals.currency") ?? "USD";
  let atRisk = 0, atRiskVerified = true;
  for (const s of claimed.filter((c) => !onChk.has(c))) {
    const est = lines.length ? estimateIncentives(lines.map((l) => ({ index: l.index, hs8: l.hs8!, amountMinor: l.amountMinor! })), currency, [s]) : null;
    const inr = est && est.totalInr > 0 ? est.totalInr : undefined;
    if (inr) atRisk += inr;
    const proven = s === "RODTEP"; // RoDTEP: declared on the SB and unchangeable after EGM (Bangalore Customs PN 01/2021); the others are unverified
    if (!est?.verified) atRiskVerified = false;
    drafts.push({
      ruleId: "SCH-001", severity: "blocker", factKeys: ["comp.schemes"], observationIds: schemeObs.map((o) => o.id),
      message: `The checklist has no ${SCHEME_LABEL[s]} claim line. Without it the claim is lost for this shipment.`,
      impact: { ...(inr ? { inr } : {}), basis: est ? est.basis : "Incentive at risk: no rate on file", verified: !!est?.verified },
      source: proven ? { label: "RoDTEP is declared on the shipping bill and cannot change after EGM (Bangalore Customs PN 01/2021)", verified: true } : { label: `${SCHEME_LABEL[s]} claim rules (07-FINALE/08-SOURCES)`, verified: false },
      docIds: [`scheme-${s}`], // only part of the dedupe key: one finding per missing scheme
    });
    rows.push({ ruleId: "SCH-001", field: `${SCHEME_LABEL[s]} claim line`, chaValue: "missing", correctValue: `add the ${SCHEME_LABEL[s]} claim for ${lines.length > 1 ? "every item" : "the item"}`, evidence: whereOf((schemeObs[0]?.evidence as Evidence[])?.[0], doc.fileName) });
  }

  const result = await reconcileFindings(db, { orgId: p.orgId, shipmentId: p.shipmentId, producer: "examiner", ruleIds: CHA_RULE_IDS, drafts });
  const open = await db.select({ id: findings.id }).from(findings).where(and(eq(findings.shipmentId, p.shipmentId), inArray(findings.ruleId, [...CHA_RULE_IDS]), eq(findings.status, "open")));
  const corrections: Correction[] = rows.map((r) => ({ field: r.field, chaValue: r.chaValue, correctValue: r.correctValue, evidence: r.evidence }));
  const actionId = await syncCorrectionAction(db, { orgId: p.orgId, shipmentId: p.shipmentId, ref: ship?.ref ?? "", invoiceNo: view.str("ref.invoice_no"), chaName: view.str("cha.name"), documentId: p.documentId, rows, corrections, findingIds: open.map((f) => f.id), atRisk: atRisk || null, atRiskVerified });
  return { findings: result, corrections, actionId, compared };
}

/** One live `send_cha_corrections` offer per shipment: unchanged corrections keep it, changed ones replace it, none left withdraws it. */
async function syncCorrectionAction(db: Db, a: { orgId: string; shipmentId: string; ref: string; invoiceNo: string | null; chaName: string | null; documentId: string; rows: Array<Correction & { ruleId: string }>; corrections: Correction[]; findingIds: string[]; atRisk: number | null; atRiskVerified: boolean }): Promise<string | null> {
  const pending = await db.select().from(actions).where(and(eq(actions.shipmentId, a.shipmentId), eq(actions.type, "send_cha_corrections"), eq(actions.status, "pending")));
  const hash = sha256Hex(JSON.stringify(a.corrections));
  const same = pending.find((x) => (x.payload as { hash?: string }).hash === hash);
  for (const old of pending.filter((x) => x !== same)) {
    await db.update(actions).set({ status: "expired", tokenHash: null }).where(eq(actions.id, old.id));
    await appendEvent(db, { orgId: a.orgId, shipmentId: a.shipmentId, type: "action.expired", actor: agent("dispatcher"), data: { actionId: old.id, reason: "the checklist changed" } });
  }
  if (!a.corrections.length) return null;
  if (same) return same.id;
  // the owner already sent exactly these corrections: the CHA has not replied yet, so do not ask (and ring) again (13 Dec)
  const sent = await db.select({ id: actions.id, payload: actions.payload }).from(actions).where(and(eq(actions.shipmentId, a.shipmentId), eq(actions.type, "send_cha_corrections"), inArray(actions.status, ["approved", "executed"])));
  const done = sent.find((x) => (x.payload as { hash?: string }).hash === hash);
  if (done) return done.id;
  const list = a.rows.map((r) => (r.ruleId === "SCH-001" ? `add the ${r.field.replace(" claim line", "")} claim line` : `${r.field.toLowerCase()} ${r.chaValue} to ${r.correctValue}`)).join("; ");
  const risk = a.atRisk ? ` ${formatInr(a.atRisk)} of incentive is at risk${a.atRiskVerified ? "" : " (estimate)"}.` : "";
  const summary = `Send ${a.chaName ?? "the CHA"} ${a.corrections.length} correction${a.corrections.length === 1 ? "" : "s"} for invoice ${a.invoiceNo ?? a.ref}: ${list}.${risk}`;
  const { action } = await createAction(db, { orgId: a.orgId, shipmentId: a.shipmentId, type: "send_cha_corrections", summary, createdBy: "dispatcher", ttlMin: CHA_ACTION_TTL_MIN,
    payload: { shipmentRef: a.ref, invoiceNo: a.invoiceNo, chaName: a.chaName, corrections: a.corrections, findingIds: a.findingIds, checklistDocumentId: a.documentId, atRiskInr: a.atRisk, atRiskVerified: a.atRiskVerified, hash } });
  await enqueue(db, { kind: "dispatcher.evaluate", payload: { orgId: a.orgId, shipmentId: a.shipmentId }, dedupeKey: `dispatcher.evaluate:${a.shipmentId}:cha:${action.id}` });
  return action.id;
}
