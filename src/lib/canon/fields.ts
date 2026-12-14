/**
 * Fact registry (SPEC §3). One entry per fact key: value type, normaliser, where it is required,
 * authority order (highest first) and how two printed values are compared.
 *
 * Value representation in `facts.value` / `observations.value`:
 *   decimal → canonical decimal STRING ("1840", "3.4")   money → integer minor units (number)
 *   int → number   bool → boolean   set → string[]   everything else → string
 */
import type { DocType } from "@/lib/core/types";
import { dec, eq as decEq, mul, relDiff, round as decRound, toString, tryDec } from "@/lib/core/decimal";
import { jsonEqual } from "@/lib/core/json";
import { currencyExponent } from "@/lib/core/money";
import {
  compareParties, compareHs, compareRefs, compareUqc, comparePorts, normaliseCurrency, normaliseHs8, normaliseUqc,
  normaliseGstin, normaliseIec, normaliseAdCode, parseDate, parseDateTime, parseMt700Date, parseIncoterm, parseNumber, parseWeightKg, parseCbm,
  resolvePort, cleanRef, tokenSetRatio, parseMoney, parseCountry, fold,
} from "./normalise";

export type FactType = "party" | "text" | "ref" | "date" | "datetime" | "hs8" | "port" | "enum" | "currency" | "uqc" | "decimal" | "money" | "int" | "bool" | "set" | "country" | "gstin" | "iec" | "adcode" | "incoterm";
export type CompareKind = "party" | "ref" | "ref_exact" | "text" | "hs" | "qty" | "uqc" | "price" | "money" | "weight" | "port" | "exact" | "set" | "none";
export type Authority = DocType | "MASTER" | "CUSTOMS" | "HISTORY" | "COMPUTED";

export type FactDef = {
  /** template key; `lines[i].x` stands for every line index */
  key: string;
  type: FactType;
  unit?: string;
  requiredOn: DocType[];
  authority: Authority[];
  compare: CompareKind;
  /** for `enum` */
  values?: readonly string[];
  note?: string;
};

const D = (key: string, type: FactType, requiredOn: DocType[], authority: Authority[], compare: CompareKind, extra: Partial<FactDef> = {}): FactDef => ({ key, type, requiredOn, authority, compare, ...extra });

