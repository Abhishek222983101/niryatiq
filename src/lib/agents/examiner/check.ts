/**
 * The database half of the Examiner: load one shipment, run the pure engine, write the result.
 * Verdicts and line groups are replaced; truth-record proposals never overwrite a verified fact; findings go through the shared
 * `reconcileFindings` with ONLY the Examiner's rule ids, so the customs desk, CHA check and deadlines keep their own findings.
 */
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { loadDocText } from "@/lib/agents/reader/store";
import type { Db, DbOrTx } from "@/lib/db/client";
import { docTexts, documents, lineGroups, observations, parties, shipments, verdicts } from "@/lib/db/schema";
import { agent, appendEvent } from "@/lib/core/events";
import { getFacts, proposeFact, verifyFact } from "@/lib/core/facts";
import { newId } from "@/lib/core/ids";
import { now } from "@/lib/core/clock";
import { reconcileFindings } from "@/lib/platform/findings-out";
import { enqueue } from "@/lib/core/jobs";
import { checkChaChecklist, isChecklistContent } from "./cha";
import { cartonSums } from "./cartons";
import { runExaminer, type ExaminerResult } from "./engine";
import { EXAMINER_RULE_IDS } from "./rules/catalog";
import type { CartonSums, Snapshot } from "./types";
import type { DocType } from "@/lib/core/types";

const READ = ["read", "checked"];
const OPEN_STATUSES = ["draft", "intake", "checking", "no_go", "go"];

/** Exporter details come from the organisation master (verified); the IGST mode is the exporter's usual one, a proposal until the owner confirms it. [ASSUMED: LUT, Q-F18] */
export async function ensureMasterFacts(db: DbOrTx, orgId: string, shipmentId: string): Promise<void> {
  const have = new Set((await getFacts(db, shipmentId)).map((f) => f.factKey));
  const [ex] = await db.select().from(parties).where(and(eq(parties.orgId, orgId), eq(parties.kind, "exporter"))).limit(1);
  if (!ex) return;
  const master: Array<[string, unknown, boolean]> = [["exporter.name", ex.name, true], ["exporter.address", ex.address, true], ["exporter.iec", ex.iec, true], ["exporter.gstin", ex.gstin, true], ["exporter.ad_code", ex.adCode, true], ["comp.origin_country", ex.country, true], ["comp.igst_mode", "LUT", false]];
  for (const [key, value, verified] of master) {
    if (have.has(key) || value === null || value === undefined || value === "") continue;
    await (verified ? verifyFact : proposeFact)(db, { orgId, shipmentId, key, value, authority: "MASTER", changedBy: "master:org" });
  }
}

export async function loadSnapshot(db: DbOrTx, orgId: string, shipmentId: string): Promise<{ snap: Snapshot; previous: Array<{ idx: number; members: Array<{ documentId: string; lineNo: number }> }> }> {
  const [[ship], docs, facts, prev] = await Promise.all([
    db.select().from(shipments).where(eq(shipments.id, shipmentId)).limit(1),
    db.select().from(documents).where(and(eq(documents.shipmentId, shipmentId), inArray(documents.status, READ), ne(documents.channel, "generated"))),
    getFacts(db, shipmentId),
    db.select().from(lineGroups).where(eq(lineGroups.shipmentId, shipmentId)),
  ]);
  const obs = docs.length ? await db.select().from(observations).where(inArray(observations.documentId, docs.map((d) => d.id))) : [];
  const cartons: Record<string, CartonSums> = {};
  await Promise.all(docs.filter((x) => x.docType === "PL").map(async (d) => { const t = await loadDocText(db, d.id); const c = t && cartonSums(t); if (c) cartons[d.id] = c; }));
  void docTexts;
  const modeFact = facts.find((f) => f.factKey === "ship.mode")?.value;
  return {
    snap: {
      docs: docs.map((d) => ({ id: d.id, docType: (d.docType ?? "OTHER") as DocType, fileName: d.fileName })),
      obs: obs.map((o) => ({ id: o.id, documentId: o.documentId, factKey: o.factKey, lineNo: o.lineNo, raw: o.raw, value: o.value, confidence: o.confidence, grounded: o.grounded })),
      facts: Object.fromEntries(facts.map((f) => [f.factKey, { value: f.value, status: f.status as "proposed" | "verified" | "locked", authority: f.authority }])),
      cartons, now: now(), mode: modeFact === "AIR" || modeFact === "SEA" ? modeFact : ship?.mode === "AIR" || ship?.mode === "SEA" ? ship.mode : null,
    },
    previous: prev.map((g) => ({ idx: g.idx, members: g.members })),
  };
}

