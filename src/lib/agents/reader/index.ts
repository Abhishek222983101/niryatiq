/**
 * The Reader's brain (pure, no database): claims in → observations out.
 *   deterministic extractors + the text model + (photos) the vision model
 *   → ground every claim in the document → normalise with the canon → confidence = base × grounding × agreement.
 * Rules worth knowing:
 *   - a model failure never throws away what the deterministic extractors found (the document just shows "needs a look")
 *   - on digital text a deterministic value wins only if it normalised AND is grounded; on a photo the most confident reading wins
 *   - line items from different readers are paired by style / description, never by array position
 *   - disagreement is never hidden: the losing reading is kept in `alt` and the agreement factor drops to 0.7
 */
import { compareObservation, factDef, normaliseFact, templateKey } from "@/lib/canon/fields";
import { fold, refKey, tokenSetRatio } from "@/lib/canon/normalise";
import { NqError } from "@/lib/core/errors";
import type { DocType, Evidence } from "@/lib/core/types";
import type { LlmCtx } from "@/lib/llm/structured";
import { agreementFactor, AMBER_BELOW, baseConfidence, groundingFactor, readerFor, score } from "./confidence";
import { deterministicExtract } from "./deterministic";
import { fieldSetFor } from "./fieldsets";
import { detectInjection, groundClaim } from "./ground";
import { combineSources, llmExtract, visionExtract, type Claim, type LlmExtraction, type Source } from "./llm-extract";
import type { DocText, Token } from "./types";

export type ObservationDraft = {
  factKey: string; lineNo: number | null; raw: string; value: unknown; confidence: number; grounded: boolean;
  evidence: Evidence[]; readers: Array<"text" | "ocr" | "vision" | "llm">; alt?: { raw: string; value: unknown; reader: "ocr" | "vision" | "llm" };
};
export type ReadReport = {
  observations: ObservationDraft[];
  /** "page|line" or "sheet!row" of lines that talk to an AI (never a source of facts) */
  injectionLines: string[];
  sources: { deterministic: number; llm: number; vision: number; llmSource: Source };
  amber: number; ungrounded: number; unnormalised: string[];
  /** set when a model answer was unavailable: deterministic facts are still here, the document needs a look */
  llmError?: string; docTypeCheck?: string;
};

type Line = Record<string, Claim>;
type Who = "det" | "llm" | "vision";
type Reading = { who: Who; claim: Claim };
type Resolved = { raw: string; value: unknown; ok: boolean; grounded: boolean; regrounded: boolean; evidence: Evidence[]; conf: number; who: Who };

