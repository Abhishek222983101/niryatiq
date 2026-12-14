/* eslint-disable @typescript-eslint/no-explicit-any -- formatters receive heterogeneous fact values (string | number | boolean | string[]) */
/**
 * PDF templates. One function per document type, each with its own layout and font family so the Reader sees realistic variety.
 * Every printed fact goes through `d.p()/d.rec()` (see collect.ts), so the golden label is exactly what is drawn.
 * Only built-in PDF fonts are used (no network, no licences); "₹" is spelled "INR" because WinAnsi has no rupee sign.
 */
import React from "react";
import { createHash } from "node:crypto";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
type Style = NonNullable<React.ComponentProps<typeof View>["style"]> extends infer S ? (S extends readonly unknown[] ? never : S) : never;
import type { Doc } from "./collect";
import { EXPORTER, CHA, FORWARDER } from "./shipments";
import * as F from "./format";

const ink = "#111111", mute = "#555555", line = "#8a8a8a", band = "#ececec";
const st = StyleSheet.create({
  page: { padding: 28, fontSize: 8.5, color: ink, fontFamily: "Helvetica" },
  title: { fontSize: 15, fontFamily: "Helvetica-Bold", textAlign: "center", marginBottom: 8, letterSpacing: 1 },
  row: { flexDirection: "row" }, col: { flexDirection: "column" },
  box: { borderWidth: 0.7, borderColor: line, padding: 5, marginRight: 6, marginBottom: 6 },
  boxTitle: { fontSize: 6.5, color: mute, textTransform: "uppercase", marginBottom: 2 },
  bold: { fontFamily: "Helvetica-Bold" }, mute: { color: mute },
  th: { backgroundColor: band, fontFamily: "Helvetica-Bold", padding: 3, borderWidth: 0.5, borderColor: line, fontSize: 7.5 },
  td: { padding: 3, borderWidth: 0.5, borderColor: line },
  foot: { marginTop: 14, fontSize: 7.5, color: mute },
});

type Col = { w: string; align?: "left" | "right" | "center" };
const Cell = ({ w, align, head, children, s }: { w: string; align?: Col["align"]; head?: boolean; children?: React.ReactNode; s?: Style }) => (
  <View style={[head ? st.th : st.td, { width: w }, s ?? {}]}><Text style={{ textAlign: align ?? "left" }}>{children}</Text></View>
);
const Table = ({ cols, head, rows, bold }: { cols: Col[]; head: string[]; rows: string[][]; bold?: number[] }) => (
  <View style={{ marginTop: 4, marginBottom: 6 }}>
    <View style={st.row}>{head.map((h, i) => <Cell key={i} head w={cols[i].w} align={cols[i].align}>{h}</Cell>)}</View>
    {rows.map((r, ri) => <View key={ri} style={st.row}>{r.map((c, i) => <Cell key={i} w={cols[i].w} align={cols[i].align} s={bold?.includes(ri) ? { backgroundColor: "#f6f6f6" } : undefined}>{c}</Cell>)}</View>)}
  </View>
);
const Box = ({ title, w, children }: { title: string; w?: string; children: React.ReactNode }) => (
  <View style={[st.box, w ? { width: w } : { flexGrow: 1 }]}><Text style={st.boxTitle}>{title}</Text>{children}</View>
);
const T = ({ children, b, s }: { children?: React.ReactNode; b?: boolean; s?: Style }) => <Text style={[b ? st.bold : {}, s ?? {}]}>{children}</Text>;
const hsDot = (v: string): string => `${v.slice(0, 4)}.${v.slice(4, 6)}.${v.slice(6, 8)}`;
const kgs = (v: string): string => `${F.num(v, 3)} KGS`;
const payText = (v: string): string => v === "LC" ? "By irrevocable Letter of Credit at sight" : v === "TT_ADVANCE" ? "100% T/T in advance" : "T/T 30 days after B/L date";

