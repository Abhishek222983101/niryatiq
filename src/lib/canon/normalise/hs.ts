export type HsParts = { digits: string; length: number; hs2: string; hs4: string; hs6: string | null; hs8: string | null; valid8: boolean };

/** "6109.10.00" · "6109 10" · "HS 61091000" → digits and the 2/4/6/8-digit levels. Chapter must be 01–97 (77 unused). */
export function parseHs(raw: string | null | undefined): HsParts | null {
  if (!raw) return null;
  const digits = raw.normalize("NFKC").replace(/\D/g, "");
  if (digits.length < 2 || digits.length > 10) return null;
  const hs2 = digits.slice(0, 2);
  const ch = +hs2;
  const chapterOk = ch >= 1 && ch <= 97 && ch !== 77;
  return {
    digits, length: digits.length, hs2, hs4: digits.slice(0, 4),
    hs6: digits.length >= 6 ? digits.slice(0, 6) : null,
    hs8: digits.length >= 8 ? digits.slice(0, 8) : null,
    valid8: digits.length === 8 && chapterOk,
  };
}

export const normaliseHs8 = (raw: string | null | undefined): string | null => { const p = parseHs(raw); return p?.valid8 ? p.digits : null; };

/** How two HS codes relate (SPEC §3): same 8 digits = match, same HS6 but different 7–8 = close, else mismatch. */
export function compareHs(rawA: string, rawB: string): "match" | "close" | "mismatch" | "unavailable" {
  const a = parseHs(rawA), b = parseHs(rawB);
  if (!a || !b) return "unavailable";
  if (a.digits === b.digits) return "match";
  if (a.hs6 && b.hs6 && a.hs6 === b.hs6) return "close";
  return "mismatch";
}

/** Chapters 61–63 are the RoSCTL apparel chapters (SPEC §7; the rate itself stays unverified until sourced). */
export const isApparelChapter = (hs: string): boolean => /^6[123]/.test(hs);
