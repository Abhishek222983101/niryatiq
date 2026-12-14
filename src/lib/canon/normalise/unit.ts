import { dec, mul, toString } from "@/lib/core/decimal";
import { parseNumber } from "./number";

/** Quantity units (UQC). PCS and NOS are interchangeable on paper (SPEC §3: synonym → Close match, not No match). */
const UQC: Record<string, string> = {
  PCS: "PCS", PC: "PCS", PIECE: "PCS", PIECES: "PCS", PCE: "PCS",
  NOS: "NOS", NO: "NOS", NUMBER: "NOS", NUMBERS: "NOS", UNIT: "NOS", UNITS: "NOS", EA: "NOS", EACH: "NOS",
  KGS: "KGS", KG: "KGS", KILOGRAM: "KGS", KILOGRAMS: "KGS", KILO: "KGS", KILOS: "KGS",
  SET: "SET", SETS: "SET", PRS: "PRS", PR: "PRS", PAIR: "PRS", PAIRS: "PRS",
  MTR: "MTR", MTRS: "MTR", M: "MTR", METER: "MTR", METERS: "MTR", METRE: "MTR", METRES: "MTR",
  LTR: "LTR", L: "LTR", LITRE: "LTR", LITRES: "LTR", LITER: "LTR", LITERS: "LTR",
};
/** Groups whose members count the same thing. */
const EQUIV: string[][] = [["PCS", "NOS"]];

export function normaliseUqc(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const k = raw.normalize("NFKC").toUpperCase().replace(/[^A-Z]/g, "");
  return UQC[k] ?? null;
}

export function uqcEquivalent(a: string, b: string): boolean {
  return a === b || EQUIV.some((g) => g.includes(a) && g.includes(b));
}

/** match: same code · close: synonym (PCS≈NOS) or same code written differently · mismatch: different things. */
export function compareUqc(rawA: string, rawB: string): "match" | "close" | "mismatch" | "unavailable" {
  const a = normaliseUqc(rawA), b = normaliseUqc(rawB);
  if (!a || !b) return "unavailable";
  if (a === b) return rawA.trim().toUpperCase() === rawB.trim().toUpperCase() ? "match" : "close";
  return uqcEquivalent(a, b) ? "close" : "mismatch";
}

const W_FACTORS: Array<[RegExp, string]> = [
  [/^(kg|kgs|kilo|kilos|kilogram|kilograms)$/i, "1"],
  [/^(mt|mts|tonne|tonnes|ton|tons|metric ?tons?)$/i, "1000"],
  [/^(g|gm|gms|gram|grams)$/i, "0.001"],
  [/^(lb|lbs|pound|pounds)$/i, "0.45359237"],
];

/** "1,840.000 KGS" → { kg: "1840" }; "2.5 MT" → 2500. No unit → assumed kg. null when unparseable. */
export function parseWeightKg(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.normalize("NFKC").trim().match(/^([\d.,\s'’]+?)\s*([A-Za-z. ]*)$/);
  if (!m) return null;
  const n = parseNumber(m[1]);
  if (n === null) return null;
  const unit = m[2].replace(/\./g, "").trim();
  if (!unit) return n;
  const f = W_FACTORS.find(([re]) => re.test(unit));
  if (!f) return null;
  return toString(mul(dec(n), dec(f[1])));
}

/** Volume: "9.6 CBM" / "9.6 m3" → "9.6". */
export function parseCbm(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.normalize("NFKC").trim().match(/^([\d.,\s]+)\s*(cbm|m3|m³|cu\.? ?m(?:eters?)?)?$/i);
  return m ? parseNumber(m[1]) : null;
}

