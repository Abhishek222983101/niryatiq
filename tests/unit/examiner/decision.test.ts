/** P4.5: check job + decision endpoint logic on PGlite, with the hero shipment read by the real Reader (fixture mode). */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { documents, findings, observations, verdicts } from "@/lib/db/schema";
import { storeDocText } from "@/lib/agents/reader/store";
import { parseBytes } from "@/lib/agents/reader/parse";
import { closeOcr } from "@/lib/agents/reader/scan";
import { runCheck } from "@/lib/agents/examiner/check";
import { decideFinding } from "@/lib/agents/examiner/decision";
import { registerHandlers } from "@/lib/agents/examiner/register";
import { reconcileFindings } from "@/lib/platform/findings-out";
import { authorize } from "@/lib/platform/route";
import { endpoint } from "@/lib/platform/endpoints";
import { computeReadiness } from "@/lib/db/repo/shipments";
import { getFact } from "@/lib/core/facts";
import { enqueue, pendingJobCount, VERDICT_JOB_KINDS } from "@/lib/core/jobs";
import { newId } from "@/lib/core/ids";
import { createRegistry, runJobs } from "@/lib/pipeline/orchestrator";
import { buildRegistry } from "@/lib/pipeline/registry";
import { seedMasters } from "../../../tools/seed/masters";
import { snapshotFor } from "../../../evals/snapshot";
import { withTestDb } from "../helpers";

const ctx = withTestDb();
let m: Awaited<ReturnType<typeof seedMasters>>, shipmentId: string;
const user = "user_test";
afterAll(async () => { await closeOcr(); });

beforeAll(async () => {
  m = await seedMasters(ctx.db); shipmentId = m.shipment["SHP-118"];
  const { snap: full } = await snapshotFor("SHP-118");
  // the journey: the CHA checklist comes back only after the handoff (demo.load leaves it out too)
  const snap = { ...full, docs: full.docs.filter((d) => d.docType !== "CHK"), obs: full.obs.filter((o) => full.docs.find((d) => d.id === o.documentId)?.docType !== "CHK") };
  const idOf = new Map<string, string>();
  for (const d of snap.docs) {
    const id = newId("document"); idOf.set(d.id, id);
    await ctx.db.insert(documents).values({ id, orgId: m.orgId, shipmentId, channel: "email", docType: d.docType, docTypeConfidence: 0.95, status: "read", fileName: d.fileName, mime: "application/octet-stream", bytes: 1, sha256: id.padEnd(64, "0").slice(0, 64) });
    if (d.docType === "PL") await storeDocText(ctx.db, id, (await parseBytes(readFileSync("data/fixtures/shipments/SHP-118/03-pl.xlsx"), "03-pl.xlsx")).text);
  }
  for (let i = 0; i < snap.obs.length; i += 200) await ctx.db.insert(observations).values(snap.obs.slice(i, i + 200).map((o) => ({ id: newId("observation"), orgId: m.orgId, shipmentId, documentId: idOf.get(o.documentId)!, factKey: o.factKey, lineNo: o.lineNo, raw: o.raw, value: o.value, confidence: o.confidence, grounded: o.grounded, evidence: [], readers: ["text"] })));
}, 180_000);

const open = async (sev?: string) => (await ctx.db.select().from(findings).where(and(eq(findings.shipmentId, shipmentId), eq(findings.status, "open")))).filter((f) => !sev || f.severity === sev);

