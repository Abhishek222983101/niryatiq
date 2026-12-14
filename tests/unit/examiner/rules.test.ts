/** One passing case per rule id the Examiner owns (CANON §6), plus the grouping rule and the quiet-when-clean check. */
import { describe, expect, it } from "vitest";
import { EXAMINER_RULE_IDS } from "@/lib/agents/examiner/rules/catalog";
import { drafts, find, ids, line, S1, type DocSpec } from "./helpers";

const OK = { "exporter.iec": "AABCR1234M", "exporter.gstin": "33AABCR1234M1Z5" };
const L = (qty: string, price = "3.40") => line(0, { ...S1, qty, unit_price: price });

describe("quantity", () => {
  it("QTY-001: invoice and packing list quantities differ", () => {
    const d = find([{ type: "PO", facts: L("100") }, { type: "CI", facts: L("100") }, { type: "PL", facts: L("90") }], "QTY-001")!;
    expect(d).toMatchObject({ severity: "blocker", factKeys: ["lines[0].qty"] }); expect(d.message).toMatch(/Quantity for TS-1: purchase order says 100, packing list says 90/);
  });
  it("QTY-001: a product that is only on some documents", () => {
    const d = drafts([{ type: "PO", facts: { ...L("100"), ...line(1, { style_no: "TS-2", description: "Hooded sweatshirt navy fleece", qty: "50" }) } }, { type: "CI", facts: L("100") }], "QTY-001" as never).find((x) => /not on the/.test(x.message))!;
    expect(d.message).toMatch(/TS-2 is on the purchase order but not on the commercial invoice/);
  });
  it("QTY-001: ordered vs shipped inside the LC tolerance is fine", () => {
    expect(ids([{ type: "LC", facts: { "ref.lc_tolerance_pct": "5", ...line(0, { description: "Cotton T-shirt white 180 GSM", qty: "100" }) } }, { type: "CI", facts: L("97") }])).not.toContain("QTY-001");
  });
  it("QTY-002: the lines do not add up to the total", () => {
    const d = find([{ type: "CI", facts: { ...OK, ...L("60"), ...line(1, { style_no: "TS-2", description: "Hooded sweatshirt navy fleece", qty: "40" }), "totals.qty": "90" } }], "QTY-002")!;
    expect(d).toMatchObject({ severity: "blocker", message: "The lines add up to 100 but the total says 90 on the commercial invoice." });
  });
  it("QTY-003: cartons × pieces per carton ≠ total", () => {
    const d = find([{ type: "PL", facts: { "totals.packages": "10", "totals.pcs_per_package": "50", "totals.qty": "400" } }], "QTY-003")!;
    expect(d).toMatchObject({ severity: "warning", message: "10 cartons × 50 = 500, not 400." });
  });
  it("QTY-004: a partial shipment when the LC forbids it", () => {
    const d = find([{ type: "LC", facts: { "ref.lc_partial_allowed": false } }, { type: "PO", facts: L("100") }, { type: "CI", facts: { ...L("80"), "totals.qty": "80" } }, { type: "PL", facts: { ...L("80"), "totals.qty": "80" } }], "QTY-004")!;
    expect(d).toMatchObject({ severity: "blocker", message: "This is a partial shipment (80 of 100) and the LC does not allow partial shipments." });
  });
  it("QTY-004 stays quiet when the LC allows partial shipments, or the shipped documents disagree with each other", () => {
    const docs = (allowed: boolean, pl: string): DocSpec[] => [{ type: "LC" as const, facts: { "ref.lc_partial_allowed": allowed } }, { type: "PO" as const, facts: L("100") }, { type: "CI" as const, facts: { ...L("80"), "totals.qty": "80" } }, { type: "PL" as const, facts: { ...L("80"), "totals.qty": pl } }];
    expect(ids(docs(true, "80"))).not.toContain("QTY-004"); expect(ids(docs(false, "70"))).not.toContain("QTY-004");
  });
});

describe("weight", () => {
  it("WGT-001: gross weight less than net weight", () => expect(find([{ type: "PL", facts: { "totals.gross_kg": "1200", "totals.net_kg": "1210" } }], "WGT-001")).toMatchObject({ severity: "blocker", message: "Gross weight is less than net weight on the packing list." }));
  it("WGT-002: gross weight differs, with a hint when two digits are swapped", () => {
    const d = find([{ type: "PL", facts: { "totals.gross_kg": "1840" } }, { type: "CI", facts: { "totals.gross_kg": "1480" } }], "WGT-002")!;
    expect(d.message).toBe("Gross weight: packing list 1,840 kg, commercial invoice 1,480 kg. It looks like two digits were swapped.");
  });
  it("WGT-002 tolerates 0.5 % (weighing noise)", () => expect(ids([{ type: "PL", facts: { "totals.gross_kg": "1000" } }, { type: "CI", facts: { "totals.gross_kg": "1004" } }])).not.toContain("WGT-002"));
  it("WGT-003: the carton rows do not add up to the total", () => {
    const d = find([{ type: "PL", facts: { "totals.gross_kg": "1840" } }], "WGT-003", { cartons: { d0_PL: { rows: 2, qty: null, net: null, gross: "1000", cartons: 2 } } })!;
    expect(d).toMatchObject({ severity: "warning" }); expect(d.message).toMatch(/carton rows add up to 1,000 kg/);
  });
});

