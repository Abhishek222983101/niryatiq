import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { withTestDb } from "../helpers";
import { seedMasters, type SeededMasters } from "../../../tools/seed/masters";
import { seedHistory } from "../../../tools/seed/history";
import { facts, findings, shipments } from "@/lib/db/schema";
import { newId } from "@/lib/core/ids";
import { getFact, verifyFact } from "@/lib/core/facts";
import { buyerHistory, prefillFromHistory, usualValue, type HistorySample } from "@/lib/agents/archivist/history";
import { historyAnomalies, median, robustZ } from "@/lib/agents/archivist/anomaly";
import { assessShipment, CUSTOMS_RULE_IDS } from "@/lib/agents/customs/assess";
import type { Hs } from "@/lib/agents/customs/hs";

const ctx = withTestDb();
let m: SeededMasters;
beforeAll(async () => { m = await seedMasters(ctx.db); await seedHistory(ctx.db, m); }, 120_000);

let n = 900;
async function fresh(buyer: string | null, f: Record<string, unknown> = {}) {
  const id = newId("shipment");
  await ctx.db.insert(shipments).values({ id, orgId: m.orgId, ref: `SHP-${++n}`, title: "new", buyerPartyId: buyer ? m.party[buyer] : null, status: "draft", stage: "03" });
  for (const [key, value] of Object.entries(f)) await verifyFact(ctx.db, { orgId: m.orgId, shipmentId: id, key, value, authority: "CI", changedBy: "agent:test" });
  return id;
}
const sample = (o: Record<string, string>): HistorySample => ({ shipmentRef: "x", facts: new Map(Object.entries(o)) });

describe("robust statistics", () => {
  it("median and robust z", () => {
    expect(median([3, 1, 2])).toBe(2); expect(median([1, 2, 3, 4])).toBe(2.5);
    const s = [0.29, 0.29, 0.3, 0.28, 0.29, 0.295];
    expect(robustZ(0.29, s)!.z).toBeLessThan(1); expect(robustZ(0.55, s)!.z).toBeGreaterThan(3.5);
    expect(robustZ(0.5, [0.29, 0.29, 0.29])).toBeNull(); // too little history
    expect(robustZ(0.31, [0.29, 0.29, 0.29, 0.29, 0.29])!.z).toBeLessThan(3.5); // a perfectly steady history does not make a rounding difference an alarm (MAD floor 2 %)
  });
  it("usualValue: most common, a tie goes to the newest", () => {
    const s = [sample({ k: "A" }), sample({ k: "B" }), sample({ k: "B" }), sample({ k: "A" })];
    expect(usualValue(s, "k")).toEqual({ key: "k", value: "A", seen: 2, of: 4 }); // 2 vs 2: newest (A, first in the list)
    expect(usualValue([sample({}), sample({ j: "1" })], "k")).toBeNull();
  });
});

describe("history pre-fill (P9.3)", () => {
  it("a new shipment for Thames gets the buyer's usual terms as PROPOSED facts with authority HISTORY", async () => {
    const id = await fresh("thames");
    const r = await prefillFromHistory(ctx.db, { orgId: m.orgId, shipmentId: id });
    expect(r.basis.shipments).toHaveLength(6);
    const got = Object.fromEntries(r.proposed.map((p) => [p.key, p.value]));
    expect(got).toMatchObject({ "terms.incoterm": "FOB", "ship.port_loading": "INTUT", "ship.port_discharge": "GBFXT", "terms.payment": "LC" });
    for (const p of r.proposed) expect(await getFact(ctx.db, id, p.key)).toMatchObject({ status: "proposed", authority: "HISTORY", value: p.value });
    expect(got["totals.pcs_per_package"]).toBe("50"); // Thames 6109: 50 pieces per carton
  });
  it("is idempotent, and never overwrites a fact that already has a value (even a verified one)", async () => {
    const id = await fresh("thames", { "terms.incoterm": "CIF", "terms.payment": "TT" });
    const r = await prefillFromHistory(ctx.db, { orgId: m.orgId, shipmentId: id });
    expect(r.skipped).toEqual(["terms.incoterm", "terms.payment"]);
    expect(await getFact(ctx.db, id, "terms.incoterm")).toMatchObject({ value: "CIF", status: "verified", authority: "CI" });
    expect((await prefillFromHistory(ctx.db, { orgId: m.orgId, shipmentId: id })).proposed).toEqual([]);
  });
  it("nothing for an unknown buyer, a buyer with too little history, a history shipment, or another organisation", async () => {
    expect((await prefillFromHistory(ctx.db, { orgId: m.orgId, shipmentId: await fresh(null) })).proposed).toEqual([]);
    const maple = await fresh("brooklyn");
    const some = (await buyerHistory(ctx.db, { orgId: m.orgId, buyerPartyId: m.party.brooklyn })).length;
    const r = await prefillFromHistory(ctx.db, { orgId: m.orgId, shipmentId: maple });
    expect(r.proposed.length > 0).toBe(some >= 2);
    const [h] = await ctx.db.select().from(shipments).where(eq(shipments.ref, "SHP-002"));
    expect((await prefillFromHistory(ctx.db, { orgId: m.orgId, shipmentId: h.id })).proposed).toEqual([]);
    expect((await prefillFromHistory(ctx.db, { orgId: "org_other", shipmentId: await fresh("thames") })).proposed).toEqual([]);
  });
  it("only closed shipments count, newest first, at most 6", async () => {
    const h = await buyerHistory(ctx.db, { orgId: m.orgId, buyerPartyId: m.party.thames });
    expect(h).toHaveLength(6); expect(h[0].shipmentRef).toBe("SHP-" + String(Math.max(...h.map((x) => Number(x.shipmentRef.slice(4))))).padStart(3, "0"));
  });
});

