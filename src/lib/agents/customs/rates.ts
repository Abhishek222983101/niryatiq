/** Scheme rates, fx and cost constants (data/rates, data/costs.json). Every row carries `verified`; the UI shows a badge when it is false (AGENTS: never invent a rate). */
import fx from "../../../../data/rates/fx.json";
import rateRows from "../../../../data/rates/rates.json";
import costs from "../../../../data/costs.json";

export type Scheme = "RODTEP" | "ROSCTL" | "DBK";
type RawRate = { scheme: string; hs8: string; rate_pct: number; verified: boolean; note: string; source_id: string; cap_per_uqc?: number };
export type RateRow = { scheme: Scheme; hs8: string; ratePct: number; capPerUqc?: number; verified: boolean; note: string; sourceId: string };

const SCHEME_OF: Record<string, Scheme> = { rodtep: "RODTEP", rosctl: "ROSCTL", dbk: "DBK" };
export const RATES: RateRow[] = (rateRows as RawRate[]).map((r) => ({ scheme: SCHEME_OF[r.scheme.toLowerCase()], hs8: r.hs8, ratePct: r.rate_pct, capPerUqc: r.cap_per_uqc, verified: r.verified, note: r.note, sourceId: r.source_id }));

export const SCHEME_LABEL: Record<Scheme, string> = { RODTEP: "RoDTEP", ROSCTL: "RoSCTL", DBK: "Drawback" };
export const RODTEP_END = "2026-12-31"; // CBIC Circ. 55/2026 (07-FINALE/08-SOURCES): the LEO date decides the rate

export function rateFor(scheme: Scheme, hs8: string): RateRow | null {
  return RATES.find((r) => r.scheme === scheme && r.hs8 === hs8) ?? null;
}

export type FxRate = { inr: number; verified: boolean; source: string };
export function fxFor(currency: string): FxRate | null {
  const r = (fx.rates as Record<string, FxRate>)[currency.toUpperCase()];
  return r ?? null;
}
export const FX_AS_OF: string = fx.asOf;

type Const = { value: number; unit: string; source: string; verified: boolean };
export const COSTS = costs as unknown as Record<string, Const | Record<string, Const>>;
export const cost = (name: string): Const => COSTS[name] as Const;
export const igstRate = (hs8: string): Const | null => ((COSTS.igst_rate_pct as Record<string, Const>)[hs8.slice(0, 4)] ?? null);
