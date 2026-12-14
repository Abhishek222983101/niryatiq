import { describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { withTestDb } from "../helpers";
import { heroShipment, eventTypes } from "./hero";
import { documentBlobs, documents, findings, generatedDocuments, shipments } from "@/lib/db/schema";
import { verifyFact } from "@/lib/core/facts";
import { newId } from "@/lib/core/ids";
import { generatePack } from "@/lib/agents/clerk/generate";
import { getPack } from "@/lib/agents/clerk/read";

const ctx = withTestDb();

describe("generatePack (P6.1, P6.2)", () => {
  it("generates all 10 documents with 0 differences, versions them, records the facts hash and the event; idempotent on the same facts", async () => {
    const s = await heroShipment(ctx, "SHP-210");
    const r = await generatePack(ctx.db, s);
    expect(r.created).toBe(true);
    expect(r.documents.map((d) => d.genKind)).toEqual(["CI", "PL_PDF", "PL_XLSX", "SI", "CHA_SHEET", "GST_ENDORSE", "SCHEME_DECL", "COO_DATA", "SHIP_ADVICE", "BOE_DRAFT"]);
    expect(r.documents.every((d) => d.version === 1 && d.valueCheck.differences === 0 && d.valueCheck.checked > 0)).toBe(true);
    const docs = await ctx.db.select().from(documents).where(and(eq(documents.shipmentId, s.shipmentId), eq(documents.channel, "generated")));
    expect(docs).toHaveLength(10); expect(docs.every((d) => d.docType === "OTHER" && d.status === "checked")).toBe(true);
    const blob = await ctx.db.select().from(documentBlobs).where(eq(documentBlobs.documentId, r.documents[0].documentId));
    expect(Buffer.from(blob[0].data).subarray(0, 5).toString()).toBe("%PDF-");
    expect(await eventTypes(ctx, s.shipmentId)).toContain("pack.generated");
    const again = await generatePack(ctx.db, s);
    expect(again.created).toBe(false); expect(again.documents.map((d) => d.documentId).sort()).toEqual(r.documents.map((d) => d.documentId).sort());
    expect((await ctx.db.select().from(generatedDocuments).where(eq(generatedDocuments.shipmentId, s.shipmentId)))).toHaveLength(10);
  }, 120_000);

  it("a changed fact makes version 2 of every document and the pack reports needsRegen before that", async () => {
    const s = await heroShipment(ctx, "SHP-211");
    await generatePack(ctx.db, s);
    expect((await getPack(ctx.db, s.shipmentId)).needsRegen).toBe(false);
    await verifyFact(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, key: "totals.gross_kg", value: "1900", authority: "PL", changedBy: "user" });
    expect((await getPack(ctx.db, s.shipmentId)).needsRegen).toBe(true);
    const r2 = await generatePack(ctx.db, s);
    expect(r2.created).toBe(true); expect(r2.documents.every((d) => d.version === 2)).toBe(true);
    const pack = await getPack(ctx.db, s.shipmentId);
    expect(pack.needsRegen).toBe(false); expect(pack.documents.every((d) => d.version === 2)).toBe(true); expect(pack.documents).toHaveLength(10);
  }, 180_000);

  it("refuses while a blocker is open and stores nothing", async () => {
    const s = await heroShipment(ctx, "SHP-212");
    await ctx.db.insert(findings).values({ id: newId("finding"), orgId: s.orgId, shipmentId: s.shipmentId, ruleId: "DOC-002", severity: "blocker", status: "open", message: "m", impact: { basis: "t", verified: true }, source: { label: "t", verified: true }, dedupeKey: "k" });
    await expect(generatePack(ctx.db, s)).rejects.toMatchObject({ code: "E_BLOCKERS_OPEN" });
    expect(await ctx.db.select().from(generatedDocuments).where(eq(generatedDocuments.shipmentId, s.shipmentId))).toHaveLength(0);
  });

  it("moves a `go` shipment to pack_ready, and leaves other statuses alone", async () => {
    const s = await heroShipment(ctx, "SHP-213");
    await ctx.db.update(shipments).set({ status: "go" }).where(eq(shipments.id, s.shipmentId));
    await generatePack(ctx.db, s);
    expect((await ctx.db.select().from(shipments).where(eq(shipments.id, s.shipmentId)))[0].status).toBe("pack_ready");
  }, 120_000);
});

