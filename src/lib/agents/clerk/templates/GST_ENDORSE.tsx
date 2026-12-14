import { renderToBuffer } from "@react-pdf/renderer";
import { Doc, H2, KV, Note, footer } from "./kit";
import { present, pv, type PackData } from "../data";
import { PDF, type TemplateDef } from "./types";

export const factKeys = (d: PackData): string[] => present(d, ["exporter.name", "exporter.gstin", "ref.invoice_no", "ref.invoice_date", "ref.gst_invoice_no", "comp.igst_mode", "comp.lut_ref", "totals.amount", "totals.currency"]);
export const required = (): string[] => ["exporter.gstin", "ref.invoice_no", "comp.igst_mode"];

/** Text block + checklist for the GST tax invoice. We do not generate the IRP e-invoice. */
function Doc_({ d }: { d: PackData }) {
  const lut = d.view.str("comp.igst_mode") === "LUT";
  return (
    <Doc title="GST invoice endorsement" subtitle={`Invoice ${pv(d, "ref.invoice_no")}`} footer={footer(d, "GST endorsement")}>
      <H2>Supplier</H2><KV k="Name" v={pv(d, "exporter.name")} /><KV k="GSTIN" v={pv(d, "exporter.gstin")} /><KV k="GST treatment" v={pv(d, "comp.igst_mode")} /><KV k="LUT reference" v={pv(d, "comp.lut_ref")} />
      <H2>Endorsement text for the GST tax invoice</H2>
      <Note>{lut ? `Supply meant for export under Letter of Undertaking${d.view.has("comp.lut_ref") ? ` ${pv(d, "comp.lut_ref")}` : ""}, without payment of integrated tax.` : "Supply meant for export on payment of integrated tax (IGST)."}</Note>
      <H2>Checklist before you file</H2>
      <Note>1. The GST invoice number must be exactly {pv(d, "ref.invoice_no")}, the same as the commercial invoice (the IGST refund fails with error SB005 when they differ).</Note>
      <Note>2. The invoice date is {pv(d, "ref.invoice_date")}.</Note>
      <Note>3. The invoice value matches the commercial invoice: {d.view.has("totals.amount") ? `${d.currency} ${pv(d, "totals.amount")}` : "to be confirmed"}.</Note>
      <Note>NiryatIQ does not generate the IRP e-invoice. Raise it in your GST software with the details above.</Note>
    </Doc>
  );
}
export const GST_ENDORSE: TemplateDef = { kind: "GST_ENDORSE", fileName: (ref) => `GST-endorsement-${ref}.pdf`, mime: PDF, applies: () => true, required, factKeys, render: (d) => renderToBuffer(<Doc_ d={d} />) };
