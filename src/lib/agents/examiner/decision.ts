/** A person decides a finding (SPEC §6.4.3): accept the proposal, override with a reason, or dismiss as a false alarm. Always audited. */
import { and, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { findings, suggestions, verdicts } from "@/lib/db/schema";
import { getFindingRow, toFinding } from "@/lib/db/repo/findings";
import { computeReadiness } from "@/lib/db/repo/shipments";
import { getFact, revertFact, verifyFact } from "@/lib/core/facts";
import { NqError } from "@/lib/core/errors";
import { appendEvent, user } from "@/lib/core/events";
import { now } from "@/lib/core/clock";
import { shipments } from "@/lib/db/schema";
import { runCheck } from "./check";

export type Decision = "accept" | "override" | "dismiss" | "reopen";
export type DecisionResult = { finding: ReturnType<typeof toFinding>; changedFacts: Array<{ key: string; from: unknown; to: unknown; version: number }>; verdicts: Array<{ factKey: string; documentId: string; verdict: "match" | "close" | "mismatch" | "unavailable" }>; readiness: Awaited<ReturnType<typeof computeReadiness>> };

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export async function decideFinding(db: Db, p: { orgId: string; findingId: string; actorId: string; decision: Decision; value?: unknown; reason?: string }): Promise<DecisionResult> {
  const f = await getFindingRow(db, p.findingId);
  if (!f || f.orgId !== p.orgId) throw new NqError("E_NOT_FOUND", "No such finding.");
  if (p.decision === "reopen") return reopenFinding(db, f, p);
  if (f.status !== "open") throw new NqError("E_ACTION_USED", "That finding has already been decided.");
  const reason = p.reason?.trim();
  if ((p.decision === "override" || p.decision === "dismiss") && (!reason || reason.length < 3)) throw new NqError("E_VALIDATION", "Please say why (a few words).");
  const [sug] = await db.select().from(suggestions).where(eq(suggestions.findingId, f.id)).limit(1);
  const before = await db.select().from(verdicts).where(eq(verdicts.shipmentId, f.shipmentId));
  const changed: DecisionResult["changedFacts"] = [];

  const write = async (key: string, value: unknown, authority: string) => {
    const prev = await getFact(db, f.shipmentId, key);
    const { fact, changed: did } = await verifyFact(db, { orgId: p.orgId, shipmentId: f.shipmentId, key, value, authority, changedBy: p.actorId });
    if (did) changed.push({ key, from: prev?.value ?? null, to: fact.value, version: fact.version });
  };

  if (p.decision === "accept") {
    if (!sug) throw new NqError("E_VALIDATION", "This finding has no proposed value. Use override with your own value, or dismiss it.");
    const value = p.value ?? sug.proposed;
    // every fact of the finding that disagrees gets the value (findings only merge facts that share the same reference value)
    const cells = before.filter((v) => v.verdict === "mismatch" && f.factKeys.includes(v.factKey));
    const keys = [...new Set([sug.factKey, ...cells.map((c) => c.factKey)])].filter((k) => f.factKeys.includes(k) || k === sug.factKey);
    for (const k of keys) await write(k, value, sug.authority.docType);
    await db.update(suggestions).set({ status: "accepted" }).where(eq(suggestions.id, sug.id));
  } else if (p.decision === "override" && p.value !== undefined) {
    await write(sug?.factKey ?? f.factKeys[0], p.value, "USER");
    if (sug) await db.update(suggestions).set({ status: "rejected" }).where(eq(suggestions.id, sug.id));
  } else if (sug) await db.update(suggestions).set({ status: "rejected" }).where(eq(suggestions.id, sug.id));

  const status = p.decision === "accept" ? "accepted" : p.decision === "override" ? "overridden" : "dismissed";
  await db.update(findings).set({ status, resolvedAt: now(), resolution: { by: p.actorId, ...(reason ? { reason } : {}), wrote: changed.map((c) => ({ key: c.key, version: c.version })) } }).where(and(eq(findings.id, f.id), eq(findings.status, "open")));
  await appendEvent(db, { orgId: p.orgId, shipmentId: f.shipmentId, type: "finding.decided", actor: user(p.actorId), data: { findingId: f.id, ruleId: f.ruleId, decision: p.decision, ...(reason ? { reason } : {}), changed: changed.map((c) => c.key) } });

  await runCheck(db, { orgId: p.orgId, shipmentId: f.shipmentId }); // re-check straight away: the readiness in the answer is the new one
  const after = await db.select().from(verdicts).where(eq(verdicts.shipmentId, f.shipmentId));
  const was = new Map(before.map((v) => [`${v.factKey}|${v.documentId}`, v.verdict]));
  const vch = after.filter((v) => was.get(`${v.factKey}|${v.documentId}`) !== v.verdict).map((v) => ({ factKey: v.factKey, documentId: v.documentId, verdict: v.verdict as "match" }));
  const [ship] = await db.select().from(shipments).where(eq(shipments.id, f.shipmentId));
  const row = await getFindingRow(db, f.id);
  void same;
  return { finding: toFinding(row!, sug && (await db.select().from(suggestions).where(eq(suggestions.id, sug.id)))[0]), changedFacts: changed, verdicts: vch, readiness: await computeReadiness(db, ship) };
}

/** Undo a decision (accept, override or dismiss): every fact it wrote goes back to the version before, the finding opens again, re-check. */
async function reopenFinding(db: Db, f: NonNullable<Awaited<ReturnType<typeof getFindingRow>>>, p: { orgId: string; actorId: string }): Promise<DecisionResult> {
  if (f.status === "open") throw new NqError("E_VALIDATION", "That finding is already open.");
  if (f.status === "resolved") throw new NqError("E_VALIDATION", "That finding was cleared by a re-check, not by a person; there is nothing to undo.");
  const before = await db.select().from(verdicts).where(eq(verdicts.shipmentId, f.shipmentId));
  const changed: DecisionResult["changedFacts"] = [];
  for (const w of f.resolution?.wrote ?? []) {
    const cur = await getFact(db, f.shipmentId, w.key);
    if (!cur || cur.version !== w.version) throw new NqError("E_ACTION_USED", `${w.key} changed again after this decision; undo that change first.`);
    const row = await revertFact(db, { orgId: p.orgId, shipmentId: f.shipmentId, key: w.key, toVersion: w.version - 1, changedBy: p.actorId });
    changed.push({ key: w.key, from: cur.value, to: row.value, version: row.version });
  }
  await db.update(findings).set({ status: "open", resolvedAt: null, resolution: null }).where(eq(findings.id, f.id));
  await db.update(suggestions).set({ status: "open" }).where(eq(suggestions.findingId, f.id));
  await appendEvent(db, { orgId: p.orgId, shipmentId: f.shipmentId, type: "finding.decided", actor: user(p.actorId), data: { findingId: f.id, ruleId: f.ruleId, decision: "reopen", changed: changed.map((c) => c.key) } });
  await runCheck(db, { orgId: p.orgId, shipmentId: f.shipmentId });
  const after = await db.select().from(verdicts).where(eq(verdicts.shipmentId, f.shipmentId));
  const was = new Map(before.map((v) => [`${v.factKey}|${v.documentId}`, v.verdict]));
  const [ship] = await db.select().from(shipments).where(eq(shipments.id, f.shipmentId));
  const [sug] = await db.select().from(suggestions).where(eq(suggestions.findingId, f.id)).limit(1);
  return {
    finding: toFinding((await getFindingRow(db, f.id))!, sug), changedFacts: changed,
    verdicts: after.filter((v) => was.get(`${v.factKey}|${v.documentId}`) !== v.verdict).map((v) => ({ factKey: v.factKey, documentId: v.documentId, verdict: v.verdict as "match" })),
    readiness: await computeReadiness(db, ship),
  };
}

