/** Hero data for the dev source: SCENARIOS §2 (SHP-118). Values and planted errors A1–A7 are copied from there, not invented. */
import type { DocSummary, Verdict } from "../types";

export type DocKey = "LC" | "PO" | "CI" | "PL" | "SI" | "GSTINV" | "SUPINV" | "BKG" | "CHK";
export const HERO_DOCS: { key: DocKey; id: string; fileName: string; channel: DocSummary["channel"]; pages: number; title: string }[] = [
  { key: "PO", id: "doc_po", fileName: "01-po.eml", channel: "email", pages: 1, title: "Purchase order" },
  { key: "CI", id: "doc_ci", fileName: "02-ci.pdf", channel: "email", pages: 1, title: "Commercial invoice" },
  { key: "PL", id: "doc_pl", fileName: "03-pl.xlsx", channel: "email", pages: 1, title: "Packing list" },
  { key: "SI", id: "doc_si", fileName: "04-si.pdf", channel: "email", pages: 1, title: "Shipping instructions" },
  { key: "GSTINV", id: "doc_gst", fileName: "05-gstinv.pdf", channel: "email", pages: 1, title: "GST tax invoice" },
  { key: "LC", id: "doc_lc", fileName: "06-lc.pdf", channel: "email", pages: 1, title: "Documentary credit (MT700)" },
  { key: "BKG", id: "doc_bkg", fileName: "07-bkg.pdf", channel: "email", pages: 1, title: "Booking confirmation" },
  { key: "SUPINV", id: "doc_sup", fileName: "08-supinv.jpg", channel: "whatsapp", pages: 1, title: "Supplier invoice" },
];
export const CHK_DOC = { key: "CHK" as DocKey, id: "doc_chk", fileName: "09-chk.pdf", channel: "email" as const, pages: 1, title: "CHA checklist" };
export const docId = (k: DocKey) => (k === "CHK" ? CHK_DOC.id : HERO_DOCS.find((d) => d.key === k)!.id);

type Cell = [raw: string, verdict: Verdict, value?: unknown];
export type Row = { key: string; truth: unknown; verified?: boolean; cells: Partial<Record<DocKey, Cell>> };
const m = (raw: string, value?: unknown): Cell => [raw, "match", value ?? raw];
const c = (raw: string, value?: unknown): Cell => [raw, "close", value ?? raw];
const x = (raw: string, value?: unknown): Cell => [raw, "mismatch", value ?? raw];
const u = (): Cell => ["", "unavailable", null];

