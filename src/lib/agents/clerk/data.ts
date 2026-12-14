/** Everything a template needs, derived from the truth record only (no hidden inputs: generated documents are views of the facts). */
import { FactView } from "@/lib/platform/factview";
import { printedValue } from "./format";
import { buildDeclarations, type Declaration } from "@/lib/agents/customs/declarations";
import { estimateIncentives, type Estimate } from "@/lib/agents/customs/estimate";

export type PackData = { ref: string; version: number; view: FactView; currency: string; generatedOn: string; declarations: Declaration[]; estimate: Estimate | null };
export function makePackData(ref: string, view: FactView, version: number, generatedOn: string): PackData {
  const lines = view.lines();
  const schemes = view.list("comp.schemes");
  const withHs = lines.filter((l) => l.hs8);
  const mode = view.str("comp.igst_mode");
  const currency = view.str("totals.currency") ?? "USD";
  return {
    ref, version, view, currency, generatedOn,
    declarations: buildDeclarations({
      lines: withHs.map((l) => ({ index: l.index, hs8: l.hs8!, description: l.description ?? undefined })), schemes, igstMode: mode === "LUT" || mode === "IGST_PAID" ? mode : null, lutRef: view.str("comp.lut_ref"),
      merchant: view.has("supplier.name") && view.str("supplier.name") !== view.str("exporter.name"),
      supplier: { name: view.str("supplier.name") ?? undefined, gstin: view.str("supplier.gstin") ?? undefined, address: view.str("supplier.address") ?? undefined, state: view.str("supplier.state") ?? undefined },
    }),
    estimate: withHs.some((l) => l.amountMinor != null) ? estimateIncentives(withHs.filter((l) => l.amountMinor != null).map((l) => ({ index: l.index, hs8: l.hs8!, amountMinor: l.amountMinor! })), currency, schemes.length ? schemes : undefined) : null,
  };
}
/** printed text for a key, or "" when the fact is missing */
export const pv = (d: PackData, key: string): string => (d.view.has(key) ? printedValue(key, d.view.raw(key), d.currency) : "");
export const lineKeys = (d: PackData, fields: string[]): string[] => d.view.lineIndexes().flatMap((i) => fields.map((f) => `lines[${i}].${f}`)).filter((k) => d.view.has(k));
export const present = (d: PackData, keys: string[]): string[] => keys.filter((k) => d.view.has(k));