describe("price", () => {
  it("PRC-001: invoice price differs from the order", () => expect(find([{ type: "PO", facts: L("100", "3.40") }, { type: "CI", facts: L("100", "3.20") }], "PRC-001")!.message).toBe("Unit price for TS-1: purchase order 3.40, commercial invoice 3.20."));
  it("PRC-002: quantity × price ≠ amount", () => {
    const d = find([{ type: "CI", facts: { ...L("100", "2.00"), "lines[0].amount": "25000", "totals.currency": "USD" } }], "PRC-002")!;
    expect(d).toMatchObject({ severity: "blocker" }); expect(d.message).toMatch(/100 × 2 = 200\.00, but the commercial invoice shows 250\.00/);
  });
  it("PRC-003: currency differs", () => expect(find([{ type: "PO", facts: { "totals.currency": "USD" } }, { type: "CI", facts: { "totals.currency": "EUR" } }], "PRC-003")!.message).toBe("Currency: purchase order USD, commercial invoice EUR."));
});

describe("HS code", () => {
  it("HSC-001: HS code differs between invoice and packing list", () => expect(find([{ type: "CI", facts: L("100") }, { type: "PL", facts: { ...line(0, { ...S1, hs_code: "61099000", qty: "100" }) } }], "HSC-001")!.message).toMatch(/HS code for TS-1: commercial invoice 61091000, packing list 61099000/));
  it("HSC-002: an HS heading that does not exist", () => expect(find([{ type: "CI", facts: line(0, { ...S1, hs_code: "99999999" }) }], "HSC-002")!.message).toBe("99999999 is not a valid 8-digit ITC-HS code."));
  it("HSC-002 does not call a real heading invalid just because the list splits it further", () => expect(ids([{ type: "CI", facts: line(0, { ...S1, hs_code: "61051000" }) }])).not.toContain("HSC-002"));
});

describe("parties", () => {
  it("PTY-001: buyer name differs", () => expect(find([{ type: "PO", facts: { "buyer.name": "Thames Street Apparel Ltd" } }, { type: "CI", facts: { "buyer.name": "Gulf Souq Trading LLC" } }], "PTY-001")).toMatchObject({ severity: "warning" }));
  it("PTY-002: IEC missing on the invoice", () => expect(find([{ type: "CI", facts: { "ref.invoice_no": "EXP/1" } }], "PTY-002")!.message).toBe("IEC is missing or malformed on the commercial invoice."));
  it("PTY-002: malformed GSTIN (kept as printed, not normalisable)", () => expect(find([{ type: "CI", facts: { "ref.invoice_no": "EXP/1", "exporter.iec": "AABCR1234M", "exporter.gstin": null } }], "PTY-002")!.factKeys).toEqual(["exporter.gstin"]));
  it("PTY-003: supplier GSTIN missing", () => expect(find([{ type: "SUPINV", facts: { "ref.supplier_invoice_no": "S1" } }], "PTY-003")).toMatchObject({ severity: "warning" }));
});

describe("shipment", () => {
  it("SHP-001: port differs", () => expect(find([{ type: "PO", facts: { "ship.port_discharge": "INMAA" } }, { type: "BKG", facts: { "ship.port_discharge": "GBFXT" } }], "SHP-001")).toMatchObject({ severity: "warning" }));
  it("SHP-002: Incoterm differs", () => expect(find([{ type: "PO", facts: { "terms.incoterm": "FOB" } }, { type: "CI", facts: { "terms.incoterm": "CIF" } }], "SHP-002")!.message).toBe("Incoterm: purchase order says FOB, commercial invoice says CIF."));
  it("SHP-003: sailing after the LC's latest shipment date", () => expect(find([{ type: "LC", facts: { "ref.lc_latest_shipment": "2026-12-31", "ref.lc_expiry": "2027-02-15" } }, { type: "BKG", facts: { "ship.etd": "2027-01-06" } }], "SHP-003")!.message).toBe("The latest shipment date in the LC is 2026-12-31; the vessel sails 2027-01-06."));
  it("SHP-003: documents cannot reach the bank before the LC expires", () => expect(find([{ type: "LC", facts: { "ref.lc_latest_shipment": "2027-01-31", "ref.lc_expiry": "2027-01-20" } }, { type: "BKG", facts: { "ship.etd": "2027-01-06" } }], "SHP-003")!.message).toMatch(/expires on 2027-01-20.*within 21 days/));
});

