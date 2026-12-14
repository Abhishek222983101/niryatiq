/**
 * The model call for one document (SPEC §5.2): strict schema built from the document's field set, a numbered token stream as input,
 * the fixed prompt, and a result that is only ever treated as a CLAIM to be grounded in the document (§5.3).
 * Large documents are split by page so a request stays under ~6,000 estimated input tokens.
 */
import { z } from "zod";
import type { DocType } from "@/lib/core/types";
import { llmJson, type LlmCtx } from "@/lib/llm/structured";
import { EXTRACT_SYSTEM, VISION_SYSTEM } from "@/lib/llm/prompts/extract";
import { MODELS_V2, type JsonRequest } from "@/lib/llm/types";
import { fieldSetFor, HINTS, toProp, type FieldSet } from "./fieldsets";
import { tokenStream } from "./layout";
import type { DocText, Token } from "./types";

export type Claim = { raw: string | null; tokens: string[] };
export type Source = "recorded" | "oracle" | "live" | "none";
export type LlmExtraction = { fields: Record<string, Claim>; lines: Array<Record<string, Claim>>; source: Source; docTypeCheck?: string };
/** If ANY answer was an oracle answer the whole read counts as oracle; a recorded read needs every answer recorded. */
export function combineSources(list: Source[]): Source {
  const real = list.filter((x) => x !== "none");
  if (!real.length) return "none";
  return real.includes("oracle") ? "oracle" : real.includes("live") ? "live" : "recorded";
}

/**
 * One request must fit the free tier's 8,000-tokens-per-minute window INCLUDING the answer: ~700 tokens of prompt and field hints,
 * 2,500 for the reply, leaving ~4,800 for the document. Id-heavy streams ("[t12] 1,840") cost about 2.5 characters per token.
 */
export const EXTRACT_MAX_TOKENS = 2500;
const MAX_INPUT_CHARS = 11_000;
const nullableString = { type: ["string", "null"] } as const;

function schemaFor(fs: FieldSet, withTokens: boolean): Record<string, unknown> {
  const claim = withTokens
    ? { type: "object", additionalProperties: false, required: ["raw", "tokens"], properties: { raw: nullableString, tokens: { type: "array", items: { type: "string" } } } }
    : { type: "object", additionalProperties: false, required: ["raw"], properties: { raw: nullableString } };
  const fieldProps = Object.fromEntries(fs.keys.map((k) => [toProp(k), claim]));
  const lineProps = Object.fromEntries(fs.lineKeys.map((k) => [k, claim]));
  return {
    type: "object", additionalProperties: false, required: ["fields", "lines", "docTypeCheck"],
    properties: {
      docTypeCheck: { type: "string" },
      fields: { type: "object", additionalProperties: false, required: Object.keys(fieldProps), properties: fieldProps },
      lines: { type: "array", items: { type: "object", additionalProperties: false, required: Object.keys(lineProps), properties: lineProps } },
    },
  };
}
function zodFor(fs: FieldSet, withTokens: boolean) {
  const claim = withTokens ? z.object({ raw: z.string().nullable(), tokens: z.array(z.string()) }).strict() : z.object({ raw: z.string().nullable() }).strict();
  return z.object({
    docTypeCheck: z.string().optional(),
    fields: z.object(Object.fromEntries(fs.keys.map((k) => [toProp(k), claim]))).strict(),
    lines: z.array(z.object(Object.fromEntries(fs.lineKeys.map((k) => [k, claim]))).strict()),
  }).strict();
}

const describeFields = (fs: FieldSet): string =>
  [...fs.keys.map((k) => `- ${toProp(k)}: ${HINTS[k] ?? k}`), ...(fs.lineKeys.length ? ["Line items (array \"lines\"), each with:", ...fs.lineKeys.map((k) => `- ${k}: ${HINTS[`lines.${k}`] ?? k}`)] : [])].join("\n");

/** Spreadsheet as numbered rows of cell ids, so the model cites cells (`c:Sheet!H14`). */
export function cellStream(text: DocText): string {
  const rows = new Map<string, Array<{ ref: string; id: string; value: string }>>();
  for (const c of text.cells) { const key = `${c.sheet}|${c.ref.replace(/\D/g, "").padStart(5, "0")}`; rows.set(key, [...(rows.get(key) ?? []), { ref: c.ref, id: c.id, value: c.value }]); }
  return [...rows.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, cells]) => cells.sort((a, b) => a.ref.length - b.ref.length || a.ref.localeCompare(b.ref)).map((c) => `[${c.id}] ${c.value}`).join(" | ")).join("\n");
}
export const streamOf = (text: DocText): string => (text.format === "xlsx" ? cellStream(text) : tokenStream(text.tokens));

export type BuiltRequest = { req: JsonRequest; fs: FieldSet; withTokens: boolean };

