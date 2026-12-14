import { renderToBuffer } from "@react-pdf/renderer";
import ExcelJS from "exceljs";
import { Doc, H2, KV, Table, footer } from "./kit";
import { lineKeys, present, pv, type PackData } from "../data";
import { PDF, XLSX, type TemplateDef } from "./types";

const HEAD = ["exporter.name", "exporter.address", "buyer.name", "consignee.name", "ref.invoice_no", "ref.invoice_date", "ref.po_no", "ship.port_loading", "ship.port_discharge", "ship.vessel", "totals.package_type"];
const LINE = ["style_no", "description", "qty", "uqc"];
const TOTALS = ["totals.qty", "totals.packages", "totals.pcs_per_package", "totals.gross_kg", "totals.net_kg", "totals.cbm"];
export const factKeys = (d: PackData): string[] => [...present(d, HEAD), ...lineKeys(d, LINE), ...present(d, TOTALS)];
export const required = (): string[] => ["exporter.name", "buyer.name", "ref.invoice_no", "totals.qty", "totals.packages", "totals.pcs_per_package", "totals.gross_kg", "totals.net_kg", "lines[0].description", "lines[0].qty"];

/** Carton ranges derived from the facts: ceil(qty / pcs per carton) per line, numbered in order. */
export function cartonRanges(d: PackData): Array<{ index: number; from: number; to: number; cartons: number }> {
  const per = d.view.num("totals.pcs_per_package");
  let next = 1;
  const out = [];
  for (const i of d.view.lineIndexes()) {
    const qty = d.view.num(`lines[${i}].qty`);
    if (!per || !qty) continue;
    const cartons = Math.ceil(qty / per);
    out.push({ index: i, from: next, to: next + cartons - 1, cartons });
    next += cartons;
  }
  return out;
}

function PLDoc({ d }: { d: PackData }) {
  const r = new Map(cartonRanges(d).map((x) => [x.index, x]));
  const pkg = pv(d, "totals.package_type") || "Cartons";
  return (
    <Doc title="Packing list" subtitle={`Invoice ${pv(d, "ref.invoice_no")} dated ${pv(d, "ref.invoice_date")}`} footer={footer(d, "Packing list")}>
      <H2>Parties</H2>
      <KV k="Exporter" v={pv(d, "exporter.name")} /><KV k="Address" v={pv(d, "exporter.address")} /><KV k="Buyer" v={pv(d, "buyer.name")} /><KV k="Consignee" v={pv(d, "consignee.name")} /><KV k="Buyer's PO" v={pv(d, "ref.po_no")} />
      <KV k="Port of loading" v={pv(d, "ship.port_loading")} /><KV k="Port of discharge" v={pv(d, "ship.port_discharge")} /><KV k="Vessel" v={pv(d, "ship.vessel")} />
      <H2>Packing</H2>
      <Table cols={[{ head: `${pkg} no.`, w: 14 }, { head: "Style", w: 16 }, { head: "Description", w: 40 }, { head: "Qty", w: 12, align: "right" }, { head: "UQC", w: 8 }, { head: pkg, w: 10, align: "right" }]}
        rows={d.view.lineIndexes().map((i) => [r.has(i) ? `${r.get(i)!.from}-${r.get(i)!.to}` : "", pv(d, `lines[${i}].style_no`), pv(d, `lines[${i}].description`), pv(d, `lines[${i}].qty`), pv(d, `lines[${i}].uqc`), r.has(i) ? String(r.get(i)!.cartons) : ""])} />
      <H2>Totals</H2>
      <KV k="Total quantity" v={pv(d, "totals.qty")} /><KV k={`Total ${pkg.toLowerCase()}`} v={pv(d, "totals.packages")} /><KV k="Pieces per carton" v={pv(d, "totals.pcs_per_package")} />
      <KV k="Gross weight (kg)" v={pv(d, "totals.gross_kg")} /><KV k="Net weight (kg)" v={pv(d, "totals.net_kg")} /><KV k="Volume (cbm)" v={pv(d, "totals.cbm")} />
    </Doc>
  );
}

export const PL_PDF: TemplateDef = { kind: "PL_PDF", fileName: (ref) => `PL-${ref}.pdf`, mime: PDF, applies: () => true, required, factKeys, render: (d) => renderToBuffer(<PLDoc d={d} />) };

/** One row per carton range, no merged cells, numbers stored as numbers (SPEC §8.2). */
export const PL_XLSX: TemplateDef = {
  kind: "PL_XLSX", fileName: (ref) => `PL-${ref}.xlsx`, mime: XLSX, applies: () => true, required, factKeys,
  async render(d) {
    const wb = new ExcelJS.Workbook();
    wb.creator = "NiryatIQ";
    const ws = wb.addWorksheet("Packing list");
    const pairs: Array<[string, string]> = [["Exporter", pv(d, "exporter.name")], ["Address", pv(d, "exporter.address")], ["Buyer", pv(d, "buyer.name")], ["Consignee", pv(d, "consignee.name")], ["Invoice no.", pv(d, "ref.invoice_no")], ["Invoice date", pv(d, "ref.invoice_date")], ["Buyer's PO", pv(d, "ref.po_no")], ["Port of loading", pv(d, "ship.port_loading")], ["Port of discharge", pv(d, "ship.port_discharge")], ["Vessel", pv(d, "ship.vessel")]];
    for (const [k, v] of pairs) if (v) ws.addRow([k, v]);
    ws.addRow([]);
    ws.addRow(["Carton range", "Style", "Description", "Quantity", "UQC", "Cartons"]).font = { bold: true };
    const rr = new Map(cartonRanges(d).map((x) => [x.index, x]));
    for (const i of d.view.lineIndexes()) {
      ws.addRow([rr.has(i) ? `${rr.get(i)!.from}-${rr.get(i)!.to}` : "", d.view.str(`lines[${i}].style_no`) ?? "", d.view.str(`lines[${i}].description`) ?? "", d.view.num(`lines[${i}].qty`), d.view.str(`lines[${i}].uqc`) ?? "", rr.get(i)?.cartons ?? null]);
    }
    ws.addRow([]);
    const t: Array<[string, string, number | null]> = [["Total quantity", "totals.qty", d.view.num("totals.qty")], ["Total cartons", "totals.packages", d.view.num("totals.packages")], ["Pieces per carton", "totals.pcs_per_package", d.view.num("totals.pcs_per_package")],
      ["Gross weight (kg)", "totals.gross_kg", d.view.num("totals.gross_kg")], ["Net weight (kg)", "totals.net_kg", d.view.num("totals.net_kg")], ["Volume (cbm)", "totals.cbm", d.view.num("totals.cbm")]];
    for (const [label, , v] of t) if (v !== null) ws.addRow([label, v]);
    ws.columns = [{ width: 18 }, { width: 18 }, { width: 46 }, { width: 12 }, { width: 8 }, { width: 10 }];
    return Buffer.from(await wb.xlsx.writeBuffer());
  },
};
