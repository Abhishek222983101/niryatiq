export const INCOTERMS_2020 = ["EXW", "FCA", "CPT", "CIP", "DAP", "DPU", "DDP", "FAS", "FOB", "CFR", "CIF"] as const;
export type Incoterm = (typeof INCOTERMS_2020)[number];
const ALIAS: Record<string, Incoterm> = { "C&F": "CFR", CNF: "CFR", "C AND F": "CFR", DAT: "DPU", "EX WORKS": "EXW", "EX-WORKS": "EXW" };

/** "FOB Tuticorin" · "F.O.B." · "CIF, Felixstowe" → { code, place }. "C&F" maps to CFR, "DAT" to DPU (2020). */
export function parseIncoterm(raw: string | null | undefined): { code: Incoterm; place: string | null; legacy?: string } | null {
  if (!raw) return null;
  const s = raw.normalize("NFKC").trim().toUpperCase().replace(/\bINCOTERMS?\s*(2010|2020)?\b/g, " ").replace(/\./g, "");
  const m = s.match(/^\s*(C&F|C AND F|EX[- ]WORKS|[A-Z]{3})\b[\s,:\-]*(.*)$/);
  if (!m) return null;
  const tok = m[1];
  const code = (ALIAS[tok] ?? (INCOTERMS_2020 as readonly string[]).includes(tok) ? (ALIAS[tok] ?? tok) : null) as Incoterm | null;
  if (!code) return null;
  const place = m[2].trim().replace(/\s+/g, " ");
  const title = (w: string) => w.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  return { code, place: place ? title(place) : null, ...(ALIAS[tok] ? { legacy: tok } : {}) };
}