/** react-pdf writes a random /ID; replace it with a hash of the content (same length) so identical input = identical bytes. */
export async function renderPdf(doc: React.ReactElement): Promise<Buffer> {
  const buf = Buffer.from(await renderToBuffer(doc as never));
  // pin the creation date (same length, so xref offsets stay valid), then derive /ID from the content
  const text = buf.toString("latin1").replace(/\(D:\d{14}Z\)/g, "(D:20261212000000Z)");
  const id = createHash("sha256").update(text.replace(/\/ID \[[^\]]*\]/, "")).digest("hex").slice(0, 32);
  return Buffer.from(text.replace(/\/ID \[<[0-9a-f]{32}> <[0-9a-f]{32}>\]/, `/ID [<${id}> <${id}>]`), "latin1");
}
const wrap = (title: string, author: string, children: React.ReactNode, font = "Helvetica") => (
  <Document title={title} author={author} creator="fixtures" producer="fixtures"><Page size="A4" style={[st.page, { fontFamily: font }]}>{children}</Page></Document>
);

// ---------------------------------------------------------------- commercial invoice
export function ci(d: Doc) {
  const ccy = d.get("totals.currency"), n = d.lineCount();
  const place = d.has("terms.incoterm_place") ? d.get("terms.incoterm_place") : "";
  const inco = d.p("terms.incoterm", (v) => `${v} ${place}`.trim());
  if (place) d.rec("terms.incoterm_place", place);
  const rows = Array.from({ length: n }, (_, i) => [
    String(i + 1), d.p(`lines[${i}].style_no`), d.p(`lines[${i}].description`), d.p(`lines[${i}].hs_code`, hsDot), d.p(`lines[${i}].qty`, (v) => F.num(v)),
    d.p(`lines[${i}].uqc`), d.p(`lines[${i}].unit_price`, (v) => F.price(v, 2)), d.p(`lines[${i}].amount`, (v) => F.money(v, ccy)),
  ]);
  const totalRow = ["", "", "TOTAL", "", d.p("totals.qty", (v) => F.num(v)), "", "", d.p("totals.amount", (v) => F.money(v, ccy))];
  return wrap("Commercial invoice", EXPORTER.name, <>
    <Text style={st.title}>COMMERCIAL INVOICE</Text>
    <View style={st.row}>
      <Box title="Exporter" w="55%"><T b>{d.p("exporter.name")}</T><T>{d.p("exporter.address")}</T><T>IEC: {d.p("exporter.iec")}   GSTIN: {d.p("exporter.gstin")}</T></Box>
      <Box title="Invoice details">
        <T>Invoice No.: <T b>{d.p("ref.invoice_no")}</T></T><T>Date: {d.p("ref.invoice_date", (v) => F.date(v, "dMonY"))}</T>
        <T>PO No.: {d.p("ref.po_no")} dated {d.p("ref.po_date", (v) => F.date(v, "dMonY"))}</T>
        {d.has("ref.lc_no") ? <T>L/C No.: {d.p("ref.lc_no")}</T> : null}
      </Box>
    </View>
    <View style={st.row}>
      <Box title="Consignee" w="55%"><T b>{d.p("consignee.name")}</T><T>{d.p("consignee.address")}</T></Box>
      <Box title="Buyer (if other than consignee)"><T b>{d.p("buyer.name")}</T><T>{d.p("buyer.address")}</T><T>Country: {d.p("buyer.country", F.countryName)}</T>{d.has("notify.name") ? <T>Notify: {d.p("notify.name")}</T> : null}</Box>
    </View>
    <View style={st.row}>
      <Box title="Shipment" w="55%">
        <T>Port of loading: {d.p("ship.port_loading", (v) => F.port(v, "city"))}</T><T>Port of discharge: {d.p("ship.port_discharge", (v) => F.port(v, "country"))}</T>
        <T>Country of origin: {d.p("comp.origin_country", F.countryName)}   Destination: {d.p("ship.country_destination", F.countryName)}</T>
      </Box>
      <Box title="Terms"><T>Delivery terms: {inco}</T><T>Payment: {d.p("terms.payment", payText)}</T><T>Currency: {d.p("totals.currency")}</T></Box>
    </View>
    <Table cols={[{ w: "5%" }, { w: "13%" }, { w: "31%" }, { w: "10%" }, { w: "9%", align: "right" }, { w: "6%" }, { w: "12%", align: "right" }, { w: "14%", align: "right" }]}
      head={["S.N", "Style", "Description of goods", "HS code", "Qty", "UQC", `Unit price (${ccy})`, `Amount (${ccy})`]} rows={[...rows, totalRow]} bold={[rows.length]} />
    <View style={st.row}>
      <Box title="Packing and weight" w="55%"><T>Packages: {d.p("totals.packages", (v) => `${v} cartons`)}</T><T>Gross weight: {d.p("totals.gross_kg", kgs)}</T></Box>
      <Box title="Declaration">
        {d.has("comp.igst_mode") ? <T>{d.p("comp.igst_mode", (v) => (v === "LUT" ? "Supply meant for export under LUT without payment of IGST" : "Supply meant for export on payment of IGST"))}</T> : <T s={{ color: mute }}>Goods of Indian origin.</T>}
        {d.has("comp.lut_ref") ? <T>LUT ARN: {d.p("comp.lut_ref")}</T> : null}
      </Box>
    </View>
    <Text style={st.foot}>We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.{"\n"}For {EXPORTER.name}                                                                  Authorised signatory</Text>
  </>);
}

