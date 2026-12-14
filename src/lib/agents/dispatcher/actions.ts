/**
 * Actions (SPEC §9.3, D-F04): the only way anything leaves the system. One approval = one action, once.
 *   createAction / decideAction / markExecuted / expireStale live in core/approvals (T1). This module adds what T3 owns:
 *   the typed executors, the API shapes, and the rule that nothing runs before a human yes.
 * Executors never take a recipient from a request: addresses come from the organisation's masters and still pass the MAIL_ALLOWLIST.
 */
import { and, desc, eq, inArray } from "drizzle-orm";
import type { z } from "zod";
import type { Db } from "@/lib/db/client";
import { actions, findings, parties, shipments, suggestions } from "@/lib/db/schema";
import { decideAction, expireStale, getAction, markExecuted, type ActionRow } from "@/lib/core/approvals";
import { agent, appendEvent } from "@/lib/core/events";
import { notifyOwnerWhatsApp } from "@/lib/channels/whatsapp";
import { enqueue } from "@/lib/core/jobs";
import { getFacts, verifyFact } from "@/lib/core/facts";
import { NqError, isNqError } from "@/lib/core/errors";
import { now } from "@/lib/core/clock";
import type { ActionStatus, ActionType, ApprovalChannel } from "@/lib/core/types";
import { FactView } from "@/lib/platform/factview";
import type { ActionDto as ActionSchema } from "@/lib/platform/schemas";
import { sendMail, type MailDeps } from "@/lib/channels/email-out";
import { chaCorrections, handoff, shipAdvice, type Correction } from "@/lib/channels/email-templates";
import { assertGate, evaluateGate } from "@/lib/agents/clerk/gate";
import { executeHandoff } from "@/lib/agents/clerk/handoff";

export type ActionDto = z.infer<typeof ActionSchema>;
export type ActionDeps = { mail?: MailDeps; baseUrl?: string };