export type CheckSummary = { blockers: number; warnings: number; created: number; resolved: number; ms: number };

/**
 * One check at a time per shipment. Two checks running together (the job queue, a decision, the browser's parallel tests) would both
 * rewrite line groups, verdicts and findings and collide on their unique keys (found by the e2e run, 13 Dec). A transaction-scoped
 * advisory lock makes the second check wait for the first; the work is small, so the wait is short.
 */
export async function runCheck(db: Db, p: { orgId: string; shipmentId: string }): Promise<CheckSummary & { result: ExaminerResult }> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${p.shipmentId}, 0))`);
    return checkIn(tx, p);
  });
}

async function checkIn(db: DbOrTx, p: { orgId: string; shipmentId: string }): Promise<CheckSummary & { result: ExaminerResult }> {
  const t0 = performance.now();
  await ensureMasterFacts(db, p.orgId, p.shipmentId);
  const { snap, previous } = await loadSnapshot(db, p.orgId, p.shipmentId);
  const result = runExaminer(snap, previous);

  const sig = (x: unknown): string => JSON.stringify(x);
  if (sig(previous) !== sig(result.groups.map((g) => ({ idx: g.idx, members: g.members })))) {
    await db.delete(lineGroups).where(eq(lineGroups.shipmentId, p.shipmentId));
    if (result.groups.length) await db.insert(lineGroups).values(result.groups.map((g) => ({ id: newId("lineGroup"), shipmentId: p.shipmentId, idx: g.idx, members: g.members })));
  }
  const oldV = await db.select().from(verdicts).where(eq(verdicts.shipmentId, p.shipmentId));
  const vsig = (v: { factKey: string; documentId: string; verdict: string; observationId: string | null; refObservationId: string | null }) => `${v.factKey}|${v.documentId}|${v.verdict}|${v.observationId}|${v.refObservationId}`;
  if (new Set(oldV.map(vsig)).size !== oldV.length || sig(oldV.map(vsig).sort()) !== sig(result.verdicts.map(vsig).sort())) {
    await db.delete(verdicts).where(eq(verdicts.shipmentId, p.shipmentId));
    for (let i = 0; i < result.verdicts.length; i += 200) await db.insert(verdicts).values(result.verdicts.slice(i, i + 200).map((v) => ({ shipmentId: p.shipmentId, factKey: v.factKey, documentId: v.documentId, verdict: v.verdict, observationId: v.observationId, refObservationId: v.refObservationId })));
  }
  // only facts whose value or authority actually changed are written (each write is a transaction: skipping the rest keeps a re-check fast on a remote database)
  const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
  for (const pr of result.proposals.filter((x) => { const cur = snap.facts[x.key]; return !cur || (cur.status === "proposed" && !(same(cur.value, x.value) && cur.authority === x.authority)); })) await proposeFact(db, { orgId: p.orgId, shipmentId: p.shipmentId, key: pr.key, value: pr.value, authority: pr.authority, changedBy: "agent:examiner", sourceObservationId: pr.observationId });

  const rec = await reconcileFindings(db, { orgId: p.orgId, shipmentId: p.shipmentId, producer: "examiner", ruleIds: EXAMINER_RULE_IDS, drafts: result.drafts });
  // the CHA checklist is compared with the verified record only (D-F90, T3's P8.3): CHA-001 / SCH-001 and one live corrections offer
  // only the newest checklist counts: a revised checklist replaces the earlier one (comparing both would let one resolve the other's findings)
  // ...and only one with checklist contents: the e-mail a checklist came in is filed as CHK too, and when its attachment is a file we already have
  // (dropped by hand earlier) no new document is made, so "newest CHK" would be the bare e-mail (13 Dec, live SHP-119)
  const chkDocs = (await db.select({ id: documents.id, at: documents.createdAt }).from(documents).where(and(eq(documents.shipmentId, p.shipmentId), eq(documents.docType, "CHK"), inArray(documents.status, READ)))).sort((a, b) => b.at.getTime() - a.at.getTime());
  const withContent = chkDocs.length ? new Set((await db.select({ d: observations.documentId, k: observations.factKey }).from(observations).where(inArray(observations.documentId, chkDocs.map((c) => c.id)))).filter((o) => isChecklistContent({ factKey: o.k })).map((o) => o.d)) : new Set<string | null>();
  const chk = chkDocs.find((c) => withContent.has(c.id));
  if (chk) await checkChaChecklist(db as Db, { orgId: p.orgId, shipmentId: p.shipmentId, documentId: chk.id });
  await db.update(documents).set({ status: "checked" }).where(and(eq(documents.shipmentId, p.shipmentId), eq(documents.status, "read")));
  // T3's engines run after every check (integration hooks I-1, I-2): customs desk (HSC-003, SCH-002/003, PRC-004, history pre-fill),
  // deadlines + escalation ladder, and the search index when findings changed. Dedupe keys make repeated checks cheap.
  const payload = { orgId: p.orgId, shipmentId: p.shipmentId };
  await enqueue(db, { kind: "customs.assess", payload, dedupeKey: `customs.assess:${p.shipmentId}`, delayMs: 500 });
  await enqueue(db, { kind: "dispatcher.evaluate", payload, dedupeKey: `dispatcher.evaluate:${p.shipmentId}`, delayMs: 500 });
  if (rec.created.length || rec.resolved.length || rec.reopened.length) await enqueue(db, { kind: "archivist.index", payload, dedupeKey: `archivist.index:${p.shipmentId}`, delayMs: 2_000 });

  // status: no_go while a blocker is open (any producer), go when clean, but never "go" before an invoice and a packing list have been read
  const open = await db.query.findings.findMany({ where: (f, { and: a, eq: e }) => a(e(f.shipmentId, p.shipmentId), e(f.status, "open")) });
  const blockers = open.filter((f) => f.severity === "blocker").length, warnings = open.filter((f) => f.severity === "warning").length;
  const has = (t: string) => snap.docs.some((d) => d.docType === t);
  const [ship] = await db.select().from(shipments).where(eq(shipments.id, p.shipmentId)).limit(1);
  if (ship && OPEN_STATUSES.includes(ship.status)) {
    const next = !(has("CI") && has("PL")) ? "intake" : blockers ? "no_go" : "go";
    if (next !== ship.status) {
      await db.update(shipments).set({ status: next, updatedAt: new Date() }).where(eq(shipments.id, p.shipmentId));
      await appendEvent(db, { orgId: p.orgId, shipmentId: p.shipmentId, type: "shipment.status", actor: agent("examiner"), data: { ref: ship.ref, status: next, from: ship.status } });
      // the public verdict events the webhooks and docs promise (Q-F23, integration hook I-5)
      if (next === "go" || next === "no_go") await appendEvent(db, { orgId: p.orgId, shipmentId: p.shipmentId, type: next === "go" ? "shipment.go" : "shipment.no_go", actor: agent("examiner"), data: { ref: ship.ref, blockers, warnings } });
    }
  } else if (ship && ship.status === "pack_ready" && blockers) {
    // a blocker after the pack was made (a fact changed): back to No-Go; the pack page shows "regenerate" from its facts hash (G15)
    await db.update(shipments).set({ status: "no_go", updatedAt: new Date() }).where(eq(shipments.id, p.shipmentId));
    await appendEvent(db, { orgId: p.orgId, shipmentId: p.shipmentId, type: "shipment.status", actor: agent("examiner"), data: { ref: ship.ref, status: "no_go", from: "pack_ready" } });
    await appendEvent(db, { orgId: p.orgId, shipmentId: p.shipmentId, type: "shipment.no_go", actor: agent("examiner"), data: { ref: ship.ref, blockers, warnings } });
  }
  const ms = Math.round(performance.now() - t0);
  await appendEvent(db, { orgId: p.orgId, shipmentId: p.shipmentId, type: "check.completed", actor: agent("examiner"), data: { blockers, warnings, created: rec.created.length, resolved: rec.resolved.length, ms } });
  return { blockers, warnings, created: rec.created.length, resolved: rec.resolved.length, ms, result };
}