// ---------------------------------------------------------------- shipping instructions
export function si(d: Doc) {
  const n = d.lineCount();
  const goods = Array.from({ length: n }, (_, i) => [d.p(`lines[${i}].description`), d.p(`lines[${i}].hs_code`, hsDot)]);
  return wrap("Shipping instructions", EXPORTER.name, <>
    <Text style={[st.title, { fontFamily: "Times-Bold" }]}>SHIPPING INSTRUCTIONS</Text>
    <Text style={{ textAlign: "center", marginBottom: 8, color: mute }}>To: {FORWARDER.name}, {FORWARDER.address}</Text>
    <View style={st.row}><Box title="1. Shipper" w="50%"><T b>{d.p("exporter.name")}</T><T>{d.get("exporter.address")}</T></Box>
      <Box title="2. Booking / invoice"><T>Booking No.: {d.p("ref.booking_no")}</T><T>Invoice No.: {d.p("ref.invoice_no")}</T></Box></View>
    <View style={st.row}><Box title="3. Consignee" w="50%"><T b>{d.p("consignee.name", (v: string) => v.toUpperCase().replace(/\bLTD\b/, "LIMITED"))}</T><T>{d.p("consignee.address")}</T></Box>
      <Box title="4. Notify party"><T b>{d.has("notify.name") ? d.p("notify.name") : d.get("consignee.name")}</T></Box></View>
    <View style={st.row}><Box title="5. Vessel / voyage" w="50%"><T>{d.p("ship.vessel")} / {d.p("ship.voyage")}</T><T>ETD: {d.p("ship.etd", (v) => F.date(v, "dMonY"))}</T></Box>
      <Box title="6. Ports"><T>Loading: {d.p("ship.port_loading", (v) => F.port(v, "city"))}</T><T>Discharge: {d.p("ship.port_discharge", (v) => F.port(v, "city"))}</T></Box></View>
    <View style={st.row}><Box title="7. Cargo" w="50%"><T>Mode: {d.p("ship.mode", () => "Sea freight")}   Load: {d.p("ship.load", (v) => (v === "FCL" ? "FCL (full container load)" : "LCL (less than container load)"))}</T></Box>
      <Box title="8. SI cut-off"><T b>{d.p("ship.si_cutoff", F.dateTime)}</T></Box></View>
    <Table cols={[{ w: "70%" }, { w: "30%" }]} head={["9. Description of goods", "HS code"]} rows={goods} />
    <View style={st.row}><Box title="10. Packages"><T>{d.p("totals.packages", (v) => `${v}`)} {d.p("totals.package_type", (v) => v)}</T></Box>
      <Box title="11. Gross weight"><T>{d.p("totals.gross_kg", kgs)}</T></Box><Box title="12. Measurement"><T>{d.p("totals.cbm", (v) => `${F.num(v, 3)} CBM`)}</T></Box></View>
    <Text style={st.foot}>Freight payable at destination. Please issue draft B/L for approval before sailing.</Text>
  </>, "Times-Roman");
}