describe("the check job", () => {
  it("writes verdicts, line groups, proposed facts and the five hero blockers; readiness is No-Go", async () => {
    const r = await runCheck(ctx.db, { orgId: m.orgId, shipmentId });
    expect(r.blockers).toBeGreaterThanOrEqual(5);
    const examiner = (await open("blocker")).filter((f) => !f.ruleId.startsWith("DLN-")).map((f) => f.ruleId).sort();
    expect(examiner).toEqual(["DOC-002", "HSC-001", "PRC-001", "QTY-001", "WGT-002"]); // a real-clock DLN-001 may join (SI cut-off < 6 h)
    // the customs desk is queued right after the check and can still add a blocker: readiness says "checking" until it ran
    expect((await computeReadiness(ctx.db, { id: shipmentId, status: "no_go" })).verdict).toBe("checking");
    for (let i = 0; i < 20 && (await pendingJobCount(ctx.db, { shipmentId, verdictOnly: true })) > 0; i++) { // as the kicker does: run what can change the verdict
      const ran = (await runJobs(ctx.db, buildRegistry(), { budgetMs: 60_000, kinds: VERDICT_JOB_KINDS })).ran;
      if (!ran) await new Promise((res) => setTimeout(res, 600));
    }
    expect((await computeReadiness(ctx.db, { id: shipmentId, status: "no_go" })).verdict).toBe("no_go");
    expect((await ctx.db.select().from(verdicts).where(eq(verdicts.shipmentId, shipmentId))).length).toBeGreaterThan(40);
    expect(await getFact(ctx.db, shipmentId, "exporter.gstin")).toMatchObject({ status: "verified", authority: "MASTER" });
    expect(await getFact(ctx.db, shipmentId, "totals.gross_kg")).toMatchObject({ status: "proposed", value: "1840" });
    const qty = (await open()).find((f) => f.ruleId === "QTY-001")!; expect(qty.related.map((x) => x.ruleId).sort()).toEqual(["QTY-002", "QTY-003"]);
  }, 60_000);
  it("is idempotent: a second run changes nothing (no duplicate findings)", async () => {
    const before = (await ctx.db.select().from(findings).where(eq(findings.shipmentId, shipmentId))).length;
    const r = await runCheck(ctx.db, { orgId: m.orgId, shipmentId });
    expect(r.created).toBe(0); expect((await ctx.db.select().from(findings).where(eq(findings.shipmentId, shipmentId))).length).toBe(before);
  });
  it("leaves other producers' findings alone", async () => {
    // a customs-desk finding (another producer): the Examiner's reconcile must never close it
    await reconcileFindings(ctx.db, { orgId: m.orgId, shipmentId, producer: "customs", ruleIds: ["PRC-004"], drafts: [{ ruleId: "PRC-004", severity: "info", factKeys: ["lines[0].unit_price"], message: "Unusual unit value (test).", impact: { basis: "x", verified: false }, source: { label: "-", verified: false } }] });
    await runCheck(ctx.db, { orgId: m.orgId, shipmentId });
    expect((await open()).map((f) => f.ruleId)).toContain("PRC-004");
    await ctx.db.update(findings).set({ status: "dismissed" }).where(and(eq(findings.shipmentId, shipmentId), eq(findings.ruleId, "PRC-004")));
  });
  it("the job handler runs through the queue", async () => {
    const reg = createRegistry(); registerHandlers(reg);
    await enqueue(ctx.db, { kind: "examiner.check", payload: { orgId: m.orgId, shipmentId } });
    const r = await runJobs(ctx.db, reg, { budgetMs: 30_000, kinds: ["examiner.check"] }); expect(r).toMatchObject({ ran: 1, done: 1, dead: 0 });
  });
});