export const FACTS: FactDef[] = [
  D("exporter.name", "party", ["CI", "PL", "SI", "CHK", "LC"], ["MASTER", "LC", "CI"], "party"),
  D("exporter.address", "text", ["CI", "LC"], ["MASTER", "LC", "CI"], "text"),
  D("exporter.iec", "iec", ["CI", "CHK"], ["MASTER"], "exact"),
  D("exporter.gstin", "gstin", ["CI", "GSTINV", "CHK"], ["MASTER"], "exact"),
  D("exporter.ad_code", "adcode", ["CHK"], ["MASTER"], "exact"),
  D("buyer.name", "party", ["PO", "CI", "PL", "LC"], ["LC", "PO", "CI"], "party"),
  D("buyer.address", "text", ["PO", "CI", "LC"], ["LC", "PO", "CI"], "text"),
  D("buyer.country", "country", ["PO", "CI"], ["LC", "PO", "CI"], "exact"),
  D("consignee.name", "party", ["CI", "SI", "BL"], ["LC", "PO", "CI"], "party"),
  D("consignee.address", "text", ["CI", "SI", "BL"], ["LC", "PO", "CI"], "text"),
  D("notify.name", "party", ["SI", "BL"], ["LC", "PO", "SI"], "party"),
  D("supplier.name", "party", ["SUPINV", "CHK"], ["SUPINV"], "party"),
  D("supplier.gstin", "gstin", ["SUPINV", "CHK"], ["SUPINV"], "exact"),
  D("supplier.address", "text", ["SUPINV"], ["SUPINV"], "text"),
  D("supplier.state", "text", ["SUPINV"], ["SUPINV"], "text"),
  D("cha.name", "party", [], ["MASTER"], "party"),
  D("cha.email", "text", [], ["MASTER"], "exact"),
  D("ref.po_no", "ref", ["PO", "CI"], ["PO"], "ref"),
  D("ref.po_date", "date", ["PO", "CI"], ["PO"], "exact"),
  D("ref.invoice_no", "ref", ["CI", "PL", "SI", "CHK"], ["CI"], "ref"),
  D("ref.invoice_date", "date", ["CI", "PL", "CHK"], ["CI"], "exact"),
  D("ref.gst_invoice_no", "ref", ["GSTINV"], ["GSTINV"], "ref_exact", { note: "must equal ref.invoice_no exactly (DOC-002 / SB005)" }),
  D("ref.lc_no", "ref", ["LC", "CI"], ["LC"], "exact"),
  D("ref.lc_expiry", "date", ["LC"], ["LC"], "exact"),
  D("ref.lc_latest_shipment", "date", ["LC"], ["LC"], "exact"),
  D("ref.lc_partial_allowed", "bool", ["LC"], ["LC"], "exact"),
  D("ref.lc_tolerance_pct", "decimal", ["LC"], ["LC"], "exact", { unit: "%" }),
  D("ref.booking_no", "ref", ["BKG", "SI"], ["BKG"], "ref"),
  D("ref.supplier_invoice_no", "ref", ["SUPINV"], ["SUPINV"], "exact"),
  D("ref.supplier_invoice_date", "date", ["SUPINV"], ["SUPINV"], "exact"),
  D("ref.supplier_gst_rate", "decimal", ["SUPINV"], ["SUPINV"], "exact", { unit: "%" }),
  D("lines[i].style_no", "ref", ["PO", "CI", "PL"], ["PO"], "ref"),
  D("lines[i].description", "text", ["PO", "CI", "PL", "SI", "LC", "CHK"], ["LC", "PO", "CI"], "text"),
  D("lines[i].hs_code", "hs8", ["CI", "PL", "SI", "CHK"], ["MASTER", "CUSTOMS", "CI"], "hs"),
  D("lines[i].qty", "decimal", ["PO", "CI", "PL", "CHK"], ["LC", "PO", "PL", "CI", "SI"], "qty", { note: "ordered: LC > PO · shipped: PL > CI > SI" }),
  D("lines[i].uqc", "uqc", ["PO", "CI", "PL", "CHK"], ["PO", "PL", "CI"], "uqc"),
  D("lines[i].unit_price", "decimal", ["PO", "PI", "CI", "CHK"], ["LC", "PO", "PI", "CI"], "price", { unit: "ccy" }),
  D("lines[i].amount", "money", ["CI"], ["COMPUTED", "CI"], "money"),
  D("totals.qty", "decimal", ["CI", "PL"], ["COMPUTED", "PL", "CI"], "qty"),
  D("totals.amount", "money", ["CI", "LC"], ["COMPUTED", "CI"], "money"),
  D("totals.currency", "currency", ["PO", "CI", "LC"], ["LC", "PO", "CI"], "exact"),
  D("totals.packages", "int", ["PL", "SI", "BKG", "CHK"], ["PL", "CI", "SI"], "exact"),
  D("totals.package_type", "text", ["PL", "SI", "BKG", "CHK"], ["PL", "CI", "SI"], "text"),
  D("totals.pcs_per_package", "decimal", ["PL"], ["PL", "CI", "SI"], "exact"),
  D("totals.gross_kg", "decimal", ["PL", "CI", "SI", "BKG", "CHK"], ["PL", "CI", "SI", "BKG"], "weight", { unit: "kg" }),
  D("totals.net_kg", "decimal", ["PL", "CHK"], ["PL", "CI", "SI", "BKG"], "weight", { unit: "kg" }),
  D("totals.cbm", "decimal", ["PL", "SI", "BKG", "CHK"], ["PL", "CI", "SI", "BKG"], "weight", { unit: "cbm" }),
  D("terms.incoterm", "incoterm", ["PO", "PI", "CI", "LC"], ["LC", "PO", "PI", "CI"], "exact"),
  D("terms.incoterm_place", "text", ["PO", "PI", "CI", "LC"], ["LC", "PO", "PI", "CI"], "port"),
  D("terms.payment", "enum", ["PO", "LC", "CI"], ["LC", "PO"], "exact", { values: ["LC", "TT_ADVANCE", "TT_AFTER", "DP", "DA"] }),
  D("ship.mode", "enum", ["BKG", "SI"], ["BKG", "SI", "PO"], "exact", { values: ["SEA", "AIR"] }),
  D("ship.load", "enum", ["BKG", "SI"], ["BKG", "SI", "PO"], "exact", { values: ["FCL", "LCL"] }),
  D("ship.port_loading", "port", ["PO", "CI", "SI", "BKG", "LC", "CHK"], ["LC", "BKG", "PO", "SI"], "port"),
  D("ship.port_discharge", "port", ["PO", "CI", "SI", "BKG", "LC", "CHK"], ["LC", "BKG", "PO", "SI"], "port"),
  D("ship.country_destination", "country", ["CI", "CHK"], ["LC", "BKG", "PO"], "exact"),
  D("ship.vessel", "text", ["BKG", "SI"], ["BKG"], "exact"),
  D("ship.voyage", "text", ["BKG", "SI"], ["BKG"], "exact"),
  D("ship.etd", "date", ["BKG", "SI"], ["BKG"], "exact"),
  D("ship.si_cutoff", "datetime", ["BKG", "SI"], ["BKG"], "exact"),
  D("ship.container_no", "text", [], ["BKG"], "exact"),
  D("ship.leo_date", "date", [], ["CHK"], "none"),
  D("comp.igst_mode", "enum", ["CI", "GSTINV"], ["MASTER", "CI"], "exact", { values: ["LUT", "IGST_PAID"] }),
  D("comp.lut_ref", "ref", ["CI", "GSTINV"], ["MASTER", "CI"], "exact"),
  D("comp.schemes", "set", ["CHK"], ["CUSTOMS"], "set"),
  D("comp.origin_country", "country", [], ["MASTER"], "exact"),
];

