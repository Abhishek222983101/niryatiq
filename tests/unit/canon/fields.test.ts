import { describe, expect, it } from "vitest";
import { compareObservation, FACTS, factDef, isFactKey, lineKey, parseLineKey, requiredFacts, templateKey, normaliseFact, compareRaw } from "@/lib/canon/fields";
import { CANON_FACT_KEYS } from "./canon-keys";

describe("fact registry", () => {
  it("has exactly the CANON §4 keys (no more, no fewer)", () => {
    const have = new Set(FACTS.map((f) => f.key));
    expect([...have].filter((k) => !CANON_FACT_KEYS.includes(k))).toEqual([]);
    expect(CANON_FACT_KEYS.filter((k) => !have.has(k))).toEqual([]);
  });
  it("resolves line keys", () => {
    expect(templateKey("lines[3].qty")).toBe("lines[i].qty");
    expect(factDef("lines[12].hs_code")?.type).toBe("hs8");
    expect(parseLineKey("lines[2].unit_price")).toEqual({ index: 2, field: "unit_price" });
    expect(lineKey(0, "qty")).toBe("lines[0].qty");
    expect(isFactKey("totals.gross_kg")).toBe(true);
    expect(isFactKey("totals.nonsense")).toBe(false);
  });
  it("every authority list is non-empty and requiredOn only uses real doc types", () => {
    for (const f of FACTS) expect(f.authority.length, f.key).toBeGreaterThan(0);
    expect(requiredFacts("CHK").map((f) => f.key)).toContain("exporter.ad_code");
  });
});

describe("normaliseFact", () => {
  const v = (k: string, raw: string, ctx = {}) => { const r = normaliseFact(k, raw, ctx); return r.ok ? r.value : `ERR:${r.reason}`; };
  it.each([
    ["totals.gross_kg", "1,840.000 KGS", "1840"], ["totals.gross_kg", "1,480 Kgs.", "1480"], ["totals.cbm", "9.6 CBM", "9.6"], ["totals.packages", "100", 100],
    ["lines[0].qty", "3,000", "3000"], ["lines[1].unit_price", "US$ 3.40", "3.4"], ["lines[0].uqc", "Pieces", "PCS"], ["lines[0].hs_code", "6109.10.00", "61091000"],
    ["ship.port_loading", "V.O. Chidambaranar Port, Tuticorin", "INTUT"], ["ship.port_discharge", "Felixstowe", "GBFXT"], ["totals.currency", "US$", "USD"],
    ["ref.invoice_no", " exp/118 ", "EXP/118"], ["ref.po_date", "18/11/2026", "2026-11-18"], ["ref.lc_latest_shipment", "31 Dec 2026", "2026-12-31"],
    ["terms.incoterm", "FOB Tuticorin", "FOB"], ["terms.payment", "lc", "LC"], ["ship.mode", "sea", "SEA"], ["ref.lc_partial_allowed", "NOT ALLOWED", false],
    ["ship.si_cutoff", "13 Dec 2026 10:00", "2026-12-13T10:00:00+05:30"], ["comp.schemes", "rosctl, dbk", ["DBK", "ROSCTL"]], ["exporter.gstin", "33 AABCR1234M1Z5", "33AABCR1234M1Z5"],
  ])("%s %j → %j", (k, raw, out) => expect(v(k as string, raw as string)).toEqual(out));
  it.each([
    ["terms.payment", "Letter of credit", "LC"], ["terms.payment", "By irrevocable L/C at sight", "LC"], ["terms.payment", "T/T in advance", "TT_ADVANCE"], ["terms.payment", "100% advance", "TT_ADVANCE"],
    ["terms.payment", "T/T 30 days after B/L date", "TT_AFTER"], ["terms.payment", "D/P at sight", "DP"], ["terms.payment", "Documents against acceptance", "DA"],
    ["ship.mode", "Sea freight", "SEA"], ["ship.mode", "By Air", "AIR"], ["ship.load", "Full Container Load (FCL)", "FCL"], ["ship.load", "LCL", "LCL"],
    ["comp.igst_mode", "Supply meant for export under LUT without payment of IGST", "LUT"], ["comp.igst_mode", "Supply meant for export on payment of IGST", "IGST_PAID"],
    ["buyer.country", "United Kingdom", "GB"], ["buyer.country", "Felixstowe, U.K.", "GB"], ["ship.country_destination", "Germany", "DE"], ["buyer.country", "JAPAN", "JP"],
  ])("synonyms: %s %j → %s", (k, raw, out) => expect(v(k as string, raw as string)).toBe(out));
  it("unknown enum words and countries fail with a reason", () => { expect(v("terms.payment", "barter")).toMatch(/^ERR/); expect(v("ship.mode", "road")).toMatch(/^ERR/); expect(v("buyer.country", "Atlantis")).toMatch(/^ERR/); });
  it("money uses minor units and needs a currency", () => {
    expect(v("totals.amount", "US$ 17,000.00")).toBe(1_700_000);
    expect(v("lines[0].amount", "10,200.00", { currency: "USD" })).toBe(1_020_000);
    expect(v("lines[0].amount", "10,200.00")).toMatch(/^ERR/);
    expect(v("totals.amount", "¥12,000")).toBe(12_000);
  });
  it("rejects bad values with a reason", () => {
    expect(v("lines[0].hs_code", "6109.10")).toMatch(/^ERR/); expect(v("ship.mode", "road")).toMatch(/^ERR/);
    expect(v("totals.packages", "10.5")).toMatch(/^ERR/); expect(v("totals.gross_kg", "heavy")).toMatch(/^ERR/); expect(v("nope.key", "x")).toMatch(/^ERR/); expect(v("ref.po_no", "  ")).toMatch(/^ERR/);
  });
});

