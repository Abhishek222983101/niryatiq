/**
 * The demo world as data (SCENARIOS §2-§5). TRUTH = what every document should say; MUTATIONS = what a given document
 * actually says instead (the planted errors). Everything is deterministic: no randomness, no clocks.
 * Facts hold NORMALISED values (decimals as strings, money as minor units, ports as UN/LOCODE).
 */
import { dec, mul, sum, toString } from "../../src/lib/core/decimal";
import { currencyExponent } from "../../src/lib/core/money";
import type { DocType } from "../../src/lib/core/types";
import type { Facts, FactValue } from "./collect";

export type Template = "po_email" | "po_email_pdf" | "po_pdf" | "ci_pdf" | "pl_xlsx" | "si_pdf" | "gstinv_pdf" | "lc_pdf" | "bkg_pdf" | "awb_pdf" | "supinv_photo" | "chk_pdf";
export type DocDef = { file: string; docType: DocType; template: Template; via: "po" | "docs" | "photo" | "cha_back" };
export type Mutation = { doc: string; key: string; value: FactValue; planted: string };
export type Planted = { id: string; rule: string; severity: "blocker" | "warning"; docs: string[]; factKeys: string[]; note: string };
export type ShipmentDef = { ref: string; title: string; control: boolean; facts: Facts; docs: DocDef[]; mutations: Mutation[]; planted: Planted[]; buyerKey: string };

export const EXPORTER = {
  name: "Ramesh Exports", address: "14 Kumaran Road, Tiruppur 641601, Tamil Nadu, India", iec: "AABCR1234M", gstin: "33AABCR1234M1Z5", adCode: "05100041234567",
} as const;
export const CHA = { name: "Kumar Clearing", address: "Harbour Estate Road, Tuticorin, Tamil Nadu, India" } as const;
export const FORWARDER = { name: "Coromandel Freight", address: "Tuticorin, Tamil Nadu, India" } as const;

type Line = { style: string; description: string; hs: string; qty: number; uqc: string; price: string };
type Spec = {
  ref: string; title: string; buyerKey: string; control?: boolean;
  buyer: { name: string; address: string; country: string }; notify?: string;
  po: { no: string; date: string }; inv: { no: string; date: string; gstNo?: string };
  lc?: { no: string; expiry: string; latest: string; partial: boolean; tolerance: string };
  booking: string; lines: Line[]; ccy: string; pcsPerPackage: number; packageType: string; grossKg: string; netKg: string; cbm: string;
  terms: { incoterm: string; place: string; payment: "LC" | "TT_ADVANCE" | "TT_AFTER" };
  ship: { mode: "SEA" | "AIR"; load?: "FCL" | "LCL"; pol: string; pod: string; dest: string; vessel?: string; voyage: string; etd: string; siCutoff: string };
  comp: { igst: "LUT" | "IGST_PAID"; lut?: string; schemes: string[] };
  supplier?: { name: string; gstin: string; address: string; state: string; invNo: string; invDate: string; gstRate: string };
};