// ---------------------------------------------------------------- GST tax invoice (export on payment of IGST or LUT)
export function gstinv(d: Doc) {
  const n = d.lineCount(), ccy = d.get("totals.currency");
  const rows = Array.from({ length: n }, (_, i) => [d.p(`lines[${i}].description`), d.p(`lines[${i}].hs_code`, (v) => `${v.slice(0, 4)} ${v.slice(4, 6)} ${v.slice(6)}`), d.p(`lines[${i}].qty`, (v) => F.num(v)), d.p(`lines[${i}].amount`, (v) => F.money(v, ccy))]);
  const usd = Number(d.get("totals.amount"));
  const inr = F.usdToInr(usd);
  const igst = d.get("comp.igst_mode") === "IGST_PAID";
  return wrap("Tax invoice", EXPORTER.name, <>
    <View style={{ backgroundColor: band, padding: 6, marginBottom: 6 }}><Text style={[st.bold, { fontSize: 12 }]}>{EXPORTER.name}</Text><Text>{EXPORTER.address}</Text><Text>GSTIN: {d.p("exporter.gstin")}   State: Tamil Nadu (33)</Text></View>
    <Text style={st.title}>TAX INVOICE</Text>
    <View style={st.row}><Box title="Invoice"><T>Invoice No.: <T b>{d.p("ref.gst_invoice_no")}</T></T><T>Date: {F.date(d.get("ref.invoice_date"), "dmy")}</T><T>Place of supply: Outside India (export)</T></Box>
      <Box title="Bill to"><T b>{d.get("buyer.name")}</T><T>{d.get("buyer.address")}</T></Box></View>
    <Table cols={[{ w: "50%" }, { w: "18%" }, { w: "12%", align: "right" }, { w: "20%", align: "right" }]} head={["Description", "HSN", "Qty", `Value (${ccy})`]} rows={rows} />
    <View style={st.row}><Box title="Invoice value" w="48%"><T>Total value ({ccy}): <T b>{d.p("totals.amount", (v) => F.money(v, ccy))}</T></T><T>Equivalent INR at demo rate {F.DEMO_FX_INR_PER_USD}: {F.num(inr, 2, true)}</T></Box>
      <Box title="Tax">{igst ? <><T>Taxable value (INR): {F.num(inr, 2, true)}</T><T>IGST @ 5% (INR): {F.num(String(Number(inr) * 0.05), 2, true)}</T></> : <T>IGST: Nil (export under LUT)</T>}</Box></View>
    <Text style={{ marginTop: 6 }}>{d.p("comp.igst_mode", (v) => (v === "LUT" ? "Supply meant for export under LUT without payment of IGST" : "Supply meant for export on payment of IGST"))}</Text>
    {d.has("comp.lut_ref") ? <Text>LUT ARN: {d.p("comp.lut_ref")}</Text> : null}
    <Text style={st.foot}>This is a computer generated tax invoice.{"\n"}For {EXPORTER.name}                                                              Authorised signatory</Text>
  </>);
}