describe("compareRaw (the planted hero values)", () => {
  it.each([
    ["totals.gross_kg", "1,840.000 KGS", "1,840 kg", "close"], ["totals.gross_kg", "1,840", "1,480", "mismatch"], ["totals.qty", "5000", "4,800", "mismatch"], ["totals.qty", "5,000", "5000", "close"],
    ["lines[1].unit_price", "3.40", "3.20", "mismatch"], ["lines[0].hs_code", "6109.10.00", "6109.90.00", "mismatch"], ["lines[0].hs_code", "61091000", "6109.10.00", "match"],
    ["ref.gst_invoice_no", "EXP/118", "118", "mismatch"], ["ref.gst_invoice_no", "EXP/118", "exp/118", "match"], ["ref.invoice_no", "EXP/118", "118", "mismatch"], ["ref.invoice_no", "PO 0045", "PO45", "close"],
    ["lines[0].uqc", "PCS", "KGS", "mismatch"], ["lines[0].uqc", "PCS", "NOS", "close"], ["ship.port_loading", "Tuticorin", "V.O. Chidambaranar Port, Tuticorin", "close"], ["ship.port_loading", "Tuticorin", "Chennai", "mismatch"],
    ["buyer.name", "Thames Street Apparel Ltd", "THAMES STREET APPAREL LIMITED", "close"], ["buyer.name", "Thames Street Apparel Ltd", "Thames Street Apparel Ltd", "match"],
    ["lines[0].description", "Men's 100% cotton knitted crew-neck T-shirt, white, 180 GSM", "MENS 100 COTTON KNITTED CREW NECK T SHIRT WHITE 180 GSM", "close"],
    ["totals.currency", "USD", "US$", "close"], ["ref.lc_expiry", "15/01/2027", "2027-01-15", "close"], ["totals.qty", "", "5000", "unavailable"], ["ship.leo_date", "2026-12-20", "2026-12-21", "unavailable"],
  ] as const)("%s: %j vs %j → %s", (k, a, b, out) => expect(compareRaw(k, a, b)).toBe(out));
});

