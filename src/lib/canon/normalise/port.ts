import ports from "@data/ports.json";
import { editRatio, fold, similarity } from "./text";

export type Port = { code: string; name: string; country: string; mode: "sea" | "air" | "both"; aliases: string[] };
export type PortMatch = { code: string; name: string; country: string; matchedBy: "code" | "name" | "alias" | "contains" | "fuzzy"; confidence: number };

const LIST = ports as Port[];
const BY_CODE = new Map(LIST.map((p) => [p.code, p]));
const STOP = /\b(port of|port|airport|air cargo|air|sea|seaport|icd|international|terminal)\b/g;
const key = (s: string) => fold(s).replace(STOP, " ").replace(/\s+/g, " ").trim();

const NAME_INDEX = new Map<string, { p: Port; by: "name" | "alias" }>();
for (const p of LIST) {
  NAME_INDEX.set(key(p.name), { p, by: "name" });
  for (const a of p.aliases) if (!NAME_INDEX.has(key(a))) NAME_INDEX.set(key(a), { p, by: "alias" });
}
// longest first so "new mangalore" wins over "mangalore", "london gateway" over "london"
const PHRASES = [...NAME_INDEX.keys()].filter((k) => k.length >= 4).sort((a, b) => b.length - a.length);

export const isLocode = (s: string): boolean => /^[A-Z]{2}[A-Z0-9]{3}$/.test(s);
export const portByCode = (code: string): Port | undefined => BY_CODE.get(code.toUpperCase());

/**
 * Printed port text → UN/LOCODE. Order: embedded/explicit code → exact name or alias → alias phrase contained
 * in the text ("V.O. Chidambaranar Port, Tuticorin" → INTUT) → fuzzy trigram ≥ 0.80. Returns null when unknown.
 */
export function resolvePort(raw: string | null | undefined): PortMatch | null {
  if (!raw) return null;
  const text = raw.normalize("NFKC").trim();
  const out = (p: Port, matchedBy: PortMatch["matchedBy"], confidence: number): PortMatch => ({ code: p.code, name: p.name, country: p.country, matchedBy, confidence });

  for (const tok of text.toUpperCase().split(/[^A-Z0-9]+/)) {
    if (tok.length === 5 && isLocode(tok) && BY_CODE.has(tok)) return out(BY_CODE.get(tok)!, "code", 1);
  }
  const k = key(text);
  if (!k) return null;
  const exact = NAME_INDEX.get(k);
  if (exact) return out(exact.p, exact.by, 0.98);
  const padded = ` ${k} `;
  for (const ph of PHRASES) if (padded.includes(` ${ph} `)) return out(NAME_INDEX.get(ph)!.p, "contains", 0.9);
  let best: { p: Port; s: number } | null = null;
  for (const [name, { p }] of NAME_INDEX) {
    const s = Math.max(similarity(k, name), name.length >= 7 ? editRatio(k, name) : 0); // one-letter typos: "Felixtowe"
    if (s >= 0.8 && (!best || s > best.s)) best = { p, s };
  }
  return best ? out(best.p, "fuzzy", Math.round(best.s * 100) / 100) : null;
}

/** Compare two printed ports: same code & same text = match, same code & different text = close, else mismatch. */
export function comparePorts(rawA: string, rawB: string): "match" | "close" | "mismatch" | "unavailable" {
  const a = resolvePort(rawA), b = resolvePort(rawB);
  if (!a || !b) return "unavailable";
  if (a.code !== b.code) return "mismatch";
  return fold(rawA) === fold(rawB) ? "match" : "close";
}
