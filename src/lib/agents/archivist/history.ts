/**
 * History pre-fill (SPEC §10.4). A new shipment for a buyer we have shipped to before starts with that buyer's usual terms:
 * the most common incoterm, place, ports, payment terms and pieces per package over the buyer's last 6 closed shipments.
 * Every value is written as a PROPOSED fact with authority HISTORY; a fact that already has any value is never touched, and nothing is verified without a click.
 */
import { and, desc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { facts, shipments } from "@/lib/db/schema";
import { getFacts, proposeFact } from "@/lib/core/facts";
import { FactView } from "@/lib/platform/factview";

export const PREFILL_KEYS = ["terms.incoterm", "terms.incoterm_place", "ship.port_loading", "ship.port_discharge", "terms.payment", "totals.pcs_per_package"] as const;
export const HISTORY_WINDOW = 6;
export const MIN_HISTORY = 2;

export type Usual = { key: string; value: string; seen: number; of: number };
export type HistorySample = { shipmentRef: string; facts: Map<string, string> };

/** The last closed shipments of this buyer, newest first, with the fact values the pre-fill and the anomaly check need. */
export async function buyerHistory(db: Db, o: { orgId: string; buyerPartyId: string; excludeShipmentId?: string; limit?: number }): Promise<HistorySample[]> {
  const ships = (await db.select().from(shipments).where(and(eq(shipments.orgId, o.orgId), eq(shipments.buyerPartyId, o.buyerPartyId), eq(shipments.status, "closed")))
    .orderBy(desc(shipments.exportDate), desc(shipments.ref)).limit((o.limit ?? HISTORY_WINDOW) + 1)).filter((s) => s.id !== o.excludeShipmentId).slice(0, o.limit ?? HISTORY_WINDOW);
  if (!ships.length) return [];
  const rows = await db.select().from(facts).where(inArray(facts.shipmentId, ships.map((s) => s.id)));
  return ships.map((s) => ({ shipmentRef: s.ref, facts: new Map(rows.filter((r) => r.shipmentId === s.id && r.value != null && r.value !== "").map((r) => [r.factKey, String(r.value)])) }));
}

/** Most common value; a tie goes to the most recent shipment (the list is newest first). */
export function usualValue(samples: HistorySample[], key: string): Usual | null {
  const seen = new Map<string, { n: number; first: number }>();
  samples.forEach((s, i) => { const v = s.facts.get(key); if (v) { const e = seen.get(v); if (e) e.n++; else seen.set(v, { n: 1, first: i }); } });
  const best = [...seen.entries()].sort((a, b) => b[1].n - a[1].n || a[1].first - b[1].first)[0];
  const total = samples.filter((s) => s.facts.has(key)).length;
  return best ? { key, value: best[0], seen: best[1].n, of: total } : null;
}

export type PrefillResult = { proposed: Array<Usual>; skipped: string[]; basis: { buyerPartyId: string | null; shipments: string[] } };

export async function prefillFromHistory(db: Db, o: { orgId: string; shipmentId: string }): Promise<PrefillResult> {
  const [s] = await db.select().from(shipments).where(and(eq(shipments.id, o.shipmentId), eq(shipments.orgId, o.orgId))).limit(1);
  const none: PrefillResult = { proposed: [], skipped: [], basis: { buyerPartyId: s?.buyerPartyId ?? null, shipments: [] } };
  if (!s || s.isHistory || !s.buyerPartyId) return none;
  const hist = await buyerHistory(db, { orgId: o.orgId, buyerPartyId: s.buyerPartyId, excludeShipmentId: s.id });
  if (hist.length < MIN_HISTORY) return none;
  const view = new FactView(await getFacts(db, o.shipmentId));
  const out: PrefillResult = { proposed: [], skipped: [], basis: { buyerPartyId: s.buyerPartyId, shipments: hist.map((h) => h.shipmentRef) } };
  for (const key of PREFILL_KEYS) {
    if (view.has(key)) { out.skipped.push(key); continue; } // never overwrite anything that has a value
    const u = usualValue(hist, key);
    if (!u) continue;
    const r = await proposeFact(db, { orgId: o.orgId, shipmentId: o.shipmentId, key, value: u.value, authority: "HISTORY", changedBy: "agent:archivist" });
    if (r.changed) out.proposed.push(u);
  }
  return out;
}
