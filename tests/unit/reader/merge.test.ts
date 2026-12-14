/** The merge rules of the Reader with controlled model answers: deterministic wins, disagreement is kept, ungrounded stays visible. */
import { describe, expect, it } from "vitest";
import { extractObservations } from "@/lib/agents/reader";
import { buildTextRequest, buildVisionRequest } from "@/lib/agents/reader/llm-extract";
import { fieldSetFor, toProp } from "@/lib/agents/reader/fieldsets";
import { writeFixture } from "@/lib/llm/fixtures";
import type { DocText } from "@/lib/agents/reader/types";
import type { DocType } from "@/lib/core/types";
import { emailDoc, idOf, useTempFixtures } from "./helpers";

useTempFixtures();
type C = { raw: string | null; tokens: string[] };
const NONE: C = { raw: null, tokens: [] };
function answer(docType: DocType, fields: Record<string, C>, lines: Array<Record<string, C>> = []) {
  const fs = fieldSetFor(docType);
  return { fields: Object.fromEntries(fs.keys.map((k) => [toProp(k), fields[k] ?? NONE])), lines: lines.map((l) => Object.fromEntries(fs.lineKeys.map((k) => [k, l[k] ?? NONE]))) };
}
const record = (t: DocText, docType: DocType, fields: Record<string, C>, lines: Array<Record<string, C>> = []) => writeFixture(buildTextRequest(t, docType).req, answer(docType, fields, lines), { source: "recorded" });
const obs = (r: Awaited<ReturnType<typeof extractObservations>>, k: string) => r.observations.find((o) => o.factKey === k);

