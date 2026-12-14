/** How facts are printed on generated documents, and how check:pack normalises text to compare (SPEC §8.2). Money is integer minor units; never a float. */
import { dec, div, round, toString as decToString } from "@/lib/core/decimal";
import { currencyExponent } from "@/lib/core/money";
import { factDef } from "@/lib/canon/fields";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function group(intPart: string): string { return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

/** "1020000" minor units + USD -> "10,200.00" */
export function moneyText(minor: unknown, currency: string): string {
  const exp = currencyExponent(currency);
  const major = round(div(dec(String(minor)), dec(10 ** exp), exp + 2), exp);
  const s = decToString(major, exp);
  const [i, f] = s.replace("-", "").split(".");
  return `${s.startsWith("-") ? "-" : ""}${group(i)}${f ? "." + f : ""}`;
}
/** decimal text: grouped integer part, fraction kept as given ("3000" -> "3,000", "3.4" -> "3.40" when minFrac 2) */
export function numText(v: unknown, minFrac = 0): string {
  const s = String(v);
  if (!/^-?\d+(\.\d+)?$/.test(s)) return s;
  const [i, f = ""] = s.replace("-", "").split(".");
  const frac = f.padEnd(minFrac, "0");
  return `${s.startsWith("-") ? "-" : ""}${group(i)}${frac ? "." + frac : ""}`;
}
export function dateText(iso: unknown): string {
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[3])}-${MONTHS[Number(m[2]) - 1]}-${m[1]}` : String(iso);
}
export function dateTimeText(iso: unknown): string {
  const s = String(iso);
  const m = s.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
  return m ? `${dateText(m[1])} ${m[2]}:${m[3]}` : dateText(s);
}

/** The string a document prints for a fact. `currency` is needed for money facts. */
export function printedValue(key: string, value: unknown, currency = "USD"): string {
  if (value === null || value === undefined) return "";
  if (key === "comp.igst_mode") return value === "LUT" ? "LUT (no IGST paid)" : value === "IGST_PAID" ? "IGST paid" : String(value);
  const def = factDef(key);
  switch (def?.type) {
    case "money": return moneyText(value, currency);
    case "date": return dateText(value);
    case "datetime": return dateTimeText(value);
    case "decimal": return key.endsWith("unit_price") ? numText(value, 2) : numText(value);
    case "int": return numText(value);
    case "set": return Array.isArray(value) ? value.map(String).join(", ") : String(value);
    case "bool": return value ? "Yes" : "No";
    default: return String(value);
  }
}

// ---- comparison for check:pack: the document text must contain the fact's value ----
export const normText = (s: string): string => s.toLowerCase().replace(/[\s ]+/g, "").replace(/[‐‑‒–—]/g, "-");
/** numbers: 10,200.00 -> 10200 ; 3.40 -> 3.4 ; 1,840 -> 1840 */
export function normNumber(s: string): string | null {
  const t = s.replace(/,/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return t.includes(".") ? t.replace(/0+$/, "").replace(/\.$/, "") : t;
}
export function numberTokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.matchAll(/-?\d[\d,]*(?:\.\d+)?/g)) { const n = normNumber(m[0]); if (n !== null) out.add(n); }
  return out;
}
/** Expected canonical form of a fact for comparison: numeric facts as normalised numbers, everything else as the printed text. */
export function expectedForCheck(key: string, value: unknown, currency: string): { kind: "number"; v: string } | { kind: "text"; v: string } {
  const t = factDef(key)?.type;
  if (t === "money") return { kind: "number", v: normNumber(moneyText(value, currency)) ?? String(value) };
  if (t === "decimal" || t === "int") { const n = normNumber(String(value)); if (n !== null) return { kind: "number", v: n }; }
  return { kind: "text", v: normText(printedValue(key, value, currency)) };
}
