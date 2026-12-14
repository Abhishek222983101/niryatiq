/* eslint-disable @typescript-eslint/no-explicit-any -- formatter callbacks receive heterogeneous fact values */
/**
 * Packing list as a messy-but-real Excel file: merged title, header block, the real table starting at row 10, carton RANGES
 * ("1-60") instead of counts, a blank row before the totals, notes underneath. Every cell is TEXT exactly as printed, so the
 * Reader's `cell.text` equals the golden `raw` (no hidden number formats). The gross total lands in H14 (D-F27).
 */
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { dec, div, mul, sub, toString } from "../../src/lib/core/decimal";
import type { Doc } from "./collect";
import * as F from "./format";
import { EXPORTER } from "./shipments";

const FIXED = new Date("2026-12-12T00:00:00Z");
const SHEET = "Packing List";

/** exceljs stamps zip entries with the current time; rewrite with a fixed date so identical input gives identical bytes. */
export async function stabiliseZip(buf: Buffer): Promise<Buffer> {
  const src = await JSZip.loadAsync(buf);
  const out = new JSZip();
  for (const name of Object.keys(src.files).sort()) {
    const f = src.files[name];
    if (f.dir) continue;
    out.file(name, await f.async("nodebuffer"), { date: FIXED, createFolders: false });
  }
  return Buffer.from(await out.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 }, platform: "UNIX" }));
}

/** Spread `total` over weights proportional to `qty`, 3 dp, last line takes the remainder so the column adds up exactly. */
function allocate(total: string, qtys: number[]): string[] {
  const sumQ = dec(qtys.reduce((a, b) => a + b, 0));
  let left = dec(total);
  return qtys.map((q, i) => {
    if (i === qtys.length - 1) return toString(left, 3);
    const share = div(mul(dec(total), dec(q)), sumQ, 3);
    left = sub(left, share);
    return toString(share, 3);
  });
}

export async function plXlsx(d: Doc): Promise<{ bytes: Buffer }> {
  const wb = new ExcelJS.Workbook();
  wb.creator = EXPORTER.name; wb.lastModifiedBy = EXPORTER.name; wb.created = FIXED; wb.modified = FIXED;
  const ws = wb.addWorksheet(SHEET, { views: [{ showGridLines: true }] });
  ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  ws.columns = [{ width: 12 }, { width: 16 }, { width: 46 }, { width: 13 }, { width: 11 }, { width: 14 }, { width: 14 }, { width: 14 }];
  const put = (ref: string, text: string, o: { bold?: boolean; align?: "left" | "right" | "center" } = {}) => {
    const c = ws.getCell(ref); c.value = text; c.font = { name: "Calibri", size: 10, bold: o.bold }; c.alignment = { horizontal: o.align ?? "left", vertical: "middle", wrapText: false };
  };
  const rec = (ref: string, key: string, fmt?: (v: any) => string, o: { bold?: boolean; align?: "left" | "right" | "center" } = {}) => {
    const text = d.p(key, fmt, { sheet: SHEET, ref });
    if (text !== "" || d.has(key)) put(ref, text, o);
  };

  ws.mergeCells("A1:H2"); put("A1", "PACKING LIST", { bold: true, align: "center" }); ws.getCell("A1").font = { name: "Calibri", size: 16, bold: true };
  put("A3", "Exporter:", { bold: true }); rec("B3", "exporter.name"); put("E3", "Invoice No.:", { bold: true }); rec("F3", "ref.invoice_no");
  put("A4", "Consignee:", { bold: true }); rec("B4", "buyer.name"); put("E4", "Invoice date:", { bold: true }); rec("F4", "ref.invoice_date", (v) => F.date(v, "dmy"));
  put("A5", "Marks & Nos:", { bold: true }); ws.mergeCells("B5:D6"); put("B5", `${d.get("ref.po_no")} / ${d.get("buyer.country")}`);
  put("A8", "Country of origin: India. Packed in export-worthy cartons.", {});
  for (const [i, h] of ["Carton No.", "Style No.", "Description", "HS Code", "Pcs / Carton", "Total Qty", "Net Wt (kg)", "Gross Wt (kg)"].entries()) put(`${"ABCDEFGH"[i]}10`, h, { bold: true, align: i >= 4 ? "right" : "left" });

  const n = d.lineCount();
  const per = Number(d.get("totals.pcs_per_package"));
  const qtys = Array.from({ length: n }, (_, i) => Number(d.get(`lines[${i}].qty`)));
  const nets = allocate(String(d.get("totals.net_kg")), qtys), grosses = allocate(String(d.get("totals.gross_kg")), qtys);
  let start = 1;
  for (let i = 0; i < n; i++) {
    const r = 11 + i, cartons = Math.ceil(qtys[i] / per), end = start + cartons - 1;
    put(`A${r}`, start === end ? `${start}` : `${start}-${end}`); start = end + 1;
    rec(`B${r}`, `lines[${i}].style_no`); rec(`C${r}`, `lines[${i}].description`);
    rec(`D${r}`, `lines[${i}].hs_code`, (v) => `${v.slice(0, 4)}.${v.slice(4, 6)}.${v.slice(6, 8)}`);
    put(`E${r}`, String(per), { align: "right" });
    const q = d.p(`lines[${i}].qty`, (v) => `${F.num(v)} ${d.get(`lines[${i}].uqc`)}`, { sheet: SHEET, ref: `F${r}` }); put(`F${r}`, q, { align: "right" });
    d.rec(`lines[${i}].uqc`, String(d.get(`lines[${i}].uqc`)), { sheet: SHEET, ref: `F${r}` });
    put(`G${r}`, F.num(nets[i], 3), { align: "right" }); put(`H${r}`, F.num(grosses[i], 3), { align: "right" });
  }
  put("A14", "TOTAL", { bold: true });
  rec("F14", "totals.qty", (v) => F.num(v), { bold: true, align: "right" });
  rec("G14", "totals.net_kg", (v) => F.num(v, 3), { bold: true, align: "right" });
  rec("H14", "totals.gross_kg", (v) => F.num(v, 3), { bold: true, align: "right" });
  put("A16", "Total packages:", { bold: true }); rec("C16", "totals.packages", (v) => `${v} cartons`);
  put("A17", "Package type:", { bold: true }); rec("C17", "totals.package_type");
  put("A18", "Pcs per carton:", { bold: true }); rec("C18", "totals.pcs_per_package");
  put("A19", "Measurement (CBM):", { bold: true }); rec("C19", "totals.cbm", (v) => F.num(v, 3));
  put("A21", "Packed under supervision. All cartons marked with style, size ratio and carton number."); ws.getCell("A21").font = { name: "Calibri", size: 9, italic: true };
  ws.getRow(10).border = { bottom: { style: "thin" } };

  const raw = Buffer.from(await wb.xlsx.writeBuffer());
  return { bytes: await stabiliseZip(raw) };
}
