import { describe, expect, it } from "vitest";
import {
  parseNumber, parseDate, parseDateTime, parseMt700Date, daysBetween, normaliseUqc, compareUqc, parseWeightKg, parseCbm,
  normaliseCurrency, parseMoney, resolvePort, comparePorts, parseHs, compareHs, normaliseHs8, isApparelChapter,
  normaliseParty, compareParties, normaliseGstin, normaliseIec, normaliseAdCode, cleanRef, refKey, compareRefs, stripRefLabel,
  parseIncoterm, similarity, tokenSetRatio, parseCountry,
} from "@/lib/canon/normalise";

const table = <I, O>(name: string, fn: (i: I) => O, rows: Array<[I, O]>) =>
  describe(name, () => { it.each(rows)("%j → %j", (i, o) => { expect(fn(i)).toEqual(o); }); });

describe("number", () => {
  table("parseNumber auto", (s: string) => parseNumber(s), [
    ["1,840.00", "1840"], ["1840", "1840"], ["1,84,000", "184000"], ["1,84,000.50", "184000.5"], ["1.840,00", "1840"],
    ["1 840,5", "1840.5"], ["1'840.50", "1840.5"], ["(1,000)", "-1000"], ["-12.5", "-12.5"], ["US$ 17,000.00", "17000"],
    ["3.40", "3.4"], ["0.085", "0.085"], [".5", "0.5"], ["1,840", "1840"], ["1.234.567", "1234567"], ["abc", null], ["", null], ["12 kg", "12"],
  ]);
  it("eu locale reads a single dot + 3 digits as thousands", () => { expect(parseNumber("1.840", "eu")).toBe("1840"); expect(parseNumber("1,840", "eu")).toBe("1.84"); });
  it("accepts numbers and rejects NaN", () => { expect(parseNumber(3.4)).toBe("3.4"); expect(parseNumber(Number.NaN)).toBeNull(); expect(parseNumber(null)).toBeNull(); });
});

describe("date", () => {
  table("parseDate (India day-first)", (s: string) => parseDate(s), [
    ["10/12/2026", "2026-12-10"], ["10-12-2026", "2026-12-10"], ["10.12.2026", "2026-12-10"], ["2026-12-10", "2026-12-10"],
    ["10 Dec 2026", "2026-12-10"], ["10-Dec-26", "2026-12-10"], ["December 10, 2026", "2026-12-10"], ["Dec 10 2026", "2026-12-10"],
    ["10th December 2026", "2026-12-10"], ["31/12/26", "2026-12-31"], ["20261210", "2026-12-10"], ["31/02/2026", null], ["13/13/2026", null], ["not a date", null], ["", null],
  ]);
  it("US mode reads MM/DD and falls back to day-first when impossible", () => {
    expect(parseDate("12/10/2026", { us: true })).toBe("2026-12-10");
    expect(parseDate("12/10/2026")).toBe("2026-10-12");
    expect(parseDate("25/12/2026", { us: true })).toBe("2026-12-25");
  });
  table("parseMt700Date", (s: string) => parseMt700Date(s), [["261231", "2026-12-31"], ["270115", "2027-01-15"], ["261331", null], ["12", null]]);
  table("parseDateTime", (s: string) => parseDateTime(s), [
    ["13 Dec 2026 10:00", "2026-12-13T10:00:00+05:30"], ["13/12/2026 10:00 IST", "2026-12-13T10:00:00+05:30"], ["2026-12-13 10:00", "2026-12-13T10:00:00+05:30"],
    ["13 Dec 2026 3:30 pm", "2026-12-13T15:30:00+05:30"], ["13 Dec 2026 12:15 am", "2026-12-13T00:15:00+05:30"], ["13 Dec 2026 10:00 UTC", "2026-12-13T10:00:00+00:00"], ["13 Dec 2026", null],
  ]);
  it("daysBetween", () => { expect(daysBetween("2026-12-10", "2026-12-31")).toBe(21); expect(daysBetween("2026-12-31", "2026-12-10")).toBe(-21); });
});

