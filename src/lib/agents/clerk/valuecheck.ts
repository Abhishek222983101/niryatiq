/** check:pack core (AC-07): re-read each generated file and assert every fact it should print is really there. The comparison is independent of the formatter for numbers. */
import ExcelJS from "exceljs";
import { extractText, getDocumentProxy } from "unpdf";
import { expectedForCheck, normText, numberTokens } from "./format";
import type { PackData } from "./data";
import type { TemplateDef } from "./templates/types";

export type ValueCheck = { checked: number; differences: number; details: Array<{ key: string; expected: string; reason: string }> };

export async function extractFileText(mime: string, file: Buffer): Promise<string> {
  if (mime.includes("pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(file));
    return (await extractText(pdf, { mergePages: true })).text;
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(file as unknown as ArrayBuffer);
  const parts: string[] = [];
  wb.eachSheet((ws) => ws.eachRow((row) => row.eachCell((c) => parts.push(String(c.value ?? "")))));
  return parts.join(" \n");
}

export async function valueCheck(def: TemplateDef, d: PackData, file: Buffer): Promise<ValueCheck> {
  const text = await extractFileText(def.mime, file);
  const tokens = numberTokens(text);
  const flat = normText(text);
  const out: ValueCheck = { checked: 0, differences: 0, details: [] };
  for (const key of def.factKeys(d)) {
    const value = d.view.raw(key);
    if (value === undefined || value === null || value === "") continue;
    out.checked++;
    const exp = expectedForCheck(key, value, d.currency);
    const ok = exp.kind === "number" ? tokens.has(exp.v) : flat.includes(exp.v);
    if (!ok) { out.differences++; out.details.push({ key, expected: exp.v, reason: exp.kind === "number" ? "number not found in the file" : "text not found in the file" }); }
  }
  return out;
}
