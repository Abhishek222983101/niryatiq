import { renderToBuffer } from "@react-pdf/renderer";
import { Doc, H2, KV, Note, Table, footer } from "./kit";
import { lineKeys, present, pv, type PackData } from "../data";
import { PDF, type TemplateDef } from "./types";

export const factKeys = (d: PackData): string[] => [...present(d, ["exporter.name", "exporter.address", "consignee.name", "consignee.address", "ship.country_destination", "comp.origin_country", "ref.invoice_no", "ref.invoice_date", "totals.gross_kg", "totals.packages"]), ...lineKeys(d, ["description", "hs_code", "qty", "uqc"])];
export const required = (): string[] => ["exporter.name", "consignee.name", "comp.origin_country", "lines[0].description", "lines[0].hs_code"];

/** Data sheet for the certificate-of-origin application. The origin criterion is left for the exporter to select: we do not assert one. */
function Doc_({ d }: { d: PackData }) {
  return (
    <Doc title="Certificate of origin: application data" subtitle={`Invoice ${pv(d, "ref.invoice_no")} dated ${pv(d, "ref.invoice_date")}`} footer={footer(d, "CoO data sheet")}>
      <H2>Exporter</H2><KV k="Name" v={pv(d, "exporter.name")} /><KV k="Address" v={pv(d, "exporter.address")} />
      <H2>Consignee</H2><KV k="Name" v={pv(d, "consignee.name")} /><KV k="Address" v={pv(d, "consignee.address")} /><KV k="Destination" v={pv(d, "ship.country_destination")} />
      <H2>Goods</H2>
      <Table cols={[{ head: "Description", w: 55 }, { head: "HS code", w: 15 }, { head: "Qty", w: 15, align: "right" }, { head: "UQC", w: 15 }]} rows={d.view.lineIndexes().map((i) => [pv(d, `lines[${i}].description`), pv(d, `lines[${i}].hs_code`), pv(d, `lines[${i}].qty`), pv(d, `lines[${i}].uqc`)])} />
      <KV k="Country of origin" v={pv(d, "comp.origin_country")} /><KV k="Packages" v={pv(d, "totals.packages")} /><KV k="Gross weight (kg)" v={pv(d, "totals.gross_kg")} />
      <Note>Origin criterion: to be selected by the exporter on the certificate application (not asserted here).</Note>
    </Doc>
  );
}
export const COO_DATA: TemplateDef = { kind: "COO_DATA", fileName: (ref) => `CoO-data-${ref}.pdf`, mime: PDF, applies: () => true, required, factKeys, render: (d) => renderToBuffer(<Doc_ d={d} />) };