const BY_TEMPLATE = new Map(FACTS.map((f) => [f.key, f]));
const LINE_RE = /^lines\[(\d+)\]\.([a-z_]+)$/;

/** `lines[3].qty` → `lines[i].qty` (and passes other keys through). */
export const templateKey = (key: string): string => { const m = key.match(LINE_RE); return m ? `lines[i].${m[2]}` : key; };
export const lineKey = (i: number, field: string): string => `lines[${i}].${field}`;
export function parseLineKey(key: string): { index: number; field: string } | null { const m = key.match(LINE_RE); return m ? { index: +m[1], field: m[2] } : null; }

export const factDef = (key: string): FactDef | undefined => BY_TEMPLATE.get(templateKey(key));
export const isFactKey = (key: string): boolean => factDef(key) !== undefined;
/** Fact keys a document type must carry (template keys; expand `lines[i]` per aligned line). */
export const requiredFacts = (docType: DocType): FactDef[] => FACTS.filter((f) => f.requiredOn.includes(docType));
export const factsOfGroup = (group: string): FactDef[] => FACTS.filter((f) => f.key.startsWith(group + ".") || f.key.startsWith(group + "["));

/** How documents actually word the enum facts (first match wins, in order). */
const ENUM_SYNONYMS: Record<string, Array<[RegExp, string]>> = {
  "terms.payment": [
    [/\b(l\/?c|letter of credit|documentary credit)\b/i, "LC"], [/\bd\/?p\b|documents against payment/i, "DP"], [/\bd\/?a\b|documents against acceptance/i, "DA"],
    [/advance/i, "TT_ADVANCE"], [/\b(t\/?t|telegraphic)\b.*\d+\s*days|\d+\s*days|after (shipment|b\/?l|invoice)|\bnet\s*\d+/i, "TT_AFTER"],
  ],
  "ship.mode": [[/\b(sea|ocean|vessel|by sea)\b/i, "SEA"], [/\b(air|airfreight|by air)\b/i, "AIR"]],
  "ship.load": [[/\b(fcl|full container)/i, "FCL"], [/\b(lcl|less than container)/i, "LCL"]],
  "comp.igst_mode": [[/\blut\b|letter of undertaking|without payment of (igst|tax)/i, "LUT"], [/igst paid|on payment of igst|with payment of (igst|tax)/i, "IGST_PAID"]],
};