describe("documents", () => {
  it("DOC-001: a required field is missing on the invoice (blocker on the CI, a warning on other documents)", () => {
    expect(find([{ type: "PO", facts: { "totals.currency": "USD" } }, { type: "CI", facts: { ...OK, "totals.qty": "5" } }], "DOC-001")).toMatchObject({ severity: "blocker", factKeys: ["totals.currency"], message: "Currency is missing on the commercial invoice." });
    expect(drafts([{ type: "CI", facts: { ...OK, "totals.gross_kg": "100" } }, { type: "PL", facts: { "totals.qty": "5" } }]).find((x) => x.ruleId === "DOC-001" && x.severity === "warning")).toBeTruthy();
  });
  it("DOC-001 is skipped for air shipments (no load type or vessel)", () => {
    const docs: DocSpec[] = [{ type: "BKG" as const, facts: { "ship.mode": "AIR" } }, { type: "SI" as const, facts: { "ship.mode": "AIR", "ship.load": "LCL", "ship.vessel": "X" } }];
    expect(find(docs, "DOC-001", { mode: "AIR" })?.factKeys ?? []).not.toContain("ship.load");
  });
  it("DOC-002: GST invoice number differs from the commercial invoice, exactly", () => {
    expect(find([{ type: "CI", facts: { "ref.invoice_no": "EXP/118" } }, { type: "GSTINV", facts: { "ref.gst_invoice_no": "118" } }], "DOC-002")!.message).toMatch(/GST invoice \(118\) differs from the commercial invoice \(EXP\/118\).*SB005/);
    expect(ids([{ type: "CI", facts: { "ref.invoice_no": "EXP/118" } }, { type: "GSTINV", facts: { "ref.gst_invoice_no": "EXP/118" } }])).not.toContain("DOC-002");
  });
  it("DOC-003: the invoice must carry the LUT endorsement when the exporter is on LUT", () => {
    const master = { facts: { "comp.igst_mode": { value: "LUT", status: "verified" as const, authority: "MASTER" } } };
    expect(find([{ type: "CI", facts: { "ref.invoice_no": "EXP/1" } }], "DOC-003", master)).toMatchObject({ severity: "blocker" });
    expect(ids([{ type: "CI", facts: { "ref.invoice_no": "EXP/1", "comp.igst_mode": "LUT" } }], master)).not.toContain("DOC-003");
  });
});

describe("supplier", () => {
  it("SUP-001: 0.1 % concessional supply starts a 90-day clock", () => expect(find([{ type: "SUPINV", facts: { "ref.supplier_gst_rate": "0.1", "ref.supplier_invoice_date": "2026-11-28", "supplier.gstin": "33AAFFS5678K1Z2" } }], "SUP-001")!.message).toBe("Concessional 0.1 % supply: export within 90 days of 2026-11-28 (74 days left)."));
});

describe("catalogue", () => {
  it("every rule the Examiner owns has a test above", () => {
    const covered = new Set(["QTY-001", "QTY-002", "QTY-003", "QTY-004", "WGT-001", "WGT-002", "WGT-003", "PRC-001", "PRC-002", "PRC-003", "HSC-001", "HSC-002", "PTY-001", "PTY-002", "PTY-003", "SHP-001", "SHP-002", "SHP-003", "DOC-001", "DOC-002", "DOC-003", "SUP-001"]);
    expect([...EXAMINER_RULE_IDS].sort()).toEqual([...covered].sort());
  });
  it("a clean shipment raises nothing", () => {
    expect(ids([{ type: "PO", facts: { ...L("100"), "buyer.name": "Thames Street Apparel Ltd" } }, { type: "CI", facts: { ...OK, ...L("100"), "totals.qty": "100", "buyer.name": "Thames Street Apparel Ltd" } }, { type: "PL", facts: { ...L("100"), "totals.qty": "100", "buyer.name": "Thames Street Apparel Ltd" } }])).toEqual([]);
  });
});

describe("grouping rule (SPEC §6.3)", () => {
  const A1 = [{ type: "PO" as const, facts: { ...L("100"), "totals.qty": "100" } }, { type: "CI" as const, facts: { ...OK, ...L("100"), "totals.qty": "100" } }, { type: "PL" as const, facts: { ...L("100"), "totals.qty": "90", "totals.packages": "2", "totals.pcs_per_package": "50" } }];
  it("arithmetic failures on the same fact become related checks of the root, not separate findings", () => {
    const d = drafts(A1);
    expect(d.map((x) => x.ruleId)).toEqual(["QTY-001"]);
    expect(d[0].related!.map((r) => r.ruleId).sort()).toEqual(["QTY-002", "QTY-003"]); expect(d[0].factKeys).toEqual(["totals.qty"]);
  });
  it("without a root they stand alone", () => expect(ids([{ type: "CI", facts: { ...OK, ...L("60"), "totals.qty": "90" } }])).toEqual(["QTY-002"]));
});