describe("unit", () => {
  table("normaliseUqc", (s: string) => normaliseUqc(s), [
    ["PCS", "PCS"], ["pieces", "PCS"], ["Pcs.", "PCS"], ["NOS", "NOS"], ["nos.", "NOS"], ["KGS", "KGS"], ["Kg", "KGS"], ["Kilograms", "KGS"],
    ["SET", "SET"], ["pairs", "PRS"], ["Mtr", "MTR"], ["furlong", null], ["", null],
  ]);
  table("compareUqc", ([a, b]: [string, string]) => compareUqc(a, b), [
    [["PCS", "PCS"], "match"], [["PCS", "Pieces"], "close"], [["PCS", "NOS"], "close"], [["PCS", "KGS"], "mismatch"], [["KGS", "kg"], "close"], [["PCS", "??"], "unavailable"],
  ]);
  table("parseWeightKg", (s: string) => parseWeightKg(s), [
    ["1,840.000 KGS", "1840"], ["1840", "1840"], ["2.5 MT", "2500"], ["500 g", "0.5"], ["10 lbs", "4.5359237"], ["1,480 Kgs.", "1480"], ["1.840,5 KG", "1840.5"], ["12 stone", null], ["", null],
  ]);
  table("parseCbm", (s: string) => parseCbm(s), [["9.6 CBM", "9.6"], ["9.6", "9.6"], ["9,6 m3", "9.6"], ["12.345 cbm", "12.345"], ["x", null]]);
});

describe("currency", () => {
  table("normaliseCurrency", (s: string) => normaliseCurrency(s), [
    ["US$", "USD"], ["$", "USD"], ["usd", "USD"], ["Euro", "EUR"], ["€", "EUR"], ["£", "GBP"], ["Pounds Sterling", "GBP"], ["₹", "INR"], ["Rs.", "INR"], ["Rupees", "INR"], ["JPY", "JPY"], ["¥", "JPY"], ["XYZ", null],
  ]);
  table("parseMoney", (s: string) => parseMoney(s), [
    ["US$ 17,000.00", { currency: "USD", amount: "17000", exponent: 2 }], ["17,000.00 USD", { currency: "USD", amount: "17000", exponent: 2 }],
    ["₹1,84,000", { currency: "INR", amount: "184000", exponent: 2 }], ["EUR 310.00", { currency: "EUR", amount: "310", exponent: 2 }],
    ["¥12,000", { currency: "JPY", amount: "12000", exponent: 0 }], ["Rs. 500", { currency: "INR", amount: "500", exponent: 2 }], ["17000", null], ["", null],
  ]);
});

describe("port", () => {
  table("resolvePort → code", (s: string) => resolvePort(s)?.code ?? null, [
    ["INTUT", "INTUT"], ["Tuticorin", "INTUT"], ["V.O. Chidambaranar Port, Tuticorin", "INTUT"], ["Thoothukudi", "INTUT"], ["TUTICORIN (INDIA)", "INTUT"],
    ["Felixstowe", "GBFXT"], ["Port of Felixstowe, UK", "GBFXT"], ["GBFXT", "GBFXT"], ["Hamburg", "DEHAM"], ["Nhava Sheva", "INNSA"], ["JNPT", "INNSA"],
    ["Narita", "JPNRT"], ["Tokyo Narita", "JPNRT"], ["Chennai Air Cargo", "INMAA"], ["Madras", "INMAA"], ["Felixtowe", "GBFXT"], ["Atlantis", null], ["", null],
  ]);
  table("comparePorts", ([a, b]: [string, string]) => comparePorts(a, b), [
    [["Tuticorin", "Tuticorin"], "match"], [["Tuticorin", "V.O. Chidambaranar Port, Tuticorin"], "close"], [["INTUT", "Tuticorin"], "close"],
    [["Tuticorin", "Chennai"], "mismatch"], [["Tuticorin", "Atlantis"], "unavailable"],
  ]);
  it("reports how it matched", () => { expect(resolvePort("INTUT")?.matchedBy).toBe("code"); expect(resolvePort("Tuticorin")?.matchedBy).toBe("name"); expect(resolvePort("V.O. Chidambaranar Port, Tuticorin")?.confidence).toBeGreaterThanOrEqual(0.9); });
});

describe("hs", () => {
  table("parseHs digits", (s: string) => parseHs(s)?.digits ?? null, [["6109.10.00", "61091000"], ["6109 10", "610910"], ["HS 61091000", "61091000"], ["84714100", "84714100"], ["61", "61"], ["6", null], ["", null], ["12345678901", null]]);
  table("normaliseHs8", (s: string) => normaliseHs8(s), [["6109.10.00", "61091000"], ["6109.10", null], ["77000000", null], ["99000000", null], ["73181500", "73181500"], ["00000000", null]]);
  table("compareHs", ([a, b]: [string, string]) => compareHs(a, b), [
    [["61091000", "6109.10.00"], "match"], [["61091000", "61091090"], "close"], [["61091000", "61099000"], "mismatch"], [["61091000", "62091000"], "mismatch"], [["6109", "6110"], "mismatch"], [["abc", "61091000"], "unavailable"],
  ]);
  it("apparel chapters 61-63", () => { expect(isApparelChapter("61091000")).toBe(true); expect(isApparelChapter("63051000")).toBe(true); expect(isApparelChapter("84714100")).toBe(false); expect(parseHs("61091000")?.hs6).toBe("610910"); });
});

