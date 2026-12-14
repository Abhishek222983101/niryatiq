import { dec, toString } from "@/lib/core/decimal";

export type NumberLocale = "auto" | "us" | "eu";

/**
 * Parse a printed number into a canonical decimal string ("1840", "1840.5"), or null.
 * Handles 1,840.00 · 1.840,00 (EU) · 1,84,000 (Indian grouping) · 1 840,5 · 1'840.50 · (1,000) negatives.
 * `auto` reads a single "," followed by exactly 3 digits as a thousands separator (en-IN default) and a
 * single "." as a decimal point; pass `eu` when the document is known to use the European style.
 */
export function parseNumber(raw: string | number | null | undefined, locale: NumberLocale = "auto"): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? toString(dec(raw)) : null;
  let s = raw.normalize("NFKC").trim();
  if (!s) return null;
  const negParen = /^\(.*\)$/.test(s);
  s = s.replace(/[^\d.,\-+\s'’]/g, "");
  const neg = negParen || /^\s*-/.test(s) || /-\s*$/.test(s);
  s = s.replace(/[-+]/g, "").replace(/(?<=\d)[\s'’](?=\d)/g, "").replace(/[\s'’]/g, "");
  if (!/\d/.test(s)) return null;

  const commas = (s.match(/,/g) ?? []).length;
  const dots = (s.match(/\./g) ?? []).length;
  let out: string;
  if (commas && dots) {
    const lastComma = s.lastIndexOf(","), lastDot = s.lastIndexOf(".");
    const decimalSep = lastComma > lastDot ? "," : ".";
    const thousandsSep = decimalSep === "," ? "." : ",";
    out = s.split(thousandsSep).join("").replace(decimalSep, ".");
  } else if (commas) {
    const after = s.length - s.lastIndexOf(",") - 1;
    if (commas > 1) out = s.replace(/,/g, "");
    else if (after === 3 && locale !== "eu") out = s.replace(",", "");
    else out = s.replace(",", ".");
  } else if (dots) {
    const after = s.length - s.lastIndexOf(".") - 1;
    if (dots > 1) out = s.replace(/\./g, "");
    else if (locale === "eu" && after === 3) out = s.replace(".", "");
    else out = s;
  } else out = s;

  if (!/^\d*\.?\d+$|^\d+\.$/.test(out)) return null;
  if (out.endsWith(".")) out = out.slice(0, -1);
  if (out.startsWith(".")) out = "0" + out;
  const d = dec(out);
  return toString(neg && d.n !== 0n ? { n: -d.n, s: d.s } : d);
}

/** Convenience: parse then Number(); null when unparseable. Use only where float precision is fine. */
export const parseNumeric = (raw: string | number | null | undefined, locale: NumberLocale = "auto"): number | null => {
  const s = parseNumber(raw, locale);
  return s === null ? null : Number(s);
};
