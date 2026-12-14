import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseXlsx } from "@/lib/agents/reader/xlsx";

const pl = async (ref: string) => parseXlsx(readFileSync(`data/fixtures/shipments/${ref}/03-pl.xlsx`));

describe("Excel parser: the hero packing list", () => {
  it("reads every cell as displayed, with merged ranges on the top-left cell", async () => {
    const t = await pl("SHP-118");
    expect(t.format).toBe("xlsx");
    const by = (r: string) => t.cells.find((c) => c.ref === r)!;
    expect(by("A1")).toMatchObject({ value: "PACKING LIST", merged: "A1:H2", sheet: "Packing List" }); expect(by("B5").merged).toBe("B5:D6");
    expect(by("F11").value).toBe("3,000 PCS"); expect(by("D11").value).toBe("6109.90.00"); expect(by("H14").value).toBe("1,840.000"); expect(by("F14").value).toBe("4,800");
    expect(by("H14").id).toBe("c:Packing List!H14");
  });
  it("finds the header on row 10 (not row 1) and maps columns to meanings", async () => {
    const pk = (await pl("SHP-118")).derived.packingList as { header: { row: number; roles: Record<string, string> } };
    expect(pk.header.row).toBe(10); expect(pk.header.roles).toMatchObject({ carton: "A", style: "B", description: "C", hs: "D", perCarton: "E", qty: "F", net: "G", gross: "H" });
  });
  it("turns carton RANGES into a package count and reads the totals row as typed", async () => {
    const pk = (await pl("SHP-118")).derived.packingList as { packages: number; cartonRows: Array<{ text: string; cartons: number }>; totals: { row: number; cells: Record<string, string> } };
    expect(pk.cartonRows.map((r) => [r.text, r.cartons])).toEqual([["1-60", 60], ["61-100", 40]]); expect(pk.packages).toBe(100);
    expect(pk.totals.row).toBe(14); expect(pk.totals.cells).toMatchObject({ F: "4,800", G: "1,450.000", H: "1,840.000" });
  });
  it("other packing lists: Germany 20 cartons, Japan 24 cartons", async () => {
    expect(((await pl("SHP-119")).derived.packingList as { packages: number }).packages).toBe(20);
    expect(((await pl("SHP-120")).derived.packingList as { packages: number }).packages).toBe(24);
  });
  it("a sheet with no packing-list header yields header:null, never a crash", async () => {
    const ExcelJS = (await import("exceljs")).default; const wb = new ExcelJS.Workbook(); wb.addWorksheet("Notes").getCell("A1").value = "hello";
    const t = await parseXlsx(Buffer.from(await wb.xlsx.writeBuffer())); expect(t.cells).toHaveLength(1); expect((t.derived.sheets as Record<string, { header: unknown }>)["Notes"].header).toBeNull();
  });
  it("rejects a file that is not a workbook", async () => { await expect(parseXlsx(Buffer.from("PK nope"))).rejects.toBeTruthy(); });
});
