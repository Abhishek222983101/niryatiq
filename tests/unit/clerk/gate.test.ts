import { describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { withTestDb } from "../helpers";
import { heroShipment } from "./hero";
import { findings, observations } from "@/lib/db/schema";
import { verifyFact } from "@/lib/core/facts";
import { newId } from "@/lib/core/ids";
import { evaluateGate, assertGate } from "@/lib/agents/clerk/gate";
import { seedBasics } from "../helpers";

const ctx = withTestDb();

describe("gate (SPEC §8.1)", () => {
  it("an open blocker closes the gate and the 409 carries the list", async () => {
    const s = await heroShipment(ctx, "SHP-201");
    await ctx.db.insert(findings).values({ id: newId("finding"), orgId: s.orgId, shipmentId: s.shipmentId, ruleId: "QTY-001", severity: "blocker", status: "open", message: "Quantity differs", impact: { basis: "t", verified: true }, source: { label: "t", verified: true }, dedupeKey: "QTY-001:totals.qty:" });
    const g = await evaluateGate(ctx.db, s.shipmentId);
    expect(g.ok).toBe(false); expect(g.blockers.map((b) => b.ruleId)).toEqual(["QTY-001"]);
    expect(() => assertGate(g)).toThrowError(/Fix the blockers first: 1 blocker open \(QTY-001\)/);
    try { assertGate(g); } catch (e) { expect((e as { code: string; details: { blockers: unknown[] } }).code).toBe("E_BLOCKERS_OPEN"); expect((e as { details: { blockers: unknown[] } }).details.blockers).toHaveLength(1); }
  });
  it("a warning does not close it; a resolved blocker does not either", async () => {
    const s = await heroShipment(ctx, "SHP-202");
    for (const [sev, status] of [["warning", "open"], ["blocker", "resolved"]] as const) {
      await ctx.db.insert(findings).values({ id: newId("finding"), orgId: s.orgId, shipmentId: s.shipmentId, ruleId: `X-${sev}`, severity: sev, status, message: "m", impact: { basis: "t", verified: true }, source: { label: "t", verified: true }, dedupeKey: `${sev}:${status}` });
    }
    expect((await evaluateGate(ctx.db, s.shipmentId)).ok).toBe(true);
  });
  it("missing facts the templates need are listed", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-203");
    await verifyFact(ctx.db, { orgId, shipmentId, key: "exporter.name", value: "Ramesh Exports", authority: "CI", changedBy: "agent:test" });
    const g = await evaluateGate(ctx.db, shipmentId);
    expect(g.ok).toBe(false); expect(g.missing).toContain("exporter.iec"); expect(g.missing).toContain("lines[0].hs_code");
  });
  it("a proposed fact whose only source is an ungrounded observation blocks; once verified it does not", async () => {
    const s = await heroShipment(ctx, "SHP-204");
    const obsId = newId("observation");
    await ctx.db.insert(observations).values({ id: obsId, orgId: s.orgId, shipmentId: s.shipmentId, documentId: s.docId, factKey: "totals.cbm", raw: "9.6", value: "9.6" as never, confidence: 0.4, grounded: false, evidence: [], readers: ["llm"] });
    await ctx.db.update((await import("@/lib/db/schema")).facts).set({ status: "proposed", sourceObservationId: obsId }).where(and(eq((await import("@/lib/db/schema")).facts.shipmentId, s.shipmentId), eq((await import("@/lib/db/schema")).facts.factKey, "totals.cbm")));
    expect((await evaluateGate(ctx.db, s.shipmentId)).ungrounded).toEqual(["totals.cbm"]);
    await verifyFact(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, key: "totals.cbm", value: "9.6", authority: "CI", changedBy: "user" });
    expect((await evaluateGate(ctx.db, s.shipmentId)).ok).toBe(true);
  });
});