/** Exact arithmetic: amounts = qty × price, totals = sums, packages = ceil(qty / pcs per package). */
function build(s: Spec): Facts {
  const f: Facts = {
    "exporter.name": EXPORTER.name, "exporter.address": EXPORTER.address, "exporter.iec": EXPORTER.iec, "exporter.gstin": EXPORTER.gstin, "exporter.ad_code": EXPORTER.adCode,
    "buyer.name": s.buyer.name, "buyer.address": s.buyer.address, "buyer.country": s.buyer.country,
    "consignee.name": s.buyer.name, "consignee.address": s.buyer.address,
    "cha.name": CHA.name,
    "ref.po_no": s.po.no, "ref.po_date": s.po.date, "ref.invoice_no": s.inv.no, "ref.invoice_date": s.inv.date, "ref.gst_invoice_no": s.inv.gstNo ?? s.inv.no, "ref.booking_no": s.booking,
    "terms.incoterm": s.terms.incoterm, "terms.incoterm_place": s.terms.place, "terms.payment": s.terms.payment,
    "ship.mode": s.ship.mode, "ship.port_loading": s.ship.pol, "ship.port_discharge": s.ship.pod, "ship.country_destination": s.ship.dest, "ship.voyage": s.ship.voyage, "ship.etd": s.ship.etd, "ship.si_cutoff": s.ship.siCutoff,
    "comp.igst_mode": s.comp.igst, "comp.schemes": [...s.comp.schemes].sort(), "comp.origin_country": "IN",
    "totals.currency": s.ccy, "totals.package_type": s.packageType, "totals.pcs_per_package": String(s.pcsPerPackage), "totals.gross_kg": s.grossKg, "totals.net_kg": s.netKg, "totals.cbm": s.cbm,
  };
  if (s.notify) f["notify.name"] = s.notify;
  if (s.ship.load) f["ship.load"] = s.ship.load;
  if (s.ship.vessel) f["ship.vessel"] = s.ship.vessel;
  if (s.comp.lut) f["comp.lut_ref"] = s.comp.lut;
  if (s.lc) Object.assign(f, { "ref.lc_no": s.lc.no, "ref.lc_expiry": s.lc.expiry, "ref.lc_latest_shipment": s.lc.latest, "ref.lc_partial_allowed": s.lc.partial, "ref.lc_tolerance_pct": s.lc.tolerance });
  if (s.supplier) Object.assign(f, { "supplier.name": s.supplier.name, "supplier.gstin": s.supplier.gstin, "supplier.address": s.supplier.address, "supplier.state": s.supplier.state, "ref.supplier_invoice_no": s.supplier.invNo, "ref.supplier_invoice_date": s.supplier.invDate, "ref.supplier_gst_rate": s.supplier.gstRate });
  const e = currencyExponent(s.ccy);
  const amounts = s.lines.map((l) => mul(dec(l.qty), dec(l.price)));
  s.lines.forEach((l, i) => {
    f[`lines[${i}].style_no`] = l.style; f[`lines[${i}].description`] = l.description; f[`lines[${i}].hs_code`] = l.hs; f[`lines[${i}].qty`] = String(l.qty);
    f[`lines[${i}].uqc`] = l.uqc; f[`lines[${i}].unit_price`] = toString(dec(l.price)); f[`lines[${i}].amount`] = Number(toString(mul(amounts[i], dec(10 ** e))));
  });
  const totalQty = s.lines.reduce((a, l) => a + l.qty, 0);
  f["totals.qty"] = String(totalQty);
  f["totals.amount"] = Number(toString(mul(sum(amounts), dec(10 ** e))));
  f["totals.packages"] = Math.ceil(totalQty / s.pcsPerPackage);
  return f;
}

const WHITE = "Men's 100% cotton knitted crew-neck T-shirt, white, 180 GSM";
const NAVY = "Men's 100% cotton knitted crew-neck T-shirt, navy, 180 GSM";
const std = (hero: boolean): DocDef[] => [
  { file: hero ? "01-po.eml" : "01-po.eml", docType: "PO", template: "po_email", via: "po" },
  { file: "02-ci.pdf", docType: "CI", template: "ci_pdf", via: "docs" },
  { file: "03-pl.xlsx", docType: "PL", template: "pl_xlsx", via: "docs" },
  { file: "04-si.pdf", docType: "SI", template: "si_pdf", via: "docs" },
];

