import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { deterministicExtract } from "@/lib/agents/reader/deterministic";
import { parsePdf } from "@/lib/agents/reader/pdf";
import { parseXlsx } from "@/lib/agents/reader/xlsx";
import { parseEmail } from "@/lib/agents/reader/email";
import { normaliseFact } from "@/lib/canon/fields";
import type { DocText } from "@/lib/agents/reader/types";

const D = "data/fixtures/shipments/";
const textOf = (t: DocText, ids: string[]) => ids.map((id) => t.tokens.find((x) => x.id === id)?.text ?? t.cells.find((c) => c.id === id)?.value).join(" ");
const norm = (k: string, raw: string) => { const n = normaliseFact(k, raw); return n.ok ? n.value : `ERR ${n.reason}`; };

describe("MT700 letter of credit is read tag by tag", () => {
  it("hero LC: every field exactly, with the tokens it came from", async () => {
    const t = await parsePdf(readFileSync(D + "SHP-118/06-lc.pdf"));
    const { fields, lines } = deterministicExtract(t, "LC");
    expect(fields["ref.lc_no"].raw).toBe("ALB/LC/26/0912"); expect(textOf(t, fields["ref.lc_no"].tokens)).toContain("ALB/LC/26/0912");
    expect(norm("ref.lc_expiry", fields["ref.lc_expiry"].raw!)).toBe("2027-01-15"); expect(norm("ref.lc_latest_shipment", fields["ref.lc_latest_shipment"].raw!)).toBe("2026-12-31");
    expect(norm("ref.lc_partial_allowed", fields["ref.lc_partial_allowed"].raw!)).toBe(false); expect(norm("ref.lc_tolerance_pct", fields["ref.lc_tolerance_pct"].raw!)).toBe("0");
    expect(fields["totals.amount"].raw).toBe("USD17000,00"); expect(norm("totals.amount", "USD17000,00")).toBe(1_700_000); expect(fields["totals.currency"].raw).toBe("USD");
    expect(norm("ship.port_loading", fields["ship.port_loading"].raw!)).toBe("INTUT"); expect(norm("ship.port_discharge", fields["ship.port_discharge"].raw!)).toBe("GBFXT");
    expect(fields["buyer.name"].raw).toBe("THAMES STREET APPAREL LTD"); expect(fields["buyer.address"].raw).toContain("LONDON E1 1LN"); expect(fields["exporter.name"].raw).toBe("RAMESH EXPORTS");
    expect(fields["terms.incoterm"].raw).toBe("FOB TUTICORIN"); expect(norm("terms.incoterm", "FOB TUTICORIN")).toBe("FOB"); expect(norm("terms.payment", fields["terms.payment"].raw!)).toBe("LC");
    expect(lines.map((l) => [l.qty.raw, l.unit_price.raw])).toEqual([["3,000 PCS", "USD 3.40"], ["2,000 PCS", "USD 3.40"]]);
    expect(lines[0].description.raw).toBe("MEN'S 100% COTTON KNITTED CREW-NECK T-SHIRT, WHITE, 180 GSM");
    expect(lines[1].description.raw).toContain("NAVY");
  });
  it("every claim cites tokens that really contain the claimed text", async () => {
    const t = await parsePdf(readFileSync(D + "SHP-118/06-lc.pdf"));
    const { fields } = deterministicExtract(t, "LC");
    for (const [k, c] of Object.entries(fields)) { expect(c.tokens.length, k).toBeGreaterThan(0); expect(textOf(t, c.tokens).replace(/[^A-Za-z0-9]/g, "").toLowerCase(), k).toContain(c.raw!.replace(/[^A-Za-z0-9]/g, "").toLowerCase().slice(0, 10)); }
  });
  it("Germany LC absent: a non-LC document yields no MT700 fields", async () => {
    const t = await parsePdf(readFileSync(D + "SHP-119/02-ci.pdf"));
    expect(deterministicExtract(t, "CI").fields["ref.lc_no"]).toBeUndefined();
  });
});

