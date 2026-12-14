/** Incentive estimate (SPEC §7.2): FOB in INR x rate, exact decimal arithmetic. Unverified inputs make the whole figure verified:false. */
import { add, dec, div, mul, round, toNumber } from "@/lib/core/decimal";
import { currencyExponent } from "@/lib/core/money";
import { fxFor, FX_AS_OF, type Scheme } from "./rates";
import { claimsForLine } from "./schemes";

export type EstimateLine = { index: number; hs8: string; amountMinor: bigint | number | string };
export type LineEstimate = { index: number; hs8: string; fobInr: number; items: Array<{ scheme: Scheme; ratePct: number | null; inr: number | null; verified: boolean; note: string }> };
export type Estimate = { currency: string; fx: { inr: number; verified: boolean; asOf: string } | null; lines: LineEstimate[]; totalInr: number; verified: boolean; basis: string };

/** FOB amount in INR for money held as integer minor units. Returns null when the currency has no rate. */
export function fobInr(amountMinor: bigint | number | string, currency: string): { inr: number; fxVerified: boolean } | null {
  const fx = fxFor(currency);
  if (!fx) return null;
  const major = div(dec(amountMinor.toString()), dec(10 ** currencyExponent(currency)), 6);
  return { inr: toNumber(round(mul(major, dec(fx.inr)), 2)), fxVerified: fx.verified };
}

export function estimateIncentives(lines: EstimateLine[], currency: string, schemesClaimed?: string[]): Estimate {
  const fx = fxFor(currency);
  const claimed = schemesClaimed?.map((s) => s.toUpperCase());
  const out: LineEstimate[] = [];
  let total = dec(0);
  let verified = !!fx?.verified;
  for (const l of lines) {
    const fob = fobInr(l.amountMinor, currency);
    const items: LineEstimate["items"] = [];
    for (const c of claimsForLine(l.hs8)) {
      if (claimed && !claimed.includes(c.scheme)) continue;
      if (!c.rate || !fob) {
        items.push({ scheme: c.scheme, ratePct: c.rate?.ratePct ?? null, inr: null, verified: false, note: c.rate ? "No exchange rate for this currency." : "No rate on file for this code." });
        verified = false;
        continue;
      }
      const inr = round(mul(dec(fob.inr), div(dec(c.rate.ratePct), dec(100), 8)), 2);
      const ok = c.rate.verified && fob.fxVerified;
      items.push({ scheme: c.scheme, ratePct: c.rate.ratePct, inr: toNumber(inr), verified: ok, note: c.rate.note });
      if (!ok) verified = false;
      total = add(total, inr);
    }
    out.push({ index: l.index, hs8: l.hs8, fobInr: fob?.inr ?? 0, items });
  }
  const basis = `FOB x scheme rate; ${currency} at ${fx ? fx.inr : "?"} INR (${fx?.verified ? "notified" : "unverified"} rate as of ${FX_AS_OF})`;
  return { currency, fx: fx ? { inr: fx.inr, verified: fx.verified, asOf: FX_AS_OF } : null, lines: out, totalInr: toNumber(round(total, 2)), verified, basis };
}
