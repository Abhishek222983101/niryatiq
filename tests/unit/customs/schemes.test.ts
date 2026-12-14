import { describe, expect, it } from "vitest";
import { claimsForLine, schemeMismatches, primarySchemeFor } from "@/lib/agents/customs/schemes";
import { estimateIncentives, fobInr } from "@/lib/agents/customs/estimate";
import { buildDeclarations } from "@/lib/agents/customs/declarations";
import { esanchitFor } from "@/lib/agents/customs/esanchit";

describe("schemes by chapter (SPEC §7.2)", () => {
  it("chapter 61 claims RoSCTL, plus drawback when listed", () => {
    expect(primarySchemeFor("61091000")).toBe("ROSCTL");
    expect(claimsForLine("61091000").map((c) => c.scheme)).toEqual(["ROSCTL", "DBK"]);
  });
  it("chapter 84 (8471) claims RoDTEP + drawback", () => {
    expect(primarySchemeFor("84714110")).toBe("RODTEP");
    expect(claimsForLine("84714110").map((c) => c.scheme)).toEqual(["RODTEP", "DBK"]);
  });
  it("chapters 62 and 63 are apparel too; chapter 73 is not", () => {
    expect(primarySchemeFor("62032200")).toBe("ROSCTL");
    expect(primarySchemeFor("63021010")).toBe("ROSCTL");
    expect(primarySchemeFor("73181500")).toBe("RODTEP");
  });
  it("SCH-002 mismatches: apparel on RoDTEP, bolts on RoSCTL, correct claims clean", () => {
    expect(schemeMismatches(["61091000"], ["RODTEP", "DBK"])).toEqual([{ hs8: "61091000", claimed: "RODTEP", expected: "ROSCTL" }]);
    expect(schemeMismatches(["73181500"], ["ROSCTL"])).toEqual([{ hs8: "73181500", claimed: "ROSCTL", expected: "RODTEP" }]);
    expect(schemeMismatches(["61091000"], ["DBK", "ROSCTL"])).toEqual([]);
    expect(schemeMismatches(["84714110"], ["RODTEP", "DBK"])).toEqual([]);
  });
});

describe("incentive estimate", () => {
  it("FOB in INR uses exact decimals from integer minor units", () => {
    // 1,700,000 cents = USD 17,000.00 at the placeholder 88.0
    expect(fobInr(1700000, "USD")).toEqual({ inr: 1496000, fxVerified: false });
    expect(fobInr(100, "XXX")).toBeNull();
  });
  it("hero shipment: RoSCTL 6.05 % + drawback 2.1 % of FOB, flagged unverified", () => {
    const e = estimateIncentives([{ index: 0, hs8: "61091000", amountMinor: 1020000 }, { index: 1, hs8: "61091000", amountMinor: 680000 }], "USD", ["DBK", "ROSCTL"]);
    expect(e.totalInr).toBeCloseTo(1496000 * (0.0605 + 0.021), 1);
    expect(e.verified).toBe(false);
    expect(e.lines[0].items.map((i) => i.scheme)).toEqual(["ROSCTL", "DBK"]);
  });
  it("only claimed schemes are estimated", () => {
    const e = estimateIncentives([{ index: 0, hs8: "61091000", amountMinor: 100000 }], "USD", ["ROSCTL"]);
    expect(e.lines[0].items).toHaveLength(1);
  });
  it("a code without a rate gives inr null and an honest note, never a made-up number", () => {
    const e = estimateIncentives([{ index: 0, hs8: "99999999", amountMinor: 100000 }], "USD");
    expect(e.lines[0].items[0]).toMatchObject({ inr: null, verified: false });
  });
});

describe("shipping-bill declarations (SPEC §7.3)", () => {
  it("RoDTEP gives RODTEPY per item and RD001 once; LUT line; merchant exporter manufacturer lines", () => {
    const d = buildDeclarations({ lines: [{ index: 0, hs8: "84714110" }, { index: 1, hs8: "84714110" }], schemes: ["RODTEP", "DBK"], igstMode: "LUT", lutRef: "AD330000001234", merchant: true, supplier: { name: "Acme Works", gstin: "33AAAAA0000A1Z5", address: "Chennai", state: "Tamil Nadu" } });
    expect(d.filter((x) => x.code === "RODTEPY")).toHaveLength(2);
    expect(d.filter((x) => x.code === "RD001")).toHaveLength(1);
    expect(d.some((x) => /Letter of Undertaking/.test(x.text) && /AD330000001234/.test(x.text))).toBe(true);
    expect(d.filter((x) => /Manufacturer: Acme Works/.test(x.text))).toHaveLength(2);
    expect(d.filter((x) => x.scheme === "DBK").every((x) => x.verified === false)).toBe(true);
  });
  it("RoSCTL codes are never invented (Q-F06): code null and verified false", () => {
    const d = buildDeclarations({ lines: [{ index: 0, hs8: "61091000" }], schemes: ["ROSCTL"], igstMode: "IGST_PAID" });
    const s = d.find((x) => x.scheme === "ROSCTL")!;
    expect(s.code).toBeNull(); expect(s.verified).toBe(false);
    expect(d.some((x) => /SB005/.test(x.source))).toBe(true);
  });
});

describe("e-Sanchit (Q-F07)", () => {
  it("every row is unverified with no invented numeric code", () => {
    for (const t of ["CI", "PL", "LC", "CHK"]) { const r = esanchitFor(t); expect(r.verified).toBe(false); expect(r.code).toBeNull(); }
    expect(esanchitFor("NOPE").label).toBe("NOPE");
  });
});
