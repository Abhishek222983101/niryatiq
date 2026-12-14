import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { withTestDb, seedBasics } from "../helpers";
import { checkUnitValue, loadBands, resetBandsCache, type BandsFile } from "@/lib/agents/customs/price";
import { assessShipment } from "@/lib/agents/customs/assess";
import type { Hs } from "@/lib/agents/customs/hs";
import { findings } from "@/lib/db/schema";
import { verifyFact } from "@/lib/core/facts";

const ctx = withTestDb();
resetBandsCache();
const real = loadBands(); // data/comtrade/bands.json written by ml/scripts/07_price.py (P5.7)
const model = (code: string): Hs => ({ model: "niryat-hs-v1", version: "t", fallback: false, abstain: false, tau: 0.4, hs6: [{ code, p: 0.8 }], hs4: [], india8: [], neighbours: [], latencyMs: 1 });
const put = async (orgId: string, shipmentId: string, f: Record<string, unknown>) => { for (const [key, value] of Object.entries(f)) await verifyFact(ctx.db, { orgId, shipmentId, key, value, authority: "CI", changedBy: "agent:test" }); };

describe("bands file (P5.7)", () => {
  it("exists with the three demo HS6 codes, each with a basis and an ordered P5 < P50 < P95", () => {
    expect(real, "data/comtrade/bands.json missing: run ml/scripts/07_price.py").not.toBeNull();
    for (const hs of ["610910", "847141", "731815"]) {
      const b = real!.bands[hs];
      expect(b, hs).toBeDefined(); expect(["kg", "unit"]).toContain(b.basis); expect(b.p5).toBeLessThan(b.p50); expect(b.p50).toBeLessThan(b.p95); expect(b.n).toBeGreaterThanOrEqual(10);
    }
  });
});

describe("checkUnitValue", () => {
  it("the hero's USD 3.40 a piece is ordinary for 610910; USD 0.05 and USD 90 are not", () => {
    expect(checkUnitValue("610910", 3.4, "unit", real)).toBeNull();
    expect(checkUnitValue("610910", 0.05, "unit", real)).toMatchObject({ outside: "below" });
    expect(checkUnitValue("610910", 90, "unit", real)).toMatchObject({ outside: "above" });
  });
  it("a value measured on the wrong basis is not compared (no apples to oranges)", () => {
    expect(checkUnitValue("610910", 0.05, "kg", real)).toBeNull();
  });
  it("no band, no file, or a non-positive value: rule off", () => {
    expect(checkUnitValue("999999", 5, "unit", real)).toBeNull();
    expect(checkUnitValue("610910", 5, "unit", null)).toBeNull();
    expect(checkUnitValue("610910", 0, "unit", real)).toBeNull();
  });
});

describe("PRC-004 in customs.assess", () => {
  const base = { "lines[0].description": "Men's cotton T-shirt", "lines[0].hs_code": "61091000", "lines[0].qty": "5000", "lines[0].uqc": "PCS", "lines[0].amount": 1700000, "comp.schemes": ["ROSCTL"], "totals.currency": "USD" };
  it("hero: ordinary price, no finding", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-301");
    await put(orgId, shipmentId, { ...base, "lines[0].unit_price": "3.4" });
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest: async () => model("610910"), bands: real });
    expect((await ctx.db.select().from(findings).where(eq(findings.shipmentId, shipmentId))).filter((f) => f.ruleId === "PRC-004")).toHaveLength(0);
  });
  it("USD 0.05 a piece: one info finding, plain wording, never 'fraud', and it clears when the price is corrected", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-302");
    await put(orgId, shipmentId, { ...base, "lines[0].unit_price": "0.05" });
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest: async () => model("610910"), bands: real });
    const f = (await ctx.db.select().from(findings).where(eq(findings.shipmentId, shipmentId))).filter((x) => x.ruleId === "PRC-004");
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ severity: "info", factKeys: ["lines[0].unit_price"] });
    expect(f[0].message).toMatch(/^\$0\.05 per piece is outside the usual range for HS 610910 \(P5-P95 \$[\d.]+-\$[\d.]+ per piece, India's exports\)\.$/);
    expect(f[0].impact.basis).toMatch(/Not an accusation/); expect(JSON.stringify(f[0])).not.toMatch(/fraud/i);
    await put(orgId, shipmentId, { "lines[0].unit_price": "3.4" });
    const r = await assessShipment(ctx.db, { orgId, shipmentId }, { suggest: async () => model("610910"), bands: real });
    expect(r.findings.resolved).toHaveLength(1);
  });
  it("per-kg band (bolts): uses total value over net kg once", async () => {
    const synthetic: BandsFile = { bands: { "731815": { basis: "kg", p5: 1.4, p50: 2.8, p95: 11.6, logMedian: Math.log(2.8), logScaledMad: 0.5, n: 400 } } };
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-303");
    await put(orgId, shipmentId, { "lines[0].description": "Hex bolts", "lines[0].hs_code": "73181500", "lines[0].amount": 204000, "lines[0].qty": "24000", "lines[0].uqc": "PCS", "lines[0].unit_price": "0.085", "totals.amount": 204000, "totals.net_kg": "10", "comp.schemes": ["RODTEP"], "totals.currency": "USD" });
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest: async () => model("731815"), bands: synthetic });
    const f = (await ctx.db.select().from(findings).where(eq(findings.shipmentId, shipmentId))).filter((x) => x.ruleId === "PRC-004");
    expect(f).toHaveLength(1); expect(f[0].message).toMatch(/\$204 per kg is outside/); expect(f[0].factKeys).toEqual(["totals.amount", "totals.net_kg"]);
  });
  it("no bands file: the rule is simply off", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-304");
    await put(orgId, shipmentId, { ...base, "lines[0].unit_price": "0.05" });
    await assessShipment(ctx.db, { orgId, shipmentId }, { suggest: async () => model("610910"), bands: null });
    expect((await ctx.db.select().from(findings).where(eq(findings.shipmentId, shipmentId))).filter((f) => f.ruleId === "PRC-004")).toHaveLength(0);
  });
});
