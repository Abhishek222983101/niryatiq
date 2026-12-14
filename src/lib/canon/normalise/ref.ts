/** Document references: PO, invoice, LC, booking numbers. */
const PREFIX = /^(?:invoice|inv|po|p\.o\.|order|lc|l\/c|booking|bkg|ref)?\s*(?:no|number|#)?\s*[.:#-]*\s*/i;

/** Trim, upper-case, collapse spaces. Keeps separators: "EXP/118" stays "EXP/118". */
export const cleanRef = (raw: string | null | undefined): string => (raw ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toUpperCase();

/**
 * Comparison key: drops '#', spaces and leading zeros inside numeric runs, but never a prefix like "EXP/".
 * "PO 0045" ≈ "PO45" (same key) while "EXP/118" ≠ "118" (SB005 depends on that difference).
 */
export function refKey(raw: string | null | undefined): string {
  return cleanRef(raw).replace(/[#\s]/g, "").replace(/(?<![0-9])0+(?=[0-9])/g, "");
}

/** Strip a leading label ("Invoice No: EXP/118" → "EXP/118"). Only used on text read from a field; never applied to comparisons. */
export function stripRefLabel(raw: string): string {
  const s = raw.normalize("NFKC").trim();
  const m = s.match(/^(?:invoice|inv|purchase order|p\.?o\.?|order|l\/c|lc|booking|bkg)\s*(?:no\.?|number|#)\s*[:.\-]?\s*(.+)$/i);
  return (m ? m[1] : s.replace(PREFIX, (x) => (x.trim() ? x : ""))).trim();
}

/** exact (after trim/case) = match · same key = close · else mismatch. GSTINV must use exact (DOC-002). */
export function compareRefs(a: string, b: string): "match" | "close" | "mismatch" | "unavailable" {
  if (!cleanRef(a) || !cleanRef(b)) return "unavailable";
  if (cleanRef(a) === cleanRef(b)) return "match";
  return refKey(a) === refKey(b) ? "close" : "mismatch";
}