// ================= SHP-118 (hero) =================
const heroFacts = build({
  ref: "SHP-118", title: "5,000 T-shirts to London", buyerKey: "thames",
  buyer: { name: "Thames Street Apparel Ltd", address: "22 Commercial Road, London E1 1LN, United Kingdom", country: "GB" }, notify: "Thames Logistics UK Ltd",
  po: { no: "TSA-PO-7781", date: "2026-11-18" }, inv: { no: "EXP/118", date: "2026-12-10" },
  lc: { no: "ALB/LC/26/0912", expiry: "2027-01-15", latest: "2026-12-31", partial: false, tolerance: "0" },
  booking: "CF/TUT/2026/5531",
  lines: [{ style: "TS-180-WHT", description: WHITE, hs: "61091000", qty: 3000, uqc: "PCS", price: "3.40" }, { style: "TS-180-NVY", description: NAVY, hs: "61091000", qty: 2000, uqc: "PCS", price: "3.40" }],
  ccy: "USD", pcsPerPackage: 50, packageType: "Cartons", grossKg: "1840", netKg: "1450", cbm: "9.6",
  terms: { incoterm: "FOB", place: "Tuticorin", payment: "LC" },
  ship: { mode: "SEA", load: "FCL", pol: "INTUT", pod: "GBFXT", dest: "GB", vessel: "MV Kaveri Star", voyage: "650W", etd: "2026-12-20", siCutoff: "2026-12-13T10:00:00+05:30" },
  comp: { igst: "IGST_PAID", schemes: ["ROSCTL", "DBK"] },
  supplier: { name: "Sri Murugan Knitting Mills", gstin: "33AAFFS5678K1Z2", address: "Avinashi Road, Tiruppur, Tamil Nadu", state: "Tamil Nadu", invNo: "SMK/2026/0457", invDate: "2026-11-28", gstRate: "5" },
});

const SHP118: ShipmentDef = {
  ref: "SHP-118", title: "5,000 T-shirts to London", control: false, buyerKey: "thames", facts: heroFacts,
  docs: [
    ...std(true),
    { file: "05-gstinv.pdf", docType: "GSTINV", template: "gstinv_pdf", via: "docs" },
    { file: "06-lc.pdf", docType: "LC", template: "lc_pdf", via: "docs" },
    { file: "07-bkg.pdf", docType: "BKG", template: "bkg_pdf", via: "docs" },
    { file: "08-supinv.jpg", docType: "SUPINV", template: "supinv_photo", via: "photo" },
    { file: "09-chk.pdf", docType: "CHK", template: "chk_pdf", via: "cha_back" },
  ],
  mutations: [
    { doc: "03-pl.xlsx", key: "totals.qty", value: "4800", planted: "A1" },
    { doc: "02-ci.pdf", key: "totals.gross_kg", value: "1480", planted: "A2" },
    { doc: "03-pl.xlsx", key: "lines[0].hs_code", value: "61099000", planted: "A3" },
    { doc: "03-pl.xlsx", key: "lines[1].hs_code", value: "61099000", planted: "A3" },
    { doc: "02-ci.pdf", key: "lines[1].unit_price", value: "3.2", planted: "A4" },
    { doc: "02-ci.pdf", key: "lines[1].amount", value: 640000, planted: "A4" },
    { doc: "02-ci.pdf", key: "totals.amount", value: 1660000, planted: "A4" },
    { doc: "05-gstinv.pdf", key: "ref.gst_invoice_no", value: "118", planted: "A5" },
    { doc: "09-chk.pdf", key: "lines[0].uqc", value: "KGS", planted: "A6" },
    { doc: "09-chk.pdf", key: "lines[1].uqc", value: "KGS", planted: "A6" },
    { doc: "09-chk.pdf", key: "comp.schemes", value: ["DBK"], planted: "A7" },
  ],
  planted: [
    { id: "A1", rule: "QTY-001", severity: "blocker", docs: ["03-pl.xlsx"], factKeys: ["totals.qty"], note: "packing list total 4,800; its own carton rows add up to 5,000" },
    { id: "A2", rule: "WGT-002", severity: "blocker", docs: ["02-ci.pdf"], factKeys: ["totals.gross_kg"], note: "invoice gross 1,480 vs 1,840 everywhere else (digits swapped)" },
    { id: "A3", rule: "HSC-001", severity: "blocker", docs: ["03-pl.xlsx"], factKeys: ["lines[0].hs_code", "lines[1].hs_code"], note: "packing list HS 6109.90 vs 6109.10" },
    { id: "A4", rule: "PRC-001", severity: "blocker", docs: ["02-ci.pdf"], factKeys: ["lines[1].unit_price"], note: "invoice USD 3.20 vs PO and LC USD 3.40" },
    { id: "A5", rule: "DOC-002", severity: "blocker", docs: ["05-gstinv.pdf"], factKeys: ["ref.gst_invoice_no"], note: "GST invoice number 118 vs commercial invoice EXP/118 (SB005)" },
    { id: "A6", rule: "CHA-001", severity: "blocker", docs: ["09-chk.pdf"], factKeys: ["lines[0].uqc", "lines[1].uqc"], note: "CHA checklist UQC KGS instead of PCS" },
    { id: "A7", rule: "SCH-001", severity: "blocker", docs: ["09-chk.pdf"], factKeys: ["comp.schemes"], note: "RoSCTL claim line missing on the CHA checklist" },
  ],
};