describe("Reader merge rules", () => {
  it("model claim + deterministic claim agree → both readers, full confidence, evidence from the document", async () => {
    const t = await emailDoc(["PO No.: TSA-PO-7781", "Currency: USD"]);
    record(t, "PO", { "ref.po_no": { raw: "TSA-PO-7781", tokens: [idOf(t, "TSA-PO-7781")] }, "totals.currency": { raw: "USD", tokens: [idOf(t, "USD")] } });
    const r = await extractObservations(t, "PO", { documentId: "doc_1" });
    const o = obs(r, "ref.po_no")!;
    expect(o).toMatchObject({ raw: "TSA-PO-7781", value: "TSA-PO-7781", grounded: true, lineNo: null }); expect(o.readers).toEqual(["text", "llm"]); expect(o.confidence).toBeCloseTo(0.95, 3); expect(o.alt).toBeUndefined();
    expect(o.evidence[0]).toMatchObject({ kind: "email", line: 0 });
  });
  it("deterministic wins a conflict; the model's different value is kept as alt and confidence drops ×0.7", async () => {
    const t = await emailDoc(["PO No.: TSA-PO-7781", "Ref: TSA-PO-7718"]);
    record(t, "PO", { "ref.po_no": { raw: "TSA-PO-7718", tokens: [idOf(t, "TSA-PO-7718")] } });
    const o = obs(await extractObservations(t, "PO", { documentId: "d" }), "ref.po_no")!;
    expect(o.raw).toBe("TSA-PO-7781"); expect(o.alt).toMatchObject({ raw: "TSA-PO-7718", reader: "llm" }); expect(o.confidence).toBeCloseTo(0.95 * 0.7, 3);
  });
  it("a value the model made up (printed nowhere) is kept but NOT grounded, confidence ×0.4", async () => {
    const t = await emailDoc(["Quantity 5,000 pcs"]);
    record(t, "PO", { "totals.currency": { raw: "EUR", tokens: [idOf(t, "5,000")] } });
    const r = await extractObservations(t, "PO", { documentId: "d" });
    const o = obs(r, "totals.currency")!;
    expect(o).toMatchObject({ value: "EUR", grounded: false }); expect(o.evidence).toHaveLength(1); // the cited box stays (drawn dashed in the UI): it shows WHERE the model claimed to read it expect(o.confidence).toBeCloseTo(0.95 * 0.4, 3); expect(r.ungrounded).toBeGreaterThanOrEqual(1);
  });
  it("re-grounded values lose 20 % confidence and still carry real evidence", async () => {
    const t = await emailDoc(["PO No.: TSA-PO-7781", "Buyer: Thames Street Apparel Ltd"]);
    record(t, "PO", { "buyer.name": { raw: "Thames Street Apparel Ltd", tokens: [idOf(t, "PO")] } }); // cites the wrong word
    const o = obs(await extractObservations(t, "PO", { documentId: "d" }), "buyer.name")!;
    expect(o.grounded).toBe(true); expect(o.confidence).toBeCloseTo(0.95 * 0.8, 3); expect(o.evidence[0]).toMatchObject({ kind: "email", line: 1 });
  });
  it("a value that cannot be normalised is shown with confidence ≤ 0.3 and value null", async () => {
    const t = await emailDoc(["Port of discharge: Atlantis"]);
    record(t, "PO", { "ship.port_discharge": { raw: "Atlantis", tokens: [idOf(t, "Atlantis")] } });
    const r = await extractObservations(t, "PO", { documentId: "d" });
    const o = obs(r, "ship.port_discharge")!;
    expect(o).toMatchObject({ raw: "Atlantis", value: null, grounded: true }); expect(o.confidence).toBeLessThanOrEqual(0.3); expect(r.unnormalised).toContain("ship.port_discharge"); expect(r.amber).toBeGreaterThanOrEqual(1);
  });
  it("money without a currency symbol is read in the document's currency (from '(USD)' in a header)", async () => {
    const t = await emailDoc(["Value (USD)", "Total: 17,000.00"]);
    record(t, "GSTINV", { "totals.amount": { raw: "17,000.00", tokens: [idOf(t, "17,000.00")] } });
    expect(obs(await extractObservations(t, "GSTINV", { documentId: "d" }), "totals.amount")!.value).toBe(1_700_000);
  });
  it("line items get line numbers and stay aligned with their own claims", async () => {
    const t = await emailDoc(["Item 1: TS-180-WHT 3,000 pcs", "Item 2: TS-180-NVY 2,000 pcs"]);
    const l = (s: string, q: string): Record<string, C> => ({ style_no: { raw: s, tokens: [idOf(t, s)] }, qty: { raw: q, tokens: [idOf(t, q)] } });
    record(t, "PO", {}, [l("TS-180-WHT", "3,000"), l("TS-180-NVY", "2,000")]);
    const r = await extractObservations(t, "PO", { documentId: "d" });
    expect(r.observations.filter((o) => o.lineNo === 1).map((o) => [o.factKey, o.raw])).toEqual(expect.arrayContaining([["lines[1].style_no", "TS-180-NVY"], ["lines[1].qty", "2,000"]]));
    expect(obs(r, "lines[0].qty")).toMatchObject({ value: "3000", lineNo: 0 });
  });
  it("photos: OCR-token answer and vision answer that disagree → higher confidence wins, the other is kept as alt (FR-08)", async () => {
    const png = Buffer.from("fake-png");
    const t: DocText = { format: "image", pages: 1, pageSizes: [{ n: 1, widthPx: 100, heightPx: 100 }], cells: [], lines: [], derived: {}, quality: { textDensity: 2, ocrMeanConf: 90 },
      tokens: [{ id: "t1", text: "Invoice", page: 1, bbox: [0, 0, 10, 5], source: "ocr", line: 1, conf: 90 }, { id: "t2", text: "SMK/2026/O457", page: 1, bbox: [12, 0, 60, 5], source: "ocr", line: 1, conf: 62 }] };
    record(t, "SUPINV", { "ref.supplier_invoice_no": { raw: "SMK/2026/O457", tokens: ["t2"] } });
    writeFixture(buildVisionRequest(png, "SUPINV").req, { fields: Object.fromEntries(fieldSetFor("SUPINV").keys.map((k) => [toProp(k), { raw: k === "ref.supplier_invoice_no" ? "SMK/2026/0457" : null }])), lines: [] }, { source: "recorded" });
    const o = obs(await extractObservations(t, "SUPINV", { documentId: "d", png }), "ref.supplier_invoice_no")!;
    expect(o.alt).toBeDefined(); expect([o.raw, o.alt!.raw].sort()).toEqual(["SMK/2026/0457", "SMK/2026/O457"]);
    expect(o.confidence).toBeLessThan(0.85); // agreement penalty applied
  });
});