export type Normalised = { ok: true; value: unknown } | { ok: false; reason: string };

/**
 * Printed text → the stored value for this fact. Pure. `ctx.currency` is needed for money/price facts;
 * `ctx.us` reads dates month-first.
 */
export function normaliseFact(key: string, raw: string, ctx: { currency?: string; us?: boolean } = {}): Normalised {
  const def = factDef(key);
  if (!def) return { ok: false, reason: `unknown fact key ${key}` };
  const text = raw.normalize("NFKC").trim();
  if (!text) return { ok: false, reason: "empty" };
  const fail = (reason: string): Normalised => ({ ok: false, reason });
  const ok = (value: unknown): Normalised => ({ ok: true, value });
  switch (def.type) {
    case "party": case "text": return ok(text.replace(/\s+/g, " "));
    case "ref": return ok(cleanRef(text));
    case "date": { const v = parseDate(text, { us: ctx.us }) ?? (/^\d{6}$/.test(text) ? parseMt700Date(text) : null); return v ? ok(v) : fail("not a date"); }
    case "datetime": { const v = parseDateTime(text); return v ? ok(v) : fail("not a date and time"); }
    case "hs8": { const v = normaliseHs8(text); return v ? ok(v) : fail("not a valid 8-digit HS code"); }
    case "port": { const p = resolvePort(text); return p ? ok(p.code) : fail("unknown port"); }
    case "currency": { const v = normaliseCurrency(text); return v ? ok(v) : fail("unknown currency"); }
    case "uqc": { const v = normaliseUqc(text); return v ? ok(v) : fail("unknown unit"); }
    case "gstin": { const v = normaliseGstin(text); return v ? ok(v) : fail("not a valid GSTIN"); }
    case "iec": { const v = normaliseIec(text); return v ? ok(v) : fail("not a valid IEC"); }
    case "adcode": { const v = normaliseAdCode(text); return v ? ok(v) : fail("not a valid AD code"); }
    case "incoterm": { const v = parseIncoterm(text); return v ? ok(v.code) : fail("not an Incoterm"); }
    case "country": { const v = parseCountry(text); return v ? ok(v) : fail("unknown country"); }
    case "enum": {
      const v = text.toUpperCase().replace(/[\s-]+/g, "_");
      if (def.values?.includes(v)) return ok(v);
      for (const [re, code] of ENUM_SYNONYMS[def.key] ?? []) if (re.test(text)) return ok(code);
      return fail(`expected one of ${def.values?.join(", ")}`);
    }
    case "bool": { const v = text.toLowerCase(); return /^(y|yes|true|allowed|permitted|1)$/.test(v) ? ok(true) : /^(n|no|false|not allowed|prohibited|not permitted|0)$/.test(v) ? ok(false) : fail("not yes/no"); }
    case "int": { const v = parseNumber(text); return v !== null && /^-?\d+$/.test(v) ? ok(Number(v)) : fail("not a whole number"); }
    case "decimal": {
      const v = def.unit === "kg" ? parseWeightKg(text) : def.unit === "cbm" ? parseCbm(text) : parseNumber(text);
      return v !== null ? ok(v) : fail("not a number");
    }
    case "money": {
      const pm = parseMoney(text);
      const ccy = pm?.currency ?? ctx.currency;
      const amount = pm?.amount ?? parseNumber(text);
      if (!ccy || amount === null) return fail(ctx.currency || pm ? "not an amount" : "currency unknown");
      const e = currencyExponent(ccy);
      const minor = mul(dec(amount), dec(10n ** BigInt(e)));
      return ok(Number(toString(minor)));
    }
    case "set": return ok(text.split(/[,;/]+/).map((x) => x.trim().toUpperCase()).filter(Boolean).sort());
  }
}

export type CompareResult = "match" | "close" | "mismatch" | "unavailable";

