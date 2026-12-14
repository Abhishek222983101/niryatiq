import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { auditEvents, shipments } from "@/lib/db/schema";
import { getFacts, getFact, proposeFact, verifyFact, putFact, restoreFact, factVersionList, computeFactsHash, refreshFactsHash, lockVerifiedFacts } from "@/lib/core/facts";
import { NqError } from "@/lib/core/errors";
import { seedBasics, withTestDb } from "../helpers";

const ctx = withTestDb();
const setup = async (ref: string) => { const b = await seedBasics(ctx.db, ref); return { ...b, base: { orgId: b.orgId, shipmentId: b.shipmentId } }; };

describe("facts", () => {
  it("a proposal creates version 1 with a version row and an audit event", async () => {
    const { base, shipmentId } = await setup("SHP-701");
    const r = await proposeFact(ctx.db, { ...base, key: "totals.gross_kg", value: "1480", authority: "CI", changedBy: "agent:reader" });
    expect(r.changed).toBe(true); expect(r.fact).toMatchObject({ version: 1, status: "proposed", value: "1480", verifiedBy: null });
    expect(await factVersionList(ctx.db, shipmentId, "totals.gross_kg")).toHaveLength(1);
    expect((await ctx.db.select().from(auditEvents).where(eq(auditEvents.shipmentId, shipmentId))).map((e) => e.type)).toContain("fact.proposed");
  });
  it("verifying bumps the version; the same value again is a no-op", async () => {
    const { base, userId } = await setup("SHP-702");
    await proposeFact(ctx.db, { ...base, key: "totals.qty", value: "4800", authority: "PL", changedBy: "agent:reader" });
    const v = await verifyFact(ctx.db, { ...base, key: "totals.qty", value: "5000", authority: "PL", changedBy: userId });
    expect(v.fact).toMatchObject({ version: 2, status: "verified", value: "5000", verifiedBy: userId });
    const again = await verifyFact(ctx.db, { ...base, key: "totals.qty", value: "5000", authority: "PL", changedBy: userId });
    expect(again.changed).toBe(false); expect(again.fact.version).toBe(2);
  });
  it("a later proposal never overwrites a verified value", async () => {
    const { base, userId } = await setup("SHP-703");
    await verifyFact(ctx.db, { ...base, key: "totals.gross_kg", value: "1840", authority: "PL", changedBy: userId });
    const r = await proposeFact(ctx.db, { ...base, key: "totals.gross_kg", value: "1480", authority: "CI", changedBy: "agent:reader" });
    expect(r.changed).toBe(false); expect(r.fact.value).toBe("1840");
  });
  it("rejects unknown fact keys", async () => {
    const { base } = await setup("SHP-704");
    await expect(proposeFact(ctx.db, { ...base, key: "totals.nonsense", value: 1, authority: "CI", changedBy: "agent:reader" })).rejects.toBeInstanceOf(NqError);
  });
  it("history keeps every version, newest first, and restore writes a NEW version", async () => {
    const { base, shipmentId, userId, orgId } = await setup("SHP-705");
    await proposeFact(ctx.db, { ...base, key: "lines[1].unit_price", value: "3.2", authority: "CI", changedBy: "agent:reader" });
    await verifyFact(ctx.db, { ...base, key: "lines[1].unit_price", value: "3.4", authority: "LC", changedBy: userId });
    const restored = await restoreFact(ctx.db, { orgId, shipmentId, key: "lines[1].unit_price", version: 1, changedBy: userId });
    expect(restored).toMatchObject({ version: 3, value: "3.2", status: "verified" });
    expect((await factVersionList(ctx.db, shipmentId, "lines[1].unit_price")).map((v) => [v.version, v.value])).toEqual([[3, "3.2"], [2, "3.4"], [1, "3.2"]]);
    expect((await ctx.db.select().from(auditEvents).where(eq(auditEvents.shipmentId, shipmentId))).map((e) => e.type)).toContain("fact.restored");
    await expect(restoreFact(ctx.db, { orgId, shipmentId, key: "lines[1].unit_price", version: 9, changedBy: userId })).rejects.toMatchObject({ code: "E_NOT_FOUND" });
  });
  it("locked facts refuse changes unless forced", async () => {
    const { base, shipmentId, userId, orgId } = await setup("SHP-706");
    await verifyFact(ctx.db, { ...base, key: "totals.qty", value: "5000", authority: "PL", changedBy: userId });
    expect(await lockVerifiedFacts(ctx.db, { orgId, shipmentId, changedBy: userId })).toBe(1);
    expect((await getFact(ctx.db, shipmentId, "totals.qty"))!.status).toBe("locked");
    await expect(verifyFact(ctx.db, { ...base, key: "totals.qty", value: "4800", authority: "PL", changedBy: userId })).rejects.toMatchObject({ code: "E_FORBIDDEN" });
    const f = await putFact(ctx.db, { ...base, key: "totals.qty", value: "4800", status: "verified", authority: "PL", changedBy: userId, force: true });
    expect(f.fact.status).toBe("verified");
  });
  it("two writers on the same key end with consistent versions", async () => {
    const { base, userId } = await setup("SHP-707");
    await Promise.all(["a", "b", "c", "d"].map((v) => verifyFact(ctx.db, { ...base, key: "ref.po_no", value: v, authority: "PO", changedBy: userId })));
    const f = (await getFacts(ctx.db, base.shipmentId)).find((x) => x.factKey === "ref.po_no")!;
    const versions = await factVersionList(ctx.db, base.shipmentId, "ref.po_no");
    expect(versions.map((v) => v.version).sort()).toEqual(Array.from({ length: f.version }, (_, i) => i + 1));
  });
});

describe("facts hash", () => {
  it("ignores order and proposals; changes when a verified value changes", () => {
    const a = [{ factKey: "a", value: 1, status: "verified" }, { factKey: "b", value: "x", status: "locked" }, { factKey: "c", value: 9, status: "proposed" }] as const;
    const h = computeFactsHash([...a]);
    expect(computeFactsHash([...a].reverse())).toBe(h);
    expect(computeFactsHash([...a].map((f) => (f.factKey === "c" ? { ...f, value: 10 } : f)))).toBe(h);
    expect(computeFactsHash([...a].map((f) => (f.factKey === "a" ? { ...f, value: 2 } : f)))).not.toBe(h);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });
  it("is stored on the shipment", async () => {
    const { base, shipmentId, userId } = await setup("SHP-708");
    await verifyFact(ctx.db, { ...base, key: "totals.qty", value: "5000", authority: "PL", changedBy: userId });
    const h = await refreshFactsHash(ctx.db, shipmentId);
    expect((await ctx.db.select().from(shipments).where(eq(shipments.id, shipmentId)))[0].factsHash).toBe(h);
  });
});
