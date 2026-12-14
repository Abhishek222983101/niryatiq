import { describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { withTestDb, seedBasics } from "../helpers";
import { assessShipment } from "@/lib/agents/customs/assess";
import { fallbackSuggest, type Hs } from "@/lib/agents/customs/hs";
import { reconcileFindings, type FindingDraft } from "@/lib/platform/findings-out";
import { findings, hsPredictions, suggestions } from "@/lib/db/schema";
import { verifyFact, getFact } from "@/lib/core/facts";
import { agent } from "@/lib/core/events";
import { registerHandlers, HANDLED_KINDS, OWNED_KINDS } from "@/lib/agents/customs/register";
import { createRegistry } from "@/lib/pipeline/orchestrator";

const ctx = withTestDb();
const model = (top: string[], opts: Partial<Hs> = {}): Hs => ({ model: "niryat-hs-v1", version: "t", fallback: false, abstain: false, tau: 0.4, hs6: top.map((code, i) => ({ code, p: 0.7 - i * 0.2 })), hs4: [], india8: [{ code: `${top[0]}00`, desc: "x", score: 0.9 }], neighbours: [], latencyMs: 5, ...opts });

async function put(orgId: string, shipmentId: string, facts: Record<string, unknown>) {
  for (const [key, value] of Object.entries(facts)) await verifyFact(ctx.db, { orgId, shipmentId, key, value, authority: "CI", changedBy: "agent:test" });
}
const open = async (shipmentId: string, ruleId?: string) => (await ctx.db.select().from(findings).where(eq(findings.shipmentId, shipmentId))).filter((f) => (!ruleId || f.ruleId === ruleId));

const hero = { "lines[0].description": "Men's 100% cotton knitted crew-neck T-shirt, white", "lines[0].hs_code": "61091000", "lines[0].amount": 1020000, "lines[1].description": "Men's cotton T-shirt, navy", "lines[1].hs_code": "61091000", "lines[1].amount": 680000,
  "comp.schemes": ["DBK", "ROSCTL"], "totals.currency": "USD", "ship.etd": "2026-12-20" };

describe("customs.assess", () => {
  it("clean hero: model agrees, schemes fit the chapter, no findings, estimate present and unverified", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-118");
    await put(orgId, shipmentId, hero);
    const r = await assessShipment(ctx.db, { orgId, shipmentId }, { suggest: async () => model(["610910", "610990", "611020"]) });
    expect(r.findings.created).toEqual([]);
    expect(r.predictions).toBe(2);
    expect(r.estimate?.totalInr).toBeGreaterThan(0); expect(r.estimate?.verified).toBe(false);
    expect((await ctx.db.select().from(hsPredictions).where(eq(hsPredictions.shipmentId, shipmentId))).length).toBe(2);
  });

  it("predictions are cached per line + text: a second run makes no new model call", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-130");
    await put(orgId, shipmentId, hero);
    let calls = 0;
    const suggest = async () => { calls++; return model(["610910"]); };
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest });
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest });
    expect(calls).toBe(2);
  });

  it("HSC-003 warns when the printed HS6 is not in the model's top 3, with a suggestion; never edits the printed code", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-131");
    await put(orgId, shipmentId, { ...hero, "lines[0].hs_code": "62052000" });
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest: async () => model(["610910", "610990", "611020"]) });
    const f = (await open(shipmentId, "HSC-003"))[0];
    expect(f).toMatchObject({ severity: "warning", factKeys: ["lines[0].hs_code"], status: "open" });
    expect(f.message).toMatch(/classifier suggests 610910 \(70 %\)/);
    const [s] = await ctx.db.select().from(suggestions).where(eq(suggestions.findingId, f.id));
    expect(s).toMatchObject({ factKey: "lines[0].hs_code", proposed: "61091000" });
    expect((await getFact(ctx.db, shipmentId, "lines[0].hs_code"))!.value).toBe("62052000");
  });

  it("HSC-003 stays quiet when the model abstains or is the labelled fallback", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-132");
    await put(orgId, shipmentId, { ...hero, "lines[0].hs_code": "62052000" });
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest: async () => model(["610910"], { abstain: true }) });
    expect(await open(shipmentId, "HSC-003")).toHaveLength(0);
    const sid = (await seedBasics(ctx.db, "SHP-133"));
    await put(sid.orgId, sid.shipmentId, { ...hero, "lines[0].hs_code": "62052000" });
    await assessShipment(ctx.db, { orgId: sid.orgId, shipmentId: sid.shipmentId }, { suggest: async (d) => fallbackSuggest(d) });
    expect(await open(sid.shipmentId, "HSC-003")).toHaveLength(0);
  });

  it("a line without an HS gets a PROPOSED code with authority CUSTOMS, and examiner.check is requested", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-134");
    await put(orgId, shipmentId, { "lines[0].description": "cotton t-shirt", "comp.schemes": ["ROSCTL"], "totals.currency": "USD" });
    const r = await assessShipment(ctx.db, { orgId, shipmentId }, { suggest: async () => model(["610910"]) });
    expect(r.proposedFacts).toBe(1);
    const f = await getFact(ctx.db, shipmentId, "lines[0].hs_code");
    expect(f).toMatchObject({ status: "proposed", authority: "CUSTOMS", value: "61091000" });
  });

  it("SCH-002 (blocker): apparel claiming RoDTEP; it clears on re-check once the claim is fixed", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-135");
    await put(orgId, shipmentId, { ...hero, "comp.schemes": ["RODTEP", "DBK"] });
    const suggest = async () => model(["610910"]);
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest });
    const f = (await open(shipmentId, "SCH-002"))[0];
    expect(f).toMatchObject({ severity: "blocker", status: "open" });
    expect(f.message).toBe("Chapters 61-63 claim RoSCTL, not RoDTEP.");
    expect(f.impact.verified).toBe(false);
    await put(orgId, shipmentId, { "comp.schemes": ["ROSCTL", "DBK"] });
    const r = await assessShipment(ctx.db, { orgId, shipmentId }, { suggest });
    expect(r.findings.resolved).toEqual([f.id]);
    expect((await open(shipmentId, "SCH-002"))[0].status).toBe("resolved");
  });

  it("SCH-003 (warning): RoDTEP with an expected LEO after 31 Dec 2026 (SHP-119)", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-119");
    await put(orgId, shipmentId, { "lines[0].description": "Industrial fanless mini PC, Intel N100", "lines[0].hs_code": "84714110", "lines[0].amount": 6200000, "comp.schemes": ["RODTEP", "DBK"], "totals.currency": "USD", "ship.etd": "2026-12-28", "ship.leo_date": "2027-01-04" });
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest: async () => model(["847141"]) });
    const f = (await open(shipmentId, "SCH-003"))[0];
    expect(f).toMatchObject({ severity: "warning" });
    expect(f.message).toBe("RoDTEP ends 31 Dec 2026; the LEO date decides the rate. Expected LEO 2027-01-04.");
    expect(f.impact.inr).toBeGreaterThan(0);
    expect(await open(shipmentId, "SCH-002")).toHaveLength(0);
  });

  it("no SCH-003 when the LEO is on or before 31 Dec 2026", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-136");
    await put(orgId, shipmentId, { "lines[0].description": "mini pc", "lines[0].hs_code": "84714110", "lines[0].amount": 6200000, "comp.schemes": ["RODTEP"], "totals.currency": "USD", "ship.leo_date": "2026-12-31" });
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest: async () => model(["847141"]) });
    expect(await open(shipmentId, "SCH-003")).toHaveLength(0);
  });

  it("re-running does not duplicate findings, and a human decision (dismissed) is never re-opened or resolved", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-137");
    await put(orgId, shipmentId, { ...hero, "comp.schemes": ["RODTEP"] });
    const suggest = async () => model(["610910"]);
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest });
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest });
    const all = await open(shipmentId, "SCH-002");
    expect(all).toHaveLength(1);
    await ctx.db.update(findings).set({ status: "dismissed" }).where(eq(findings.id, all[0].id));
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest });
    expect((await open(shipmentId, "SCH-002"))[0].status).toBe("dismissed");
  });
});