describe("compareObservation (SPEC §6.2)", () => {
  const c = compareObservation;
  it("weights: same value (any formatting) → match; ≤ 0.5 % → close; beyond → mismatch", () => {
    expect(c("totals.gross_kg", { raw: "1,840.000 KGS", value: "1840" }, { raw: "1,840.000 KGS", value: "1840" })).toBe("match");
    expect(c("totals.gross_kg", { raw: "1840 kg", value: "1840" }, { raw: "1,840.000 KGS", value: "1840" })).toBe("match"); // formatting only
    expect(c("totals.gross_kg", { raw: "1,846", value: "1846" }, { value: "1840" })).toBe("close");
    expect(c("totals.gross_kg", { raw: "1,480", value: "1480" }, { value: "1840" })).toBe("mismatch");
  });
  it("quantities and money are exact; a computed reference (no raw) matches on value", () => {
    expect(c("totals.qty", { raw: "5,000", value: "5000" }, { value: "5000" })).toBe("match");
    expect(c("totals.qty", { raw: "4,800", value: "4800" }, { value: "5000" })).toBe("mismatch");
    expect(c("totals.amount", { raw: "16,600.00", value: 1660000 }, { value: 1700000 })).toBe("mismatch");
    expect(c("lines[1].unit_price", { raw: "3.20", value: "3.2" }, { raw: "USD 3.40", value: "3.4" })).toBe("mismatch");
    expect(c("lines[1].unit_price", { raw: "USD 3.40", value: "3.4" }, { raw: "3.40", value: "3.4" })).toBe("match");
  });
  it("ports compare by code: same code is close when the text differs (Tuticorin vs the official name)", () => {
    expect(c("ship.port_loading", { raw: "Tuticorin", value: "INTUT" }, { raw: "TUTICORIN, INDIA", value: "INTUT" })).toBe("close");
    expect(c("ship.port_loading", { raw: "Chennai", value: "INMAA" }, { raw: "Tuticorin", value: "INTUT" })).toBe("mismatch");
  });
  it("parties, refs, HS, UQC", () => {
    expect(c("consignee.name", { raw: "THAMES STREET APPAREL LIMITED", value: "THAMES STREET APPAREL LIMITED" }, { raw: "Thames Street Apparel Ltd", value: "Thames Street Apparel Ltd" })).toBe("close");
    expect(c("ref.gst_invoice_no", { raw: "118", value: "118" }, { value: "EXP/118" })).toBe("mismatch");
    expect(c("ref.gst_invoice_no", { raw: "EXP/118", value: "EXP/118" }, { value: "exp/118" })).toBe("match");
    expect(c("lines[0].hs_code", { raw: "6109.90.00", value: "61099000" }, { value: "61091000" })).toBe("mismatch");
    expect(c("lines[0].uqc", { raw: "KGS", value: "KGS" }, { value: "PCS" })).toBe("mismatch");
    expect(c("lines[0].uqc", { raw: "NOS", value: "NOS" }, { value: "PCS" })).toBe("close");
    expect(c("terms.incoterm_place", { raw: "Tuticorin", value: "Tuticorin" }, { raw: "TUTICORIN", value: "TUTICORIN" })).toBe("match"); // case only
    expect(c("ship.port_loading", { raw: "V.O. Chidambaranar Port, Tuticorin", value: "INTUT" }, { raw: "Tuticorin", value: "INTUT" })).toBe("close");
    expect(c("lines[0].description", { raw: "MEN'S COTTON T-SHIRT, WHITE", value: "MEN'S COTTON T-SHIRT, WHITE" }, { raw: "Men's cotton T-shirt, white", value: "Men's cotton T-shirt, white" })).toBe("match");
    expect(c("lines[0].description", { raw: "Men's cotton T-shirt, white, 180 GSM, crew neck", value: "Men's cotton T-shirt, white, 180 GSM, crew neck" }, { raw: "Men's cotton T-shirt, white, 180 GSM", value: "Men's cotton T-shirt, white, 180 GSM" })).toBe("close");
  });
  it("missing values are unavailable", () => { expect(c("totals.qty", null, { value: "5" })).toBe("unavailable"); expect(c("totals.qty", { raw: "5", value: "5" }, null)).toBe("unavailable"); expect(c("ship.leo_date", { raw: "x", value: "x" }, { value: "y" })).toBe("unavailable"); });
});