const base = { "buyer.name": "Thames Street Apparel Ltd", "lines[0].hs_code": "61091000", "lines[0].unit_price": "3.43", "lines[0].qty": "5000", "totals.qty": "5000", "totals.net_kg": "1450", "totals.pcs_per_package": "50" };
describe("anomaly against the buyer's history", () => {
  it("a normal shipment raises nothing", async () => {
    const r = await historyAnomalies(ctx.db, { orgId: m.orgId, shipmentId: await fresh("thames", base) });
    expect(r.drafts).toEqual([]); expect(r.checked).toBeGreaterThanOrEqual(3);
  });
  it("net kg per piece far from the usual 0.29 -> WGT-004 info; so does an odd package size; both explain what is usual", async () => {
    const id = await fresh("thames", { ...base, "totals.net_kg": "2750", "totals.pcs_per_package": "400" });
    const { drafts } = await historyAnomalies(ctx.db, { orgId: m.orgId, shipmentId: id });
    const w = drafts.filter((d) => d.ruleId === "WGT-004");
    expect(w).toHaveLength(2); expect(w.every((d) => d.severity === "info")).toBe(true);
    expect(w[0].message).toBe("Net weight is 0.55 kg per piece. For HS 6109 this buyer's shipments usually have 0.29 kg.");
    expect(w[1].message).toContain("400 pieces per package"); expect(new Set(w.map((d) => d.docIds![0])).size).toBe(2);
  });
  it("a unit price far from the usual -> PRC-004 (history) with its own dedupe key so it never collides with the Comtrade finding", async () => {
    const { drafts } = await historyAnomalies(ctx.db, { orgId: m.orgId, shipmentId: await fresh("thames", { ...base, "lines[0].unit_price": "9.99" }) });
    expect(drafts).toHaveLength(1); expect(drafts[0]).toMatchObject({ ruleId: "PRC-004", severity: "info", factKeys: ["lines[0].unit_price"], docIds: ["history:6109:price"] });
    expect(drafts[0].message).toBe("Unit price 9.99 is far from the usual 3.383 for HS 6109 with this buyer.");
  });
  it("mixed-HS shipments are not judged on kg per piece (totals cannot be split by line); an HS the buyer never shipped is not judged at all", async () => {
    const mixed = await fresh("thames", { ...base, "lines[1].hs_code": "62034200", "lines[1].unit_price": "9", "totals.net_kg": "9000" });
    const a = await historyAnomalies(ctx.db, { orgId: m.orgId, shipmentId: mixed });
    expect(a.drafts.filter((d) => d.ruleId === "WGT-004")).toEqual([]);
    const odd = await fresh("thames", { ...base, "lines[0].hs_code": "73181500" });
    expect((await historyAnomalies(ctx.db, { orgId: m.orgId, shipmentId: odd })).drafts).toEqual([]);
  });
  it("no buyer, too little history, a history shipment: nothing", async () => {
    expect(await historyAnomalies(ctx.db, { orgId: m.orgId, shipmentId: await fresh(null, base) })).toEqual({ drafts: [], checked: 0 });
    const [h] = await ctx.db.select().from(shipments).where(eq(shipments.ref, "SHP-002"));
    expect(await historyAnomalies(ctx.db, { orgId: m.orgId, shipmentId: h.id })).toEqual({ drafts: [], checked: 0 });
  });
});

describe("customs.assess uses both", () => {
  const model: Hs = { model: "niryat-hs-v1", version: "t", fallback: false, abstain: false, tau: 0.4, hs6: [{ code: "610910", p: 0.8 }], hs4: [], india8: [{ code: "61091000", desc: "t", score: 1 }], neighbours: [], latencyMs: null };
  it("proposes the usual terms, writes WGT-004 / PRC-004 through the same reconcile as the Comtrade rule, and resolves them when the numbers are fixed", async () => {
    const id = await fresh("thames", { ...base, "totals.net_kg": "2750", "lines[0].description": "Men's cotton T-shirt", "totals.currency": "USD" });
    const a = await assessShipment(ctx.db, { orgId: m.orgId, shipmentId: id }, { suggest: async () => model, bands: null });
    expect(a.proposedFacts).toBeGreaterThanOrEqual(4);
    const open = async () => (await ctx.db.select().from(findings).where(and(eq(findings.shipmentId, id), eq(findings.status, "open")))).map((f) => f.ruleId).sort();
    expect(await open()).toEqual(["WGT-004"]);
    await verifyFact(ctx.db, { orgId: m.orgId, shipmentId: id, key: "totals.net_kg", value: "1450", authority: "CI", changedBy: "agent:test" });
    await assessShipment(ctx.db, { orgId: m.orgId, shipmentId: id }, { suggest: async () => model, bands: null });
    expect(await open()).toEqual([]);
    expect(CUSTOMS_RULE_IDS).toContain("WGT-004");
    void facts;
  });
});