// ---------------------------------------------------------------- letter of credit (SWIFT MT700 text)
export function lc(d: Doc) {
  const ccy = d.get("totals.currency"), n = d.lineCount();
  const mt = (tag: string, text: string) => `:${tag}:${text}`;
  const mtl = (tag: string, ...lines: string[]) => [mt(tag, lines[0]), ...lines.slice(1).map((l) => `   ${l}`)];
  const L: string[] = [];
  L.push("SWIFT MESSAGE TYPE MT700  ISSUE OF A DOCUMENTARY CREDIT", "FROM: ALBION BANK PLC, LONDON      TO: KOVAI BANK, COIMBATORE", "");
  L.push(mt("27", "1/1"), mt("40A", "IRREVOCABLE"), mt("20", d.p("ref.lc_no")), mt("31C", F.mt700Date("2026-11-05")));
  L.push(mt("31D", `${F.mt700Date(d.get("ref.lc_expiry"))}LONDON`));
  d.rec("ref.lc_expiry", F.mt700Date(d.get("ref.lc_expiry")));
  L.push(mt("50", d.get("buyer.name").toUpperCase()));
  d.rec("buyer.name", d.get("buyer.name").toUpperCase()); d.rec("buyer.address", d.get("buyer.address").toUpperCase());
  L.push("   " + d.get("buyer.address").toUpperCase());
  L.push(mt("59", d.get("exporter.name").toUpperCase())); d.rec("exporter.name", d.get("exporter.name").toUpperCase()); L.push("   " + d.get("exporter.address").toUpperCase()); d.rec("exporter.address", d.get("exporter.address").toUpperCase());
  L.push(mt("32B", `${ccy}${d.get("totals.amount") ? (Number(d.get("totals.amount")) / 100).toFixed(2).replace(".", ",") : ""}`));
  d.rec("totals.amount", `${ccy}${(Number(d.get("totals.amount")) / 100).toFixed(2).replace(".", ",")}`); d.rec("totals.currency", ccy);
  L.push(mt("39A", `${d.get("ref.lc_tolerance_pct")}/${d.get("ref.lc_tolerance_pct")}`)); d.rec("ref.lc_tolerance_pct", String(d.get("ref.lc_tolerance_pct")));
  L.push(mt("41D", "ANY BANK BY NEGOTIATION"));
  L.push(mt("43P", d.get<boolean>("ref.lc_partial_allowed") ? "ALLOWED" : "NOT ALLOWED")); d.rec("ref.lc_partial_allowed", d.get<boolean>("ref.lc_partial_allowed") ? "ALLOWED" : "NOT ALLOWED");
  L.push(mt("43T", "NOT ALLOWED"));
  L.push(mt("44E", F.port(d.get("ship.port_loading"), "upper"))); d.rec("ship.port_loading", F.port(d.get("ship.port_loading"), "upper"));
  L.push(mt("44F", F.port(d.get("ship.port_discharge"), "upper"))); d.rec("ship.port_discharge", F.port(d.get("ship.port_discharge"), "upper"));
  L.push(mt("44C", F.mt700Date(d.get("ref.lc_latest_shipment")))); d.rec("ref.lc_latest_shipment", F.mt700Date(d.get("ref.lc_latest_shipment")));
  L.push(mt("45A", `GOODS AS PER PURCHASE ORDER ${d.get("ref.po_no")} (${d.get("terms.incoterm")} ${d.get("terms.incoterm_place").toUpperCase()}):`));
  d.rec("terms.incoterm", `${d.get("terms.incoterm")} ${d.get("terms.incoterm_place").toUpperCase()}`); d.rec("terms.incoterm_place", d.get("terms.incoterm_place").toUpperCase());
  for (let i = 0; i < n; i++) {
    L.push(`   ITEM ${i + 1}: ${d.p(`lines[${i}].description`, (v: string) => v.toUpperCase())}`);
    L.push(`   QUANTITY ${d.p(`lines[${i}].qty`, (v) => `${F.num(v)} ${d.get(`lines[${i}].uqc`)}`)}  AT ${d.p(`lines[${i}].unit_price`, (v) => `${ccy} ${F.price(v, 2)}`)} PER PIECE`);
  }
  L.push(...mtl("46A", "1. SIGNED COMMERCIAL INVOICE IN 3 ORIGINALS", "2. PACKING LIST IN 3 COPIES", "3. FULL SET CLEAN ON BOARD BILL OF LADING"));
  L.push(mt("47A", "ALL DOCUMENTS MUST SHOW THIS L/C NUMBER. THE INVOICE MUST SHOW THE PO NUMBER."));
  L.push(mt("48", "21 DAYS AFTER DATE OF SHIPMENT BUT WITHIN L/C VALIDITY"), mt("49", "WITHOUT"));
  d.rec("terms.payment", "DOCUMENTARY CREDIT AT SIGHT");
  L.push("PAYMENT TERMS: DOCUMENTARY CREDIT AT SIGHT");
  return wrap("MT700", "ALBION BANK PLC", <>
    <Text style={{ fontFamily: "Courier-Bold", fontSize: 10, marginBottom: 8 }}>ALBION BANK PLC - DOCUMENTARY CREDITS</Text>
    {L.map((l, i) => <Text key={i} style={{ fontFamily: "Courier", fontSize: 8.6, lineHeight: 1.35 }}>{l || " "}</Text>)}
  </>, "Courier");
}

