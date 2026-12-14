import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { withTestDb } from "../helpers";
import { heroShipment } from "../clerk/hero";
import { actions, documents, findings, jobs, observations } from "@/lib/db/schema";
import { checkChaChecklist, schemesIn } from "@/lib/agents/examiner/cha";
import { newId } from "@/lib/core/ids";
import { sha256Hex } from "@/lib/core/hash";
import { verifyFact } from "@/lib/core/facts";

const ctx = withTestDb();
type Golden = { facts: Record<string, { raw: string; value: unknown }> };
const golden = JSON.parse(readFileSync("data/golden/SHP-118/09-chk.pdf.json", "utf8")) as Golden;

/** a CHK document whose observations are the golden labels of 09-chk.pdf (optionally patched) */
async function chk(s: { orgId: string; shipmentId: string }, patch: Record<string, { raw: string; value: unknown } | null> = {}, name = "09-chk.pdf") {
  const documentId = newId("document");
  await ctx.db.insert(documents).values({ id: documentId, orgId: s.orgId, shipmentId: s.shipmentId, channel: "email", docType: "CHK", status: "read", fileName: name, mime: "application/pdf", bytes: 10, sha256: sha256Hex(documentId) });
  const facts = { ...golden.facts, ...patch };
  for (const [factKey, f] of Object.entries(facts)) {
    if (!f) continue;
    await ctx.db.insert(observations).values({ id: newId("observation"), orgId: s.orgId, shipmentId: s.shipmentId, documentId, factKey, raw: f.raw, value: f.value as never, confidence: 0.95, grounded: true, evidence: [{ kind: "pdf", documentId, page: 1, bbox: [1, 1, 2, 2], tokenIds: [] }], readers: ["text"] });
  }
  return documentId;
}
const open = async (shipmentId: string, rule?: string) => (await ctx.db.select().from(findings).where(eq(findings.shipmentId, shipmentId))).filter((f) => !rule || f.ruleId === rule);
const pendingActions = async (shipmentId: string) => ctx.db.select().from(actions).where(and(eq(actions.shipmentId, shipmentId), eq(actions.type, "send_cha_corrections"), eq(actions.status, "pending")));