/** Compare two PRINTED values of the same fact (raw text from two documents). Pure. */
export function compareRaw(key: string, a: string, b: string, opts: { exactRefs?: boolean } = {}): CompareResult {
  const def = factDef(key);
  if (!def || def.compare === "none") return "unavailable";
  const na = normaliseFact(key, a), nb = normaliseFact(key, b);
  if (!a.trim() || !b.trim()) return "unavailable";
  switch (def.compare) {
    case "party": return compareParties(a, b);
    case "ref": return opts.exactRefs ? (cleanRef(a) === cleanRef(b) ? "match" : "mismatch") : compareRefs(a, b);
    case "ref_exact": return cleanRef(a) === cleanRef(b) ? "match" : "mismatch";
    case "hs": return compareHs(a, b);
    case "uqc": return compareUqc(a, b);
    case "port": return comparePorts(a, b);
    case "text": return a.trim() === b.trim() ? "match" : tokenSetRatio(a, b) >= 0.8 ? "close" : "mismatch";
    default: {
      if (!na.ok || !nb.ok) return "unavailable";
      const eq = JSON.stringify(na.value) === JSON.stringify(nb.value);
      return eq ? (a.trim() === b.trim() ? "match" : "close") : "mismatch"; // numeric tolerance bands live in the Examiner (weights ≤ 0.5 %), not here
    }
  }
}

export type Comparable = { raw: string; value: unknown };

/**
 * SPEC §6.2: how one document's value compares with the reference (truth) value of the same fact.
 *   match   = same value and same printed text · close = same value written differently, or within tolerance
 *   mismatch = different  · unavailable = either side missing
 * Tolerances: weights/volume ≤ 0.5 % → close; unit prices compare to 2 dp; quantities and money are exact.
 */
export function compareObservation(key: string, obs: Comparable | null, ref: { raw?: string; value: unknown } | null): CompareResult {
  const def = factDef(key);
  if (!def || def.compare === "none" || !obs || !ref || obs.value === null || obs.value === undefined || ref.value === null || ref.value === undefined) return "unavailable";
  // Formatting noise is not a discrepancy: "1,840.000 KGS" vs "1840" or "10 Dec 2026" vs "10/12/2026" are the SAME value → match.
  // `close` is kept for real wording differences (party names, port names, descriptions) and for tolerance bands.
  const same = (equal: boolean): CompareResult => (equal ? "match" : "mismatch");
  switch (def.compare) {
    case "party": return compareParties(obs.raw, ref.raw ?? String(ref.value));
    case "text": return fold(String(obs.value)) === fold(String(ref.value)) ? "match" : tokenSetRatio(String(obs.value), String(ref.value)) >= 0.8 ? "close" : "mismatch"; // case and punctuation are not discrepancies
    case "ref": return compareRefs(String(obs.value), String(ref.value));
    case "ref_exact": return cleanRef(String(obs.value)) === cleanRef(String(ref.value)) ? "match" : "mismatch";
    case "hs": return compareHs(String(obs.value), String(ref.value));
    case "uqc": return compareUqc(String(obs.value), String(ref.value));
    case "port": {
      const a = resolvePort(String(obs.value)), b = resolvePort(String(ref.value));
      if (!a || !b) return jsonEqual(obs.value, ref.value) ? "match" : "unavailable";
      if (a.code !== b.code) return "mismatch";
      return obs.raw.trim().toLowerCase() === (ref.raw ?? String(ref.value)).trim().toLowerCase() ? "match" : "close"; // same port, written differently
    }
    case "qty": case "money": { const a = tryDec(String(obs.value)), b = tryDec(String(ref.value)); return a && b ? same(decEq(a, b)) : "unavailable"; }
    case "price": { const a = tryDec(String(obs.value)), b = tryDec(String(ref.value)); return a && b ? same(decEq(decRound(a, 2), decRound(b, 2))) : "unavailable"; }
    case "weight": {
      const a = tryDec(String(obs.value)), b = tryDec(String(ref.value));
      if (!a || !b) return "unavailable";
      if (decEq(a, b)) return "match";
      return relDiff(a, b) <= 0.005 ? "close" : "mismatch";
    }
    case "set": { const A = [...(obs.value as string[])].sort(), B = [...(ref.value as string[])].sort(); return jsonEqual(A, B) ? "match" : "mismatch"; }
    default: return same(jsonEqual(obs.value, ref.value)); // exact, enum, date
  }
}