// ---------------------------------------------------------------- booking confirmation (sea)
export function bkg(d: Doc) {
  return wrap("Booking confirmation", FORWARDER.name, <>
    <View style={{ borderBottomWidth: 1.5, borderColor: ink, paddingBottom: 4, marginBottom: 8 }}><Text style={[st.bold, { fontSize: 13 }]}>{FORWARDER.name}</Text><Text style={st.mute}>{FORWARDER.address}  |  Freight forwarders and NVOCC</Text></View>
    <Text style={st.title}>BOOKING CONFIRMATION</Text>
    <View style={st.row}><Box title="Booking no."><T b>{d.p("ref.booking_no")}</T></Box><Box title="Shipper"><T>{d.get("exporter.name")}</T></Box><Box title="Mode"><T>{d.p("ship.mode", () => "SEA (ocean freight)")}  {d.p("ship.load", (v) => (v === "FCL" ? "FCL 1 x 40ft HC" : "LCL consolidation"))}</T></Box></View>
    <Table cols={[{ w: "30%" }, { w: "70%" }]} head={["Item", "Detail"]} rows={[
      ["Vessel / voyage", `${d.p("ship.vessel")} / ${d.p("ship.voyage")}`],
      ["Port of loading", d.p("ship.port_loading", (v) => F.port(v, "official"))],
      ["Port of discharge", d.p("ship.port_discharge", (v) => F.port(v, "official"))],
      ["ETD", d.p("ship.etd", (v) => F.date(v, "dMonY"))],
      ["SI cut-off", d.p("ship.si_cutoff", F.dateTime)],
      ["Cargo", `${d.p("totals.packages", (v) => `${v}`)} ${d.p("totals.package_type")}, gross ${d.p("totals.gross_kg", kgs)}, ${d.p("totals.cbm", (v) => `${F.num(v, 3)} CBM`)}`],
    ]} />
    <Text style={st.foot}>{"Subject to carrier's terms. Late SI will be rolled to the next sailing at the shipper's cost."}</Text>
  </>);
}

// ---------------------------------------------------------------- air cargo booking (airway-bill booking)
export function awb(d: Doc) {
  return wrap("Air cargo booking", FORWARDER.name, <>
    <View style={{ borderBottomWidth: 1.5, borderColor: ink, paddingBottom: 4, marginBottom: 8 }}><Text style={[st.bold, { fontSize: 13 }]}>{FORWARDER.name} - Air Cargo Desk</Text></View>
    <Text style={st.title}>AIR CARGO BOOKING / AWB DETAILS</Text>
    <View style={st.row}><Box title="AWB / booking no."><T b>{d.p("ref.booking_no")}</T></Box><Box title="Mode"><T>{d.p("ship.mode", () => "AIR (air freight)")}</T></Box></View>
    <Table cols={[{ w: "30%" }, { w: "70%" }]} head={["Item", "Detail"]} rows={[
      ["Flight", d.p("ship.voyage")], ["Airport of departure", d.p("ship.port_loading", (v) => F.port(v, "official"))], ["Airport of destination", d.p("ship.port_discharge", (v) => F.port(v, "official"))],
      ["Departure date", d.p("ship.etd", (v) => F.date(v, "dMonY"))], ["Cargo acceptance cut-off", d.p("ship.si_cutoff", F.dateTime)],
      ["Pieces", `${d.p("totals.packages", (v) => `${v}`)} ${d.p("totals.package_type")}`], ["Gross weight", d.p("totals.gross_kg", kgs)], ["Volume", d.p("totals.cbm", (v) => `${F.num(v, 3)} CBM`)],
    ]} />
  </>);
}

