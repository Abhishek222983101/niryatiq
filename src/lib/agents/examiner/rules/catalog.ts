/** Rule metadata (data/rules/finale-rules.json) and the plain-language helpers every rule uses to fill its message. */
import file from "@data/rules/finale-rules.json";
import type { Severity } from "@/lib/core/types";
import type { Formula } from "../impact";

export type RuleMeta = { id: string; family: string; severity: Severity; impl: "ts" | "jsonlogic"; message: string; impact: string[]; source: { label: string; url?: string; verified: boolean }; appliesTo: string[] };
const RULES = (file as unknown as { rules: RuleMeta[] }).rules;
const BY_ID = new Map(RULES.map((r) => [r.id, r]));
export const EXAMINER_RULE_IDS = RULES.map((r) => r.id) as readonly string[];
export const ruleMeta = (id: string): RuleMeta => { const r = BY_ID.get(id); if (!r) throw new Error(`unknown rule ${id}`); return r; };

/** `lc_discrepancy|customs_query` → first when an LC is part of the shipment, else second; a trailing `?` adds the formula only with an LC. */
export function formulasFor(id: string, hasLc: boolean): Formula[] {
  const out: Formula[] = [];
  for (const spec of ruleMeta(id).impact) {
    if (spec.includes("|")) { const [a, b] = spec.split("|"); out.push((hasLc ? a : b) as Formula); }
    else if (spec.endsWith("?")) { if (hasLc) out.push(spec.slice(0, -1) as Formula); }
    else out.push(spec as Formula);
  }
  return out;
}

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_m, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)).replace(/\s{2,}/g, " ").replace(/\s+([.,:])/g, "$1");
}

export const DOC_LABEL: Record<string, string> = {
  PO: "purchase order", PI: "proforma invoice", CI: "commercial invoice", PL: "packing list", SI: "shipping instructions", GSTINV: "GST invoice", LC: "letter of credit", BKG: "booking confirmation",
  CHK: "customs checklist", SUPINV: "supplier invoice", BL: "bill of lading", COO: "certificate of origin", INS: "insurance certificate", EMAIL: "e-mail", OTHER: "document",
};
export const docLabel = (t: string): string => DOC_LABEL[t] ?? t;

const FIELD: Record<string, string> = {
  "exporter.name": "exporter name", "exporter.address": "exporter address", "exporter.iec": "IEC", "exporter.gstin": "GSTIN", "exporter.ad_code": "AD code",
  "buyer.name": "buyer name", "buyer.address": "buyer address", "buyer.country": "buyer country", "consignee.name": "consignee name", "consignee.address": "consignee address", "notify.name": "notify party",
  "ref.po_no": "PO number", "ref.po_date": "PO date", "ref.invoice_no": "invoice number", "ref.invoice_date": "invoice date", "ref.gst_invoice_no": "GST invoice number", "ref.lc_no": "LC number", "ref.booking_no": "booking number",
  "totals.qty": "total quantity", "totals.amount": "total amount", "totals.currency": "currency", "totals.packages": "number of packages", "totals.package_type": "package type", "totals.pcs_per_package": "pieces per package",
  "totals.gross_kg": "gross weight", "totals.net_kg": "net weight", "totals.cbm": "volume (CBM)", "terms.incoterm": "Incoterm", "terms.incoterm_place": "Incoterm place", "terms.payment": "payment terms",
  "ship.mode": "mode of transport", "ship.load": "load type (FCL/LCL)", "ship.port_loading": "port of loading", "ship.port_discharge": "port of discharge", "ship.country_destination": "country of destination", "ship.vessel": "vessel", "ship.voyage": "voyage", "ship.etd": "sailing date", "ship.si_cutoff": "SI cut-off",
  "comp.igst_mode": "IGST mode (LUT or paid)", "comp.lut_ref": "LUT reference",
};
const LINE: Record<string, string> = { style_no: "style number", description: "description", hs_code: "HS code", qty: "quantity", uqc: "unit", unit_price: "unit price", amount: "amount" };
export function fieldLabel(key: string): string {
  const m = /^lines\[(\d+)\]\.(\w+)$/.exec(key);
  if (m) return `line ${Number(m[1]) + 1} ${LINE[m[2]] ?? m[2].replace(/_/g, " ")}`;
  return FIELD[key] ?? key.replace(/[._]/g, " ");
}
