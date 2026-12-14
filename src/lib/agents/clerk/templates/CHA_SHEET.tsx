import { renderToBuffer } from "@react-pdf/renderer";
import { Doc, H2, KV, Note, Table, footer } from "./kit";
import { lineKeys, present, pv, type PackData } from "../data";
import { PDF, type TemplateDef } from "./types";

const KEYS = ["exporter.name", "exporter.iec", "exporter.gstin", "exporter.ad_code", "cha.name", "ref.invoice_no", "ref.invoice_date", "totals.currency", "totals.amount", "terms.incoterm", "ship.port_loading", "ship.port_discharge", "ship.country_destination",
  "buyer.name", "buyer.country", "comp.igst_mode", "comp.lut_ref", "comp.schemes", "totals.packages", "totals.gross_kg", "totals.net_kg", "ref.gst_invoice_no"];
export const factKeys = (d: PackData): string[] => [...present(d, KEYS), ...lineKeys(d, ["hs_code", "description", "qty", "uqc", "unit_price", "amount"])];
export const required = (): string[] => ["exporter.iec", "exporter.gstin", "exporter.ad_code", "ref.invoice_no", "ref.invoice_date", "totals.amount", "totals.currency", "ship.port_loading", "lines[0].hs_code", "lines[0].qty", "lines[0].uqc", "comp.igst_mode"];

/** The human version of shipping-bill.json: laid out field by field in the order the CHA keys them in. */
function Doc_({ d }: { d: PackData }) {
  const cur = d.currency;
  return (
    <Doc title="CHA sheet: shipping bill particulars" subtitle={`For ${pv(d, "cha.name") || "the customs broker"} · invoice ${pv(d, "ref.invoice_no")}`} footer={footer(d, "CHA sheet")}>
      <H2>Exporter</H2><KV k="Exporter" v={pv(d, "exporter.name")} /><KV k="IEC" v={pv(d, "exporter.iec")} /><KV k="GSTIN" v={pv(d, "exporter.gstin")} /><KV k="AD code" v={pv(d, "exporter.ad_code")} />
      <H2>Invoice</H2>
      <KV k="Invoice no." v={pv(d, "ref.invoice_no")} /><KV k="GST invoice no." v={pv(d, "ref.gst_invoice_no")} /><KV k="Invoice date" v={pv(d, "ref.invoice_date")} />
      <KV k="Invoice value" v={d.view.has("totals.amount") ? `${cur} ${pv(d, "totals.amount")}` : ""} /><KV k="Incoterm" v={pv(d, "terms.incoterm")} />
      <KV k="Buyer" v={pv(d, "buyer.name")} /><KV k="Buyer country" v={pv(d, "buyer.country")} /><KV k="Destination country" v={pv(d, "ship.country_destination")} />
      <KV k="Port of loading" v={pv(d, "ship.port_loading")} /><KV k="Port of discharge" v={pv(d, "ship.port_discharge")} />
      <KV k="IGST" v={pv(d, "comp.igst_mode")} /><KV k="LUT reference" v={pv(d, "comp.lut_ref")} />
      <KV k="Schemes claimed" v={pv(d, "comp.schemes")} />
      <H2>Items</H2>
      <Table cols={[{ head: "#", w: 5 }, { head: "HS code", w: 13 }, { head: "Description", w: 33 }, { head: "Qty", w: 10, align: "right" }, { head: "UQC", w: 7 }, { head: "Unit price", w: 14, align: "right" }, { head: "Amount", w: 18, align: "right" }]}
        rows={d.view.lineIndexes().map((i, n) => [String(n + 1), pv(d, `lines[${i}].hs_code`), pv(d, `lines[${i}].description`), pv(d, `lines[${i}].qty`), pv(d, `lines[${i}].uqc`), pv(d, `lines[${i}].unit_price`), pv(d, `lines[${i}].amount`)])} />
      <H2>Declarations to make</H2>
      {d.declarations.map((x, k) => <Note key={k}>{x.code ? `${x.code}: ` : ""}{x.text}{x.lineIndex !== undefined ? ` (item ${x.lineIndex + 1})` : ""}{x.verified ? "" : " [not yet verified: confirm with the CHA]"}</Note>)}
      <H2>Packages</H2><KV k="Packages" v={pv(d, "totals.packages")} /><KV k="Gross weight (kg)" v={pv(d, "totals.gross_kg")} /><KV k="Net weight (kg)" v={pv(d, "totals.net_kg")} />
    </Doc>
  );
}
export const CHA_SHEET: TemplateDef = { kind: "CHA_SHEET", fileName: (ref) => `CHA-sheet-${ref}.pdf`, mime: PDF, applies: () => true, required, factKeys, render: (d) => renderToBuffer(<Doc_ d={d} />) };