export function buildTextRequest(text: DocText, docType: DocType, part?: { stream: string; index: number; of: number }): BuiltRequest {
  const fs = fieldSetFor(docType);
  const stream = part?.stream ?? streamOf(text);
  const note = part && part.of > 1 ? `\n(This is part ${part.index + 1} of ${part.of} of the document.)` : "";
  const user = `Document type: ${docType}.${note}\nFields to extract:\n${describeFields(fs)}\n\n<document>\n${stream}\n</document>`;
  return { req: { model: MODELS_V2.text, system: EXTRACT_SYSTEM, user, schemaName: `extract_${docType.toLowerCase()}`, schema: schemaFor(fs, true), maxTokens: EXTRACT_MAX_TOKENS }, fs, withTokens: true };
}

export function buildVisionRequest(png: Buffer, docType: DocType): BuiltRequest {
  const fs = fieldSetFor(docType);
  const user = `Document type: ${docType}.\nFields to extract:\n${describeFields(fs)}`;
  return { req: { model: MODELS_V2.vision, system: VISION_SYSTEM, user, schemaName: `vision_${docType.toLowerCase()}`, schema: schemaFor(fs, false), images: [png], maxTokens: EXTRACT_MAX_TOKENS }, fs, withTokens: false };
}

/** Split a long stream at page markers (token streams) or row boundaries (cell streams) into chunks under the input cap. */
export function chunkStream(stream: string): string[] {
  if (stream.length <= MAX_INPUT_CHARS) return [stream];
  const lines = stream.split("\n"), chunks: string[] = [];
  let cur: string[] = [], size = 0;
  for (const l of lines) {
    if (size + l.length > MAX_INPUT_CHARS && cur.length) { chunks.push(cur.join("\n")); cur = []; size = 0; }
    cur.push(l); size += l.length + 1;
  }
  if (cur.length) chunks.push(cur.join("\n"));
  return chunks;
}

type Raw = { docTypeCheck?: string; fields: Record<string, { raw: string | null; tokens?: string[] }>; lines: Array<Record<string, { raw: string | null; tokens?: string[] }>> };
function normaliseResult(r: Raw, fs: FieldSet, withTokens: boolean): Pick<LlmExtraction, "fields" | "lines"> {
  const claim = (c: { raw: string | null; tokens?: string[] }): Claim => ({ raw: c.raw === null ? null : c.raw.trim() || null, tokens: withTokens ? c.tokens ?? [] : [] });
  const fields: Record<string, Claim> = {};
  for (const k of fs.keys) { const c = r.fields[toProp(k)]; if (c) fields[k] = claim(c); }
  return { fields, lines: r.lines.map((l) => Object.fromEntries(fs.lineKeys.filter((k) => l[k]).map((k) => [k, claim(l[k])]))) };
}

const lineSig = (l: Record<string, Claim>): string => `${(l.style_no?.raw ?? "").toLowerCase()}|${(l.description?.raw ?? "").toLowerCase().slice(0, 60)}`;
/** Merge chunk answers: first non-null claim per field wins; line items are concatenated, an item seen in two chunks (a table cut at the boundary) once. */
function mergeChunks(parts: Array<Pick<LlmExtraction, "fields" | "lines">>): Pick<LlmExtraction, "fields" | "lines"> {
  const fields: Record<string, Claim> = {};
  for (const p of parts) for (const [k, c] of Object.entries(p.fields)) if (!fields[k] || (fields[k].raw === null && c.raw !== null)) fields[k] = c;
  const seen = new Set<string>(), lines: Array<Record<string, Claim>> = [];
  for (const l of parts.flatMap((p) => p.lines)) { const sig = lineSig(l); if (sig !== "|" && seen.has(sig)) continue; seen.add(sig); lines.push(l); }
  return { fields, lines };
}

export async function llmExtract(text: DocText, docType: DocType, ctx: LlmCtx = {}): Promise<LlmExtraction> {
  const fs = fieldSetFor(docType);
  if (!fs.keys.length && !fs.lineKeys.length) return { fields: {}, lines: [], source: "none" };
  const chunks = chunkStream(streamOf(text));
  const parts: Array<Pick<LlmExtraction, "fields" | "lines">> = [];
  const sources: Source[] = [];
  let docTypeCheck: string | undefined;
  for (const [i, stream] of chunks.entries()) {
    const built = buildTextRequest(text, docType, chunks.length > 1 ? { stream, index: i, of: chunks.length } : undefined);
    const res = await llmJson(built.req, zodFor(fs, true), ctx);
    parts.push(normaliseResult(res.data as Raw, fs, true)); sources.push(res.source);
    docTypeCheck ??= (res.data as Raw).docTypeCheck;
  }
  return { ...(parts.length === 1 ? parts[0] : mergeChunks(parts)), source: combineSources(sources), docTypeCheck };
}

export async function visionExtract(png: Buffer, docType: DocType, ctx: LlmCtx = {}): Promise<LlmExtraction> {
  const fs = fieldSetFor(docType);
  if (!fs.keys.length && !fs.lineKeys.length) return { fields: {}, lines: [], source: "none" };
  const built = buildVisionRequest(png, docType);
  const res = await llmJson(built.req, zodFor(fs, false), ctx);
  return { ...normaliseResult(res.data as Raw, fs, false), source: res.source, docTypeCheck: (res.data as Raw).docTypeCheck };
}

export type { Token };
