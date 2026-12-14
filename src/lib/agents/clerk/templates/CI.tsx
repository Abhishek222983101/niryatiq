import { renderToBuffer } from "@react-pdf/renderer";
import { Doc, H2, KV, Note, Table, footer } from "./kit";
import { lineKeys, present, pv, type PackData } from "../data";
import { PDF, type TemplateDef } from "./types";

const HEAD = ["exporter.name", "exporter.address", "exporter.iec", "exporter.gstin", "buyer.name", "buyer.address", "consignee.name", "consignee.address", "notify.name", "ref.invoice_no", "ref.invoice_date", "ref.po_no", "ref.po_date", "ref.lc_no",
  "terms.incoterm", "terms.incoterm_place", "terms.payment", "ship.port_loading", "ship.port_discharge", "ship.vessel", "ship.voyage", "comp.origin_country"];
const LINE = ["style_no", "description", "hs_code", "qty", "uqc", "unit_price", "amount"];
const TOTALS = ["totals.qty", "totals.amount", "totals.currency"];

export const factKeys = (d: PackData): string[] => [...present(d, HEAD), ...lineKeys(d, LINE), ...present(d, TOTALS), ...present(d, ["comp.igst_mode", "comp.lut_ref"])];
export const required = (): string[] => ["exporter.name", "exporter.iec", "buyer.name", "ref.invoice_no", "ref.invoice_date", "terms.incoterm", "ship.port_loading", "ship.port_discharge", "totals.qty", "totals.amount", "totals.currency", "lines[0].description", "lines[0].hs_code", "lines[0].qty", "lines[0].unit_price", "lines[0].amount"];

export const CI: TemplateDef = {
  kind: "CI", fileName: (ref) => `CI-${ref}.pdf`, mime: PDF, applies: () => true, required, factKeys,
  render: (d) => renderToBuffer(<CIDoc d={d} />),
};

function CIDoc({ d }: { d: PackData }) {
  const lines = d.view.lineIndexes();
  const cur = d.currency;
  return (
    <Doc title="Commercial invoice" subtitle={`Invoice ${pv(d, "ref.invoice_no")} dated ${pv(d, "ref.invoice_date")}`} footer={footer(d, "Commercial invoice")}>
      <H2>Exporter</H2>
      <KV k="Name" v={pv(d, "exporter.name")} /><KV k="Address" v={pv(d, "exporter.address")} /><KV k="IEC" v={pv(d, "exporter.iec")} /><KV k="GSTIN" v={pv(d, "exporter.gstin")} />
      <H2>Buyer and consignee</H2>
      <KV k="Buyer" v={pv(d, "buyer.name")} /><KV k="Buyer address" v={pv(d, "buyer.address")} />
      <KV k="Consignee" v={pv(d, "consignee.name")} /><KV k="Consignee address" v={pv(d, "consignee.address")} /><KV k="Notify party" v={pv(d, "notify.name")} />
      <H2>References and terms</H2>
      <KV k="Invoice no." v={pv(d, "ref.invoice_no")} /><KV k="Invoice date" v={pv(d, "ref.invoice_date")} />
      <KV k="Buyer's PO" v={[pv(d, "ref.po_no"), pv(d, "ref.po_date")].filter(Boolean).join(" dated ")} /><KV k="LC no." v={pv(d, "ref.lc_no")} />
      <KV k="Incoterm" v={[pv(d, "terms.incoterm"), pv(d, "terms.incoterm_place")].filter(Boolean).join(" ")} /><KV k="Payment" v={pv(d, "terms.payment")} /><KV k="GST treatment" v={pv(d, "comp.igst_mode")} />
      <KV k="Port of loading" v={pv(d, "ship.port_loading")} /><KV k="Port of discharge" v={pv(d, "ship.port_discharge")} />
      <KV k="Vessel / voyage" v={[pv(d, "ship.vessel"), pv(d, "ship.voyage")].filter(Boolean).join(" / ")} /><KV k="Country of origin" v={pv(d, "comp.origin_country")} />
      <H2>Goods</H2>
      <Table cols={[{ head: "Style", w: 14 }, { head: "Description", w: 32 }, { head: "HS code", w: 12 }, { head: "Qty", w: 10, align: "right" }, { head: "UQC", w: 7 }, { head: `Unit price ${cur}`, w: 12, align: "right" }, { head: `Amount ${cur}`, w: 13, align: "right" }]}
        rows={lines.map((i) => [pv(d, `lines[${i}].style_no`), pv(d, `lines[${i}].description`), pv(d, `lines[${i}].hs_code`), pv(d, `lines[${i}].qty`), pv(d, `lines[${i}].uqc`), pv(d, `lines[${i}].unit_price`), pv(d, `lines[${i}].amount`)])} />
      <KV k="Total quantity" v={pv(d, "totals.qty")} /><KV k="Total amount" v={d.view.has("totals.amount") ? `${cur} ${pv(d, "totals.amount")}` : ""} />
      {d.view.str("comp.igst_mode") === "LUT" ? <Note>Supply of goods for export under Letter of Undertaking{d.view.has("comp.lut_ref") ? ` ${pv(d, "comp.lut_ref")}` : ""}, without payment of integrated tax.</Note> : null}
      {d.view.str("comp.igst_mode") === "IGST_PAID" ? <Note>Supply of goods for export on payment of integrated tax (IGST). Refund is claimed against the shipping bill.</Note> : null}
      <Note>We declare that the particulars above are true and correct.</Note>
    </Doc>
  );
}
