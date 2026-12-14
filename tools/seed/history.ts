// Loads data/seed/history.json (40 closed shipments from tools/make-history.ts) as real rows: shipment, locked facts + versions,
// resolved findings, one summary chunk each (for search), one audit event. Bulk inserts: ~1,000 rows, a handful of round trips.
import { readFileSync } from "node:fs";
import type { Db } from "../../src/lib/db/client";
import { chunks, factVersions, facts, findings, shipments, auditEvents } from "../../src/lib/db/schema";
import { newId } from "../../src/lib/core/ids";
import { dec, mul, toString } from "../../src/lib/core/decimal";
import { currencyExponent } from "../../src/lib/core/money";
import type { HistRow } from "../fixtures/history";
import type { SeededMasters } from "./masters";

const batch = async <T,>(rows: T[], size: number, fn: (r: T[]) => Promise<unknown>) => { for (let i = 0; i < rows.length; i += size) await fn(rows.slice(i, i + size)); };

export function historyFacts(r: HistRow): Record<string, string | number> {
  const f: Record<string, string | number> = {
    "buyer.name": r.buyerName, "buyer.country": r.country, "ship.country_destination": r.country, "ship.mode": r.mode, "ship.port_loading": r.pol, "ship.port_discharge": r.pod,
    "terms.incoterm": r.incoterm, "terms.incoterm_place": r.place, "terms.payment": r.payment, "ref.invoice_no": r.invoiceNo, "ref.invoice_date": r.exportDate, "comp.igst_mode": "IGST_PAID",
    "totals.qty": String(r.totals.qty), "totals.amount": r.totals.amountMinor, "totals.currency": r.currency, "totals.packages": r.totals.packages, "totals.pcs_per_package": String(r.totals.pcsPerPackage),
    "totals.gross_kg": r.totals.grossKg, "totals.net_kg": r.totals.netKg,
  };
  if (r.load) f["ship.load"] = r.load;
  const e = currencyExponent(r.currency);
  r.lines.forEach((l, i) => {
    f[`lines[${i}].style_no`] = l.style; f[`lines[${i}].description`] = l.description; f[`lines[${i}].hs_code`] = l.hs8; f[`lines[${i}].qty`] = String(l.qty); f[`lines[${i}].uqc`] = l.uqc;
    f[`lines[${i}].unit_price`] = toString(dec(l.price)); f[`lines[${i}].amount`] = Number(toString(mul(mul(dec(l.qty), dec(l.price)), dec(10 ** e))));
  });
  return f;
}

export async function seedHistory(db: Db, m: SeededMasters): Promise<number> {
  const { shipments: rows } = JSON.parse(readFileSync("data/seed/history.json", "utf8")) as { shipments: HistRow[] };
  const shipRows: Array<typeof shipments.$inferInsert> = [], factRows: Array<typeof facts.$inferInsert> = [], verRows: Array<typeof factVersions.$inferInsert> = [];
  const findRows: Array<typeof findings.$inferInsert> = [], chunkRows: Array<typeof chunks.$inferInsert> = [], evRows: Array<typeof auditEvents.$inferInsert> = [];
  for (const r of rows) {
    const shipmentId = newId("shipment"), at = new Date(`${r.exportDate}T09:00:00Z`);
    shipRows.push({ id: shipmentId, orgId: m.orgId, ref: r.ref, title: r.title, status: "closed", stage: "07", buyerPartyId: m.party[r.buyerKey], mode: r.mode, isHistory: true, exportDate: r.exportDate, createdAt: at, updatedAt: at, closedAt: at });
    for (const [key, value] of Object.entries(historyFacts(r))) {
      const id = newId("fact");
      factRows.push({ id, orgId: m.orgId, shipmentId, factKey: key, value, status: "locked", authority: "HISTORY", version: 1, verifiedBy: "seed", updatedAt: at });
      verRows.push({ id: newId("factVersion"), factId: id, version: 1, value, status: "locked", changedBy: "seed", at });
    }
    for (const f of r.findings) findRows.push({
      id: newId("finding"), orgId: m.orgId, shipmentId, ruleId: f.ruleId, severity: f.severity, status: "resolved", factKeys: [], observationIds: [], message: f.message,
      impact: { basis: "historical record", verified: false }, source: { label: "history", verified: false }, dedupeKey: `hist:${r.ref}:${f.ruleId}`, resolution: { by: "seed", reason: "resolved before export" }, createdAt: at, resolvedAt: at,
    });
    chunkRows.push({ id: newId("chunk"), orgId: m.orgId, shipmentId, documentId: null, kind: "shipment_summary", text: r.summary });
    evRows.push({ id: newId("event"), orgId: m.orgId, shipmentId, type: "shipment.status", actor: { kind: "system", id: "seed" }, data: { ref: r.ref, status: "closed", history: true }, at });
  }
  await batch(shipRows, 100, (b) => db.insert(shipments).values(b));
  await batch(factRows, 300, (b) => db.insert(facts).values(b));
  await batch(verRows, 300, (b) => db.insert(factVersions).values(b));
  await batch(findRows, 100, (b) => db.insert(findings).values(b));
  await batch(chunkRows, 100, (b) => db.insert(chunks).values(b));
  await batch(evRows, 100, (b) => db.insert(auditEvents).values(b));
  return rows.length;
}
