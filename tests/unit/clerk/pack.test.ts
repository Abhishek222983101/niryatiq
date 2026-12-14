import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { FactView } from "@/lib/platform/factview";
import { renderPack } from "@/lib/agents/clerk/render";
import { TEMPLATES } from "@/lib/agents/clerk/templates";
import { makePackData } from "@/lib/agents/clerk/data";
import { cartonRanges } from "@/lib/agents/clerk/templates/PL";
import { valueCheck, extractFileText } from "@/lib/agents/clerk/valuecheck";
import { moneyText, numText, dateText, normNumber, numberTokens } from "@/lib/agents/clerk/format";

const heroFacts = JSON.parse(readFileSync("data/fixtures/shipments/SHP-118/facts.json", "utf8")).facts as Record<string, unknown>;
const view = (over: Record<string, unknown> = {}, drop: string[] = []) => {
  const f = { ...heroFacts, ...over };
  for (const k of drop) delete f[k];
  return new FactView(Object.entries(f).map(([factKey, value]) => ({ factKey, value, status: "verified" as const, authority: "CI", version: 1 })));
};

describe("formatting", () => {
  it("money is exact from integer minor units; numbers group; dates are d-Mon-yyyy", () => {
    expect(moneyText(1020000, "USD")).toBe("10,200.00"); expect(moneyText("5", "USD")).toBe("0.05"); expect(moneyText(150000, "JPY")).toBe("150,000");
    expect(numText("3000")).toBe("3,000"); expect(numText("3.4", 2)).toBe("3.40"); expect(dateText("2026-12-10")).toBe("10-Dec-2026");
    expect(normNumber("10,200.00")).toBe("10200"); expect(normNumber("3.40")).toBe("3.4"); expect(normNumber("EXP/118")).toBeNull();
    expect([...numberTokens("Total 1,840.00 kg, 100 cartons, 3.40")].sort()).toEqual(["100", "1840", "3.4"]);
  });
});

describe("pack for the hero shipment (P6.2)", () => {
  it("renders every applicable document and each one passes its value check with 0 differences", async () => {
    const pack = await renderPack("SHP-118", view());
    expect(pack.map((p) => p.kind)).toEqual(["CI", "PL_PDF", "PL_XLSX", "SI", "CHA_SHEET", "GST_ENDORSE", "SCHEME_DECL", "COO_DATA", "SHIP_ADVICE", "BOE_DRAFT"]);
    for (const p of pack) { expect(p.check.differences, `${p.kind}: ${JSON.stringify(p.check.details)}`).toBe(0); expect(p.check.checked).toBeGreaterThan(4); expect(p.file.length).toBeGreaterThan(500); }
    expect(pack.find((p) => p.kind === "CI")!.file.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pack.find((p) => p.kind === "PL_XLSX")!.file.subarray(0, 2).toString()).toBe("PK");
  }, 60_000);

  it("the CI prints the verified numbers: 5,000 pcs, USD 17,000.00, gross 1,840 (not the planted 1,480), unit price 3.40", async () => {
    const ci = (await renderPack("SHP-118", view())).find((p) => p.kind === "CI")!;
    const text = await extractFileText(ci.t.mime, ci.file);
    expect(text).toContain("17,000.00"); expect(text).toContain("EXP/118"); expect(text).toContain("3.40"); expect(text).toContain("61091000");
    expect(text).not.toContain("1,480"); expect(text).not.toContain("3.20"); expect(text).not.toContain("4,800");
    expect(text).toMatch(/payment of integrated tax/);
  }, 60_000);

  it("the packing list XLSX has no merged cells, numeric cells, one row per carton range and the right totals", async () => {
    const x = (await renderPack("SHP-118", view())).find((p) => p.kind === "PL_XLSX")!;
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(x.file as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    expect(Object.keys((ws as unknown as { _merges: object })._merges ?? {})).toHaveLength(0);
    const rows: unknown[][] = []; ws.eachRow((r) => rows.push((r.values as unknown[]).slice(1)));
    const ranges = rows.filter((r) => /^\d+-\d+$/.test(String(r[0])));
    expect(ranges.map((r) => r[0])).toEqual(["1-60", "61-100"]);
    expect(ranges.map((r) => r[3])).toEqual([3000, 2000]);
    expect(rows.find((r) => r[0] === "Gross weight (kg)")![1]).toBe(1840);
  }, 60_000);

  it("carton ranges follow ceil(qty / pcs per carton), numbered across lines", () => {
    expect(cartonRanges(makePackData("SHP-118", view(), 1, "2026-12-12"))).toEqual([{ index: 0, from: 1, to: 60, cartons: 60 }, { index: 1, from: 61, to: 100, cartons: 40 }]);
  });

  it("BOE_DRAFT only for LC shipments; a TT shipment gets 9 documents", async () => {
    const pack = await renderPack("SHP-119", view({ "terms.payment": "TT_ADVANCE" }, ["ref.lc_no"]));
    expect(pack.map((p) => p.kind)).not.toContain("BOE_DRAFT");
    expect(pack).toHaveLength(9);
  }, 60_000);

  it("LUT shipments print the LUT endorsement on CI, GST endorsement and the declarations", async () => {
    const pack = await renderPack("SHP-119", view({ "comp.igst_mode": "LUT", "comp.lut_ref": "AD330000001234" }));
    for (const k of ["CI", "GST_ENDORSE", "SCHEME_DECL"]) {
      const p = pack.find((x) => x.kind === k)!;
      expect(await extractFileText(p.t.mime, p.file), k).toMatch(/Letter of Undertaking/);
    }
  }, 60_000);
});

describe("value check catches a document that disagrees with the record (AC-07)", () => {
  it("flags a changed number and a missing name", async () => {
    const v = view();
    const ci = TEMPLATES.find((t) => t.kind === "CI")!;
    const d = makePackData("SHP-118", v, 1, "2026-12-12");
    const file = await ci.render(d);
    const tampered = makePackData("SHP-118", view({ "totals.gross_kg": "1480", "buyer.name": "Somebody Else Ltd", "totals.amount": 1700001 }), 1, "2026-12-12");
    const res = await valueCheck(ci, tampered, file);
    expect(res.differences).toBeGreaterThanOrEqual(2);
    expect(res.details.map((x) => x.key)).toContain("buyer.name"); expect(res.details.map((x) => x.key)).toContain("totals.amount");
  }, 60_000);
});
