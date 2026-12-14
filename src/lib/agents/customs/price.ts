/**
 * PRC-004 (info): a unit value outside the usual range for the HS6 (ML-PIPELINE §8). Bands come from data/comtrade/bands.json (P5.7, UN Comtrade India exports).
 * Basis "unit" = USD per piece (apparel, computers: Comtrade counts items), basis "kg" = USD per net kg (weights Comtrade measured). The rule fires only when the
 * robust z of log(value) exceeds 3.5, so ordinary prices stay quiet. No band file = rule off, never a guess.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Basis = "kg" | "unit";
export type Band = { basis: Basis; p5: number; p50: number; p95: number; logMedian: number; logScaledMad: number; n: number; years?: number[]; fallback?: string | null };
export type BandsFile = { generatedAt?: string; source?: string; bands: Record<string, Band> };
export const ROBUST_Z_LIMIT = 3.5;

let cache: { at: number; file: BandsFile | null } | null = null;
export function loadBands(path = join(process.cwd(), "data", "comtrade", "bands.json")): BandsFile | null {
  if (cache && Date.now() - cache.at < 60_000) return cache.file;
  let file: BandsFile | null = null;
  try { if (existsSync(path)) file = JSON.parse(readFileSync(path, "utf8")) as BandsFile; } catch { file = null; }
  cache = { at: Date.now(), file };
  return file;
}
export const resetBandsCache = (): void => { cache = null; };

export type PriceCheck = { hs6: string; basis: Basis; value: number; band: Band; outside: "below" | "above"; robustZ: number };

/** `value` is USD per piece or USD per net kg, matching the band's basis. Returns null when there is no band of that basis or the value is ordinary. */
export function checkUnitValue(hs6: string, value: number, basis: Basis, bands: BandsFile | null = loadBands()): PriceCheck | null {
  const band = bands?.bands?.[hs6];
  if (!band || band.basis !== basis || !(value > 0)) return null;
  const z = (Math.log(value) - band.logMedian) / band.logScaledMad;
  if (Math.abs(z) <= ROBUST_Z_LIMIT) return null;
  return { hs6, basis, value: Math.round(value * 1000) / 1000, band, outside: z < 0 ? "below" : "above", robustZ: Math.round(z * 10) / 10 };
}
export const basisLabel = (b: Basis): string => (b === "kg" ? "per kg" : "per piece");
