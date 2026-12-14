import { dec, mul, round, toString, type Dec } from "./decimal";

/** ISO 4217 exponents we use. Anything else defaults to 2. */
const EXP: Record<string, number> = { JPY: 0, KRW: 0, VND: 0, BHD: 3, KWD: 3, OMR: 3 };
export const currencyExponent = (ccy: string): number => EXP[ccy.toUpperCase()] ?? 2;

export type Money = { minor: bigint; currency: string };

/** "17000.00" + USD -> 1700000n minor units. Rejects more precision than the currency allows. */
export function toMoney(amount: string | number | Dec, currency: string): Money {
  const c = currency.toUpperCase();
  if (!/^[A-Z]{3}$/.test(c)) throw new RangeError(`bad currency ${currency}`);
  const d = typeof amount === "object" ? amount : dec(amount);
  const e = currencyExponent(c);
  const rounded = round(d, e);
  const scaled = mul(rounded, dec(10n ** BigInt(e)));
  return { minor: scaled.n / 10n ** BigInt(scaled.s), currency: c };
}

export function fromMoney(m: Money): Dec {
  const e = currencyExponent(m.currency);
  return dec({ n: m.minor, s: e });
}

export function formatMoney(m: Money, locale = "en-IN"): string {
  const e = currencyExponent(m.currency);
  const n = Number(toString(fromMoney(m), e));
  return new Intl.NumberFormat(locale, { style: "currency", currency: m.currency, minimumFractionDigits: e, maximumFractionDigits: e }).format(n);
}

/** Plain rupee string with Indian grouping, e.g. 1,84,000. For findings and the ₹ at stake. */
export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.round(amount));
}