export const ROWS: Row[] = [
  { key: "ref.po_no", truth: "TSA-PO-7781", cells: { PO: m("TSA-PO-7781"), CI: m("TSA-PO-7781") } },
  { key: "ref.invoice_no", truth: "EXP/118", cells: { CI: m("EXP/118"), PL: m("EXP/118"), SI: m("EXP/118") } },
  { key: "ref.invoice_date", truth: "2026-12-10", cells: { CI: m("10/12/2026", "2026-12-10"), PL: m("10/12/2026", "2026-12-10") } },
  { key: "ref.gst_invoice_no", truth: "EXP/118", cells: { GSTINV: x("118") } },
  { key: "ref.lc_no", truth: "ALB/LC/26/0912", cells: { LC: m("ALB/LC/26/0912"), CI: m("ALB/LC/26/0912") } },
  { key: "ref.lc_latest_shipment", truth: "2026-12-31", cells: { LC: m("31 DEC 2026", "2026-12-31") } },
  { key: "ref.booking_no", truth: "BK-7781-TUT", cells: { BKG: m("BK-7781-TUT"), SI: u() } },
  { key: "ref.supplier_invoice_no", truth: "SMK/2026/0457", cells: { SUPINV: m("SMK/2026/0457") } },
  { key: "ref.supplier_invoice_date", truth: "2026-11-28", cells: { SUPINV: m("28-11-2026", "2026-11-28") } },
  { key: "ref.supplier_gst_rate", truth: "5", cells: { SUPINV: m("5 %", "5") } },
  { key: "exporter.name", truth: "Ramesh Exports", verified: true, cells: { LC: m("RAMESH EXPORTS", "Ramesh Exports"), CI: m("RAMESH EXPORTS", "Ramesh Exports"), PL: m("Ramesh Exports"), SI: m("RAMESH EXPORTS", "Ramesh Exports"), GSTINV: m("Ramesh Exports") } },
  { key: "exporter.gstin", truth: "33AABCR1234M1Z5", verified: true, cells: { CI: m("33AABCR1234M1Z5"), GSTINV: m("33AABCR1234M1Z5") } },
  { key: "buyer.name", truth: "Thames Street Apparel Ltd", verified: true, cells: { LC: m("THAMES STREET APPAREL LTD", "Thames Street Apparel Ltd"), PO: m("Thames Street Apparel Ltd"), CI: m("Thames Street Apparel Ltd"), PL: m("Thames Street Apparel Ltd"), SI: c("THAMES STREET APPAREL LIMITED") } },
  { key: "consignee.name", truth: "Thames Street Apparel Ltd", cells: { CI: m("Thames Street Apparel Ltd"), SI: c("THAMES STREET APPAREL LIMITED") } },
  { key: "supplier.gstin", truth: "33AAFFS5678K1Z2", cells: { SUPINV: m("33AAFFS5678K1Z2") } },
  { key: "lines[0].qty", truth: "3000", cells: { PO: m("3,000 PCS", "3000"), CI: m("3,000", "3000"), PL: m("3000"), SI: m("3,000", "3000") } },
  { key: "lines[1].qty", truth: "2000", cells: { PO: m("2,000 PCS", "2000"), CI: m("2,000", "2000"), PL: m("2000"), SI: m("2,000", "2000") } },
  { key: "lines[0].unit_price", truth: "3.4", cells: { LC: m("USD 3.40", "3.4"), PO: m("USD 3.40", "3.4"), CI: m("3.40", "3.4") } },
  { key: "lines[1].unit_price", truth: "3.4", cells: { LC: m("USD 3.40", "3.4"), PO: m("USD 3.40", "3.4"), CI: x("3.20", "3.2") } },
  { key: "lines[0].hs_code", truth: "61091000", verified: true, cells: { CI: m("6109.10.00", "61091000"), PL: x("6109.90", "610990"), SI: m("61091000") } },
  { key: "lines[1].hs_code", truth: "61091000", verified: true, cells: { CI: m("6109.10.00", "61091000"), PL: x("6109.90", "610990"), SI: m("61091000") } },
  { key: "totals.qty", truth: "5000", cells: { PO: m("5,000", "5000"), CI: m("5,000", "5000"), PL: x("4,800", "4800"), SI: m("5,000", "5000") } },
  { key: "totals.amount", truth: 1700000, cells: { LC: m("USD 17,000.00", 1700000), PO: m("17,000.00", 1700000), CI: x("16,600.00", 1660000) } },
  { key: "totals.packages", truth: 100, cells: { CI: m("100", 100), PL: m("100", 100), SI: m("100", 100) } },
  { key: "totals.gross_kg", truth: "1840", cells: { CI: x("1,480.000", "1480"), PL: m("1,840.000", "1840"), SI: m("1,840", "1840"), BKG: m("1840 KGS", "1840") } },
  { key: "totals.net_kg", truth: "1600", cells: { CI: m("1,600.000", "1600"), PL: m("1,600.000", "1600") } },
  { key: "totals.cbm", truth: "9.6", cells: { PL: m("9.600", "9.6"), SI: m("9.6"), BKG: m("9.6 CBM", "9.6") } },
  { key: "terms.incoterm", truth: "FOB", cells: { LC: m("FOB"), PO: m("FOB"), CI: m("FOB") } },
  { key: "terms.payment", truth: "LC", cells: { LC: m("LC"), PO: m("LC"), CI: m("BY LC", "LC") } },
  { key: "ship.port_loading", truth: "INTUT", cells: { LC: m("TUTICORIN", "INTUT"), CI: c("Tuticorin", "INTUT"), SI: m("INTUT"), BKG: c("V.O. Chidambaranar Port, Tuticorin", "INTUT") } },
  { key: "ship.port_discharge", truth: "GBFXT", cells: { LC: m("FELIXSTOWE", "GBFXT"), CI: m("Felixstowe", "GBFXT"), SI: m("GBFXT"), BKG: m("FELIXSTOWE", "GBFXT") } },
  { key: "ship.etd", truth: "2026-12-20", cells: { BKG: m("20 DEC 2026", "2026-12-20"), SI: m("20/12/2026", "2026-12-20") } },
  { key: "ship.si_cutoff", truth: "2026-12-13T10:00:00+05:30", cells: { BKG: m("13 DEC 2026 10:00", "2026-12-13T10:00:00+05:30"), SI: u() } },
  { key: "comp.igst_mode", truth: "IGST_PAID", verified: true, cells: { CI: m("IGST PAID", "IGST_PAID"), GSTINV: m("IGST PAID", "IGST_PAID") } },
];