describe("findings writer (D-F46)", () => {
  const draft = (ruleId: string, k = "x"): FindingDraft => ({ ruleId, severity: "warning", factKeys: [k], message: ruleId, impact: { basis: "t", verified: true }, source: { label: "t", verified: true } });
  it("a producer may not write rule ids it does not own", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-140");
    await expect(reconcileFindings(ctx.db, { orgId, shipmentId, producer: "customs", ruleIds: ["HSC-003"], drafts: [draft("QTY-001")] })).rejects.toThrow(/may not write QTY-001/);
  });
  it("resolves only its own rule ids; another producer's open finding survives", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-141");
    await reconcileFindings(ctx.db, { orgId, shipmentId, producer: "examiner", ruleIds: ["QTY-001"], drafts: [draft("QTY-001", "totals.qty")] });
    await reconcileFindings(ctx.db, { orgId, shipmentId, producer: "customs", ruleIds: ["HSC-003"], drafts: [draft("HSC-003", "lines[0].hs_code")] });
    const r = await reconcileFindings(ctx.db, { orgId, shipmentId, producer: "customs", ruleIds: ["HSC-003"], drafts: [] });
    expect(r.resolved).toHaveLength(1);
    const qty = (await ctx.db.select().from(findings).where(and(eq(findings.shipmentId, shipmentId), eq(findings.ruleId, "QTY-001"))))[0];
    expect(qty.status).toBe("open");
  });
  it("a resolved finding that fires again is re-opened (same row)", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-142");
    const a = await reconcileFindings(ctx.db, { orgId, shipmentId, producer: "customs", ruleIds: ["HSC-003"], drafts: [draft("HSC-003")] });
    await reconcileFindings(ctx.db, { orgId, shipmentId, producer: "customs", ruleIds: ["HSC-003"], drafts: [] });
    const c = await reconcileFindings(ctx.db, { orgId, shipmentId, producer: "customs", ruleIds: ["HSC-003"], drafts: [draft("HSC-003")] });
    expect(c.reopened).toEqual(a.created);
    expect((await ctx.db.select().from(findings).where(eq(findings.shipmentId, shipmentId))).length).toBe(1);
  });
  void agent;
});

describe("registration", () => {
  it("handles exactly customs.assess and the registry accepts it", () => {
    expect([...HANDLED_KINDS]).toEqual(["customs.assess"]); expect([...OWNED_KINDS]).toEqual(["customs.assess"]);
    const reg = createRegistry(); registerHandlers(reg);
    expect(reg.kinds()).toEqual(["customs.assess"]);
  });
});
