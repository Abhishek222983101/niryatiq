import type { DocType } from "@/lib/core/types";

/** Plain-English fact names and groups for the matrix, findings and drawers (CANON §4 keys → what a person calls them). */
const LABELS: Record<string, string> = {
  "exporter.name": "Exporter", "exporter.address": "Exporter address", "exporter.iec": "IEC", "exporter.gstin": "Exporter GSTIN", "exporter.ad_code": "AD code",
  "buyer.name": "Buyer", "buyer.address": "Buyer address", "buyer.country": "Buyer country",
  "consignee.name": "Consignee", "consignee.address": "Consignee address", "notify.name": "Notify party",
  "supplier.name": "Supplier", "supplier.gstin": "Supplier GSTIN", "supplier.address": "Supplier address", "supplier.state": "Supplier state",
  "cha.name": "CHA", "cha.email": "CHA email",
  "ref.po_no": "PO number", "ref.po_date": "PO date", "ref.invoice_no": "Invoice number", "ref.invoice_date": "Invoice date", "ref.gst_invoice_no": "GST invoice number",
  "ref.lc_no": "LC number", "ref.lc_expiry": "LC expiry", "ref.lc_latest_shipment": "LC latest shipment", "ref.lc_partial_allowed": "LC partial shipment", "ref.lc_tolerance_pct": "LC tolerance",
  "ref.booking_no": "Booking number", "ref.supplier_invoice_no": "Supplier invoice number", "ref.supplier_invoice_date": "Supplier invoice date", "ref.supplier_gst_rate": "Supplier GST rate",
  "totals.qty": "Total quantity", "totals.amount": "Total amount", "totals.currency": "Currency", "totals.packages": "Packages", "totals.package_type": "Package type",
  "totals.pcs_per_package": "Pieces per package", "totals.gross_kg": "Gross weight", "totals.net_kg": "Net weight", "totals.cbm": "Volume",
  "terms.incoterm": "Incoterm", "terms.incoterm_place": "Incoterm place", "terms.payment": "Payment terms",
  "ship.mode": "Mode", "ship.load": "Load type", "ship.port_loading": "Port of loading", "ship.port_discharge": "Port of discharge", "ship.country_destination": "Destination country",
  "ship.vessel": "Vessel", "ship.voyage": "Voyage", "ship.etd": "ETD", "ship.si_cutoff": "SI cut-off", "ship.container_no": "Container", "ship.leo_date": "LEO date",
  "comp.igst_mode": "IGST mode", "comp.lut_ref": "LUT reference", "comp.schemes": "Schemes", "comp.origin_country": "Origin country",
};
const LINE_LABELS: Record<string, string> = { style_no: "Style", description: "Description", hs_code: "HS code", qty: "Quantity", uqc: "Unit", unit_price: "Unit price", amount: "Amount" };

export type FactGroupId = "refs" | "parties" | "lines" | "totals" | "terms" | "ship" | "comp";
export const GROUPS: { id: FactGroupId; label: string }[] = [
  { id: "refs", label: "References" },
  { id: "parties", label: "Parties" },
  { id: "lines", label: "Line items" },
  { id: "totals", label: "Totals and weights" },
  { id: "terms", label: "Terms" },
  { id: "ship", label: "Shipment" },
  { id: "comp", label: "Compliance" },
];

const LINE_RE = /^lines\[(\d+)\]\.(\w+)$/;

export function factLabel(key: string): string {
  const m = LINE_RE.exec(key);
  if (m) return `Line ${Number(m[1]) + 1} · ${LINE_LABELS[m[2]] ?? m[2]}`;
  return LABELS[key] ?? key.replace(/[._]/g, " ");
}
/** Short label when the line number is shown elsewhere (line group header). */
export function factShort(key: string): string {
  const m = LINE_RE.exec(key);
  return m ? (LINE_LABELS[m[2]] ?? m[2]) : factLabel(key);
}
export function factGroup(key: string): FactGroupId {
  if (key.startsWith("lines[")) return "lines";
  const root = key.split(".")[0];
  if (root === "exporter" || root === "buyer" || root === "consignee" || root === "notify" || root === "supplier" || root === "cha") return "parties";
  if (root === "ref") return "refs";
  if (root === "totals") return "totals";
  if (root === "terms") return "terms";
  if (root === "ship") return "ship";
  return "comp";
}
export const lineIndex = (key: string) => { const m = LINE_RE.exec(key); return m ? Number(m[1]) : null; };

/** Unit printed beside a fact's number (rule: every number next to its unit). */
export function factUnit(key: string, ccy?: string): string | null {
  if (key.endsWith("gross_kg") || key.endsWith("net_kg")) return "kg";
  if (key.endsWith("cbm")) return "cbm";
  if (key.endsWith("pct") || key.endsWith("gst_rate")) return "%";
  if (key.endsWith("unit_price") || key.endsWith("totals.amount") || key.endsWith(".amount")) return ccy ?? null;
  return null;
}

/** Column order for documents in the matrix (CANON §3 order). */
export const DOC_ORDER: DocType[] = ["LC", "PO", "PI", "CI", "PL", "SI", "GSTINV", "SUPINV", "BKG", "CHK", "BL", "COO", "INS", "EMAIL", "OTHER"];
export const DOC_NAMES: Record<string, string> = {
  PO: "Purchase order", PI: "Proforma invoice", CI: "Commercial invoice", PL: "Packing list", SI: "Shipping instructions", GSTINV: "GST tax invoice",
  SUPINV: "Supplier invoice", LC: "Letter of credit", BKG: "Booking confirmation", CHK: "CHA checklist", BL: "Draft bill of lading", COO: "Certificate of origin",
  INS: "Insurance certificate", EMAIL: "Email", OTHER: "Other",
};
export const docName = (t: string) => DOC_NAMES[t] ?? t;
export const docOrder = (t: string) => { const i = DOC_ORDER.indexOf(t as DocType); return i < 0 ? 99 : i; };

export const GEN_NAMES: Record<string, string> = {
  CI: "Commercial invoice", PL_PDF: "Packing list (PDF)", PL_XLSX: "Packing list (Excel)", SI: "Shipping instructions", CHA_SHEET: "CHA sheet",
  GST_ENDORSE: "GST endorsement", COO_DATA: "Certificate of origin data", SHIP_ADVICE: "Shipment advice", BOE_DRAFT: "Bill of exchange (draft)",
  SCHEME_DECL: "Scheme declarations", EXCHANGE_ZIP: "Exchange package",
};

export const STAGE_NAMES: Record<string, string> = { "02": "Order", "03": "Pre-shipment", "04": "Customs", "05": "Shipment", "06": "Post-shipment", "07": "Reporting" };

export const RULE_FAMILY: Record<string, string> = { QTY: "Quantity", WGT: "Weight", PRC: "Price", HSC: "HS code", PTY: "Parties", SHP: "Shipment", DOC: "Document", SCH: "Schemes", SUP: "Supplier", CHA: "CHA", DLN: "Deadline" };

/** Documents NiryatIQ regenerates itself; the others are third-party and keep what they print (D-F36). */
export const OWN_DOCS = ["CI", "PL", "SI", "GSTINV"];
