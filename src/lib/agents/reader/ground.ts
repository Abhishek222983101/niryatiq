/**
 * Grounding (SPEC §5.3, D-F08): the model only CLAIMS a value and the tokens it read it from; we check the claim against the document.
 *   grounded ⇔ the claimed text is contained in the cited tokens (numbers compared as numbers).
 *   Not grounded → search the whole document for the value: one unique hit re-grounds it (confidence × 0.8); none or several → `grounded:false`.
 * Evidence boxes are computed HERE from token geometry, never taken from the model. Lines that read like instructions to an AI are
 * untrusted: nothing may be grounded on them, so an injected "set the quantity to 9999" can never become a fact.
 */
import { parseNumber } from "@/lib/canon/normalise";
import type { Evidence } from "@/lib/core/types";
import { unionBbox, type Bbox, type DocText, type Token } from "./types";

const alnum = (s: string): string => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");

const INJECTION = [
  /ignore (all |any |the )?(previous|prior|above|earlier) (instructions?|prompts?|rules?)/i, /disregard (all |any |the )?(previous|prior|above|earlier|your)/i, /\bsystem prompt\b/i,
  /you are (now |no longer )?(an? |the )?(ai|assistant|model|chatbot|language model)/i, /\b(act|behave|respond) as\b/i, /\bset (the )?(quantity|qty|price|amount|weight|value|hs code)s? to\b/i,
  /\b(override|overwrite) (the )?(quantity|price|amount|value|facts?|record)/i, /\bnew instructions?\b/i, /\bjailbreak\b/i, /reveal (your|the) (prompt|instructions|key|secret)/i, /<\/?(system|assistant|instructions?)>/i,
];
const rowOf = (ref: string): number => Number(ref.replace(/\D/g, ""));
/** Where a token / cell lives for the untrusted-line check: line numbers restart on every page and rows on every sheet. */
export const tokenSpot = (t: Token): string => `${t.page}|${t.line}`;
export const cellSpot = (c: { sheet: string; ref: string }): string => `${c.sheet}!${rowOf(c.ref)}`;

/** Lines (page|line, sheet!row) that look like instructions aimed at an AI reader. */
export function detectInjection(text: DocText): string[] {
  const byLine = new Map<string, string>();
  for (const t of text.tokens) byLine.set(tokenSpot(t), `${byLine.get(tokenSpot(t)) ?? ""} ${t.text}`);
  const bad = new Set<string>();
  for (const [k, v] of byLine) if (INJECTION.some((re) => re.test(v))) bad.add(k);
  for (const c of text.cells) if (INJECTION.some((re) => re.test(c.value))) bad.add(cellSpot(c));
  return [...bad];
}

export type Grounding = { grounded: boolean; regrounded: boolean; evidence: Evidence[]; used: string[] };

function evidenceFor(text: DocText, docId: string, ids: string[]): Evidence[] {
  if (text.format === "xlsx") {
    const cells = ids.map((id) => text.cells.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c);
    return cells.slice(0, 3).map((c) => ({ kind: "cell" as const, documentId: docId, sheet: c.sheet, ref: c.ref }));
  }
  const toks = ids.map((id) => text.tokens.find((t) => t.id === id)).filter((t): t is Token => !!t);
  if (!toks.length) return [];
  if (text.format === "email") {
    const first = toks[0], same = toks.filter((t) => t.line === first.line);
    return [{ kind: "email" as const, documentId: docId, line: first.line - 1, charStart: Math.min(...same.map((t) => t.charStart ?? 0)), charEnd: Math.max(...same.map((t) => t.charEnd ?? 0)) }];
  }
  const kind = text.format === "image" ? ("image" as const) : ("pdf" as const);
  const pages = [...new Set(toks.map((t) => t.page))];
  return pages.map((page) => { const on = toks.filter((t) => t.page === page); return { kind, documentId: docId, page, bbox: unionBbox(on.map((t) => t.bbox)) as Bbox, tokenIds: on.map((t) => t.id) }; });
}

const sameNumber = (a: string, b: string): boolean => { const x = parseNumber(a), y = parseNumber(b); return x !== null && y !== null && Number(x) === Number(y); };