describe("decisions", () => {
  const find = async (rule: string) => (await open()).find((f) => f.ruleId === rule)!;
  it("accept WGT-002: fact verified v2, finding accepted, blockers 5 → 4, answer carries the new readiness", async () => {
    const f = await find("WGT-002");
    const res = await decideFinding(ctx.db, { orgId: m.orgId, findingId: f.id, actorId: user, decision: "accept" });
    expect(res.finding.status).toBe("accepted"); expect(res.changedFacts).toEqual([{ key: "totals.gross_kg", from: "1840", to: "1840", version: 2 }]);
    expect(res.readiness.blockers.filter((b) => !b.ruleId.startsWith("DLN-"))).toHaveLength(4);
    expect(await getFact(ctx.db, shipmentId, "totals.gross_kg")).toMatchObject({ status: "verified", version: 2, verifiedBy: user });
  });
  it("the same finding cannot be decided twice, and a re-check does not reopen it", async () => {
    const [done] = await ctx.db.select().from(findings).where(and(eq(findings.shipmentId, shipmentId), eq(findings.ruleId, "WGT-002")));
    await expect(decideFinding(ctx.db, { orgId: m.orgId, findingId: done.id, actorId: user, decision: "accept" })).rejects.toMatchObject({ code: "E_ACTION_USED" });
    await runCheck(ctx.db, { orgId: m.orgId, shipmentId });
    expect((await open("blocker")).map((x) => x.ruleId)).not.toContain("WGT-002");
  });
  it("override and dismiss need a reason; override with a value writes it", async () => {
    const f = await find("PRC-001");
    await expect(decideFinding(ctx.db, { orgId: m.orgId, findingId: f.id, actorId: user, decision: "override" })).rejects.toMatchObject({ code: "E_VALIDATION" });
    await expect(decideFinding(ctx.db, { orgId: m.orgId, findingId: f.id, actorId: user, decision: "dismiss", reason: " " })).rejects.toMatchObject({ code: "E_VALIDATION" });
    const res = await decideFinding(ctx.db, { orgId: m.orgId, findingId: f.id, actorId: user, decision: "override", value: "3.2", reason: "The buyer agreed 3.20 on the phone" });
    expect(res.finding.status).toBe("overridden"); expect(await getFact(ctx.db, shipmentId, "lines[1].unit_price")).toMatchObject({ value: "3.2", status: "verified", authority: "USER" });
    const left = (await open("blocker")).map((x) => x.ruleId);
    expect(left).not.toContain("PRC-001"); // no new blocker opens against the owner's decision …
    expect(left).toContain("PRC-002"); // … but the check does see the consequence: the GST invoice still prices line 2 at 3.40 (6,800)
  });
  it("accept the rest and dismiss the price consequence: the shipment ends Go with the verified facts", async () => {
    // the owner's price override (3.20) makes the GST invoice's line amount disagree; that is a human decision too
    await decideFinding(ctx.db, { orgId: m.orgId, findingId: (await find("PRC-002")).id, actorId: user, decision: "dismiss", reason: "The GST invoice is regenerated from the verified price" });
    for (const rule of ["QTY-001", "HSC-001", "DOC-002"]) {
      const f = await find(rule);
      await decideFinding(ctx.db, { orgId: m.orgId, findingId: f.id, actorId: user, decision: "accept" });
    }
    await runCheck(ctx.db, { orgId: m.orgId, shipmentId }); // timing is measured by `pnpm eval:latency` (alone), not here
    expect((await open("blocker")).filter((f) => !f.ruleId.startsWith("DLN-")).map((f) => `${f.ruleId} ${f.message}`)).toEqual([]);
    expect(await getFact(ctx.db, shipmentId, "totals.qty")).toMatchObject({ status: "verified", value: "5000" });
    expect(await getFact(ctx.db, shipmentId, "lines[0].hs_code")).toMatchObject({ status: "verified", value: "61091000" });
  }, 120_000);
  it("reopen (undo) puts every fact the decision wrote back to its previous version, the blocker returns, accepting again works", async () => {
    const [qty] = await ctx.db.select().from(findings).where(and(eq(findings.shipmentId, shipmentId), eq(findings.ruleId, "QTY-001")));
    expect(qty.status).toBe("accepted");
    const before = await getFact(ctx.db, shipmentId, "totals.qty");
    const r = await decideFinding(ctx.db, { orgId: m.orgId, findingId: qty.id, actorId: user, decision: "reopen" });
    expect(r.finding.status).toBe("open");
    expect(r.readiness.blockers.map((b) => b.ruleId)).toContain("QTY-001");
    const after = await getFact(ctx.db, shipmentId, "totals.qty");
    expect(after).toMatchObject({ status: "proposed", version: before!.version + 1 });
    await expect(decideFinding(ctx.db, { orgId: m.orgId, findingId: qty.id, actorId: user, decision: "reopen" })).rejects.toMatchObject({ code: "E_VALIDATION" });
    const again = await decideFinding(ctx.db, { orgId: m.orgId, findingId: qty.id, actorId: user, decision: "accept" });
    expect(again.finding.status).toBe("accepted"); expect(await getFact(ctx.db, shipmentId, "totals.qty")).toMatchObject({ status: "verified", value: "5000" });
  });
  it("reopen refuses a finding a re-check cleared (nobody decided it)", async () => {
    const [x] = await ctx.db.insert(findings).values({ id: newId("finding"), orgId: m.orgId, shipmentId, ruleId: "PTY-003", severity: "warning", status: "resolved", factKeys: ["supplier.gstin"], message: "x", impact: { basis: "none", verified: true }, source: { label: "-", verified: false }, dedupeKey: "PTY-003:reopen-test" }).returning();
    await expect(decideFinding(ctx.db, { orgId: m.orgId, findingId: x.id, actorId: user, decision: "reopen" })).rejects.toMatchObject({ code: "E_VALIDATION" });
  });
  it("dismiss a false alarm with a reason", async () => {
    const rows = await ctx.db.insert(findings).values({ id: newId("finding"), orgId: m.orgId, shipmentId, ruleId: "PTY-003", severity: "warning", status: "open", factKeys: ["supplier.gstin"], message: "x", impact: { basis: "none", verified: true }, source: { label: "-", verified: false }, dedupeKey: "PTY-003:test" }).returning();
    const res = await decideFinding(ctx.db, { orgId: m.orgId, findingId: rows[0].id, actorId: user, decision: "dismiss", reason: "Not a merchant export" });
    expect(res.finding.status).toBe("dismissed");
  });
});

describe("who may decide", () => {
  it("needs the findings:write scope: a viewer is refused, a publishable key with the scope is allowed", () => {
    const def = endpoint("findings.decide");
    const p = (scopes: string[]) => ({ kind: "publishable" as const, orgId: "o", role: "viewer" as const, scopes });
    expect(() => authorize(def, p(["shipments:read"]))).toThrow(/permission/);
    expect(() => authorize(def, p(["shipments:read", "findings:write"]))).not.toThrow();
  });
  it("cannot decide another organisation's finding", async () => {
    const [f] = await ctx.db.select().from(findings).where(eq(findings.shipmentId, shipmentId)).limit(1);
    await expect(decideFinding(ctx.db, { orgId: "org_other", findingId: f.id, actorId: user, decision: "dismiss", reason: "nope" })).rejects.toMatchObject({ code: "E_NOT_FOUND" });
  });
});
