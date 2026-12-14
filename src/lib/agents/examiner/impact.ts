/**
 * What a finding could cost (SPEC §6.3). Every constant carries `verified`; one unverified input makes the whole impact `verified:false`
 * and the UI prints the basis line next to the number. Nothing here is a real tariff until a source is added to data/costs.json.
 */
import costs from "@data/costs.json";
import fxFile from "@data/rates/fx.json";
import ratesFile from "@data/rates/rates.json";
import { currencyExponent } from "@/lib/core/money";
import type { Impact } from "@/lib/core/types";

type Const = { value: number | null; verified: boolean | null };
const C = costs as unknown as Record<string, Const> & { igst_rate_pct: Record<string, Const> };
const FX = (fxFile as { rates: Record<string, { inr: number; verified: boolean }> }).rates;
const RATES = ratesFile as Array<{ scheme: string; hs8: string; rate_pct: number; verified: boolean }>;
const num = (k: string): number => { const v = (C[k] as Const).value; return v === null || v === undefined ? Number.NaN : Number(v); };
const ok = (k: string): boolean => (C[k] as Const).verified === true;
const inr0 = (n: number): number => Math.round(n);
const fmtInr = (n: number): string => `₹${Math.round(n).toLocaleString("en-IN")}`;

export type ImpactInput = { amountMinor?: number | null; currency?: string | null; hs8?: string | null };
export type Formula = "lc_discrepancy" | "customs_query" | "lc_refusal" | "igst_refund_at_risk" | "scheme_at_risk" | "valuation_query" | "roll_over" | "gst_differential";

export function fobInr(i: ImpactInput): { inr: number; verified: boolean; basis: string } | null {
  if (i.amountMinor == null || !i.currency) return null;
  const fx = FX[i.currency.toUpperCase()];
  if (!fx) return null;
  const amount = i.amountMinor / 10 ** currencyExponent(i.currency);
  return { inr: amount * fx.inr, verified: fx.verified, basis: `${i.currency} ${amount.toLocaleString("en-IN")} × ${fx.inr} ₹/${i.currency}` };
}

type Part = { inr?: number; delayDays?: number; basis: string; verified: boolean };
function part(f: Formula, i: ImpactInput): Part {
  const fob = fobInr(i);
  switch (f) {
    case "customs_query": case "valuation_query": {
      const d = num("query_delay_days"), per = num("detention_per_day_inr") + num("demurrage_per_day_inr");
      if (!Number.isFinite(d) || !Number.isFinite(per)) return { basis: "delay costs are not on file", verified: false };
      return { inr: inr0(d * per), delayDays: d, basis: `${d} days of customs query × ${fmtInr(per)} a day (detention + demurrage)`, verified: ok("query_delay_days") && ok("detention_per_day_inr") && ok("demurrage_per_day_inr") };
    }
    case "lc_discrepancy": {
      const fee = num("discrepancy_fee_usd"), d = num("payment_delay_days"), usd = FX.USD;
      if (!usd || !Number.isFinite(fee)) return { basis: "bank discrepancy fee is not on file", verified: false };
      const feeInr = fee * usd.inr, delay = fob && Number.isFinite(d) ? (d * fob.inr * num("lc_delay_cost_rate_pa")) / 365 : 0;
      return { inr: inr0(feeInr + delay), delayDays: d, basis: `bank discrepancy fee USD ${fee} (${fmtInr(feeInr)})${fob ? ` + ${d} days' payment delay on ${fmtInr(fob.inr)}` : ""}`, verified: ok("discrepancy_fee_usd") && ok("payment_delay_days") && ok("lc_delay_cost_rate_pa") && usd.verified && (fob?.verified ?? true) };
    }
    case "lc_refusal": return fob ? { inr: inr0(fob.inr * num("lc_refusal_weight")), basis: `${num("lc_refusal_weight") * 100} % of the shipment value ${fmtInr(fob.inr)} (assumed risk weight)`, verified: false } : { basis: "shipment value not known yet", verified: false };
    case "igst_refund_at_risk": {
      const rate = i.hs8 ? C.igst_rate_pct[i.hs8.slice(0, 4)] : undefined;
      if (!fob || !rate || rate.value == null) return { basis: "the IGST rate for this HS code is not on file", verified: false };
      return { inr: inr0((fob.inr * rate.value) / 100), basis: `${rate.value} % IGST on ${fmtInr(fob.inr)}`, verified: rate.verified === true && fob.verified };
    }
    case "scheme_at_risk": {
      const rows = i.hs8 ? RATES.filter((r) => r.hs8 === i.hs8) : [];
      const best = rows.sort((a, b) => b.rate_pct - a.rate_pct)[0];
      if (!fob || !best) return { basis: "no scheme rate on file for this HS code", verified: false };
      return { inr: inr0((fob.inr * best.rate_pct) / 100), basis: `${best.scheme} ${best.rate_pct} % on ${fmtInr(fob.inr)}`, verified: best.verified && fob.verified };
    }
    case "roll_over": return { delayDays: num("roll_over_days"), basis: `${num("roll_over_days")} days if the cut-off is missed`, verified: ok("roll_over_days") };
    case "gst_differential": return { basis: "depends on the supplier's invoice", verified: false };
  }
}

export function impactOf(formulas: Formula[], i: ImpactInput): Impact {
  if (!formulas.length) return { basis: "No money impact", verified: true };
  const parts = formulas.map((f) => part(f, i));
  const inr = parts.some((p) => p.inr !== undefined) ? parts.reduce((a, p) => a + (p.inr ?? 0), 0) : undefined;
  const delay = Math.max(0, ...parts.map((p) => p.delayDays ?? 0));
  return { ...(inr !== undefined ? { inr } : {}), ...(delay ? { delayDays: delay } : {}), basis: `Illustrative: ${parts.map((p) => p.basis).join("; ")}`, verified: parts.every((p) => p.verified) };
}
