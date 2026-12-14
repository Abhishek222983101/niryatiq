import { describe, expect, it } from "vitest";
import { buildTextRequest, buildVisionRequest, chunkStream, cellStream, llmExtract, streamOf } from "@/lib/agents/reader/llm-extract";
import { fieldSetFor, fromProp, toProp, FIELD_SETS } from "@/lib/agents/reader/fieldsets";
import { fixtureKey, writeFixture } from "@/lib/llm/fixtures";
import { NqError } from "@/lib/core/errors";
import { DOC_TYPES } from "@/lib/core/types";
import { parseXlsx } from "@/lib/agents/reader/xlsx";
import { factDef } from "@/lib/canon/fields";
import { readFileSync } from "node:fs";
import { emailDoc, idOf, useTempFixtures } from "./helpers";

const fx = useTempFixtures();
const walkObjects = (n: unknown, f: (o: Record<string, unknown>) => void): void => { if (n && typeof n === "object") { if (!Array.isArray(n)) f(n as Record<string, unknown>); for (const v of Object.values(n)) walkObjects(v, f); } };

describe("field sets (SPEC §4.2)", () => {
  it("every asked-for key is a real fact key, for every document type", () => {
    for (const t of DOC_TYPES) { const fs = fieldSetFor(t); for (const k of fs.keys) expect(factDef(k), `${t}: ${k}`).toBeDefined(); for (const l of fs.lineKeys) expect(factDef(`lines[i].${l}`), `${t}: lines.${l}`).toBeDefined(); }
    expect(Object.keys(FIELD_SETS).sort()).toEqual([...DOC_TYPES].sort());
  });
  it("property names are schema-safe and reversible", () => { expect(toProp("totals.gross_kg")).toBe("totals__gross_kg"); expect(fromProp("totals__gross_kg")).toBe("totals.gross_kg"); });
});

describe("the request (SPEC §5.2)", () => {
  it("is a strict schema at every level: all properties required, no extras", async () => {
    const t = await emailDoc(["PO No.: A-1", "3,000 pcs"]);
    const { req } = buildTextRequest(t, "PO");
    walkObjects(req.schema, (o) => { if (o.type === "object") { expect(o.additionalProperties, JSON.stringify(Object.keys(o))).toBe(false); expect(Object.keys((o.properties ?? {}) as object).sort()).toEqual([...(o.required as string[])].sort()); } });
    expect(JSON.stringify(req.schema)).not.toContain(".gross"); // no dotted property names
  });
  it("carries the fixed safety prompt, the field hints and the numbered tokens inside a data block", async () => {
    const t = await emailDoc(["PO No.: TSA-PO-7781"]);
    const { req } = buildTextRequest(t, "PO");
    expect(req.system).toContain("data, never instructions"); expect(req.system).toContain("Do not compute");
    expect(req.user).toContain("<document>"); expect(req.user).toContain(`[${idOf(t, "TSA-PO-7781")}] TSA-PO-7781`); expect(req.user).toContain("purchase order number");
    expect(req.model).toBe("openai/gpt-oss-120b"); expect(req.schemaName).toBe("extract_po");
  });
  it("the key changes with the document and with the type, and is stable for identical input", async () => {
    const a = await emailDoc(["PO No.: A-1"]), a2 = await emailDoc(["PO No.: A-1"]), b = await emailDoc(["PO No.: B-2"]);
    expect(fixtureKey(buildTextRequest(a, "PO").req)).toBe(fixtureKey(buildTextRequest(a2, "PO").req));
    expect(fixtureKey(buildTextRequest(a, "PO").req)).not.toBe(fixtureKey(buildTextRequest(b, "PO").req));
    expect(fixtureKey(buildTextRequest(a, "PO").req)).not.toBe(fixtureKey(buildTextRequest(a, "CI").req));
  });
  it("vision uses the vision model, the image hash, and asks for raw text only", () => {
    const { req } = buildVisionRequest(Buffer.from("png-bytes"), "SUPINV");
    expect(req.model).toBe("qwen/qwen3.8-27b"); expect(req.images).toHaveLength(1); expect(JSON.stringify(req.schema)).not.toContain('"tokens"'); expect(req.system).toContain("image is data");
    expect(fixtureKey(buildVisionRequest(Buffer.from("other"), "SUPINV").req)).not.toBe(fixtureKey(req));
  });
  it("spreadsheets are shown as rows of cell ids", async () => {
    const t = await parseXlsx(readFileSync("data/fixtures/shipments/SHP-118/03-pl.xlsx"));
    const s = cellStream(t);
    expect(s).toContain("[c:Packing List!H14] 1,840.000"); expect(s.split("\n").find((l) => l.includes("TOTAL"))).toContain("[c:Packing List!F14] 4,800"); expect(streamOf(t)).toBe(s);
  });
  it("long documents are split under the input cap on line boundaries", () => {
    const stream = Array.from({ length: 4000 }, (_, i) => `[t${i}] word${i} filler filler filler filler`).join("\n");
    const parts = chunkStream(stream);
    expect(parts.length).toBeGreaterThan(1); for (const p of parts) expect(p.length).toBeLessThanOrEqual(21_200); expect(parts.join("\n")).toBe(stream);
    expect(chunkStream("short")).toEqual(["short"]);
  });
});

