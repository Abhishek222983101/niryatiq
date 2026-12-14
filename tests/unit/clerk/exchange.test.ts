import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { withTestDb } from "../helpers";
import { heroShipment, eventTypes } from "./hero";
import JSZip from "jszip";
import { actions, documentBlobs } from "@/lib/db/schema";
import { verifyFact } from "@/lib/core/facts";
import { sha256Hex } from "@/lib/core/hash";
import { generatePack } from "@/lib/agents/clerk/generate";
import { buildExchange } from "@/lib/agents/clerk/exchange";
import { getExchange } from "@/lib/agents/clerk/read";
import { ExchangeManifest, ShippingBill, FactsFile, EvidenceFile } from "@/lib/agents/clerk/exchange-schema";

const ctx = withTestDb();

describe("Exchange package (P6.3)", () => {
  it("builds a valid zip: schema ok, every hash matches, every SB field has evidence, e-Sanchit unverified, a pending handoff action", async () => {
    const s = await heroShipment(ctx, "SHP-220");
    await generatePack(ctx.db, s);
    const b = await buildExchange(ctx.db, s);
    expect(b).toMatchObject({ version: 1, created: true }); expect(b.sbFields).toBe(19); expect(b.sbFieldsWithEvidence).toBe(b.sbFields);
    const [blob] = await ctx.db.select().from(documentBlobs).where(eq(documentBlobs.documentId, b.documentId));
    const zip = await JSZip.loadAsync(blob.data);
    const manifest = ExchangeManifest.parse(JSON.parse(await zip.file("manifest.json")!.async("string")));
    expect(manifest.schema).toBe("niryatiq.exchange/v1"); expect(manifest.shipment_ref).toBe("SHP-220");
    const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir).sort();
    expect(names).toEqual([...manifest.files.map((f) => f.path), "manifest.json"].sort());
    for (const f of manifest.files) { const bytes = await zip.file(f.path)!.async("nodebuffer"); expect(sha256Hex(bytes), f.path).toBe(f.sha256); expect(bytes.length).toBe(f.bytes); }
    expect(manifest.files.filter((f) => f.path.startsWith("docs/"))).toHaveLength(10);
    const sb = ShippingBill.parse(JSON.parse(await zip.file("shipping-bill.json")!.async("string")));
    expect(sb.header).toMatchObject({ iec: "AABCR1234M", gstin: "33AABCR1234M1Z5", ad_code: "05100041234567", port_code: "INTUT", cha: "Kumar Clearing" });
    expect(sb.invoice).toMatchObject({ no: "EXP/118", amount: "17,000.00", currency: "USD", incoterm: "FOB", igst: "IGST_PAID" });
    expect(sb.items).toHaveLength(2); expect(sb.items[0]).toMatchObject({ ritc: "61091000", qty: "3000", uqc: "PCS", schemes: ["ROSCTL", "DBK"], manufacturer: { name: "Sri Murugan Knitting Mills" } });
    const ev = EvidenceFile.parse(JSON.parse(await zip.file("evidence.json")!.async("string")));
    for (const k of ["exporter.iec", "ref.invoice_no", "lines[0].hs_code", "totals.amount"]) expect(ev[k]?.[0], k).toMatchObject({ kind: "pdf", file: "02-ci.pdf", page: 1 });
    const es = JSON.parse(await zip.file("esanchit.json")!.async("string"));
    expect(es).toEqual([{ file: "02-ci.pdf", doc_type: "CI", label: "Commercial invoice", code: null, verified: false }]);
    expect(Object.keys(FactsFile.parse(JSON.parse(await zip.file("facts.json")!.async("string")))).length).toBeGreaterThan(50);
    const [a] = await ctx.db.select().from(actions).where(eq(actions.id, b.actionId!));
    expect(a).toMatchObject({ type: "handoff_exchange", status: "pending" }); expect(a.summary).toMatch(/^Send exchange package v1 to Kumar Clearing, invoice EXP\/118, 5,000 PCS, USD 17,000.00, HS 61091000, schemes DBK, ROSCTL\.$/);
    expect(a.expiresAt.getTime() - Date.now()).toBeGreaterThan(23 * 3600_000);
    const x = await getExchange(ctx.db, s.shipmentId);
    expect(x!.downloadUrl).toBe(`/api/v1/documents/${b.documentId}/file`); expect(x!.manifest).not.toHaveProperty("factsSnapshot"); expect(x!.manifest).toMatchObject({ version: 1, sb_fields: b.sbFields, sb_fields_with_evidence: b.sbFieldsWithEvidence, facts_hash: b.factsHash, schema: "niryatiq.exchange/v1" });
    expect(await eventTypes(ctx, s.shipmentId)).toContain("exchange.built");
  }, 180_000);

  it("same facts: no new version. No pack or a stale pack: refuses with a plain message", async () => {
    const s = await heroShipment(ctx, "SHP-221");
    await expect(buildExchange(ctx.db, s)).rejects.toThrowError(/Generate the pack first/);
    await generatePack(ctx.db, s);
    const a = await buildExchange(ctx.db, s); const b = await buildExchange(ctx.db, s);
    expect(b.created).toBe(false); expect(b.packageId).toBe(a.packageId);
    await verifyFact(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, key: "totals.cbm", value: "10.1", authority: "PL", changedBy: "user" });
    await expect(buildExchange(ctx.db, s)).rejects.toThrowError(/out of date/);
  }, 180_000);
});