describe("09-chk.pdf against the hero record (P8.3 Done-when)", () => {
  it("CHA-001 x1 (the unit, both items in one finding) + SCH-001 (RoSCTL claim line) + one correction action", async () => {
    const s = await heroShipment(ctx, "SHP-701");
    const doc = await chk(s);
    const r = await checkChaChecklist(ctx.db, { ...s, documentId: doc });
    const all = await open(s.shipmentId);
    expect(all.map((f) => f.ruleId).sort()).toEqual(["CHA-001", "SCH-001"]);
    const cha = all.find((f) => f.ruleId === "CHA-001")!;
    expect(cha).toMatchObject({ severity: "blocker", status: "open", factKeys: ["lines[0].uqc", "lines[1].uqc"], message: "The CHA checklist says KGS; your verified record says PCS." });
    expect(cha.observationIds).toHaveLength(2); expect(cha.impact).toMatchObject({ inr: 12000, verified: false });
    const sch = all.find((f) => f.ruleId === "SCH-001")!;
    expect(sch).toMatchObject({ severity: "blocker", factKeys: ["comp.schemes"], message: "The checklist has no RoSCTL claim line. Without it the claim is lost for this shipment." });
    expect(sch.impact.inr).toBeGreaterThan(0); expect(sch.impact.verified).toBe(false); // placeholder rate: honest badge
    expect(r.corrections).toEqual([
      { field: "Unit (UQC) (items 1 and 2)", chaValue: "KGS", correctValue: "PCS", evidence: "09-chk.pdf page 1" },
      { field: "RoSCTL claim line", chaValue: "missing", correctValue: "add the RoSCTL claim for every item", evidence: "09-chk.pdf page 1" },
    ]);
    const [a] = await pendingActions(s.shipmentId);
    expect(a.id).toBe(r.actionId); expect(a.status).toBe("pending");
    expect(a.summary).toMatch(/^Send Kumar Clearing 2 corrections for invoice EXP\/118: unit \(uqc\) \(items 1 and 2\) KGS to PCS; add the RoSCTL claim line\. .* of incentive is at risk \(estimate\)\.$/);
    expect(a.expiresAt.getTime() - Date.now()).toBeGreaterThan(23 * 3600_000);
    expect((a.payload as { findingIds: string[] }).findingIds.sort()).toEqual(all.map((f) => f.id).sort());
    expect((await ctx.db.select().from(jobs)).some((j) => j.kind === "dispatcher.evaluate" && (j.payload as { shipmentId?: string }).shipmentId === s.shipmentId)).toBe(true);
    expect(r.compared).toBeGreaterThan(15); // every other field agreed: nothing else was flagged
  });

  it("reading the same checklist again changes nothing (no second finding, no second action)", async () => {
    const s = await heroShipment(ctx, "SHP-702");
    const doc = await chk(s);
    const a = await checkChaChecklist(ctx.db, { ...s, documentId: doc });
    const b = await checkChaChecklist(ctx.db, { ...s, documentId: doc });
    expect(b.actionId).toBe(a.actionId); expect(b.findings.created).toEqual([]);
    expect(await open(s.shipmentId)).toHaveLength(2); expect(await pendingActions(s.shipmentId)).toHaveLength(1);
  });

  it("the CHA sends a corrected checklist: both findings clear and the pending offer is withdrawn", async () => {
    const s = await heroShipment(ctx, "SHP-703");
    await checkChaChecklist(ctx.db, { ...s, documentId: await chk(s) });
    const fixed = await chk(s, { "lines[0].uqc": { raw: "PCS", value: "PCS" }, "lines[1].uqc": { raw: "PCS", value: "PCS" }, "comp.schemes": { raw: "RoSCTL, Drawback (DBK)", value: ["ROSCTL", "DRAWBACK (DBK)"] } }, "09-chk-v2.pdf");
    const r = await checkChaChecklist(ctx.db, { ...s, documentId: fixed });
    expect(r.findings.resolved).toHaveLength(2); expect(r.corrections).toEqual([]); expect(r.actionId).toBeNull();
    expect((await open(s.shipmentId)).map((f) => f.status)).toEqual(["resolved", "resolved"]);
    expect(await pendingActions(s.shipmentId)).toHaveLength(0);
    expect((await ctx.db.select().from(actions).where(eq(actions.shipmentId, s.shipmentId))).map((a) => a.status)).toEqual(["expired"]);
  });

  it("a partly fixed checklist replaces the offer with a smaller one", async () => {
    const s = await heroShipment(ctx, "SHP-704");
    const first = await checkChaChecklist(ctx.db, { ...s, documentId: await chk(s) });
    const part = await chk(s, { "lines[0].uqc": { raw: "PCS", value: "PCS" }, "lines[1].uqc": { raw: "PCS", value: "PCS" } }, "09-chk-v2.pdf");
    const r = await checkChaChecklist(ctx.db, { ...s, documentId: part });
    expect(r.corrections.map((c) => c.field)).toEqual(["RoSCTL claim line"]);
    expect(r.actionId).not.toBe(first.actionId);
    const all = await ctx.db.select().from(actions).where(eq(actions.shipmentId, s.shipmentId));
    expect(all.filter((a) => a.status === "pending")).toHaveLength(1); expect(all.filter((a) => a.status === "expired")).toHaveLength(1);
  });
});

