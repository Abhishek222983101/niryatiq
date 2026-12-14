import { runExaminer } from "@/lib/agents/examiner/engine";
import type { Snapshot } from "@/lib/agents/examiner/types";
import type { DocType } from "@/lib/core/types";

type Fv = string | number | boolean | null;
export type DocSpec = { type: DocType; facts: Record<string, Fv>; file?: string };
/** A shipment from plain facts: `{ type: "CI", facts: { "totals.qty": "5000" } }` becomes a document with one observation per fact (raw = the value as printed). */
export function snapOf(docs: DocSpec[], extra: Partial<Snapshot> = {}): Snapshot {
  const obs: Snapshot["obs"] = [];
  const ds = docs.map((d, i) => ({ id: `d${i}_${d.type}`, docType: d.type, fileName: d.file ?? `${d.type}.pdf` }));
  docs.forEach((d, i) => Object.entries(d.facts).forEach(([k, v], j) => obs.push({ id: `o${i}_${j}`, documentId: ds[i].id, factKey: k, lineNo: null, raw: v === null ? "" : String(v), value: v, confidence: 0.95, grounded: true })));
  return { docs: ds, obs, facts: {}, now: new Date("2026-12-13T09:00:00Z"), ...extra };
}
export const drafts = (docs: DocSpec[], extra: Partial<Snapshot> = {}) => runExaminer(snapOf(docs, extra)).drafts;
export const ids = (docs: DocSpec[], extra: Partial<Snapshot> = {}) => drafts(docs, extra).map((d) => d.ruleId);
export const find = (docs: DocSpec[], rule: string, extra: Partial<Snapshot> = {}) => drafts(docs, extra).find((d) => d.ruleId === rule);
export const line = (n: number, f: Record<string, Fv>): Record<string, Fv> => Object.fromEntries(Object.entries(f).map(([k, v]) => [`lines[${n}].${k}`, v]));
export const S1 = { style_no: "TS-1", description: "Cotton T-shirt white 180 GSM", hs_code: "61091000" };
