/** What the Reader ASKS for per document type (SPEC §4.2). Asking for a field the document does not print returns null; that is fine. */
import type { DocType } from "@/lib/core/types";

export type FieldSet = { keys: string[]; lineKeys: string[] };
const L = (...f: string[]) => f;

const PO: FieldSet = {
  keys: ["buyer.name", "buyer.address", "buyer.country", "ref.po_no", "ref.po_date", "totals.currency", "terms.incoterm", "terms.incoterm_place", "terms.payment", "ship.port_loading", "ship.port_discharge"],
  lineKeys: L("style_no", "description", "qty", "uqc", "unit_price"),
};
export const FIELD_SETS: Record<DocType, FieldSet> = {
  PO,
  PI: PO,
  EMAIL: PO,
  CI: {
    keys: ["exporter.name", "exporter.address", "exporter.iec", "exporter.gstin", "buyer.name", "buyer.address", "buyer.country", "consignee.name", "consignee.address", "notify.name", "ref.invoice_no", "ref.invoice_date", "ref.po_no", "ref.po_date", "ref.lc_no",
      "totals.qty", "totals.amount", "totals.currency", "totals.packages", "totals.gross_kg", "terms.incoterm", "terms.incoterm_place", "terms.payment", "ship.port_loading", "ship.port_discharge", "ship.country_destination", "comp.origin_country", "comp.igst_mode", "comp.lut_ref"],
    lineKeys: L("style_no", "description", "hs_code", "qty", "uqc", "unit_price", "amount"),
  },
  PL: {
    keys: ["exporter.name", "buyer.name", "ref.invoice_no", "ref.invoice_date", "totals.qty", "totals.packages", "totals.package_type", "totals.pcs_per_package", "totals.gross_kg", "totals.net_kg", "totals.cbm"],
    lineKeys: L("style_no", "description", "hs_code", "qty", "uqc"),
  },
  SI: {
    keys: ["exporter.name", "consignee.name", "consignee.address", "notify.name", "ref.booking_no", "ref.invoice_no", "totals.packages", "totals.package_type", "totals.gross_kg", "totals.cbm", "ship.port_loading", "ship.port_discharge", "ship.vessel", "ship.voyage", "ship.etd", "ship.si_cutoff", "ship.mode", "ship.load"],
    lineKeys: L("description", "hs_code"),
  },
  GSTINV: { keys: ["exporter.name", "exporter.gstin", "ref.gst_invoice_no", "totals.amount", "totals.currency", "comp.igst_mode", "comp.lut_ref"], lineKeys: L("description", "hs_code", "qty", "amount") },
  SUPINV: { keys: ["supplier.name", "supplier.gstin", "supplier.address", "supplier.state", "ref.supplier_invoice_no", "ref.supplier_invoice_date", "ref.supplier_gst_rate"], lineKeys: L("description", "hs_code", "qty") },
  LC: {
    keys: ["ref.lc_no", "ref.lc_expiry", "ref.lc_latest_shipment", "ref.lc_partial_allowed", "ref.lc_tolerance_pct", "buyer.name", "buyer.address", "exporter.name", "exporter.address", "totals.amount", "totals.currency", "terms.incoterm", "terms.incoterm_place", "terms.payment", "ship.port_loading", "ship.port_discharge"],
    lineKeys: L("description", "qty", "unit_price"),
  },
  BKG: { keys: ["ref.booking_no", "ship.vessel", "ship.voyage", "ship.etd", "ship.si_cutoff", "ship.mode", "ship.load", "ship.port_loading", "ship.port_discharge", "totals.packages", "totals.package_type", "totals.gross_kg", "totals.cbm"], lineKeys: [] },
  CHK: {
    keys: ["exporter.name", "exporter.iec", "exporter.gstin", "exporter.ad_code", "supplier.name", "supplier.gstin", "ref.invoice_no", "ref.invoice_date", "totals.currency", "totals.packages", "totals.package_type", "totals.gross_kg", "totals.net_kg", "totals.cbm", "ship.port_loading", "ship.port_discharge", "ship.country_destination", "comp.schemes"],
    lineKeys: L("hs_code", "description", "qty", "uqc", "unit_price", "amount"),
  },
  BL: { keys: ["consignee.name", "consignee.address", "notify.name", "ship.port_loading", "ship.port_discharge", "ship.vessel", "totals.packages", "totals.gross_kg"], lineKeys: L("description") },
  COO: { keys: [], lineKeys: [] }, INS: { keys: [], lineKeys: [] }, OTHER: { keys: [], lineKeys: [] },
};

