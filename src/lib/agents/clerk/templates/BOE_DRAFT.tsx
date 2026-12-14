import { renderToBuffer } from "@react-pdf/renderer";
import { Doc, H2, KV, Note, footer } from "./kit";
import { present, pv, type PackData } from "../data";
import { PDF, type TemplateDef } from "./types";

export const factKeys = (d: PackData): string[] => present(d, ["exporter.name", "buyer.name", "ref.lc_no", "ref.invoice_no", "ref.invoice_date", "totals.amount", "totals.currency"]);
export const required = (): string[] => ["exporter.name", "ref.lc_no", "totals.amount", "totals.currency"];

/** Bill of exchange draft, LC shipments only. Drawee bank and tenor come from the LC itself: we print the LC number and do not restate terms we have not read. */
function Doc_({ d }: { d: PackData }) {
  return (
    <Doc title="Bill of exchange (draft)" subtitle={`Drawn under LC ${pv(d, "ref.lc_no")}`} footer={footer(d, "Bill of exchange draft")}>
      <KV k="Drawer" v={pv(d, "exporter.name")} /><KV k="Drawn on" v={`The issuing bank of LC ${pv(d, "ref.lc_no")} (confirm the drawee name from the LC)`} />
      <KV k="Amount" v={`${d.currency} ${pv(d, "totals.amount")}`} /><KV k="Invoice" v={[pv(d, "ref.invoice_no"), pv(d, "ref.invoice_date")].filter(Boolean).join(" dated ")} /><KV k="Applicant" v={pv(d, "buyer.name")} />
      <H2>Wording</H2>
      <Note>Pay against this bill of exchange, in accordance with the terms of the credit, the sum of {d.currency} {pv(d, "totals.amount")} for value received in respect of invoice {pv(d, "ref.invoice_no")}.</Note>
      <Note>Tenor and drawee details to be completed exactly as the LC states. This is a draft for the exporter&apos;s bank to finalise.</Note>
    </Doc>
  );
}
export const BOE_DRAFT: TemplateDef = { kind: "BOE_DRAFT", fileName: (ref) => `BoE-draft-${ref}.pdf`, mime: PDF, applies: (v) => v.str("terms.payment") === "LC" && v.has("ref.lc_no"), required, factKeys, render: (d) => renderToBuffer(<Doc_ d={d} />) };
