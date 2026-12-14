import { factDef } from "@/lib/canon/fields";
import { fmtDate, fmtDateTime, fmtMoney, num } from "./format";
import { factUnit } from "./facts";

const hs8 = (v: string) => (/^\d{8}$/.test(v) ? `${v.slice(0, 4)}.${v.slice(4, 6)}.${v.slice(6)}` : v);

/** Normalised fact value → what a person reads. Units are separate (see `factUnit`) so tables can align numbers. */
export function fmtFact(key: string, value: unknown, ccy?: string): string {
  if (value === null || value === undefined || value === "") return "";
  const type = factDef(key)?.type;
  switch (type) {
    case "decimal":
    case "int": {
      const n = Number(value);
      return Number.isFinite(n) ? num(n) : String(value);
    }
    case "money": { // minor units; a locked fact can come back as a string (bigint over JSON)
      const n = typeof value === "number" ? value : typeof value === "string" && /^-?\d+$/.test(value) ? Number(value) : NaN;
      return Number.isFinite(n) ? fmtMoney(n, ccy ?? "USD") : String(value);
    }
    case "date": return fmtDate(String(value));
    case "datetime": return fmtDateTime(String(value));
    case "hs8": return hs8(String(value));
    case "bool": return value === true ? "Allowed" : value === false ? "Not allowed" : String(value);
    case "set": return Array.isArray(value) ? value.join(", ") : String(value);
    default: return String(value);
  }
}

/** Value with its unit next to it, for places that do not have a unit column. */
export function fmtFactWithUnit(key: string, value: unknown, ccy?: string): string {
  const v = fmtFact(key, value, ccy);
  const u = factUnit(key, ccy);
  return v && u && factDef(key)?.type !== "money" ? `${v} ${u}` : v;
}

export const isNumeric = (key: string) => { const t = factDef(key)?.type; return t === "decimal" || t === "int" || t === "money"; };
export const isCode = (key: string) => { const t = factDef(key)?.type; return t === "hs8" || t === "ref" || t === "gstin" || t === "iec" || t === "adcode" || t === "port" || t === "currency" || t === "uqc"; };