describe("packing list by structure (no model needed)", () => {
  it("hero PL: rows by the header map, totals row as typed, label/value pairs", async () => {
    const t = await parseXlsx(readFileSync(D + "SHP-118/03-pl.xlsx"));
    const { fields, lines } = deterministicExtract(t, "PL");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ style_no: { raw: "TS-180-WHT", tokens: ["c:Packing List!B11"] }, hs_code: { raw: "6109.90.00" }, qty: { raw: "3,000 PCS" }, uqc: { raw: "PCS" } });
    expect(lines[1].qty.raw).toBe("2,000 PCS");
    expect(fields["totals.qty"]).toEqual({ raw: "4,800", tokens: ["c:Packing List!F14"] }); // as typed: the planted error is preserved
    expect(fields["totals.gross_kg"]).toEqual({ raw: "1,840.000", tokens: ["c:Packing List!H14"] }); expect(fields["totals.net_kg"].raw).toBe("1,450.000");
    expect(fields["ref.invoice_no"].raw).toBe("EXP/118"); expect(fields["totals.packages"].raw).toBe("100 cartons"); expect(fields["totals.pcs_per_package"].raw).toBe("50"); expect(norm("totals.cbm", fields["totals.cbm"].raw!)).toBe("9.6");
    expect(fields["exporter.name"].raw).toBe("Ramesh Exports"); expect(fields["buyer.name"].raw).toBe("Thames Street Apparel Ltd");
  });
  it("Japan PL keeps its planted net 1,210 next to gross 1,200", async () => {
    const f = deterministicExtract(await parseXlsx(readFileSync(D + "SHP-120/03-pl.xlsx")), "PL").fields;
    expect([f["totals.net_kg"].raw, f["totals.gross_kg"].raw]).toEqual(["1,210.000", "1,200.000"]);
  });
});

describe("labelled identifiers", () => {
  it("CI: IEC, GSTIN, invoice no, PO no, L/C no; the GST invoice's number goes to the GST field", async () => {
    const ci = deterministicExtract(await parsePdf(readFileSync(D + "SHP-118/02-ci.pdf")), "CI").fields;
    expect(ci["exporter.iec"].raw).toBe("AABCR1234M"); expect(ci["exporter.gstin"].raw).toBe("33AABCR1234M1Z5"); expect(ci["ref.invoice_no"].raw).toBe("EXP/118"); expect(ci["ref.po_no"].raw).toBe("TSA-PO-7781"); expect(ci["ref.lc_no"].raw).toBe("ALB/LC/26/0912");
    const g = deterministicExtract(await parsePdf(readFileSync(D + "SHP-118/05-gstinv.pdf")), "GSTINV").fields;
    expect(g["ref.gst_invoice_no"].raw).toBe("118"); expect(g["ref.invoice_no"]).toBeUndefined(); expect(g["exporter.gstin"].raw).toBe("33AABCR1234M1Z5");
  });
  it("CHK: first GSTIN is the exporter's, second the supplier's; AD code", async () => {
    const f = deterministicExtract(await parsePdf(readFileSync(D + "SHP-118/09-chk.pdf")), "CHK").fields;
    expect(f["exporter.gstin"].raw).toBe("33AABCR1234M1Z5"); expect(f["supplier.gstin"].raw).toBe("33AAFFS5678K1Z2"); expect(f["exporter.ad_code"].raw).toBe("05100041234567"); expect(f["exporter.iec"].raw).toBe("AABCR1234M");
  });
  it("a label followed by a box title is not a reference number (the 'SHIPPER' bug)", async () => {
    const f = deterministicExtract(await parsePdf(readFileSync(D + "SHP-118/07-bkg.pdf")), "BKG").fields;
    expect(f["ref.booking_no"]).toBeUndefined();
    const si = deterministicExtract(await parsePdf(readFileSync(D + "SHP-118/04-si.pdf")), "SI").fields;
    expect(si["ref.booking_no"]?.raw ?? "CF/TUT/2026/5531").toBe("CF/TUT/2026/5531");
  });
  it("e-mail PO number from the body", async () => {
    const e = await parseEmail(readFileSync(D + "SHP-118/01-po.eml"));
    expect(deterministicExtract(e.text, "PO").fields["ref.po_no"].raw).toBe("TSA-PO-7781");
  });
  it("never invents: an empty document gives empty results", () => {
    const empty = { format: "pdf", pages: 1, pageSizes: [], tokens: [], cells: [], lines: [], quality: { textDensity: 0 }, derived: {} } as DocText;
    for (const t of ["CI", "LC", "PL", "CHK", "PO", "OTHER"] as const) expect(deterministicExtract(empty, t)).toEqual({ fields: {}, lines: [] });
  });
});