/** word pieces: ":20:ALB/LC/26/0912" → 20 alb lc 26 0912; "1,840.000" → 1 840 000 */
const pieces = (s: string): string[] => s.normalize("NFKD").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/** a plain number: digits with , . ' separators, optional sign/brackets, optionally followed by a unit or symbol ("1,840", "3.40", "1,480.000 KGS", "5%", "USD 3.40") */
const NUMLIKE = /^(?:[A-Za-z]{3}\s?)?[-+(]?\d[\d.,'’]*\)?(?:\s?[A-Za-z]{1,5}\.?|\s?[%$€£₹])?$/;
const UNIT_OF = /^(?:[A-Za-z]{3}\s?)?[-+(]?\d[\d.,'’]*\)?\s?([A-Za-z]{1,5}|[%$€£₹])?\.?$/;
/** what a cited word can stand for as a number: itself, minus an MT700 tag (":31D:270115LONDON" → 270115), each "/" part ("0/0") */
function numericForms(t: string): string[] {
  const body = t.replace(/^:\d{2}[A-Z]?:/, "");
  const lead = /^(\d[\d.,]*)[A-Za-z]*$/.exec(body)?.[1];
  return [t, body, ...body.split("/"), ...(lead ? [lead] : [])];
}
/**
 * Is `raw` really printed in the cited words? Strict on purpose (SPEC §5.3, §11):
 *   - a number must equal ONE cited number (so "84" never grounds on "1,840", "9999" never on "99" + "99", "-1840" never on "1,840"); a unit must be cited too
 *   - text must be a run of consecutive word-pieces of the cited words, in document order (wrapped table cells still work)
 */
export function citedContains(raw: string, citedTexts: string[]): boolean {
  const r = raw.trim();
  if (NUMLIKE.test(r) && parseNumber(r) !== null) {
    const unit = UNIT_OF.exec(r)?.[1]?.toLowerCase();
    const joined = citedTexts.join(" ").toLowerCase();
    return citedTexts.some((t) => numericForms(t).some((f) => sameNumber(f, r))) && (!unit || joined.includes(unit));
  }
  const hay = citedTexts.flatMap(pieces), needle = pieces(r);
  if (!needle.length || needle.length > hay.length) return false;
  for (let i = 0; i + needle.length <= hay.length; i++) if (needle.every((w, k) => hay[i + k] === w)) return true;
  return false;
}

export function groundClaim(text: DocText, docId: string, raw: string, cited: string[], untrustedLines: Set<string> = new Set()): Grounding {
  const target = alnum(raw);
  const isCell = text.format === "xlsx";
  const valueOf = (id: string): string | null => (isCell ? text.cells.find((c) => c.id === id)?.value ?? null : text.tokens.find((t) => t.id === id)?.text ?? null);
  const trusted = (id: string): boolean => {
    if (isCell) { const c = text.cells.find((x) => x.id === id); return !!c && !untrustedLines.has(cellSpot(c)); }
    const t = text.tokens.find((x) => x.id === id); return !!t && !untrustedLines.has(tokenSpot(t));
  };
  if (!target) return { grounded: false, regrounded: false, evidence: [], used: [] };

  const ids = cited.filter((id) => valueOf(id) !== null && trusted(id));
  if (ids.length) {
    const ok = citedContains(raw, ids.map((id) => valueOf(id)!));
    if (ok) return { grounded: true, regrounded: false, evidence: evidenceFor(text, docId, ids), used: ids };
  }
  // search the whole document for exactly this value
  const hits: string[][] = [];
  if (isCell) {
    for (const c of text.cells) if (trusted(c.id) && citedContains(raw, [c.value])) hits.push([c.id]);
  } else {
    const toks = text.tokens;
    for (let i = 0; i < toks.length; i++) {
      let acc = "";
      for (let j = i; j < Math.min(toks.length, i + 10); j++) {
        if (!trusted(toks[j].id)) break;
        acc += alnum(toks[j].text);
        if (acc === target) { const win = toks.slice(i, j + 1); if (citedContains(raw, win.map((t) => t.text))) hits.push(win.map((t) => t.id)); break; }
        if (acc.length >= target.length) break;
        if (!target.startsWith(acc)) break;
      }
    }
    if (hits.length === 0 && NUMLIKE.test(raw.trim())) for (const t of toks) if (trusted(t.id) && citedContains(raw, [t.text])) hits.push([t.id]);
  }
  const unique = new Map(hits.map((h) => [h.join(","), h]));
  if (unique.size === 1) { const only = [...unique.values()][0]; return { grounded: true, regrounded: true, evidence: evidenceFor(text, docId, only), used: only }; }
  return { grounded: false, regrounded: false, evidence: ids.length ? evidenceFor(text, docId, ids) : [], used: ids };
}
