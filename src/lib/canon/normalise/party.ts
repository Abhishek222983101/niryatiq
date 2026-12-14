import { editRatio, fold, similarity } from "./text";

const SUFFIX = /\b(ltd|limited|pvt|private|llp|llc|inc|incorporated|corp|corporation|company|co|plc|gmbh|ag|kg|kk|sa|bv|nv|ab|pte|sdn|bhd|fze|fzco|oy|as)\b/g;

/** Lower-case, no punctuation, no legal suffix: "Thames Street Apparel Ltd." → "thames street apparel". */
export function normaliseParty(name: string | null | undefined): string {
  if (!name) return "";
  const undotted = name.replace(/\b(?:[A-Za-z]\.){2,}/g, (m) => m.replace(/\./g, "")); // K.K. → KK, S.A. → SA
  return fold(undotted).replace(SUFFIX, " ").replace(/\s+/g, " ").trim();
}

export const partySimilarity = (a: string, b: string): number => similarity(normaliseParty(a), normaliseParty(b));

/**
 * match: identical text · close: same name after normalising, trigram ≥ 0.85, or edit ratio ≥ 0.92 (SPEC §3) · mismatch otherwise.
 * "THAMES STREET APPAREL LIMITED" vs "Thames Street Apparel Ltd" → close.
 */
export function compareParties(a: string, b: string): "match" | "close" | "mismatch" | "unavailable" {
  const na = normaliseParty(a), nb = normaliseParty(b);
  if (!na || !nb) return "unavailable";
  if (a.trim() === b.trim()) return "match";
  if (na === nb || similarity(na, nb) >= 0.85 || editRatio(na, nb) >= 0.92) return "close"; // typo-tolerant (SPEC §3)
  return "mismatch";
}

/** GSTIN: 15 chars, state code + PAN + entity + Z + checksum char. Format only (the checksum is not verified). */
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const normaliseGstin = (raw: string | null | undefined): string | null => {
  const s = raw?.normalize("NFKC").replace(/[^A-Za-z0-9]/g, "").toUpperCase() ?? ""; // OCR leaves stray marks: keep letters and digits only
  return GSTIN_RE.test(s) ? s : null;
};
/** IEC: 10 characters, PAN-based [VERIFY exact rule, Q-F10 family]. */
export const IEC_RE = /^[A-Z0-9]{10}$/;
export const normaliseIec = (raw: string | null | undefined): string | null => {
  const s = raw?.normalize("NFKC").replace(/[^A-Za-z0-9]/g, "").toUpperCase() ?? "";
  return IEC_RE.test(s) ? s : null;
};
/** AD code: 7–14 digits [VERIFY length, Q-F10]. */
export const normaliseAdCode = (raw: string | null | undefined): string | null => {
  const s = raw?.replace(/[^0-9]/g, "") ?? "";
  return /^\d{7,14}$/.test(s) ? s : null;
};