// ================= SHP-119 (Germany, mini PCs, LUT) =================
const germanyFacts = build({
  ref: "SHP-119", title: "200 mini PCs to Hamburg", buyerKey: "rheinwerk",
  buyer: { name: "Rheinwerk Systeme GmbH", address: "Speicherstadt 12, 20457 Hamburg, Germany", country: "DE" },
  po: { no: "RS-PO-4410", date: "2026-12-01" }, inv: { no: "EXP/119", date: "2026-12-22" }, booking: "CF/MAA/2026/6120",
  lines: [{ style: "MPC-N100-8G", description: "Industrial fanless mini PC, Intel N100, 8 GB", hs: "84714110", qty: 200, uqc: "NOS", price: "310.00" }],
  ccy: "USD", pcsPerPackage: 10, packageType: "Cartons", grossKg: "280", netKg: "240", cbm: "1.8",
  terms: { incoterm: "CIF", place: "Hamburg", payment: "TT_ADVANCE" },
  ship: { mode: "SEA", load: "LCL", pol: "INMAA", pod: "DEHAM", dest: "DE", vessel: "MV Hanseatic Star", voyage: "012E", etd: "2027-01-06", siCutoff: "2026-12-30T12:00:00+05:30" },
  comp: { igst: "LUT", lut: "AD3311260001234", schemes: ["RODTEP", "DBK"] },
});
const SHP119: ShipmentDef = {
  ref: "SHP-119", title: "200 mini PCs to Hamburg", control: false, buyerKey: "rheinwerk", facts: germanyFacts,
  docs: [{ file: "01-po.pdf", docType: "PO", template: "po_pdf", via: "po" }, { file: "02-ci.pdf", docType: "CI", template: "ci_pdf", via: "docs" }, { file: "03-pl.xlsx", docType: "PL", template: "pl_xlsx", via: "docs" }, { file: "04-si.pdf", docType: "SI", template: "si_pdf", via: "docs" }, { file: "05-bkg.pdf", docType: "BKG", template: "bkg_pdf", via: "docs" }, { file: "06-chk.pdf", docType: "CHK", template: "chk_pdf", via: "cha_back" }],
  mutations: [{ doc: "02-ci.pdf", key: "comp.igst_mode", value: null, planted: "B1" }, { doc: "02-ci.pdf", key: "comp.lut_ref", value: null, planted: "B1" },
    { doc: "06-chk.pdf", key: "lines[0].uqc", value: "KGS", planted: "B3" }, { doc: "06-chk.pdf", key: "comp.schemes", value: ["DBK"], planted: "B4" }],
  planted: [
    { id: "B1", rule: "DOC-003", severity: "blocker", docs: ["02-ci.pdf"], factKeys: ["comp.igst_mode"], note: "invoice carries no LUT / IGST endorsement" },
    { id: "B2", rule: "SCH-003", severity: "warning", docs: ["05-bkg.pdf"], factKeys: ["ship.etd"], note: "sailing 6 Jan 2027, so the LEO falls after 31 Dec 2026 when RoDTEP lapses (derived from dates, not a mutation)" },
    { id: "B3", rule: "CHA-001", severity: "blocker", docs: ["06-chk.pdf"], factKeys: ["lines[0].uqc"], note: "CHA checklist UQC KGS instead of NOS (13 Dec: SHP-119 gets its own CHA round)" },
    { id: "B4", rule: "SCH-001", severity: "blocker", docs: ["06-chk.pdf"], factKeys: ["comp.schemes"], note: "RoDTEP claim line missing on the CHA checklist" },
  ],
};