const baseUrl = (d?: ActionDeps): string => (d?.baseUrl ?? process.env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");
export const LADDER_DEFAULT = { step: "in_app", nextAt: null as string | null, history: [] as Array<{ step: string; at: string; result?: string }> };

export function toActionDto(a: ActionRow, shipmentRef: string | null): ActionDto {
  const l = (a.ladder ?? LADDER_DEFAULT) as typeof LADDER_DEFAULT;
  return {
    id: a.id, type: a.type as ActionType, summary: a.summary, status: a.status as ActionStatus, shipmentRef, expiresAt: a.expiresAt.toISOString(),
    ladder: { step: l.step, nextAt: l.nextAt }, createdBy: a.createdBy, decidedAt: a.decidedAt?.toISOString() ?? null, decidedChannel: (a.decidedChannel as ApprovalChannel | null) ?? null, createdAt: a.createdAt.toISOString(),
  };
}

export async function listActions(db: Db, orgId: string, q: { status?: string; shipmentRef?: string; limit?: number } = {}): Promise<ActionDto[]> {
  await expireStale(db);
  let shipmentId: string | undefined;
  if (q.shipmentRef) {
    const [s] = await db.select({ id: shipments.id }).from(shipments).where(and(eq(shipments.orgId, orgId), eq(shipments.ref, q.shipmentRef))).limit(1);
    if (!s) return [];
    shipmentId = s.id;
  }
  const statuses = q.status ? q.status.split(",").map((s) => s.trim()).filter(Boolean) : null;
  const rows = await db.select({ a: actions, ref: shipments.ref }).from(actions).leftJoin(shipments, eq(actions.shipmentId, shipments.id))
    .where(and(eq(actions.orgId, orgId), shipmentId ? eq(actions.shipmentId, shipmentId) : undefined, statuses ? inArray(actions.status, statuses) : undefined))
    .orderBy(desc(actions.createdAt)).limit(Math.min(q.limit ?? 100, 200));
  return rows.map((r) => toActionDto(r.a, r.ref));
}

export async function getActionForOrg(db: Db, orgId: string, id: string): Promise<{ action: ActionRow; shipmentRef: string | null }> {
  const a = await getAction(db, id);
  if (!a || a.orgId !== orgId) throw new NqError("E_NOT_FOUND"); // another organisation's action is "not found", never "forbidden"
  const [s] = a.shipmentId ? await db.select({ ref: shipments.ref }).from(shipments).where(eq(shipments.id, a.shipmentId)).limit(1) : [];
  return { action: a, shipmentRef: s?.ref ?? null };
}

// ------------------------------------------------------------------ recipients (masters, never the request)
async function partyEmails(db: Db, orgId: string, shipmentId: string, kind: "cha" | "buyer"): Promise<{ id: string | null; name: string | null; emails: string[] }> {
  const view = new FactView(await getFacts(db, shipmentId));
  const name = view.str(kind === "cha" ? "cha.name" : "buyer.name");
  const rows = await db.select().from(parties).where(and(eq(parties.orgId, orgId), eq(parties.kind, kind)));
  const hit = (name && rows.find((p) => p.name.toLowerCase() === name.toLowerCase() || p.aliases.some((a) => a.toLowerCase() === name.toLowerCase()))) || (name ? rows.find((p) => p.nameNorm.includes(name.toLowerCase().split(/\s+/)[0])) : undefined) || (kind === "cha" ? rows[0] : undefined);
  if (!hit || !hit.emails.length) throw new NqError("E_VALIDATION", `There is no email address on file for the ${kind === "cha" ? "CHA" : "buyer"}.`);
  return { id: hit.id, name: hit.name, emails: hit.emails };
}

// ------------------------------------------------------------------ executors
type Exec = (db: Db, a: ActionRow, deps: ActionDeps) => Promise<void>;

const execSendChaCorrections: Exec = async (db, a, deps) => {
  if (!a.shipmentId) throw new NqError("E_VALIDATION", "This action has no shipment.");
  const p = a.payload as { corrections?: Correction[]; findingIds?: string[]; shipmentRef?: string };
  if (!p.corrections?.length) throw new NqError("E_VALIDATION", "There is nothing to send.");
  const view = new FactView(await getFacts(db, a.shipmentId));
  const cha = await partyEmails(db, a.orgId, a.shipmentId, "cha");
  const tpl = chaCorrections({ shipmentRef: p.shipmentRef ?? "", invoiceNo: view.str("ref.invoice_no"), chaName: cha.name, exporterName: view.str("exporter.name"), rows: p.corrections, appUrl: baseUrl(deps) ? `${baseUrl(deps)}/app/s/${p.shipmentRef}` : undefined });
  await sendMail(db, { orgId: a.orgId, shipmentId: a.shipmentId, to: cha.emails, ...tpl, templateId: "cha-corrections", partyId: cha.id }, deps.mail);
  // the corrections are with the CHA: the findings they were about move to "accepted" (human decision, via the approval), so the readiness card counts them
  if (p.findingIds?.length) {
    await db.update(findings).set({ status: "accepted", resolution: { by: `approval:${a.id}`, reason: "Corrections sent to the CHA", approvalId: a.id } }).where(and(inArray(findings.id, p.findingIds), eq(findings.status, "open")));
    for (const id of p.findingIds) await appendEvent(db, { orgId: a.orgId, shipmentId: a.shipmentId, type: "finding.decided", actor: agent("dispatcher"), data: { findingId: id, decision: "accepted", via: "send_cha_corrections", actionId: a.id } });
  }
  await notifyOwnerWhatsApp(`NiryatIQ · ${p.shipmentRef ?? ""}: ${p.corrections.length} correction${p.corrections.length === 1 ? "" : "s"} sent to ${cha.name ?? "the CHA"} for invoice ${view.str("ref.invoice_no") ?? ""}. They are on the dashboard as approved.`);
};

const execHandoff: Exec = async (db, a, deps) => {
  if (!a.shipmentId) throw new NqError("E_VALIDATION", "This action has no shipment.");
  const cha = await partyEmails(db, a.orgId, a.shipmentId, "cha");
  await executeHandoff(db, a, {
    baseUrl: baseUrl(deps), chaEmails: cha.emails,
    sendEmail: async (m) => { const t = handoff({ shipmentRef: m.shipmentRef, version: m.packageVersion, summary: a.summary, link: m.link, chaName: cha.name }); await sendMail(db, { orgId: a.orgId, shipmentId: a.shipmentId, to: m.to, ...t, templateId: "handoff", partyId: cha.id }, deps.mail); },
  });
  await notifyOwnerWhatsApp(`NiryatIQ · ${(a.payload as { shipmentRef?: string } | null)?.shipmentRef ?? ""}: the exchange package went to ${cha.name ?? "the CHA"}. Every value comes from the verified record.`);
  // demo (owner, 13 Dec): Kumar Clearing's draft checklist comes back on its own after the handoff (sample checklists exist for SHP-118 and SHP-119)
  const ref = (a.payload as { shipmentRef?: string } | null)?.shipmentRef;
  const step = ({ "SHP-118": "cha_back", "SHP-119": "cha_back_b" } as const)[ref as "SHP-118" | "SHP-119"];
  if (process.env.AUTO_CHA_REPLY === "1" && step) {
    try {
      const { sendDemoEmail } = await import("@/lib/channels/demo-mail");
      const { stageEmail } = await import("@/lib/agents/mailroom/intake");
      const r = await sendDemoEmail(step);
      await stageEmail(db, { orgId: a.orgId, raw: r.raw, channel: "email", actor: agent("mailroom") });
      try { (await import("@/lib/pipeline/kick")).kickJobs(); } catch { /* inside a job run: the runner picks it up */ }
    } catch { /* the Demo tab button still works */ }
  }
};

const execApplySuggestion: Exec = async (db, a) => {
  if (!a.shipmentId) throw new NqError("E_VALIDATION", "This action has no shipment.");
  const p = a.payload as { factKey?: string; value?: unknown; authority?: string; findingId?: string; suggestionId?: string };
  if (!p.factKey || p.value === undefined) throw new NqError("E_VALIDATION", "This suggestion has no value to apply.");
  await verifyFact(db, { orgId: a.orgId, shipmentId: a.shipmentId, key: p.factKey, value: p.value, authority: p.authority ?? "CUSTOMS", changedBy: `approval:${a.id}`, approvalId: null });
  if (p.suggestionId) await db.update(suggestions).set({ status: "accepted" }).where(eq(suggestions.id, p.suggestionId));
  if (p.findingId) {
    await db.update(findings).set({ status: "accepted", resolution: { by: `approval:${a.id}`, reason: "Suggestion applied", approvalId: a.id } }).where(and(eq(findings.id, p.findingId), eq(findings.status, "open")));
    await appendEvent(db, { orgId: a.orgId, shipmentId: a.shipmentId, type: "finding.decided", actor: agent("dispatcher"), data: { findingId: p.findingId, decision: "accepted", via: "apply_suggestion", actionId: a.id } });
  }
  await enqueue(db, { kind: "examiner.check", payload: { orgId: a.orgId, shipmentId: a.shipmentId }, dedupeKey: `examiner.check:${a.shipmentId}:action:${a.id}`, delayMs: 1000 });
};

const execGeneratePack: Exec = async (db, a) => {
  if (!a.shipmentId) throw new NqError("E_VALIDATION", "This action has no shipment.");
  assertGate(await evaluateGate(db, a.shipmentId));
  await enqueue(db, { kind: "clerk.generate", payload: { orgId: a.orgId, shipmentId: a.shipmentId }, dedupeKey: `clerk.generate:${a.shipmentId}:action:${a.id}` });
};

const execShipAdvice: Exec = async (db, a, deps) => {
  if (!a.shipmentId) throw new NqError("E_VALIDATION", "This action has no shipment.");
  const [s] = await db.select({ ref: shipments.ref }).from(shipments).where(eq(shipments.id, a.shipmentId)).limit(1);
  const view = new FactView(await getFacts(db, a.shipmentId));
  const buyer = await partyEmails(db, a.orgId, a.shipmentId, "buyer");
  const t = shipAdvice({ shipmentRef: s?.ref ?? "", buyerName: buyer.name, exporterName: view.str("exporter.name"), poNo: view.str("ref.po_no"), invoiceNo: view.str("ref.invoice_no"), vessel: view.str("ship.vessel"), voyage: view.str("ship.voyage"), etd: view.str("ship.etd"),
    portLoading: view.str("ship.port_loading"), portDischarge: view.str("ship.port_discharge"), packages: view.str("totals.packages"), grossKg: view.str("totals.gross_kg") });
  await sendMail(db, { orgId: a.orgId, shipmentId: a.shipmentId, to: buyer.emails, ...t, templateId: "ship-advice", partyId: buyer.id }, deps.mail);
};

export const EXECUTORS: Record<ActionType, Exec> = {
  send_cha_corrections: execSendChaCorrections, handoff_exchange: execHandoff, apply_suggestion: execApplySuggestion, generate_pack: execGeneratePack, send_ship_advice: execShipAdvice,
};

/** Runs the typed executor of an APPROVED action and records the outcome. Never throws for an executor failure: the action becomes `failed` with a code. */
export async function executeAction(db: Db, actionId: string, deps: ActionDeps = {}): Promise<{ executed: boolean; errorCode?: string }> {
  const a = await getAction(db, actionId);
  if (!a) throw new NqError("E_NOT_FOUND");
  if (a.status !== "approved") throw new NqError("E_ACTION_USED", "Only an approved action can run.");
  try {
    await EXECUTORS[a.type as ActionType](db, a, deps);
    await markExecuted(db, a.id, { ok: true });
    return { executed: true };
  } catch (e) {
    const code = isNqError(e) ? e.code : "E_INTERNAL";
    await markExecuted(db, a.id, { ok: false, errorCode: code });
    return { executed: false, errorCode: code };
  }
}

export type Decision = { actionId: string; orgId: string; channel: ApprovalChannel; userId?: string | null; token?: string; reason?: string; evidence?: Record<string, unknown> };

/** Approve exactly one action, then run it. The decision itself (single use, expiry, token, audit) is core/approvals.decideAction. */
export async function approveAction(db: Db, d: Decision, deps: ActionDeps = {}): Promise<{ action: ActionRow; executed: boolean; errorCode?: string }> {
  await getActionForOrg(db, d.orgId, d.actionId);
  const { action } = await decideAction(db, { actionId: d.actionId, decision: "approve", channel: d.channel, userId: d.userId, token: d.token, reason: d.reason, evidence: d.evidence as never });
  const r = await executeAction(db, action.id, deps);
  const fresh = (await getAction(db, action.id)) ?? action;
  return { action: fresh, ...r };
}

export async function rejectAction(db: Db, d: Decision): Promise<{ action: ActionRow }> {
  await getActionForOrg(db, d.orgId, d.actionId);
  const { action } = await decideAction(db, { actionId: d.actionId, decision: "reject", channel: d.channel, userId: d.userId, token: d.token, reason: d.reason, evidence: d.evidence as never });
  return { action };
}

/** An approved action that never ran (the process died between the two steps) is run once more. Sweep for `dispatcher.evaluate`. */
export async function runStrandedActions(db: Db, orgId: string, deps: ActionDeps = {}, olderThanMs = 60_000): Promise<number> {
  const rows = await db.select().from(actions).where(and(eq(actions.orgId, orgId), eq(actions.status, "approved")));
  let n = 0;
  for (const a of rows) {
    if (!a.decidedAt || now().getTime() - a.decidedAt.getTime() < olderThanMs) continue;
    await executeAction(db, a.id, deps);
    n++;
  }
  return n;
}

