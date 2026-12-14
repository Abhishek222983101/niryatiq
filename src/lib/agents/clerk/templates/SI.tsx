import { renderToBuffer } from "@react-pdf/renderer";
import { Doc, H2, KV, Note, Table, footer } from "./kit";
import { lineKeys, present, pv, type PackData } from "../data";
import { PDF, type TemplateDef } from "./types";

const KEYS = ["exporter.name", "exporter.address", "consignee.name", "consignee.address", "notify.name", "ship.port_loading", "ship.port_discharge", "ship.vessel", "ship.voyage", "ship.si_cutoff", "ref.booking_no", "ship.load", "ship.container_no",
  "totals.packages", "totals.package_type", "totals.gross_kg", "totals.net_kg", "totals.cbm", "terms.incoterm", "terms.incoterm_place", "ref.invoice_no", "ref.lc_no"];
export const factKeys = (d: PackData): string[] => [...present(d, KEYS), ...lineKeys(d, ["description", "hs_code"])];
export const required = (): string[] => ["exporter.name", "consignee.name", "ship.port_loading", "ship.port_discharge", "totals.packages", "totals.gross_kg", "lines[0].description"];

function SIDoc({ d }: { d: PackData }) {
  return (
    <Doc title="Shipping instructions" subtitle={`To the forwarder · booking ${pv(d, "ref.booking_no") || "to be advised"}`} footer={footer(d, "Shipping instructions")}>
      <H2>Shipper</H2><KV k="Name" v={pv(d, "exporter.name")} /><KV k="Address" v={pv(d, "exporter.address")} />
      <H2>Consignee and notify</H2><KV k="Consignee" v={pv(d, "consignee.name")} /><KV k="Address" v={pv(d, "consignee.address")} /><KV k="Notify party" v={pv(d, "notify.name")} />
      <H2>Voyage</H2>
      <KV k="Booking no." v={pv(d, "ref.booking_no")} /><KV k="Port of loading" v={pv(d, "ship.port_loading")} /><KV k="Port of discharge" v={pv(d, "ship.port_discharge")} />
      <KV k="Vessel / voyage" v={[pv(d, "ship.vessel"), pv(d, "ship.voyage")].filter(Boolean).join(" / ")} /><KV k="Load type" v={pv(d, "ship.load")} /><KV k="SI cut-off" v={pv(d, "ship.si_cutoff")} />
      <KV k="Freight / terms" v={[pv(d, "terms.incoterm"), pv(d, "terms.incoterm_place")].filter(Boolean).join(" ")} />
      <H2>Cargo</H2>
      <Table cols={[{ head: "Description of goods", w: 75 }, { head: "HS code", w: 25 }]} rows={d.view.lineIndexes().map((i) => [pv(d, `lines[${i}].description`), pv(d, `lines[${i}].hs_code`)])} />
      <KV k="Packages" v={[pv(d, "totals.packages"), pv(d, "totals.package_type")].filter(Boolean).join(" ")} /><KV k="Gross weight (kg)" v={pv(d, "totals.gross_kg")} /><KV k="Net weight (kg)" v={pv(d, "totals.net_kg")} /><KV k="Volume (cbm)" v={pv(d, "totals.cbm")} />
      <KV k="Invoice no." v={pv(d, "ref.invoice_no")} /><KV k="LC no." v={pv(d, "ref.lc_no")} />
      <Note>Please issue the bill of lading as per these instructions and send the draft for approval before release.</Note>
    </Doc>
  );
}
export const SI: TemplateDef = { kind: "SI", fileName: (ref) => `SI-${ref}.pdf`, mime: PDF, applies: () => true, required, factKeys, render: (d) => renderToBuffer(<SIDoc d={d} />) };