/** A document that never states "Currency: USD" still says "(USD)" in a column header or "US$" before an amount: the most frequent wins. */
export function detectCurrency(text: DocText): string | undefined {
  const count = new Map<string, number>();
  const CODES = new Set(["USD", "EUR", "GBP", "JPY", "INR", "AED", "CAD", "AUD", "SGD", "HKD", "CNY", "CHF", "SEK"]);
  const words = text.format === "xlsx" ? text.cells.map((c) => c.value) : text.tokens.map((t) => t.text);
  for (const w of words) {
    const m = /^[(\[]?([A-Z]{3})[)\]:,]?$/.exec(w) ?? /^([A-Z]{3})\d/.exec(w);
    if (m && CODES.has(m[1])) count.set(m[1], (count.get(m[1]) ?? 0) + 1);
    else if (/^US\$/.test(w)) count.set("USD", (count.get("USD") ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const lineKey = (l: Line | undefined): string => (l?.style_no?.raw ? `s:${refKey(l.style_no.raw)}` : l?.description?.raw ? `d:${fold(l.description.raw).slice(0, 60)}` : "");
const lineDesc = (l: Line | undefined): string => l?.description?.raw ?? "";
type LineSet = Partial<Record<Who, Line>>;

/** Pair each reader's line items with the first reader that has any: by style no., else by description, else (no information at all) by position. */
export function alignLines(det: Line[], llm: Line[], vision: Line[]): LineSet[] {
  const lead: Who = det.length ? "det" : llm.length ? "llm" : "vision";
  const lists: Record<Who, Line[]> = { det, llm, vision };
  const sets: LineSet[] = lists[lead].map((l) => ({ [lead]: l }));
  const anyLine = (s: LineSet): Line | undefined => s.det ?? s.llm ?? s.vision;
  for (const who of ["det", "llm", "vision"] as const) {
    if (who === lead) continue;
    lists[who].forEach((l, i) => {
      const k = lineKey(l);
      let idx = k ? sets.findIndex((s) => !s[who] && lineKey(anyLine(s)) === k) : -1;
      if (idx < 0 && lineDesc(l)) idx = sets.findIndex((s) => !s[who] && lineDesc(anyLine(s)) && tokenSetRatio(lineDesc(anyLine(s)), lineDesc(l)) >= 0.8);
      if (idx < 0 && !k && !lineDesc(l) && sets[i] && !sets[i][who]) idx = i; // nothing to match on: position is all we have
      if (idx < 0) sets.push({ [who]: l }); else sets[idx][who] = l;
    });
  }
  return sets;
}

const DEGRADE = new Set(["E_FIXTURE_MISSING", "E_LLM_SCHEMA", "E_AUTH"]);
async function tolerant<T>(run: () => Promise<T>, onError: (code: string) => void, empty: T): Promise<T> {
  try { return await run(); } catch (e) {
    if (e instanceof NqError && DEGRADE.has(e.code)) { onError(e.code); return empty; }
    throw e; // E_LLM_BUDGET and real bugs: the job is retried, not silently degraded
  }
}

export async function extractObservations(text: DocText, docType: DocType, o: { documentId: string; png?: Buffer; ctx?: LlmCtx }): Promise<ReadReport> {
  const fs = fieldSetFor(docType);
  const det = deterministicExtract(text, docType);
  let llmError: string | undefined;
  const none: LlmExtraction = { fields: {}, lines: [], source: "none" };
  const llm = await tolerant(() => llmExtract(text, docType, o.ctx), (c) => { llmError ??= c; }, none);
  const vision = text.format === "image" && o.png ? await tolerant(() => visionExtract(o.png!, docType, o.ctx), (c) => { llmError ??= c; }, none) : null;
  const untrusted = new Set(detectInjection(text));
  const tokenById = new Map<string, Token>(text.tokens.map((t) => [t.id, t]));
  const ocrReader = text.format === "image";

  // the document's currency (money values without a symbol are read in it): only from a claim that is really printed
  let ccy: string | undefined;
  for (const c of [det.fields["totals.currency"], llm.fields["totals.currency"], vision?.fields["totals.currency"]]) {
    if (!c?.raw) continue;
    const n = normaliseFact("totals.currency", c.raw);
    if (n.ok && groundClaim(text, o.documentId, c.raw, c.tokens, untrusted).grounded) { ccy = String(n.value); break; }
  }
  ccy ??= detectCurrency(text);

  const resolve = (key: string, r: Reading): Resolved | null => {
    if (!r.claim.raw) return null;
    const g = groundClaim(text, o.documentId, r.claim.raw, r.claim.tokens, untrusted);
    const n = normaliseFact(key, r.claim.raw, { currency: ccy });
    const cited = g.used.map((id) => tokenById.get(id)).filter((t): t is Token => !!t);
    const reader = r.who === "vision" ? "vision" : readerFor(text);
    return { raw: r.claim.raw, value: n.ok ? n.value : null, ok: n.ok, grounded: g.grounded, regrounded: g.regrounded, evidence: g.evidence, conf: baseConfidence(reader, text, cited) * groundingFactor(g), who: r.who };
  };
  const readersOf = (who: Who): ObservationDraft["readers"] => (who === "det" ? [ocrReader ? "ocr" : "text"] : who === "llm" ? [ocrReader ? "ocr" : "text", "llm"] : ["vision"]);
  const agree = (key: string, a: Resolved, b: Resolved): boolean => {
    if (a.value === null || b.value === null) return a.raw.trim() === b.raw.trim();
    const v = compareObservation(key, { raw: a.raw, value: a.value }, { raw: b.raw, value: b.value });
    return v === "match" || v === "close";
  };

  const merge = (key: string, readings: Reading[], lineNo: number | null): ObservationDraft | null => {
    const rs = readings.map((r) => resolve(key, r)).filter((r): r is Resolved => !!r);
    if (!rs.length) return null;
    // best reading: usable (normalised) first, then grounded, then confident (deterministic first on a tie)
    const rank = (r: Resolved) => (r.ok ? 4 : 0) + (r.grounded ? 2 : 0) + (r.who === "det" ? 0.1 : 0) + r.conf / 10;
    const best = [...rs].sort((a, b) => rank(b) - rank(a))[0];
    // digital text: the deterministic reading is exact, so it wins whenever it is usable and printed; a photo's "deterministic" is only regex over OCR
    const detR = rs.find((r) => r.who === "det");
    const primary = !ocrReader && detR && detR.ok && detR.grounded ? detR : best;
    const others = rs.filter((r) => r !== primary);
    const disagreeing = others.find((x) => !agree(key, primary, x));
    const supporters = others.filter((x) => agree(key, primary, x));
    const groundedSupporter = primary.grounded ? undefined : supporters.filter((x) => x.grounded).sort((a, b) => b.conf - a.conf)[0];
    const base = Math.max(primary.conf, ...supporters.map((x) => x.conf)); // independent readers that agree: as sure as the surest of them
    let confidence = score(base, 1, agreementFactor(others.length ? !disagreeing : null));
    if (!primary.ok) confidence = Math.min(confidence, 0.3); // could not be normalised: shown, never trusted
    const alt = disagreeing ? { raw: disagreeing.raw, value: disagreeing.value, reader: (disagreeing.who === "vision" ? "vision" : ocrReader ? "ocr" : "llm") as "ocr" | "vision" | "llm" } : undefined;
    const proof = groundedSupporter ?? primary; // an agreeing reading that IS printed proves the value; the evidence comes from it
    return {
      factKey: key, lineNo, raw: primary.raw, value: primary.value, confidence, grounded: proof.grounded, evidence: proof.evidence,
      readers: [...new Set([primary, ...supporters].flatMap((r) => readersOf(r.who)))], ...(alt ? { alt } : {}),
    };
  };

  const out: ObservationDraft[] = [];
  const push = (d: ObservationDraft | null) => { if (d) out.push(d); };
  const field = (k: string): Reading[] => [
    ...(det.fields[k] ? [{ who: "det" as const, claim: det.fields[k] }] : []), ...(llm.fields[k] ? [{ who: "llm" as const, claim: llm.fields[k] }] : []), ...(vision?.fields[k] ? [{ who: "vision" as const, claim: vision.fields[k] }] : []),
  ];
  for (const k of new Set([...fs.keys, ...Object.keys(det.fields)])) if (factDef(k)) push(merge(k, field(k), null));

  alignLines(det.lines, llm.lines, vision?.lines ?? []).forEach((set, i) => {
    const lineKeys = new Set(fs.lineKeys.concat(...[set.det, set.llm, set.vision].map((l) => Object.keys(l ?? {}))));
    for (const lk of lineKeys) {
      const key = `lines[${i}].${lk}`;
      if (!factDef(templateKey(key))) continue;
      const rs: Reading[] = [];
      if (set.det?.[lk]) rs.push({ who: "det", claim: set.det[lk] });
      if (set.llm?.[lk]) rs.push({ who: "llm", claim: set.llm[lk] });
      if (set.vision?.[lk]) rs.push({ who: "vision", claim: set.vision[lk] });
      push(merge(key, rs, i));
    }
  });
  return {
    observations: out, injectionLines: [...untrusted], ...(llmError ? { llmError } : {}), docTypeCheck: llm.docTypeCheck,
    sources: { deterministic: Object.keys(det.fields).length + det.lines.reduce((a, l) => a + Object.keys(l).length, 0), llm: Object.keys(llm.fields).length, vision: vision ? Object.keys(vision.fields).length : 0, llmSource: combineSources([llm.source, vision?.source ?? "none"]) },
    amber: out.filter((x) => x.confidence < AMBER_BELOW).length, ungrounded: out.filter((x) => !x.grounded).length, unnormalised: out.filter((x) => x.value === null).map((x) => x.factKey),
  };
}
