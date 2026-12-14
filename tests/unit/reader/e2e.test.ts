/** Regression harness: every fixture document through the real Reader (parse → deterministic → model answers → ground → normalise). */
import { afterAll, describe, expect, it } from "vitest";
import { extractObservations } from "@/lib/agents/reader";
import { parseBytes } from "@/lib/agents/reader/parse";
import { closeOcr } from "@/lib/agents/reader/scan";
import { compareObservation } from "@/lib/canon/fields";
import { loadEvalDocs, loadGolden } from "../../../evals/lib";

afterAll(async () => { await closeOcr(); });

describe("all fixture documents", () => {
  it("every golden fact is read correctly (≥ 99 % overall, ≥ 95 % per document), ≥ 98 % grounded, nothing crashes", async () => {
    const docs = await loadEvalDocs();
    expect(docs.length).toBeGreaterThanOrEqual(33);
    let fields = 0, correct = 0, grounded = 0, observed = 0;
    const bad: string[] = [];
    for (const d of docs) {
      const p = await parseBytes(d.bytes, d.fileName);
      const rep = await extractObservations(p.text, d.docType, { documentId: `t:${d.ref}/${d.file}`, png: p.png });
      expect(rep.sources.llmSource, `${d.ref}/${d.file} must be answered from a fixture`).toMatch(/oracle|recorded/);
      const golden = loadGolden(d.goldenFile).facts, got = new Map(rep.observations.map((o) => [o.factKey, o]));
      let ok = 0, n = 0;
      for (const [k, g] of Object.entries(golden)) { const o = got.get(k); const v = o && o.value !== null ? compareObservation(k, { raw: o.raw, value: o.value }, { raw: g.raw, value: g.value }) : "unavailable"; n++; if (v === "match" || v === "close") ok++; else bad.push(`${d.ref}/${d.file} ${k}`); }
      expect(ok / n, `${d.ref}/${d.file}`).toBeGreaterThanOrEqual(0.95);
      fields += n; correct += ok; for (const o of rep.observations) { observed++; if (o.grounded) grounded++; }
    }
    expect(correct / fields, bad.slice(0, 10).join("; ")).toBeGreaterThanOrEqual(0.99);
    expect(grounded / observed).toBeGreaterThanOrEqual(0.98);
  }, 180_000);
  it("the phone photo: both readers ran, every field is grounded in the picture's text, most are confident", async () => {
    const d = (await loadEvalDocs(["SHP-118"])).find((x) => x.file === "08-supinv.jpg")!;
    const p = await parseBytes(d.bytes, d.fileName);
    const rep = await extractObservations(p.text, d.docType, { documentId: "t", png: p.png });
    expect(rep.sources.vision).toBeGreaterThan(5); expect(rep.sources.llm).toBeGreaterThan(5);
    const withVision = rep.observations.filter((o) => o.readers.includes("vision")).length;
    expect(withVision).toBeGreaterThan(5);
    expect(rep.observations.filter((o) => o.grounded).length / rep.observations.length).toBeGreaterThanOrEqual(0.9);
    const supplierGstin = rep.observations.find((o) => o.factKey === "supplier.gstin")!;
    expect(supplierGstin.value).toBe("33AAFFS5678K1Z2"); expect(supplierGstin.confidence).toBeGreaterThan(0.6);
  }, 90_000);
});
