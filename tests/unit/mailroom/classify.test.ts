import { afterAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { classify, classifyBySignals, CONFIRM_BELOW } from "@/lib/agents/mailroom/classify";
import { parseBytes } from "@/lib/agents/reader/parse";
import { closeOcr } from "@/lib/agents/reader/scan";
import { loadEvalDocs } from "../../../evals/lib";
import { emailDoc, useTempFixtures } from "../reader/helpers";

afterAll(async () => { await closeOcr(); });
const ctx = { exporterGstin: "33AABCR1234M1Z5", exporterName: "Ramesh Exports" };

describe("classification by signals (SPEC §4.1)", () => {
  it("every fixture document is typed correctly with confidence ≥ 0.70", async () => {
    const docs = (await loadEvalDocs()).filter((d) => !d.file.includes("#attachment"));
    expect(docs.length).toBe(33); // + SHP-119 CHA checklist (13 Dec)
    const wrong: string[] = [];
    for (const d of docs) {
      const p = await parseBytes(d.bytes, d.fileName);
      const c = classifyBySignals(p.text, ctx);
      if (c.docType !== d.docType || c.confidence < CONFIRM_BELOW) wrong.push(`${d.ref}/${d.file}: ${c.docType} ${c.confidence} (want ${d.docType}) ${c.signals.join("; ")}`);
    }
    expect(wrong).toEqual([]);
  }, 120_000);
  it("the attached Japanese PO (a PDF inside an e-mail) is a PO", async () => {
    const d = (await loadEvalDocs(["SHP-120"])).find((x) => x.file === "01-po.eml#attachment")!;
    expect(classifyBySignals((await parseBytes(d.bytes, d.fileName)).text, ctx)).toMatchObject({ docType: "PO" });
  });
  it("our GST invoice and a supplier's bill are told apart by whose GSTIN comes first", async () => {
    const gst = await parseBytes(readFileSync("data/fixtures/shipments/SHP-118/05-gstinv.pdf"), "x.pdf");
    const sup = await parseBytes(readFileSync("data/fixtures/shipments/SHP-118/08-supinv.jpg"), "x.jpg");
    expect(classifyBySignals(gst.text, ctx).docType).toBe("GSTINV"); expect(classifyBySignals(sup.text, ctx).docType).toBe("SUPINV");
    expect(classifyBySignals(sup.text, {}).docType).toMatch(/GSTINV|SUPINV/); // without the master it still finds a tax invoice
  }, 60_000);
  it("explains itself: signals list what matched", async () => {
    const p = await parseBytes(readFileSync("data/fixtures/shipments/SHP-118/03-pl.xlsx"), "x.xlsx");
    const c = classifyBySignals(p.text, ctx); expect(c.docType).toBe("PL"); expect(c.signals.join(" ")).toMatch(/PACKING LIST/i);
  });
  it("plain chatter is not a shipment document: EMAIL, low confidence", async () => {
    const c = classifyBySignals(await emailDoc(["Hi, are you free for a call tomorrow?"], "Call"), ctx);
    expect(c.docType).toBe("EMAIL"); expect(c.confidence).toBeLessThan(CONFIRM_BELOW);
  });
  it("a document with nothing recognisable is OTHER and asks a person", () => {
    const empty = { format: "pdf", pages: 1, pageSizes: [], tokens: [], cells: [], lines: [], quality: { textDensity: 0 }, derived: {} } as never;
    expect(classifyBySignals(empty, ctx)).toMatchObject({ docType: "OTHER", via: "none" });
  });
});

describe("the model is only asked when signals are unsure", () => {
  useTempFixtures();
  it("a confident document never needs a model answer (fixture mode, empty fixture folder)", async () => {
    const p = await parseBytes(readFileSync("data/fixtures/shipments/SHP-118/02-ci.pdf"), "x.pdf");
    expect((await classify(p.text, ctx)).docType).toBe("CI");
  });
  it("unsure and no recorded answer: the document waits for a person, no crash", async () => {
    const c = await classify(await emailDoc(["see attached", "thanks"], "fwd"), ctx);
    expect(c.confidence).toBeLessThan(CONFIRM_BELOW); expect(c.via).not.toBe("model");
  });
});