describe("party", () => {
  table("normaliseParty", (s: string) => normaliseParty(s), [
    ["Thames Street Apparel Ltd.", "thames street apparel"], ["THAMES STREET APPAREL LIMITED", "thames street apparel"], ["Ramesh Exports Pvt. Ltd.", "ramesh exports"],
    ["Rheinwerk Systeme GmbH", "rheinwerk systeme"], ["Hanami Trading K.K.", "hanami trading"], ["Müller & Söhne AG", "muller sohne"], ["", ""], ["Sri Murugan Knitting Mills", "sri murugan knitting mills"],
  ]);
  table("compareParties", ([a, b]: [string, string]) => compareParties(a, b), [
    [["Thames Street Apparel Ltd", "Thames Street Apparel Ltd"], "match"], [["Thames Street Apparel Ltd", "THAMES STREET APPAREL LIMITED"], "close"],
    [["Thames Street Apparel", "Thames Street Appare1 Ltd"], "close"], [["Thames Street Apparel", "Rheinwerk Systeme GmbH"], "mismatch"], [["", "x"], "unavailable"],
  ]);
  it("identifiers", () => {
    expect(normaliseGstin("33AABCR1234M1Z5")).toBe("33AABCR1234M1Z5"); expect(normaliseGstin("33 aabcr1234m1z5")).toBe("33AABCR1234M1Z5");
    expect(normaliseGstin("33AABCR1234M1Z")).toBeNull(); expect(normaliseGstin("")).toBeNull();
    expect(normaliseIec("AABCR1234M")).toBe("AABCR1234M"); expect(normaliseIec("123")).toBeNull();
    expect(normaliseAdCode("05100041234567")).toBe("05100041234567"); expect(normaliseAdCode("12")).toBeNull();
  });
});

describe("ref", () => {
  table("cleanRef", (s: string) => cleanRef(s), [[" exp/118 ", "EXP/118"], ["po  0045", "PO 0045"], ["", ""]]);
  table("refKey", (s: string) => refKey(s), [["PO 0045", "PO45"], ["PO45", "PO45"], ["#118", "118"], ["EXP/118", "EXP/118"], ["INV-0007", "INV-7"], ["TSA-PO-7781", "TSA-PO-7781"]]);
  table("compareRefs", ([a, b]: [string, string]) => compareRefs(a, b), [
    [["EXP/118", "EXP/118"], "match"], [["exp/118", "EXP/118"], "match"], [["PO 0045", "PO45"], "close"], [["EXP/118", "118"], "mismatch"], [["", "118"], "unavailable"],
  ]);
  table("stripRefLabel", (s: string) => stripRefLabel(s), [["Invoice No: EXP/118", "EXP/118"], ["P.O. No. TSA-PO-7781", "TSA-PO-7781"], ["EXP/118", "EXP/118"]]);
});

describe("incoterm", () => {
  table("parseIncoterm", (s: string) => parseIncoterm(s), [
    ["FOB Tuticorin", { code: "FOB", place: "Tuticorin" }], ["F.O.B. Tuticorin", { code: "FOB", place: "Tuticorin" }], ["CIF, Felixstowe", { code: "CIF", place: "Felixstowe" }],
    ["FCA Chennai Air", { code: "FCA", place: "Chennai Air" }], ["CIF", { code: "CIF", place: null }], ["C&F Hamburg", { code: "CFR", place: "Hamburg", legacy: "C&F" }],
    ["DAT Rotterdam", { code: "DPU", place: "Rotterdam", legacy: "DAT" }], ["EXW", { code: "EXW", place: null }], ["Incoterms 2020 DAP Hamburg", { code: "DAP", place: "Hamburg" }], ["BLAH", null], ["", null],
  ]);
});

describe("text helpers", () => {
  it("similarity mirrors pg_trgm and token-set ignores order", () => {
    expect(similarity("abc", "abc")).toBe(1); expect(similarity("Thames Street Apparel", "THAMES STREET APPAREL")).toBe(1);
    expect(similarity("thames", "rheinwerk")).toBeLessThan(0.1);
    expect(tokenSetRatio("men's cotton t-shirt white", "white cotton t shirt men s")).toBeGreaterThan(0.9);
    expect(tokenSetRatio("", "x")).toBe(0);
  });
});

describe("country", () => {
  table("parseCountry", (s: string) => parseCountry(s), [
    ["United Kingdom", "GB"], ["UK", "GB"], ["U.K.", "GB"], ["gb", "GB"], ["Germany", "DE"], ["Felixstowe, United Kingdom", "GB"], ["Hamburg,\nGermany", "DE"], ["USA", "US"],
    ["United States of America", "US"], ["Japan", "JP"], ["U.A.E.", "AE"], ["India", "IN"], ["Atlantis", null], ["", null],
  ]);
});