/** Where each fact is printed. PL = sheet cell (A1 ref), email = line, everything else = laid out on the page. */
export const PL_CELLS: Record<string, string> = {
  "ref.invoice_no": "B6", "ref.invoice_date": "E6", "exporter.name": "B4", "buyer.name": "B5",
  "lines[0].qty": "F11", "lines[1].qty": "F12", "lines[0].hs_code": "D11", "lines[1].hs_code": "D12",
  "totals.packages": "E14", "totals.qty": "F14", "totals.net_kg": "G14", "totals.gross_kg": "H14", "totals.cbm": "H15",
};
export const PL_SHEET = "Packing List";
export const PL_GRID: Record<string, string> = {
  A1: "PACKING LIST", A3: "Exporter", B3: "Ref", B4: "Ramesh Exports", B5: "Thames Street Apparel Ltd", A4: "Shipper", A5: "Buyer", A6: "Invoice", B6: "EXP/118", D6: "Date", E6: "10/12/2026",
  A10: "Cartons", B10: "Style", C10: "Description", D10: "HS code", E10: "Cartons", F10: "Pieces", G10: "Net kg", H10: "Gross kg",
  A11: "1-60", B11: "TS-180-WHT", C11: "Men's cotton knitted crew-neck T-shirt, white", D11: "6109.90", E11: "60", F11: "3000", G11: "960", H11: "1104",
  A12: "61-100", B12: "TS-180-NVY", C12: "Men's cotton knitted crew-neck T-shirt, navy", D12: "6109.90", E12: "40", F12: "2000", G12: "640", H12: "736",
  A14: "TOTAL", E14: "100", F14: "4,800", G14: "1,600.000", H14: "1,840.000", A15: "Volume (cbm)", H15: "9.600",
};
export const PO_LINES = [
  "From: Thames Street Apparel <orders@thamesstreet.example>",
  "To: niryatiq+inbox@example.org",
  "Subject: PO TSA-PO-7781 - 5,000 crew-neck T-shirts",
  "",
  "Hello Ramesh,",
  "Please find our order below.",
  "PO number: TSA-PO-7781",
  "Buyer: Thames Street Apparel Ltd, 22 Commercial Road, London E1 1LN",
  "Item 1: TS-180-WHT white crew-neck T-shirt, 180 GSM - 3,000 PCS at USD 3.40",
  "Item 2: TS-180-NVY navy crew-neck T-shirt, 180 GSM - 2,000 PCS at USD 3.40",
  "Total: 5,000 PCS, USD 17,000.00. Terms: FOB Tuticorin, payment by LC.",
  "Regards, Thames Street Apparel",
];
export const PO_EMAIL_LINE: Record<string, number> = { "ref.po_no": 6, "buyer.name": 7, "lines[0].qty": 8, "lines[1].qty": 9, "lines[0].unit_price": 8, "lines[1].unit_price": 9, "totals.qty": 10, "totals.amount": 10, "terms.incoterm": 10, "terms.payment": 10 };

export const CHK_ROWS: Row[] = [
  { key: "lines[0].uqc", truth: "PCS", cells: { CHK: x("KGS", "KGS") } },
  { key: "lines[1].uqc", truth: "PCS", cells: { CHK: x("KGS", "KGS") } },
  { key: "comp.schemes", truth: ["ROSCTL", "DBK"], cells: { CHK: x("DBK", ["DBK"]) } },
  { key: "exporter.ad_code", truth: "05100041234567", verified: true, cells: { CHK: u() } },
  { key: "ref.invoice_no", truth: "EXP/118", cells: { CHK: m("EXP/118") } },
];

export const HIST_BUYERS: { name: string; country: string; port: string; n: number; years: number[]; hs: string }[] = [
  { name: "Thames Street Apparel Ltd", country: "GB", port: "GBFXT", n: 8, years: [2025, 2026], hs: "6109" },
  { name: "Hanami Trading KK", country: "JP", port: "JPTYO", n: 8, years: [2025, 2025, 2025, 2025, 2025, 2025, 2026, 2026], hs: "7318" },
  { name: "Rheinwerk Systeme GmbH", country: "DE", port: "DEHAM", n: 6, years: [2025, 2026], hs: "8471" },
  { name: "Gulf Souq Trading", country: "AE", port: "AEJEA", n: 6, years: [2025, 2026], hs: "6109" },
  { name: "Maple Leaf Outfitters", country: "CA", port: "CAVAN", n: 4, years: [2025], hs: "6110" },
  { name: "Brooklyn Basics", country: "US", port: "USNYC", n: 4, years: [2026], hs: "6109" },
  { name: "Nordic Knit AB", country: "SE", port: "SEGOT", n: 4, years: [2025, 2026], hs: "6110" },
];
