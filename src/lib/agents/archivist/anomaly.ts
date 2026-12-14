/**
 * Anomaly check against the buyer's own history (SPEC §10.4). Per (buyer, HS4): robust z = |x - median| / (1.4826 x MAD).
 * z > 3.5 on net kg per piece or pieces per package -> WGT-004, on unit price -> PRC-004 (history), both `info`: a prompt to look, never an accusation.
 * Needs at least 5 earlier shipments of the same buyer and HS4. MAD is floored at 2 % of the median so a buyer whose history is perfectly steady
 * does not turn a rounding difference into an alarm.
 */
import { and, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { shipments } from "@/lib/db/schema";
import { getFacts } from "@/lib/core/facts";
import { FactView } from "@/lib/platform/factview";
import type { FindingDraft } from "@/lib/platform/findings-out";
import { buyerHistory, type HistorySample } from "./history";

export const Z_LIMIT = 3.5;
export const MIN_SAMPLE = 5;
export const ANOMALY_RULE_IDS = ["WGT-004", "PRC-004"] as const;

export const median = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function robustZ(x: number, sample: number[]): { z: number; median: number; mad: number } | null {
  if (sample.length < MIN_SAMPLE) return null;
  const med = median(sample), mad = Math.max(median(sample.map((v) => Math.abs(v - med))), Math.abs(med) * 0.02);
  if (!(mad > 0)) return null;
  return { z: Math.abs(x - med) / (1.4826 * mad), median: med, mad };
}

const hs4Of = (hs: string | null | undefined): string | null => { const d = (hs ?? "").replace(/\D/g, ""); return d.length >= 4 ? d.slice(0, 4) : null; };
const num = (s: string | undefined): number | null => { if (s == null) return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
type Obs = { hs4: string; kgPerPiece: number | null; pcsPerPackage: number | null; prices: Array<{ idx: number; price: number }> };

/** One shipment's numbers for one HS4. Kg per piece and pieces per package need a single-HS shipment (totals cannot be split by line). */
function observe(get: (k: string) => string | undefined, lineIdx: number[]): Obs[] {
  const hs = lineIdx.map((i) => ({ i, hs4: hs4Of(get(`lines[${i}].hs_code`)) })).filter((l): l is { i: number; hs4: string } => !!l.hs4);
  const kinds = new Set(hs.map((l) => l.hs4));
  const qty = num(get("totals.qty")), net = num(get("totals.net_kg")), ppp = num(get("totals.pcs_per_package"));
  return [...kinds].map((h4) => ({
    hs4: h4,
    kgPerPiece: kinds.size === 1 && qty && net ? net / qty : null,
    pcsPerPackage: kinds.size === 1 ? ppp : null,
    prices: hs.filter((l) => l.hs4 === h4).map((l) => ({ idx: l.i, price: num(get(`lines[${l.i}].unit_price`)) })).filter((p): p is { idx: number; price: number } => p.price != null),
  }));
}
const linesOf = (keys: Iterable<string>): number[] => [...new Set([...keys].map((k) => /^lines\[(\d+)\]\./.exec(k)?.[1]).filter((x): x is string => !!x).map(Number))].sort((a, b) => a - b);
const observeSample = (s: HistorySample): Obs[] => observe((k) => s.facts.get(k), linesOf(s.facts.keys()));

const r3 = (n: number): string => String(Math.round(n * 1000) / 1000);
export type AnomalyResult = { drafts: FindingDraft[]; checked: number };

export async function historyAnomalies(db: Db, o: { orgId: string; shipmentId: string }): Promise<AnomalyResult> {
  const [s] = await db.select().from(shipments).where(and(eq(shipments.id, o.shipmentId), eq(shipments.orgId, o.orgId))).limit(1);
  if (!s || s.isHistory || !s.buyerPartyId) return { drafts: [], checked: 0 };
  const hist = await buyerHistory(db, { orgId: o.orgId, buyerPartyId: s.buyerPartyId, excludeShipmentId: s.id, limit: 50 });
  if (hist.length < MIN_SAMPLE) return { drafts: [], checked: 0 };
  const view = new FactView(await getFacts(db, o.shipmentId));
  const mine = observe((k) => view.str(k) ?? undefined, view.lineIndexes());
  const past = hist.flatMap(observeSample);
  const drafts: FindingDraft[] = [];
  let checked = 0;
  const buyer = view.str("buyer.name") ?? "this buyer";
  const basis = (n: number, h4: string) => `Compared with ${buyer}'s ${n} earlier shipments of HS ${h4}. A prompt to look, not an accusation.`;
  const source = { label: "Your own shipment history (archivist)", verified: true };
  for (const o4 of mine) {
    const same = past.filter((p) => p.hs4 === o4.hs4);
    const test = (x: number | null, pick: (p: Obs) => number | null) => { const sample = same.map(pick).filter((v): v is number => v != null); if (x == null) return null; checked++; const z = robustZ(x, sample); return z && z.z > Z_LIMIT ? { ...z, n: sample.length } : null; };
    const kg = test(o4.kgPerPiece, (p) => p.kgPerPiece);
    if (kg) drafts.push({ ruleId: "WGT-004", severity: "info", factKeys: ["totals.net_kg", "totals.qty"], docIds: [`history:${o4.hs4}:kg`], message: `Net weight is ${r3(o4.kgPerPiece!)} kg per piece. For HS ${o4.hs4} this buyer's shipments usually have ${r3(kg.median)} kg.`, impact: { basis: basis(kg.n, o4.hs4), verified: true }, source });
    const pp = test(o4.pcsPerPackage, (p) => p.pcsPerPackage);
    if (pp) drafts.push({ ruleId: "WGT-004", severity: "info", factKeys: ["totals.pcs_per_package"], docIds: [`history:${o4.hs4}:pack`], message: `${o4.pcsPerPackage} pieces per package. For HS ${o4.hs4} this buyer's shipments usually have ${r3(pp.median)}.`, impact: { basis: basis(pp.n, o4.hs4), verified: true }, source });
    for (const line of o4.prices) {
      const pr = test(line.price, (p) => (p.prices.length ? median(p.prices.map((x) => x.price)) : null));
      if (pr) drafts.push({ ruleId: "PRC-004", severity: "info", factKeys: [`lines[${line.idx}].unit_price`], docIds: [`history:${o4.hs4}:price`], message: `Unit price ${r3(line.price)} is far from the usual ${r3(pr.median)} for HS ${o4.hs4} with this buyer.`, impact: { basis: basis(pr.n, o4.hs4), verified: true }, source });
    }
  }
  return { drafts, checked };
}