// ---------------------------------------------------------------- purchase order (PDF)
export function poPdf(d: Doc) {
  const ccy = d.get("totals.currency"), n = d.lineCount();
  const place = d.get("terms.incoterm_place");
  const rows = Array.from({ length: n }, (_, i) => [d.p(`lines[${i}].style_no`), d.p(`lines[${i}].description`), d.p(`lines[${i}].qty`, (v) => F.num(v)), d.p(`lines[${i}].uqc`, (v) => v.toLowerCase()), d.p(`lines[${i}].unit_price`, (v) => `${ccy} ${F.price(v, 2)}`)]);
  const inco = d.p("terms.incoterm", (v) => `${v} ${place}`); d.rec("terms.incoterm_place", place);
  return wrap("Purchase order", d.get("buyer.name"), <>
    <View style={{ marginBottom: 8 }}><Text style={[st.bold, { fontSize: 13 }]}>{d.p("buyer.name")}</Text><Text>{d.p("buyer.address")}</Text><Text style={st.mute}>Country: {d.p("buyer.country", F.countryName)}</Text></View>
    <Text style={st.title}>PURCHASE ORDER</Text>
    <View style={st.row}><Box title="PO"><T>PO No.: <T b>{d.p("ref.po_no")}</T></T><T>Date: {d.p("ref.po_date", (v) => F.date(v, "dMonYY"))}</T></Box>
      <Box title="Supplier"><T b>{EXPORTER.name}</T><T>{EXPORTER.address}</T></Box></View>
    <Table cols={[{ w: "18%" }, { w: "44%" }, { w: "10%", align: "right" }, { w: "8%" }, { w: "20%", align: "right" }]} head={["Style", "Description", "Qty", "Unit", "Unit price"]} rows={rows} />
    <View style={st.row}><Box title="Terms"><T>Delivery: {inco}</T><T>Payment: {d.p("terms.payment", payText)}</T><T>Currency: {d.p("totals.currency")}</T></Box>
      <Box title="Shipment"><T>Port of loading: {d.p("ship.port_loading", (v) => F.port(v, "city"))}</T><T>Port of discharge: {d.p("ship.port_discharge", (v) => F.port(v, "city"))}</T></Box></View>
    <Text style={st.foot}>Goods must comply with the specification above. Please acknowledge this order.</Text>
  </>);
}