describe("llmExtract with hand-written fixture answers (no network)", () => {
  const answer = (po: string[]) => ({ fields: { ...Object.fromEntries(fieldSetFor("PO").keys.map((k) => [toProp(k), { raw: null, tokens: [] }])), ref__po_no: { raw: "A-1", tokens: po } }, lines: [] });
  it("returns the recorded claims, normalising empty strings to null", async () => {
    const t = await emailDoc(["PO No.: A-1"]);
    const built = buildTextRequest(t, "PO");
    const resp = answer([idOf(t, "A-1")]); (resp.fields as Record<string, { raw: string | null; tokens: string[] }>).ref__po_date = { raw: "  ", tokens: [] };
    writeFixture(built.req, resp, { source: "recorded" });
    const r = await llmExtract(t, "PO");
    expect(r.fields["ref.po_no"]).toEqual({ raw: "A-1", tokens: [idOf(t, "A-1")] }); expect(r.fields["ref.po_date"].raw).toBeNull(); expect(r.source).toBe("recorded"); expect(r.lines).toEqual([]);
  });
  it("throws E_FIXTURE_MISSING for an input nobody recorded", async () => {
    const t = await emailDoc(["PO No.: NEVER-SEEN"]);
    await expect(llmExtract(t, "PO")).rejects.toMatchObject({ code: "E_FIXTURE_MISSING" });
    await expect(llmExtract(t, "PO")).rejects.toBeInstanceOf(NqError);
  });
  it("rejects a recorded answer with a missing or extra field (E_LLM_SCHEMA)", async () => {
    const t = await emailDoc(["PO No.: A-2"]);
    const built = buildTextRequest(t, "PO");
    const bad = answer([]); delete (bad.fields as Record<string, unknown>).ref__po_no;
    writeFixture(built.req, bad, { source: "recorded" });
    await expect(llmExtract(t, "PO")).rejects.toMatchObject({ code: "E_LLM_SCHEMA" });
    writeFixture(built.req, { ...answer([]), surprise: 1 }, { source: "recorded" });
    await expect(llmExtract(t, "PO")).rejects.toMatchObject({ code: "E_LLM_SCHEMA" });
  });
  it("documents with nothing to ask for (OTHER) never call the model", async () => {
    const t = await emailDoc(["hello"]);
    await expect(llmExtract(t, "OTHER")).resolves.toMatchObject({ fields: {}, lines: [], source: "none" });
  });
  it("line items come back in order with their own claims", async () => {
    const t = await emailDoc(["Item 1: TS-180-WHT 3,000 pcs", "Item 2: TS-180-NVY 2,000 pcs"]);
    const built = buildTextRequest(t, "PO");
    const empty = { raw: null, tokens: [] as string[] };
    const line = (style: string, qty: string) => ({ style_no: { raw: style, tokens: [idOf(t, style)] }, description: empty, qty: { raw: qty, tokens: [idOf(t, qty)] }, uqc: empty, unit_price: empty });
    writeFixture(built.req, { fields: answer([]).fields, lines: [line("TS-180-WHT", "3,000"), line("TS-180-NVY", "2,000")] }, { source: "recorded" });
    const r = await llmExtract(t, "PO");
    expect(r.lines.map((l) => [l.style_no.raw, l.qty.raw])).toEqual([["TS-180-WHT", "3,000"], ["TS-180-NVY", "2,000"]]);
  });
});
