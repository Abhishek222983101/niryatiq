/** Read-only view over a shipment's truth record for T3 modules (customs, clerk, dispatcher). Facts are written only through core/facts (T1). */
import type { FactRow } from "@/lib/core/facts";
import { parseLineKey } from "@/lib/canon/fields";

export type FactEntry = { value: unknown; status: "proposed" | "verified" | "locked"; authority: string; version: number };
export class FactView {
  readonly map = new Map<string, FactEntry>();
  constructor(rows: Array<Pick<FactRow, "factKey" | "value" | "status" | "authority" | "version">>) {
    for (const r of rows) this.map.set(r.factKey, { value: r.value, status: r.status as FactEntry["status"], authority: r.authority, version: r.version });
  }
  has(key: string): boolean { const v = this.map.get(key)?.value; return v !== undefined && v !== null && v !== ""; }
  raw(key: string): unknown { return this.map.get(key)?.value; }
  str(key: string): string | null { const v = this.raw(key); return v === undefined || v === null || v === "" ? null : String(v); }
  num(key: string): number | null { const v = this.raw(key); if (v === undefined || v === null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; }
  list(key: string): string[] { const v = this.raw(key); return Array.isArray(v) ? v.map(String) : []; }
  status(key: string): FactEntry["status"] | null { return this.map.get(key)?.status ?? null; }
  /** line indexes present in the record, ascending */
  lineIndexes(): number[] {
    const s = new Set<number>();
    for (const k of this.map.keys()) { const p = parseLineKey(k); if (p) s.add(p.index); }
    return [...s].sort((a, b) => a - b);
  }
  lines(): FactLine[] {
    return this.lineIndexes().map((i) => ({
      index: i, styleNo: this.str(`lines[${i}].style_no`), description: this.str(`lines[${i}].description`), hs8: this.str(`lines[${i}].hs_code`),
      qty: this.str(`lines[${i}].qty`), uqc: this.str(`lines[${i}].uqc`), unitPrice: this.str(`lines[${i}].unit_price`), amountMinor: this.num(`lines[${i}].amount`),
    }));
  }
}
export type FactLine = { index: number; styleNo: string | null; description: string | null; hs8: string | null; qty: string | null; uqc: string | null; unitPrice: string | null; amountMinor: number | null };