describe("what counts as a disagreement", () => {
  it("formatting noise is not one (D-F56): '3,000' vs 3000, 'EXP / 118' vs EXP/118; real differences are", async () => {
    const s = await heroShipment(ctx, "SHP-710");
    const doc = await chk(s, { "lines[0].uqc": { raw: "PCS", value: "PCS" }, "lines[1].uqc": { raw: "PCS", value: "PCS" }, "comp.schemes": { raw: "RoSCTL, DBK", value: ["ROSCTL", "DBK"] }, "ref.invoice_no": { raw: "EXP / 118", value: "EXP/118" }, "lines[0].qty": { raw: "3,000", value: "3000" }, "totals.gross_kg": { raw: "1,840.000", value: "1840" } });
    expect((await checkChaChecklist(ctx.db, { ...s, documentId: doc })).corrections).toEqual([]);
    const bad = await chk(s, { "lines[0].uqc": { raw: "PCS", value: "PCS" }, "lines[1].uqc": { raw: "PCS", value: "PCS" }, "comp.schemes": { raw: "RoSCTL, DBK", value: ["ROSCTL", "DBK"] }, "lines[1].qty": { raw: "2,100", value: "2100" }, "exporter.iec": { raw: "AABCR1234X", value: "AABCR1234X" } }, "09-bad.pdf");
    const r = await checkChaChecklist(ctx.db, { ...s, documentId: bad });
    expect(r.corrections.map((c) => c.field).sort()).toEqual(["IEC", "Quantity"]);
    expect((await open(s.shipmentId, "CHA-001")).map((f) => f.message).sort()).toEqual(["The CHA checklist says 2,100; your verified record says 2000.", "The CHA checklist says AABCR1234X; your verified record says AABCR1234M."]);
  });
  it("only VERIFIED facts can be disagreed with: a proposed fact is not compared", async () => {
    const s = await heroShipment(ctx, "SHP-711");
    const { proposeFact } = await import("@/lib/core/facts");
    await ctx.db.update((await import("@/lib/db/schema")).facts).set({ status: "proposed" }).where(and(eq((await import("@/lib/db/schema")).facts.shipmentId, s.shipmentId), eq((await import("@/lib/db/schema")).facts.factKey, "lines[0].uqc")));
    const doc = await chk(s, { "comp.schemes": { raw: "RoSCTL, DBK", value: ["ROSCTL", "DBK"] } });
    const r = await checkChaChecklist(ctx.db, { ...s, documentId: doc });
    expect(r.corrections.map((c) => c.field)).toEqual(["Unit (UQC)"]); // item 2 still disagrees, item 1 (proposed) is left alone
    expect((await open(s.shipmentId, "CHA-001"))[0].factKeys).toEqual(["lines[1].uqc"]);
    void proposeFact; void verifyFact;
  });
  it("a checklist that lists no scheme at all misses every claimed scheme (one SCH-001 each)", async () => {
    const s = await heroShipment(ctx, "SHP-712");
    const doc = await chk(s, { "comp.schemes": null, "lines[0].uqc": { raw: "PCS", value: "PCS" }, "lines[1].uqc": { raw: "PCS", value: "PCS" } });
    await checkChaChecklist(ctx.db, { ...s, documentId: doc });
    expect((await open(s.shipmentId, "SCH-001")).map((f) => f.message).sort()).toEqual(["The checklist has no Drawback claim line. Without it the claim is lost for this shipment.", "The checklist has no RoSCTL claim line. Without it the claim is lost for this shipment."]);
  });
  it("scheme wording on a checklist is read forgivingly", () => {
    expect([...schemesIn(["DRAWBACK (DBK)"])]).toEqual(["DBK"]);
    expect([...schemesIn("RoDTEP + RoSCTL claim")].sort()).toEqual(["RODTEP", "ROSCTL"]);
    expect([...schemesIn(null, "MEIS")]).toEqual([]);
  });
});

describe("guards", () => {
  it("another shipment's, another type's or another organisation's document is refused", async () => {
    const s = await heroShipment(ctx, "SHP-720"), other = await heroShipment(ctx, "SHP-721");
    const doc = await chk(other);
    await expect(checkChaChecklist(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, documentId: doc })).rejects.toMatchObject({ code: "E_NOT_FOUND" });
    await expect(checkChaChecklist(ctx.db, { orgId: "org_x", shipmentId: other.shipmentId, documentId: doc })).rejects.toMatchObject({ code: "E_NOT_FOUND" });
    await expect(checkChaChecklist(ctx.db, { ...s, documentId: s.docId })).rejects.toMatchObject({ code: "E_VALIDATION" }); // a CI, not a CHK
  });
});
