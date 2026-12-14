/**
 * ORACLE model answers (not recordings). The pipeline needs a model answer for every request; with no live calls allowed, this file
 * answers them from the golden labels: it builds the SAME request the Reader builds (same prompt, schema, token stream, so the same
 * fixture key), then answers like a careful model would: copy the printed text, cite the tokens it was read from.
 *   - text documents: exact printed text, cited tokens found by search
 *   - the phone photo: the OCR-token answer is only as good as the OCR (it copies what OCR actually produced, garbles included);
 *     the vision answer is the golden text (a vision model reads the picture)
 * Every file is stamped `source: "oracle"`. Evals say so, and oracle numbers are NEVER reported as accuracy (only H-5 recordings are).
 */
import { editRatio } from "../../src/lib/canon/normalise/text";
import { parseBytes } from "../../src/lib/agents/reader/parse";
import { parseEmail } from "../../src/lib/agents/reader/email";
import { buildTextRequest, buildVisionRequest, chunkStream, streamOf } from "../../src/lib/agents/reader/llm-extract";
import { fieldSetFor, toProp } from "../../src/lib/agents/reader/fieldsets";
import type { DocText } from "../../src/lib/agents/reader/types";
import type { DocType } from "../../src/lib/core/types";
import { fixtureKey, writeFixture } from "../../src/lib/llm/fixtures";
import type { Golden, Output } from "./generate";

const alnum = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
/** MT700 glues the tag to the value (":50:THAMES"): see through it when matching */
const tokAlnum = (s: string) => alnum(s.replace(/^:\d{2}[A-Z]?:/, ""));
type Claim = { raw: string | null; tokens: string[] };

/** Find where `raw` sits in the document: exact window first, then (photos) the closest OCR window. */
function locate(text: DocText, raw: string, fuzzy: boolean): { raw: string; tokens: string[] } | null {
  const target = alnum(raw);
  if (!target) return null;
  if (text.format === "xlsx") {
    const cell = text.cells.find((c) => alnum(c.value) === target) ?? text.cells.find((c) => alnum(c.value).includes(target));
    return cell ? { raw, tokens: [cell.id] } : null;
  }
  const toks = text.tokens;
  let best: { score: number; i: number; j: number } | null = null;
  for (let i = 0; i < toks.length; i++) {
    let acc = "";
    for (let j = i; j < Math.min(toks.length, i + 14); j++) {
      acc += tokAlnum(toks[j].text);
      if (acc === target) return { raw, tokens: toks.slice(i, j + 1).map((t) => t.id) };
      if (fuzzy && acc.length >= Math.max(3, target.length - 3)) { const s = editRatio(acc, target); if (s >= 0.7 && (!best || s > best.score)) best = { score: s, i, j }; }
      if (acc.length > target.length + 4) break;
    }
  }
  if (!fuzzy) { // a wrapped table cell: its words are not adjacent in reading order, a model cites them anyway
    for (let i = 0; i < toks.length; i++) {
      let acc = "";
      const ids: string[] = [];
      for (let j = i; j < Math.min(toks.length, i + 40); j++) {
        const a = tokAlnum(toks[j].text);
        if (a && target.startsWith(acc + a)) { acc += a; ids.push(toks[j].id); if (acc === target) return { raw, tokens: ids }; }
      }
    }
  }
  if (!fuzzy && text.format !== "image") { // the claim may sit inside a longer token (MT700 ":20:ALB/LC/26/0912"): cite the token that contains it
    const t = toks.find((x) => alnum(x.text).includes(target));
    if (t) return { raw, tokens: [t.id] };
  }
  if (best) { const w = toks.slice(best.i, best.j + 1); return { raw: w.map((t) => t.text).join(" "), tokens: w.map((t) => t.id) }; }
  return null;
}

function answerText(text: DocText, docType: DocType, golden: Golden, fuzzy: boolean) {
  const fs = fieldSetFor(docType);
  const claim = (key: string): Claim => { const g = golden.facts[key]; if (!g) return { raw: null, tokens: [] }; const hit = locate(text, g.raw, fuzzy); return hit ?? { raw: fuzzy ? null : g.raw, tokens: [] }; };
  const fields = Object.fromEntries(fs.keys.map((k) => [toProp(k), claim(k)]));
  const n = Math.max(0, ...Object.keys(golden.facts).map((k) => { const m = /^lines\[(\d+)\]\./.exec(k); return m ? Number(m[1]) + 1 : 0; }));
  const lines = Array.from({ length: n }, (_, i) => Object.fromEntries(fs.lineKeys.map((lk) => [lk, claim(`lines[${i}].${lk}`)])));
  return { docTypeCheck: docType, fields, lines };
}
function answerVision(docType: DocType, golden: Golden) {
  const fs = fieldSetFor(docType);
  const c = (key: string) => ({ raw: golden.facts[key]?.raw ?? null });
  const n = Math.max(0, ...Object.keys(golden.facts).map((k) => { const m = /^lines\[(\d+)\]\./.exec(k); return m ? Number(m[1]) + 1 : 0; }));
  return { docTypeCheck: docType, fields: Object.fromEntries(fs.keys.map((k) => [toProp(k), c(k)])), lines: Array.from({ length: n }, (_, i) => Object.fromEntries(fs.lineKeys.map((lk) => [lk, c(`lines[${i}].${lk}`)]))) };
}

export type OracleStats = { written: number; documents: number; unlocated: string[] };
export async function writeOracle(outputs: Output[]): Promise<OracleStats> {
  const stats: OracleStats = { written: 0, documents: 0, unlocated: [] };
  const docs: Array<{ label: string; bytes: Buffer; fileName: string; docType: DocType; golden: Golden }> = [];
  for (const o of outputs) {
    const main = o.golden.find((g) => g.file === o.file)!;
    docs.push({ label: `${o.ref}/${o.file}`, bytes: o.bytes, fileName: o.file, docType: o.docType as DocType, golden: main });
    const att = o.golden.find((g) => g.file === `${o.file}#attachment`);
    if (att) { const e = await parseEmail(o.bytes); docs.push({ label: `${o.ref}/${att.file}`, bytes: e.attachments[0].bytes, fileName: e.attachments[0].fileName, docType: "PO", golden: att }); }
  }
  for (const d of docs) {
    const parsed = await parseBytes(d.bytes, d.fileName);
    const image = parsed.text.format === "image";
    const built = buildTextRequest(parsed.text, d.docType);
    if (chunkStream(streamOf(parsed.text)).length > 1) throw new Error(`${d.label}: needs chunking; the oracle only supports single-request documents`);
    const resp = answerText(parsed.text, d.docType, d.golden, image);
    for (const [k, g] of Object.entries(d.golden.facts)) if (!locate(parsed.text, g.raw, image) && !image) stats.unlocated.push(`${d.label} ${k}`);
    writeFixture(built.req, resp, { source: "oracle", note: `answers ${d.label} from its golden label` });
    stats.written++;
    if (image && parsed.png) {
      const v = buildVisionRequest(parsed.png, d.docType);
      writeFixture(v.req, answerVision(d.docType, d.golden), { source: "oracle", note: `vision answer for ${d.label} = the golden text` });
      stats.written++;
    }
    stats.documents++;
  }
  void fixtureKey;
  return stats;
}