// ---------------------------------------------------------------- CHA checklist (draft shipping bill)
export function chk(d: Doc) {
  const n = d.lineCount(), ccy = d.get("totals.currency");
  const rows = Array.from({ length: n }, (_, i) => [String(i + 1), d.p(`lines[${i}].hs_code`), d.p(`lines[${i}].description`), d.p(`lines[${i}].qty`, (v) => F.num(v)), d.p(`lines[${i}].uqc`), d.p(`lines[${i}].unit_price`, (v) => F.price(v, 2)), d.p(`lines[${i}].amount`, (v) => F.money(v, ccy))]);
  return wrap("Checklist", CHA.name, <>
    <View style={{ backgroundColor: ink, padding: 6, marginBottom: 6 }}><Text style={{ color: "#fff", fontFamily: "Courier-Bold", fontSize: 11 }}>{CHA.name}  -  CUSTOMS HOUSE AGENT</Text></View>
    <Text style={[st.title, { fontFamily: "Courier-Bold" }]}>CHECKLIST: SHIPPING BILL (DRAFT) FOR EXPORTER APPROVAL</Text>
    <View style={st.row}><Box title="Exporter"><T b>{d.p("exporter.name")}</T><T>IEC: {d.p("exporter.iec")}</T><T>GSTIN: {d.p("exporter.gstin")}</T><T>AD code: {d.p("exporter.ad_code")}</T></Box>
      <Box title="Invoice"><T>Invoice No.: {d.p("ref.invoice_no")}</T><T>Date: {d.p("ref.invoice_date", (v) => F.date(v, "dmy"))}</T><T>Currency: {d.p("totals.currency")}</T></Box></View>
    {d.has("supplier.name") ? <View style={st.row}><Box title="Supplier (merchant exporter)"><T b>{d.p("supplier.name")}</T><T>GSTIN: {d.p("supplier.gstin")}</T></Box>
      <Box title="Port / destination"><T>Port of loading: {d.p("ship.port_loading", (v) => `${v} - ${F.port(v, "city")}`)}</T><T>Port of discharge: {d.p("ship.port_discharge", (v) => `${v} - ${F.port(v, "city")}`)}</T><T>Country of destination: {d.p("ship.country_destination", F.countryName)}</T></Box></View>
      : <View style={st.row}><Box title="Port / destination"><T>Port of loading: {d.p("ship.port_loading", (v) => `${v} - ${F.port(v, "city")}`)}</T><T>Port of discharge: {d.p("ship.port_discharge", (v) => `${v} - ${F.port(v, "city")}`)}</T><T>Country of destination: {d.p("ship.country_destination", F.countryName)}</T></Box></View>}
    <Table cols={[{ w: "5%" }, { w: "13%" }, { w: "35%" }, { w: "10%", align: "right" }, { w: "7%" }, { w: "13%", align: "right" }, { w: "17%", align: "right" }]} head={["Item", "RITC", "Description", "Qty", "UQC", "Unit price", "Amount"]} rows={rows} />
    <View style={st.row}><Box title="Totals"><T>Packages: {d.p("totals.packages", (v) => `${v}`)} {d.p("totals.package_type")}</T><T>Gross weight: {d.p("totals.gross_kg", kgs)}</T><T>Net weight: {d.p("totals.net_kg", kgs)}</T><T>Measurement: {d.p("totals.cbm", (v) => `${F.num(v, 3)} CBM`)}</T></Box>
      <Box title="Schemes claimed"><T b>{d.p("comp.schemes", (v: string[]) => v.map((x) => ({ DBK: "Drawback (DBK)", ROSCTL: "RoSCTL", RODTEP: "RoDTEP" } as Record<string, string>)[x] ?? x).join(", "))}</T></Box></View>
    <Text style={st.foot}>Please verify every field and confirm by reply. Any change after the Let Export Order needs an amendment.</Text>
  </>, "Courier");
}

// ---------------------------------------------------------------- supplier tax invoice (printed, then photographed)
export function supinv(d: Doc) {
  const n = d.lineCount();
  const rows = Array.from({ length: n }, (_, i) => [String(i + 1), d.p(`lines[${i}].description`), d.p(`lines[${i}].hs_code`, (v) => `${v.slice(0, 4)} ${v.slice(4, 6)} ${v.slice(6)}`), d.p(`lines[${i}].qty`, (v) => F.num(v))]);
  return wrap("Tax invoice", d.get("supplier.name"), <>
    <Text style={[st.bold, { fontSize: 14, textAlign: "center" }]}>{d.p("supplier.name")}</Text>
    <Text style={{ textAlign: "center" }}>{d.p("supplier.address")}</Text>
    <Text style={{ textAlign: "center", marginBottom: 6 }}>GSTIN: {d.p("supplier.gstin")}   State: {d.p("supplier.state")}</Text>
    <Text style={[st.title, { fontSize: 13 }]}>TAX INVOICE</Text>
    <View style={st.row}><Box title="Invoice"><T>Invoice No.: <T b>{d.p("ref.supplier_invoice_no")}</T></T><T>Date: {d.p("ref.supplier_invoice_date", (v) => F.date(v, "dmy"))}</T></Box>
      <Box title="Billed to"><T b>{EXPORTER.name}</T><T>GSTIN: {EXPORTER.gstin}</T></Box></View>
    <Table cols={[{ w: "7%" }, { w: "55%" }, { w: "20%" }, { w: "18%", align: "right" }]} head={["S.N", "Description", "HSN", "Qty (pcs)"]} rows={rows} />
    <Text>GST @ {d.p("ref.supplier_gst_rate", (v) => `${v}%`)} (CGST 2.5% + SGST 2.5%) charged on taxable value.</Text>
    <Text style={st.foot}>E. & O.E.    For {d.get("supplier.name")}</Text>
  </>);
}
