/** How documents PRINT values (each template picks a style). Everything here is pure and deterministic. */
import ports from "../../data/ports.json";
import { dec, toString, div, mul } from "../../src/lib/core/decimal";
import { currencyExponent } from "../../src/lib/core/money";

const group = (intPart: string): string => intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** "1840" → "1,840" / "1,840.000" (dp). Indian grouping (12,34,568) on request. */
export function num(v: unknown, dp = 0, indian = false): string {
  const s = toString(dec(String(v)), dp);
  const [i, f] = s.replace("-", "").split(".");
  const g = indian ? indianGroup(i) : group(i);
  return `${s.startsWith("-") ? "-" : ""}${g}${f ? "." + f : dp ? "." + "0".repeat(dp) : ""}`;
}
function indianGroup(i: string): string {
  if (i.length <= 3) return i;
  const last3 = i.slice(-3), rest = i.slice(0, -3);
  return rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3;
}

/** Decimal string with at least `min` places, e.g. unit price "3.4" → "3.40", "0.085" → "0.085". */
export function price(v: unknown, min = 2): string {
  const d = dec(String(v));
  return num(v, Math.max(min, d.s));
}

/** Minor units → "17,000.00" (currency exponent aware). */
export function money(minor: unknown, ccy: string, indian = false): string {
  const e = currencyExponent(ccy);
  const d = div(dec(BigInt(String(minor))), dec(10n ** BigInt(e)), e);
  return num(toString(d, e), e, indian);
}
export const symbol = (ccy: string): string => ({ USD: "US$", EUR: "EUR", GBP: "GBP", JPY: "JPY", INR: "INR" } as Record<string, string>)[ccy] ?? ccy;

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export type DateStyle = "dMonY" | "dmy" | "dMonYY" | "long" | "iso" | "us";
export function date(iso: string, style: DateStyle = "dMonY"): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dd = String(d).padStart(2, "0"), mm = String(m).padStart(2, "0");
  switch (style) {
    case "dMonY": return `${dd} ${MON[m - 1]} ${y}`;
    case "dmy": return `${dd}/${mm}/${y}`;
    case "dMonYY": return `${dd}-${MON[m - 1]}-${String(y).slice(2)}`;
    case "long": return `${MONTH[m - 1]} ${d}, ${y}`;
    case "us": return `${mm}/${dd}/${y}`;
    case "iso": return iso.slice(0, 10);
  }
}
/** "2026-12-13T10:00:00+05:30" → "13 Dec 2026 10:00 IST" */
export function dateTime(isoDt: string): string { return `${date(isoDt, "dMonY")} ${isoDt.slice(11, 16)} IST`; }
/** MT700 date `YYMMDD` */
export const mt700Date = (iso: string): string => iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10);

const COUNTRY: Record<string, string> = { IN: "India", GB: "United Kingdom", DE: "Germany", JP: "Japan", US: "United States", AE: "United Arab Emirates", CA: "Canada", SE: "Sweden" };
export const countryName = (iso: string): string => COUNTRY[iso] ?? iso;

type PortRec = { code: string; name: string; country: string };
const PORT = new Map((ports as PortRec[]).map((p) => [p.code, p]));
const OFFICIAL: Record<string, string> = { INTUT: "V.O. Chidambaranar Port, Tuticorin", GBFXT: "Port of Felixstowe", INMAA: "Chennai", DEHAM: "Port of Hamburg", JPNRT: "Narita Airport, Tokyo", INNSA: "Jawaharlal Nehru Port, Nhava Sheva" };
export type PortStyle = "city" | "official" | "upper" | "country" | "code";
export function port(code: string, style: PortStyle = "city"): string {
  const p = PORT.get(code);
  if (!p) throw new Error(`unknown port ${code}`);
  switch (style) {
    case "city": return p.name.replace(/ \(.*\)/, "");
    case "official": return OFFICIAL[code] ?? p.name;
    case "upper": return `${p.name.replace(/ \(.*\)/, "").toUpperCase()}, ${countryName(p.country).toUpperCase()}`;
    case "country": return `${p.name.replace(/ \(.*\)/, "")}, ${countryName(p.country)}`;
    case "code": return code;
  }
}

/** USD → INR at the fixed demo rate, minor units in, plain string out (never a live rate: shown as "demo rate"). */
export const DEMO_FX_INR_PER_USD = "84.00";
export function usdToInr(minor: unknown): string { return toString(mul(div(dec(BigInt(String(minor))), dec(100), 2), dec(DEMO_FX_INR_PER_USD)), 2); }

export const upper = (s: unknown): string => String(s).toUpperCase();
export const uqcWord = (u: string, style: "code" | "word" = "code"): string => (style === "code" ? u : ({ PCS: "Pieces", NOS: "Nos", KGS: "Kgs", SET: "Sets", PRS: "Pairs" } as Record<string, string>)[u] ?? u);
