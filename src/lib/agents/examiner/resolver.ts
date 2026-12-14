/**
 * Resolver and suggestions (SPEC §6.4): what value do we propose, why, and what else could be true.
 * The proposed value is the reference value (the cop already demotes a document that fails its own sums by computing from the lines),
 * with a plain sentence saying why, a hint when two digits look swapped, and alternatives for a partial shipment.
 */
import { cmp } from "@/lib/core/decimal";
import type { Ctx, Draft, Reference } from "./types";
import type { Suspect } from "./rules/arithmetic";
import { docLabel, fieldLabel } from "./rules/catalog";
import { D, nice, str } from "./rules/helpers";
import { looksSwapped } from "./rules/cross";

const REASON: Record<string, string> = {
  PL: "The packing list is weighed and counted at the factory.", LC: "The LC governs: banks check documents against it (UCP 600).", PO: "The buyer's order sets the price and quantity.",
  MASTER: "Your organisation master is verified.", CUSTOMS: "Accepted classification.", BKG: "The booking confirmation is the carrier's own record.", CI: "The commercial invoice is the declared value of the shipment.",
  PI: "The proforma invoice was agreed with the buyer.", SI: "The shipping instructions are what we told the forwarder.",
};
const GENERATED = new Set(["CI", "PL", "SI", "GSTINV"]);
const THIRD_PARTY = new Set(["LC", "PO", "BKG", "SUPINV", "PI"]);
const CROSS_WITH_SUGGESTION = new Set(["QTY-001", "WGT-002", "PRC-001", "PRC-003", "HSC-001", "PTY-001", "SHP-001", "SHP-002"]);

export function reasonFor(ref: Reference, key: string, offenderDocId: string | undefined, suspects: Suspect[]): string {
  const own = suspects.find((s) => s.docId === offenderDocId && s.factKey === key);
  if (own) return `The packing list's own ${own.detail.kind === "cartons" ? "carton rows" : "lines"} add up to ${nice(D(own.detail.sum))}; its ${fieldLabel(key)} looks mistyped.`;
  if (ref.docType === "COMPUTED") return `The lines add up to ${nice(D(ref.value), str(ref.value))}.`;
  return REASON[ref.docType] ?? `The ${docLabel(ref.docType)} is the highest-ranked document that states this.`;
}

export function suggest(ctx: Ctx, d: Draft, suspects: Suspect[]): void {
  if (d.ruleId === "DOC-002") {
    const inv = ctx.snap.obs.find((o) => o.factKey === "ref.invoice_no" && o.value != null && ctx.docById.get(o.documentId)?.docType === "CI");
    if (inv) d.suggestion = { factKey: "ref.gst_invoice_no", proposed: inv.value, authority: { docType: "CI", documentId: inv.documentId, reason: "The GST invoice must carry the same number as the commercial invoice." }, effect: { regenerates: ["GSTINV"], notifies: [] } };
    return;
  }
  if (!CROSS_WITH_SUGGESTION.has(d.ruleId) || d.meta?.kind !== "cross" || !d.meta.refs?.length) return;
  const ref = d.meta.refs[0], key = d.factKeys[0];
  const offender = d.meta.offenders?.find((c) => c.factKey === key);
  const offObs = offender?.observationId ? ctx.obsById.get(offender.observationId) : undefined;
  let reason = reasonFor(ref, key, offender?.documentId, suspects.map((s) => ({ ...s })));
  // the arithmetic reason names the right document type
  if (offender) { const t = ctx.docById.get(offender.documentId)?.docType; if (t) reason = reason.replace("packing list's own", `${docLabel(t)}'s own`); }
  if (offObs && looksSwapped(ref.raw, offObs.raw)) reason += " It looks like two digits were swapped.";
  const alternatives: Array<{ value: unknown; when: string }> = [];
  // partial shipment: every shipped total agrees with the others and is below the ordered quantity
  if (d.ruleId === "QTY-001" && d.factKeys.includes("totals.qty")) {
    const shipped = ["CI", "PL", "SI"].flatMap((t) => ctx.snap.docs.filter((x) => x.docType === t)).map((x) => ctx.snap.obs.find((o) => o.documentId === x.id && o.factKey === "totals.qty" && o.value != null)).filter((o): o is NonNullable<typeof o> => !!o);
    const s0 = shipped[0] && D(shipped[0].value), o = D(ctx.refs.get("totals.qty")?.value ?? ref.value);
    if (s0 && o && shipped.length >= 2 && shipped.every((x) => cmp(D(x.value)!, s0) === 0) && cmp(s0, o) < 0) {
      const allowed = ctx.reading.get("ref.lc_partial_allowed") ? [...ctx.reading.get("ref.lc_partial_allowed")!.values()][0] : undefined;
      const lc = allowed ? (allowed.value === true || str(allowed.value).toLowerCase() === "true" ? "the LC allows partial shipments" : "the LC does NOT allow partial shipments") : "check the LC for partial shipments";
      alternatives.push({ value: toStr(s0), when: `If you are really shipping ${nice(s0)} (a partial shipment): fix the order records; ${lc}.` });
    }
  }
  const offTypes: string[] = [...new Set((d.meta.offenders ?? []).map((c) => ctx.docById.get(c.documentId)?.docType as string | undefined).filter(Boolean) as string[])];
  d.suggestion = {
    factKey: key, proposed: ref.value, authority: { docType: ref.docType, ...(ref.documentId ? { documentId: ref.documentId } : {}), reason },
    ...(alternatives.length ? { alternatives } : {}),
    effect: { regenerates: [...new Set(ctx.snap.docs.map((x) => x.docType as string).filter((t) => GENERATED.has(t)))].sort(), notifies: offTypes.filter((t) => THIRD_PARTY.has(t)) },
  };
}
const toStr = (d: ReturnType<typeof D>): string => nice(d).replace(/,/g, "");