// ================= SHP-120 (Japan, bolts, air) =================
const japanFacts = build({
  ref: "SHP-120", title: "24,000 bolts to Tokyo (air)", buyerKey: "hanami",
  buyer: { name: "Hanami Trading KK", address: "3-1 Marunouchi, Chiyoda-ku, Tokyo, Japan", country: "JP" },
  po: { no: "HT-2026-088", date: "2026-12-03" }, inv: { no: "EXP/120", date: "2026-12-18" }, booking: "AWB-176-55012340",
  lines: [{ style: "BOLT-M8X40-A2", description: "Stainless steel hex bolts M8x40, A2-70", hs: "73181500", qty: 24000, uqc: "PCS", price: "0.085" }],
  ccy: "USD", pcsPerPackage: 1000, packageType: "Cartons", grossKg: "1200", netKg: "1150", cbm: "2.4",
  terms: { incoterm: "FCA", place: "Chennai Air", payment: "TT_AFTER" },
  ship: { mode: "AIR", pol: "INMAA", pod: "JPNRT", dest: "JP", voyage: "AI 306", etd: "2026-12-24", siCutoff: "2026-12-23T14:00:00+05:30" },
  comp: { igst: "LUT", lut: "AD3311260001234", schemes: ["RODTEP", "DBK"] },
});
const SHP120: ShipmentDef = {
  ref: "SHP-120", title: "24,000 bolts to Tokyo (air)", control: false, buyerKey: "hanami", facts: japanFacts,
  docs: [{ file: "01-po.eml", docType: "PO", template: "po_email_pdf", via: "po" }, { file: "02-ci.pdf", docType: "CI", template: "ci_pdf", via: "docs" }, { file: "03-pl.xlsx", docType: "PL", template: "pl_xlsx", via: "docs" }, { file: "04-awb.pdf", docType: "BKG", template: "awb_pdf", via: "docs" }],
  mutations: [{ doc: "03-pl.xlsx", key: "totals.net_kg", value: "1210", planted: "C1" }],
  planted: [{ id: "C1", rule: "WGT-001", severity: "blocker", docs: ["03-pl.xlsx"], factKeys: ["totals.net_kg", "totals.gross_kg"], note: "packing list net 1,210 kg is more than gross 1,200 kg" }],
};

