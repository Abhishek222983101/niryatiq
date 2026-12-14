/**
 * Excel → DocText (SPEC §5.1). Every worksheet, cell text as displayed, merged ranges recorded on their top-left cell, and the
 * packing-list arithmetic done deterministically: carton RANGES ("1-60") become a package count, the header row is mapped to
 * meanings, and the totals row is read by structure (so a mistyped total is seen exactly as typed, next to the rows' own sum).
 */
import ExcelJS from "exceljs";
import { emptyText, type Cell, type DocText } from "./types";

const RANGE = /^\s*(\d+)\s*(?:[-–—]|to)\s*(\d+)\s*$/i;
const HEADER_ROLES: Array<[string, RegExp]> = [
  ["carton", /carton|ctn|pkg|package no/i], ["style", /style|item code|article/i], ["description", /descri|goods|particular/i], ["hs", /\bhs\b|hsn|ritc/i],
  ["perCarton", /pcs\s*\/\s*(carton|ctn)|per (carton|ctn)|pcs per/i], ["qty", /total qty|quantity|\bqty\b/i], ["net", /net/i], ["gross", /gross/i], ["cbm", /cbm|volume|measure/i],
];

export type SheetGrid = Record<string, string>; // "H14" -> text
export async function parseXlsx(bytes: Uint8Array | Buffer): Promise<DocText> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(bytes) as never);
  const out = emptyText("xlsx");
  out.pages = wb.worksheets.length;
  const grids: Record<string, SheetGrid> = {};
  const merges: Record<string, string[]> = {};
  for (const ws of wb.worksheets) {
    const grid: SheetGrid = {};
    ws.eachRow({ includeEmpty: false }, (row) => row.eachCell({ includeEmpty: false }, (c) => {
      const v = c.text?.trim();
      if (v) grid[c.address] = v;
    }));
    grids[ws.name] = grid;
    merges[ws.name] = ((ws.model as { merges?: string[] }).merges ?? []).slice();
    for (const [ref, value] of Object.entries(grid)) {
      const cell: Cell = { id: `c:${ws.name}!${ref}`, sheet: ws.name, ref, value };
      const m = merges[ws.name].find((r) => r.split(":")[0] === ref);
      if (m) cell.merged = m;
      out.cells.push(cell);
    }
  }
  out.quality.textDensity = out.cells.length;
  Object.assign(out.derived, deriveSheets(grids));
  return out;
}

const colOf = (ref: string): string => ref.replace(/\d+/g, "");
const rowOf = (ref: string): number => Number(ref.replace(/\D+/g, ""));
const colNum = (c: string): number => [...c].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);

function deriveSheets(grids: Record<string, SheetGrid>): Record<string, unknown> {
  const sheets: Record<string, unknown> = {};
  for (const [name, grid] of Object.entries(grids)) {
    const byRow = new Map<number, Array<[string, string]>>();
    for (const [ref, v] of Object.entries(grid)) { const r = rowOf(ref); byRow.set(r, [...(byRow.get(r) ?? []), [colOf(ref), v]]); }
    for (const cells of byRow.values()) cells.sort((a, b) => colNum(a[0]) - colNum(b[0]));
    // header row = the first row where at least 3 cells match a known header role
    let header: { row: number; roles: Record<string, string> } | null = null;
    for (const [r, cells] of [...byRow].sort((a, b) => a[0] - b[0])) {
      const roles: Record<string, string> = {};
      for (const [col, text] of cells) for (const [role, re] of HEADER_ROLES) if (!roles[role] && re.test(text) && text.length < 40) { roles[role] = col; break; }
      if (Object.keys(roles).length >= 4) { header = { row: r, roles }; break; }
    }
    if (!header) { sheets[name] = { header: null }; continue; }
    const rows: Array<{ row: number; cells: Record<string, string> }> = [];
    let totals: { row: number; cells: Record<string, string> } | null = null;
    for (const [r, cells] of [...byRow].sort((a, b) => a[0] - b[0])) {
      if (r <= header.row) continue;
      const rec = Object.fromEntries(cells);
      if (cells.some(([, v]) => /^\s*total\b/i.test(v))) { totals = totals ?? { row: r, cells: rec }; continue; }
      const cartonCell = header.roles.carton ? rec[header.roles.carton] : undefined;
      if (cartonCell && (RANGE.test(cartonCell) || /^\d+$/.test(cartonCell.trim()))) rows.push({ row: r, cells: rec });
    }
    let packages = 0;
    const cartonRows = rows.map((r) => {
      const txt = header!.roles.carton ? r.cells[header!.roles.carton] : "";
      const m = RANGE.exec(txt);
      const count = m ? Number(m[2]) - Number(m[1]) + 1 : 1;
      packages += count;
      return { row: r.row, text: txt, cartons: count };
    });
    sheets[name] = { header, rows, totals, cartonRows, packages: rows.length ? packages : null };
  }
  const first = Object.values(sheets).find((s) => (s as { header: unknown }).header) as Record<string, unknown> | undefined;
  return { sheets, packingList: first ?? null };
}
