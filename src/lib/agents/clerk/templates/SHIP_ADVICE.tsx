import { renderToBuffer } from "@react-pdf/renderer";
import { Doc, H2, KV, Note, footer } from "./kit";
import { present, pv, type PackData } from "../data";
import { PDF, type TemplateDef } from "./types";

export const factKeys = (d: PackData): string[] => present(d, ["exporter.name", "buyer.name", "ref.po_no", "ref.invoice_no", "ship.vessel", "ship.voyage", "ship.etd", "ship.port_loading", "ship.port_discharge", "totals.packages", "totals.gross_kg", "totals.qty", "ref.booking_no"]);
export const required = (): string[] => ["exporter.name", "buyer.name", "ship.etd", "ship.port_loading", "ship.port_discharge"];

/** The email body to the buyer once the vessel is confirmed. The bill of lading number is not known yet, so it is marked "to follow". */
function Doc_({ d }: { d: PackData }) {
  return (
    <Doc title="Shipping advice" subtitle={`To ${pv(d, "buyer.name")}`} footer={footer(d, "Shipping advice")}>
      <Note>Dear {pv(d, "buyer.name")}, we are pleased to advise that your order {pv(d, "ref.po_no")} has been booked.</Note>
      <H2>Shipment</H2>
      <KV k="Our invoice" v={pv(d, "ref.invoice_no")} /><KV k="Vessel / voyage" v={[pv(d, "ship.vessel"), pv(d, "ship.voyage")].filter(Boolean).join(" / ")} /><KV k="Expected sailing (ETD)" v={pv(d, "ship.etd")} />
      <KV k="Port of loading" v={pv(d, "ship.port_loading")} /><KV k="Port of discharge" v={pv(d, "ship.port_discharge")} /><KV k="Booking no." v={pv(d, "ref.booking_no")} />
      <KV k="Bill of lading no." v="To follow" />
      <H2>Cargo</H2><KV k="Quantity" v={pv(d, "totals.qty")} /><KV k="Packages" v={pv(d, "totals.packages")} /><KV k="Gross weight (kg)" v={pv(d, "totals.gross_kg")} />
      <Note>Original documents will follow as per the terms of the order. Regards, {pv(d, "exporter.name")}.</Note>
    </Doc>
  );
}
export const SHIP_ADVICE: TemplateDef = { kind: "SHIP_ADVICE", fileName: (ref) => `Shipping-advice-${ref}.pdf`, mime: PDF, applies: () => true, required, factKeys, render: (d) => renderToBuffer(<Doc_ d={d} />) };
