/* eslint-disable @typescript-eslint/no-explicit-any -- formatters receive heterogeneous fact values (string | number | boolean | string[]) */
/** Hand-built RFC 822 messages with a fixed boundary, Message-ID and Date: identical input gives identical bytes. */
import type { Doc } from "./collect";
import * as F from "./format";

export type EmlAttachment = { fileName: string; mime: string; data: Buffer; inline?: boolean };
export type EmlOpts = { from: string; to: string; subject: string; date: string; messageId: string; text: string; attachment?: EmlAttachment; attachments?: EmlAttachment[]; headers?: Record<string, string> };

const b64 = (b: Buffer): string => b.toString("base64").replace(/(.{76})/g, "$1\r\n");
const encWord = (s: string): string => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, "utf8").toString("base64")}?=`);

export function buildEml(o: EmlOpts): Buffer {
  const BOUNDARY = "----=_NiryatIQ_fixture_boundary_0001";
  const head = [`From: ${o.from}`, `To: ${o.to}`, `Subject: ${encWord(o.subject)}`, `Date: ${o.date}`, `Message-ID: ${o.messageId}`, "MIME-Version: 1.0", ...Object.entries(o.headers ?? {}).map(([k, v]) => `${k}: ${v}`)];
  const text = o.text.replace(/\r?\n/g, "\r\n");
  const atts = [...(o.attachment ? [o.attachment] : []), ...(o.attachments ?? [])];
  if (!atts.length) return Buffer.from([...head, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: 8bit", "", text, ""].join("\r\n"), "utf8");
  const parts = atts.flatMap((a, i) => [`--${BOUNDARY}`, `Content-Type: ${a.mime}; name="${a.fileName}"`, "Content-Transfer-Encoding: base64", `Content-Disposition: ${a.inline ? "inline" : "attachment"}; filename="${a.fileName}"`, ...(a.inline ? [`Content-ID: <img${i}@fixture>`] : []), "", b64(a.data), ""]);
  return Buffer.from([...head, `Content-Type: multipart/mixed; boundary="${BOUNDARY}"`, "", `--${BOUNDARY}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: 8bit", "", text, "", ...parts, `--${BOUNDARY}--`, ""].join("\r\n"), "utf8");
}

const payWords = (v: string): string => (v === "LC" ? "Letter of credit" : v === "TT_ADVANCE" ? "T/T in advance" : "T/T 30 days after B/L date");

/** Order e-mail from the buyer: the PO lives in the body (E1.4). `attach` is a PO PDF for shipments that send one. */
export function poEmail(d: Doc, opts: { attach?: Buffer; messageId: string; to: string }): { bytes: Buffer } {
  const ccy = d.get("totals.currency"), n = d.lineCount();
  const place = d.get("terms.incoterm_place");
  const items: string[] = [];
  for (let i = 0; i < (opts.attach ? 0 : n); i++) { // an attached PO is printed in the PDF, not in the body: record nothing here
    items.push(`Item ${i + 1}: ${d.p(`lines[${i}].style_no`)} - ${d.p(`lines[${i}].description`)} - ${d.p(`lines[${i}].qty`, (v) => F.num(v))} ${d.p(`lines[${i}].uqc`, (v) => v.toLowerCase())} @ ${d.p(`lines[${i}].unit_price`, (v) => `${ccy} ${F.price(v, 2)}`)}`);
  }
  const buyer = d.get("buyer.name");
  const body = opts.attach
    ? [`Hi Ramesh,`, ``, `Please find our purchase order ${d.p("ref.po_no")} dated ${d.p("ref.po_date", (v) => F.date(v, "dMonY"))} attached.`, ``, `Kindly confirm receipt and the shipment date.`, ``, `Regards,`, `Purchasing, ${buyer}`, ``]
    : [
      `Hi Ramesh,`, ``, `Please find below our purchase order for the next shipment.`, ``,
      `PO No.: ${d.p("ref.po_no")}`, `PO date: ${d.p("ref.po_date", (v) => F.date(v, "dMonYY"))}`, `Buyer: ${d.p("buyer.name")}, ${d.p("buyer.address")}`, `Country: ${d.p("buyer.country", F.countryName)}`, ``,
      ...items, ``,
      `Delivery terms: ${d.p("terms.incoterm", (v) => `${v} ${place}`)}`, `Payment: ${d.p("terms.payment", payWords)}${d.has("ref.lc_no") ? " (L/C to be opened by Albion Bank plc)" : ""}`,
      `Port of loading: ${d.p("ship.port_loading", (v) => F.port(v, "city"))}`, `Port of discharge: ${d.p("ship.port_discharge", (v) => F.port(v, "city"))}`, `Currency: ${d.p("totals.currency")}`, ``,
      `Please confirm the order and the shipment date.`, ``, `Regards,`, `Anita Clarke`, `Procurement, ${buyer}`, ``, `Sent from my iPhone`,
    ];
  if (!opts.attach) d.rec("terms.incoterm_place", place);
  const text = body.join("\n");
  const bytes = buildEml({
    from: `"${buyer}" <procurement@${buyer.toLowerCase().replace(/[^a-z]+/g, "-")}.example>`, to: opts.to, subject: `Purchase order ${d.get("ref.po_no")}`, date: `${new Date(`${d.get("ref.po_date")}T10:12:00Z`).toUTCString().replace("GMT", "+0000")}`,
    messageId: opts.messageId, text, ...(opts.attach ? { attachment: { fileName: `${d.get("ref.po_no")}.pdf`, mime: "application/pdf", data: opts.attach } } : {}),
  });
  return { bytes };
}