// ================= clean controls =================
const control = (ref: string, title: string, spec: Omit<Spec, "ref" | "title" | "control">, tpl: { bkg: Template; ci?: Template }): ShipmentDef => ({
  ref, title, control: true, buyerKey: spec.buyerKey, facts: build({ ...spec, ref, title }), mutations: [], planted: [],
  docs: [...std(false).filter((d) => !(spec.ship.mode === "AIR" && d.docType === "SI")), { file: tpl.bkg === "awb_pdf" ? "05-awb.pdf" : "05-bkg.pdf", docType: "BKG", template: tpl.bkg, via: "docs" }],
});
const CTRL1 = control("CTRL-1", "2,400 polo shirts to London", {
  buyerKey: "kensington", buyer: { name: "Kensington Basics Ltd", address: "9 Kings Road, London SW3 4RP, United Kingdom", country: "GB" },
  po: { no: "KB-5521", date: "2026-10-20" }, inv: { no: "EXP/101", date: "2026-11-12" }, booking: "CF/TUT/2026/4802",
  lines: [{ style: "PL-200-BLK", description: "Men's cotton pique polo shirt, black, 200 GSM", hs: "61051000", qty: 1200, uqc: "PCS", price: "4.10" }, { style: "PL-200-GRY", description: "Men's cotton pique polo shirt, grey, 200 GSM", hs: "61051000", qty: 1200, uqc: "PCS", price: "4.10" }],
  ccy: "USD", pcsPerPackage: 40, packageType: "Cartons", grossKg: "1020", netKg: "816", cbm: "6.2",
  terms: { incoterm: "FOB", place: "Tuticorin", payment: "TT_AFTER" },
  ship: { mode: "SEA", load: "FCL", pol: "INTUT", pod: "GBSOU", dest: "GB", vessel: "MV Southern Cross", voyage: "311W", etd: "2027-01-18", siCutoff: "2027-01-12T10:00:00+05:30" },
  comp: { igst: "IGST_PAID", schemes: ["ROSCTL", "DBK"] },
}, { bkg: "bkg_pdf" });
const CTRL2 = control("CTRL-2", "3,000 cotton shirts to Dubai", {
  buyerKey: "gulf", buyer: { name: "Gulf Souq Trading LLC", address: "Deira, Dubai, United Arab Emirates", country: "AE" },
  po: { no: "GST-2026-310", date: "2026-10-28" }, inv: { no: "EXP/102", date: "2026-11-20" }, booking: "CF/TUT/2026/4911",
  lines: [{ style: "SH-120-WHT", description: "Men's cotton woven casual shirt, white, 120 GSM", hs: "62052000", qty: 3000, uqc: "PCS", price: "5.25" }],
  ccy: "USD", pcsPerPackage: 30, packageType: "Cartons", grossKg: "1230", netKg: "990", cbm: "7.8",
  terms: { incoterm: "CIF", place: "Jebel Ali", payment: "LC" },
  ship: { mode: "SEA", load: "FCL", pol: "INTUT", pod: "AEJEA", dest: "AE", vessel: "MV Gulf Pearl", voyage: "208E", etd: "2027-01-10", siCutoff: "2027-01-05T10:00:00+05:30" },
  comp: { igst: "IGST_PAID", schemes: ["ROSCTL", "DBK"] },
}, { bkg: "bkg_pdf" });
const CTRL3 = control("CTRL-3", "12,000 bolts to New York (air)", {
  buyerKey: "hudson", buyer: { name: "Hudson Fasteners Inc", address: "55 Water Street, New York NY 10041, United States", country: "US" },
  po: { no: "HF-9902", date: "2026-11-05" }, inv: { no: "EXP/103", date: "2026-12-01" }, booking: "AWB-098-33102210",
  lines: [{ style: "BOLT-M10X50-A2", description: "Stainless steel hex bolts M10x50, A2-70", hs: "73181500", qty: 12000, uqc: "PCS", price: "0.140" }],
  ccy: "USD", pcsPerPackage: 1000, packageType: "Cartons", grossKg: "980", netKg: "930", cbm: "1.9",
  terms: { incoterm: "FCA", place: "Chennai Air", payment: "TT_ADVANCE" },
  ship: { mode: "AIR", pol: "INMAA", pod: "USNYC", dest: "US", voyage: "AI 144", etd: "2027-01-08", siCutoff: "2027-01-07T14:00:00+05:30" },
  comp: { igst: "LUT", lut: "AD3311260001234", schemes: ["RODTEP", "DBK"] },
}, { bkg: "awb_pdf" });

export const SHIPMENTS: ShipmentDef[] = [SHP118, SHP119, SHP120, CTRL1, CTRL2, CTRL3];
export const bySlug = (ref: string): ShipmentDef => { const s = SHIPMENTS.find((x) => x.ref === ref); if (!s) throw new Error(`no fixture shipment ${ref}`); return s; };
