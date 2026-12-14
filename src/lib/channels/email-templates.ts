/** The four outgoing mails (SPEC §9.5). Pure functions: facts in, subject / text / escaped HTML out. Nothing here is typed by hand per shipment. */

export type Rendered = { subject: string; text: string; html: string };

export const esc = (s: unknown): string => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const wrap = (title: string, body: string): string => `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111;max-width:640px"><p style="font-size:16px;font-weight:bold;margin:0 0 12px">${esc(title)}</p>${body}<p style="color:#666;font-size:12px;margin-top:20px">Sent by NiryatIQ on behalf of the exporter. Every value comes from the verified shipment record.</p></div>`;

export type Correction = { field: string; chaValue: string; correctValue: string; evidence?: string };

/** `cha-corrections`: the table the CHA needs to fix the checklist. */
export function chaCorrections(i: { shipmentRef: string; invoiceNo?: string | null; chaName?: string | null; exporterName?: string | null; rows: Correction[]; appUrl?: string }): Rendered {
  const subject = `${i.shipmentRef}${i.invoiceNo ? ` (invoice ${i.invoiceNo})` : ""}: ${i.rows.length} correction${i.rows.length === 1 ? "" : "s"} to the shipping bill checklist`;
  const text = [
    `Dear ${i.chaName ?? "team"},`, "",
    `Please correct the draft checklist for ${i.shipmentRef}${i.invoiceNo ? `, invoice ${i.invoiceNo}` : ""}. The values below come from ${i.exporterName ?? "the exporter"}'s verified record.`, "",
    ...i.rows.map((r, n) => `${n + 1}. ${r.field}: checklist says "${r.chaValue}", should be "${r.correctValue}"${r.evidence ? ` (source: ${r.evidence})` : ""}`), "",
    "Please send the corrected checklist back to this address.", ...(i.appUrl ? ["", `Shipment: ${i.appUrl}`] : []),
  ].join("\n");
  const th = 'style="text-align:left;border-bottom:1px solid #111;padding:6px 8px"', td = 'style="border-bottom:1px solid #ddd;padding:6px 8px;vertical-align:top"';
  const table = `<table style="border-collapse:collapse;width:100%"><tr><th ${th}>Field</th><th ${th}>Checklist says</th><th ${th}>Should be</th><th ${th}>Source</th></tr>${i.rows.map((r) => `<tr><td ${td}>${esc(r.field)}</td><td ${td}>${esc(r.chaValue)}</td><td ${td}><b>${esc(r.correctValue)}</b></td><td ${td}>${esc(r.evidence ?? "")}</td></tr>`).join("")}</table>`;
  const html = wrap(subject, `<p>Dear ${esc(i.chaName ?? "team")},</p><p>Please correct the draft checklist. The values come from ${esc(i.exporterName ?? "the exporter")}'s verified record.</p>${table}<p>Please send the corrected checklist back to this address.</p>${i.appUrl ? `<p><a href="${esc(i.appUrl)}">Open the shipment</a></p>` : ""}`);
  return { subject, text, html };
}

/** `owner-escalation`: step 2 of the ladder (the owner has not looked at the app and a deadline is close). */
export function ownerEscalation(i: { shipmentRef: string; summary: string; deadlineLabel?: string; hoursLeft?: number | null; appUrl?: string }): Rendered {
  const when = i.deadlineLabel && i.hoursLeft != null ? ` ${i.deadlineLabel} in ${i.hoursLeft < 1 ? "under 1" : Math.round(i.hoursLeft)} h.` : "";
  const subject = `Action needed on ${i.shipmentRef}${i.deadlineLabel ? `: ${i.deadlineLabel}` : ""}`;
  const text = [`${i.summary}${when}`, "", "Nothing is sent until you approve it. Open the shipment and press Approve, or wait for the phone call.", ...(i.appUrl ? ["", i.appUrl] : [])].join("\n");
  return { subject, text, html: wrap(subject, `<p>${esc(i.summary)}${esc(when)}</p><p>Nothing is sent until you approve it.</p>${i.appUrl ? `<p><a href="${esc(i.appUrl)}">Open the shipment</a></p>` : ""}`) };
}

/** `ship-advice`: to the buyer once the vessel is confirmed. */
export function shipAdvice(i: { shipmentRef: string; buyerName?: string | null; exporterName?: string | null; poNo?: string | null; invoiceNo?: string | null; vessel?: string | null; voyage?: string | null; etd?: string | null; portLoading?: string | null; portDischarge?: string | null; packages?: string | null; grossKg?: string | null }): Rendered {
  const rows: Array<[string, string | null | undefined]> = [["Our invoice", i.invoiceNo], ["Vessel / voyage", [i.vessel, i.voyage].filter(Boolean).join(" / ") || null], ["Expected sailing (ETD)", i.etd], ["Port of loading", i.portLoading], ["Port of discharge", i.portDischarge], ["Packages", i.packages], ["Gross weight (kg)", i.grossKg], ["Bill of lading no.", "To follow"]];
  const shown = rows.filter(([, v]) => v);
  const subject = `Shipping advice${i.poNo ? ` for your order ${i.poNo}` : ""} (${i.shipmentRef})`;
  const text = [`Dear ${i.buyerName ?? "customer"},`, "", `Your order${i.poNo ? ` ${i.poNo}` : ""} has been booked.`, "", ...shown.map(([k, v]) => `${k}: ${v}`), "", `Regards, ${i.exporterName ?? ""}`].join("\n");
  const html = wrap(subject, `<p>Dear ${esc(i.buyerName ?? "customer")},</p><p>Your order${i.poNo ? ` ${esc(i.poNo)}` : ""} has been booked.</p><table>${shown.map(([k, v]) => `<tr><td style="color:#555;padding:2px 12px 2px 0">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table><p>Regards, ${esc(i.exporterName ?? "")}</p>`);
  return { subject, text, html };
}

/** `handoff`: the exchange package link for the CHA. */
export function handoff(i: { shipmentRef: string; version: number; summary: string; link: string; chaName?: string | null }): Rendered {
  const subject = `${i.shipmentRef}: exchange package v${i.version}`;
  const text = [`Dear ${i.chaName ?? "team"},`, "", i.summary, "", `Download: ${i.link}`, "", "Every value in the package comes from the verified record, with its source in evidence.json."].join("\n");
  return { subject, text, html: wrap(subject, `<p>Dear ${esc(i.chaName ?? "team")},</p><p>${esc(i.summary)}</p><p><a href="${esc(i.link)}">Download the exchange package</a></p><p>Every value comes from the verified record, with its source in evidence.json.</p>`) };
}