/** one line-sentence hint per fact so the model knows what to copy (kept short: tokens are scarce at 8k/min) */
export const HINTS: Record<string, string> = {
  "exporter.name": "seller / exporter / shipper name", "exporter.address": "exporter address", "exporter.iec": "Importer-Exporter Code, 10 characters", "exporter.gstin": "exporter GSTIN, 15 characters", "exporter.ad_code": "bank AD code, digits",
  "buyer.name": "buyer / applicant name", "buyer.address": "buyer address", "buyer.country": "buyer country", "consignee.name": "consignee name", "consignee.address": "consignee address", "notify.name": "notify party",
  "supplier.name": "manufacturer / supplier name", "supplier.gstin": "supplier GSTIN", "supplier.address": "supplier address", "supplier.state": "supplier state",
  "ref.po_no": "purchase order number", "ref.po_date": "purchase order date", "ref.invoice_no": "commercial invoice number", "ref.invoice_date": "invoice date", "ref.gst_invoice_no": "tax invoice number",
  "ref.lc_no": "letter of credit number", "ref.lc_expiry": "LC expiry date", "ref.lc_latest_shipment": "latest shipment date", "ref.lc_partial_allowed": "partial shipments allowed? (ALLOWED / NOT ALLOWED)", "ref.lc_tolerance_pct": "tolerance percentage",
  "ref.booking_no": "booking or AWB number", "ref.supplier_invoice_no": "supplier invoice number", "ref.supplier_invoice_date": "supplier invoice date", "ref.supplier_gst_rate": "GST rate percentage",
  "totals.qty": "total quantity", "totals.amount": "total invoice or LC amount with currency", "totals.currency": "currency", "totals.packages": "number of packages", "totals.package_type": "package type (cartons, pallets)", "totals.pcs_per_package": "pieces per package",
  "totals.gross_kg": "total gross weight with unit", "totals.net_kg": "total net weight with unit", "totals.cbm": "total volume (CBM)",
  "terms.incoterm": "delivery term (Incoterm) with place as printed", "terms.incoterm_place": "place named in the delivery term", "terms.payment": "payment terms as printed",
  "ship.mode": "sea or air as printed", "ship.load": "FCL or LCL as printed", "ship.port_loading": "port or airport of loading", "ship.port_discharge": "port or airport of discharge", "ship.country_destination": "destination country",
  "ship.vessel": "vessel name", "ship.voyage": "voyage or flight number", "ship.etd": "sailing / departure date", "ship.si_cutoff": "SI or cargo cut-off date and time",
  "comp.igst_mode": "export under LUT, or on payment of IGST (copy the sentence)", "comp.lut_ref": "LUT ARN reference", "comp.origin_country": "country of origin", "comp.schemes": "incentive schemes claimed (copy the text)",
  "lines.style_no": "style / item code", "lines.description": "description of goods", "lines.hs_code": "HS / HSN / RITC code", "lines.qty": "quantity", "lines.uqc": "unit of quantity", "lines.unit_price": "unit price", "lines.amount": "line amount",
};

export const fieldSetFor = (t: DocType): FieldSet => FIELD_SETS[t] ?? FIELD_SETS.OTHER;
/** schema-safe property name: dots are not allowed in some strict-schema validators */
export const toProp = (key: string): string => key.replace(/\./g, "__");
export const fromProp = (p: string): string => p.replace(/__/g, ".");
