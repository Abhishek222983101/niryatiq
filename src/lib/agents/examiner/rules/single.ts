/** Rules that look at one document, the shipment as a whole, or the dates: WGT-001, QTY-004, HSC-002, PTY-002/003, SHP-003, DOC-001/002/003, SUP-001. */
import hsFile from "@data/hs/itchs8.json";
import { factDef } from "@/lib/canon/fields";
import { cmp, dec, sub, toNumber } from "@/lib/core/decimal";
import type { Ctx, Draft } from "../types";
import { docLabel, fieldLabel } from "./catalog";
import { D, docsOf, draft, firstOf, nice, obsOn, str } from "./helpers";

// The list is an ITC-HS extract; it splits some headings further than our fixtures (e.g. 6105.10.10 / 6105.10.90), so only an UNKNOWN 6-digit heading is called invalid [VERIFY against the export schedule, Q-F17].
const HS6 = new Set(Object.values((hsFile as unknown as { codes: Record<string, { hs6: string }> }).codes).map((c) => c.hs6));
const day = (v: unknown): number | null => { const t = Date.parse(str(v)); return Number.isFinite(t) ? t : null; };
const fmtDay = (t: number): string => new Date(t).toISOString().slice(0, 10);
const list = (xs: string[]): string => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function singleRules(ctx: Ctx): Draft[] {
  const { snap } = ctx;
  const out: Draft[] = [];

  // WGT-001 gross < net, on any document that states both
  for (const d of snap.docs) {
    const g = obsOn(snap, d.id, "totals.gross_kg"), n = obsOn(snap, d.id, "totals.net_kg");
    if (g && n && D(g.value) && D(n.value) && cmp(D(g.value)!, D(n.value)!) < 0) out.push(draft(ctx, "WGT-001", { factKeys: ["totals.gross_kg", "totals.net_kg"], docIds: [d.id], observationIds: [g.id, n.id], vars: { doc: docLabel(d.docType) } }));
  }

  // QTY-004 partial shipment: every shipped total agrees and is below what was ordered, and the LC forbids partial shipments
  const partial = firstOf(ctx, "ref.lc_partial_allowed", "LC");
  const ordered = ctx.refs.get("totals.qty");
  const shipped = ["CI", "PL", "SI"].flatMap((t) => docsOf(snap, t)).map((d) => obsOn(snap, d.id, "totals.qty")).filter((o): o is NonNullable<typeof o> => !!o && !!D(o.value));
  if (partial && (partial.value === false || str(partial.value).toLowerCase() === "false") && ordered && ordered.docType === "COMPUTED" && shipped.length) {
    const s0 = D(shipped[0].value)!, o = D(ordered.value);
    if (o && shipped.every((x) => cmp(D(x.value)!, s0) === 0) && cmp(s0, o) < 0) out.push(draft(ctx, "QTY-004", { factKeys: ["totals.qty"], docIds: [], observationIds: [partial.id, ...shipped.map((x) => x.id)], vars: { shipped: nice(s0), ordered: nice(o) } }));
  }

  // HSC-002 a code that is not in the ITC-HS list
  for (const d of snap.docs) for (const o of snap.obs.filter((x) => x.documentId === d.id && /^lines\[\d+\]\.hs_code$/.test(x.factKey) && x.value != null)) {
    const code = str(o.value).replace(/\D/g, "");
    if (code.length === 8 && !HS6.has(code.slice(0, 6))) out.push(draft(ctx, "HSC-002", { factKeys: [o.factKey], docIds: [d.id], observationIds: [o.id], vars: { code: o.raw } }));
  }

  // PTY-002 IEC / GSTIN missing or malformed on the commercial invoice (GSTIN also on the GST invoice)
  for (const [key, types] of [["exporter.iec", ["CI"]], ["exporter.gstin", ["CI", "GSTINV"]]] as const) {
    for (const t of types) for (const d of docsOf(snap, t)) {
      if (!snap.obs.some((o) => o.documentId === d.id)) continue;
      const o = obsOn(snap, d.id, key);
      if (!o || o.value == null) out.push(draft(ctx, "PTY-002", { factKeys: [key], docIds: [d.id], observationIds: o ? [o.id] : [], vars: { field: fieldLabel(key).replace(/^./, (c) => c.toUpperCase()), doc: docLabel(t) } }));
    }
  }

  // PTY-003 supplier GSTIN
  for (const d of docsOf(snap, "SUPINV")) { const o = obsOn(snap, d.id, "supplier.gstin"); if (snap.obs.some((x) => x.documentId === d.id) && (!o || o.value == null)) out.push(draft(ctx, "PTY-003", { factKeys: ["supplier.gstin"], docIds: [d.id], observationIds: o ? [o.id] : [], vars: {} })); }

  // SHP-003 the sailing must fall inside the LC's latest-shipment date, and the documents must reach the bank before it expires
  const etd = day(ctx.refs.get("ship.etd")?.value), latest = day(ctx.refs.get("ref.lc_latest_shipment")?.value), expiry = day(ctx.refs.get("ref.lc_expiry")?.value);
  if (etd !== null) {
    const ids = [ctx.refs.get("ship.etd"), ctx.refs.get("ref.lc_latest_shipment"), ctx.refs.get("ref.lc_expiry")].map((r) => r?.observationId).filter((x): x is string => !!x);
    if (latest !== null && etd > latest) out.push(draft(ctx, "SHP-003", { factKeys: ["ship.etd", "ref.lc_latest_shipment"], docIds: [], observationIds: ids, vars: { msg: `The latest shipment date in the LC is ${fmtDay(latest)}; the vessel sails ${fmtDay(etd)}.` } }));
    else if (expiry !== null && etd + 21 * 86_400_000 > expiry) out.push(draft(ctx, "SHP-003", { factKeys: ["ship.etd", "ref.lc_expiry"], docIds: [], observationIds: ids, vars: { msg: `The LC expires on ${fmtDay(expiry)}, and documents must be presented within 21 days of shipment (${fmtDay(etd + 21 * 86_400_000)}).` } }));
  }

  // DOC-002 the GST invoice number must equal the commercial invoice number EXACTLY (SB005). [VERIFY] whether SB005 is case-sensitive; we compare as printed.
  const gst = ["GSTINV"].flatMap((t) => docsOf(snap, t)).map((d) => obsOn(snap, d.id, "ref.gst_invoice_no")).find((o) => o && o.value != null);
  const inv = ["CI"].flatMap((t) => docsOf(snap, t)).map((d) => obsOn(snap, d.id, "ref.invoice_no")).find((o) => o && o.value != null);
  if (gst && inv && gst.raw.trim() !== inv.raw.trim()) out.push(draft(ctx, "DOC-002", { factKeys: ["ref.gst_invoice_no", "ref.invoice_no"], docIds: [], observationIds: [gst.id, inv.id], vars: { a: inv.raw.trim(), b: gst.raw.trim() } }));

  // DOC-003 under LUT the invoice must say so
  const mode = str(snap.facts["comp.igst_mode"]?.value);
  if (mode === "LUT") {
    for (const d of [...docsOf(snap, "CI"), ...docsOf(snap, "GSTINV")]) {
      if (!snap.obs.some((o) => o.documentId === d.id)) continue;
      const m = obsOn(snap, d.id, "comp.igst_mode");
      if (!m || m.value == null) out.push(draft(ctx, "DOC-003", { factKeys: ["comp.igst_mode"], docIds: [d.id], observationIds: m ? [m.id] : [], vars: {}, message: `The ${docLabel(d.docType)} does not say it is supplied under LUT${str(snap.facts["comp.lut_ref"]?.value) ? ` (${str(snap.facts["comp.lut_ref"]?.value)})` : ""}. The invoice must carry the LUT endorsement.` }));
    }
  }

  // SUP-001 concessional 0.1 % supply: export within 90 days
  for (const d of docsOf(snap, "SUPINV")) {
    const rate = obsOn(snap, d.id, "ref.supplier_gst_rate"), date = obsOn(snap, d.id, "ref.supplier_invoice_date");
    if (rate && D(rate.value) && toNumber(D(rate.value)!) === 0.1 && date && day(date.value) !== null) {
      const left = Math.floor((day(date.value)! + 90 * 86_400_000 - snap.now.getTime()) / 86_400_000);
      out.push(draft(ctx, "SUP-001", { factKeys: ["ref.supplier_gst_rate"], docIds: [d.id], observationIds: [rate.id, date.id], vars: { date: fmtDay(day(date.value)!), days: Math.max(left, 0) } }));
    }
  }

  // DOC-001 a field the document must carry is missing (one finding per document; the CI is a blocker, everything else a warning)
  const owned = new Set(["comp.igst_mode", "comp.lut_ref"]); // DOC-003 owns these
  const byDoc = new Map<string, string[]>();
  for (const v of ctx.verdicts) if (v.verdict === "unavailable" && !owned.has(v.factKey) && factDef(v.factKey)) byDoc.set(v.documentId, [...(byDoc.get(v.documentId) ?? []), v.factKey]);
  for (const [docId, keys] of byDoc) {
    const d = ctx.docById.get(docId)!;
    const uniq = [...new Set(keys)].sort();
    out.push(draft(ctx, "DOC-001", { factKeys: uniq, docIds: [docId], vars: { fields: list(uniq.map(fieldLabel)).replace(/^./, (c) => c.toUpperCase()), is: uniq.length > 1 ? "are" : "is", doc: docLabel(d.docType) }, severity: d.docType === "CI" ? "blocker" : "warning" }));
  }
  void dec; void sub;
  return out;
}
