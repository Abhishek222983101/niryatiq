/**
 * Deterministic extractors (SPEC §5.5): run BEFORE the model, fill what structure and labels make certain, and win on conflict.
 *   - packing lists: rows by the header map, totals row as typed (so a mistyped total is seen exactly as typed)
 *   - letters of credit: SWIFT MT700 tags (:20: :31D: :32B: :39A: :43P: :44C: :44E: :44F: :45A: :50: :59:)
 *   - labelled identifiers: IEC, GSTIN, AD code, invoice / PO / L/C / booking numbers, LUT ARN
 * Claims cite token ids (or spreadsheet cell ids) exactly like the model's claims, so grounding treats both the same way.
 */
import type { DocType } from "@/lib/core/types";
import type { Claim, LlmExtraction } from "./llm-extract";
import type { DocText, Token } from "./types";

type Det = Pick<LlmExtraction, "fields" | "lines">;
const claim = (raw: string, tokens: string[]): Claim => ({ raw, tokens });

// ---------------------------------------------------------------- text lines with character spans
type Span = { start: number; end: number; token: Token };
type TextLine = { page: number; line: number; text: string; spans: Span[] };
function textLines(tokens: Token[]): TextLine[] {
  const out: TextLine[] = [];
  for (const t of tokens) {
    let l = out[out.length - 1];
    if (!l || l.page !== t.page || l.line !== t.line) { l = { page: t.page, line: t.line, text: "", spans: [] }; out.push(l); }
    if (l.text) l.text += " ";
    l.spans.push({ start: l.text.length, end: l.text.length + t.text.length, token: t });
    l.text += t.text;
  }
  return out;
}
const idsIn = (l: TextLine, start: number, end: number): string[] => l.spans.filter((s) => s.start < end && s.end > start).map((s) => s.token.id);

// ---------------------------------------------------------------- MT700
const MT_TAG = /^:(\d{2}[A-Z]?):(.*)$/;
function mt700(text: DocText): Det {
  const lines = textLines(text.tokens);
  type Tag = { tag: string; rows: TextLine[]; firstOffset: number };
  const tags: Tag[] = [];
  for (const l of lines) {
    const m = MT_TAG.exec(l.text);
    if (m) tags.push({ tag: m[1], rows: [l], firstOffset: l.text.length - m[2].length });
    else if (tags.length && !/^PAYMENT TERMS:|^ALBION|^SWIFT|^FROM:/i.test(l.text)) tags[tags.length - 1].rows.push(l);
    else if (/^PAYMENT TERMS:/i.test(l.text)) tags.push({ tag: "PAY", rows: [l], firstOffset: "PAYMENT TERMS:".length + 1 });
  }
  const fields: Record<string, Claim> = {};
  const set = (k: string, raw: string | undefined, ids: string[]) => { if (raw && ids.length && !fields[k]) fields[k] = claim(raw.trim(), ids); };
  const valueOf = (t: Tag) => t.rows[0].text.slice(t.firstOffset);
  const idsOfFirst = (t: Tag, a = 0, b?: number) => idsIn(t.rows[0], t.firstOffset + a, b === undefined ? t.rows[0].text.length : t.firstOffset + b);
  const lines_: Array<Record<string, Claim>> = [];
  for (const t of tags) {
    const v = valueOf(t);
    switch (t.tag) {
      case "20": set("ref.lc_no", v, idsOfFirst(t)); break;
      case "31D": { const m = /^(\d{6})/.exec(v); if (m) set("ref.lc_expiry", m[1], idsOfFirst(t, 0, 6)); break; }
      case "44C": { const m = /^(\d{6})/.exec(v); if (m) set("ref.lc_latest_shipment", m[1], idsOfFirst(t, 0, 6)); break; }
      case "43P": set("ref.lc_partial_allowed", v, idsOfFirst(t)); break;
      case "39A": { const m = /^(\d+(?:\.\d+)?)/.exec(v); if (m) set("ref.lc_tolerance_pct", m[1], idsOfFirst(t, 0, m[1].length)); break; }
      case "32B": { const m = /^([A-Z]{3})([\d.,]+)/.exec(v); if (m) { set("totals.amount", `${m[1]}${m[2]}`, idsOfFirst(t)); set("totals.currency", m[1], idsOfFirst(t, 0, 3)); } break; }
      case "44E": set("ship.port_loading", v, idsOfFirst(t)); break;
      case "44F": set("ship.port_discharge", v, idsOfFirst(t)); break;
      case "50": { set("buyer.name", v, idsOfFirst(t)); const rest = t.rows.slice(1); if (rest.length) set("buyer.address", rest.map((r) => r.text).join(", "), rest.flatMap((r) => r.spans.map((s) => s.token.id))); break; }
      case "59": { set("exporter.name", v, idsOfFirst(t)); const rest = t.rows.slice(1); if (rest.length) set("exporter.address", rest.map((r) => r.text).join(", "), rest.flatMap((r) => r.spans.map((s) => s.token.id))); break; }
      case "PAY": set("terms.payment", v, idsOfFirst(t)); break;
      case "45A": {
        const head = /\(([A-Z]{3})\s+([^)]+)\)/.exec(t.rows[0].text);
        if (head) { const s = head.index + 1; set("terms.incoterm", `${head[1]} ${head[2]}`, idsIn(t.rows[0], s, s + head[1].length + 1 + head[2].length)); set("terms.incoterm_place", head[2], idsIn(t.rows[0], s + head[1].length + 1, s + head[1].length + 1 + head[2].length)); }
        let cur: Record<string, Claim> | null = null;
        for (const row of t.rows.slice(1)) {
          const item = /^ITEM \d+:\s*(.+)$/.exec(row.text);
          if (item) { cur = {}; lines_.push(cur); cur.description = claim(item[1], idsIn(row, row.text.length - item[1].length, row.text.length)); continue; }
          const q = /^QUANTITY\s+([\d,.]+)\s+([A-Za-z]+)\s+AT\s+([A-Z]{3}\s*[\d.,]+)/.exec(row.text);
          if (q && cur) {
            const a = row.text.indexOf(q[1]), u = row.text.indexOf(q[2], a), p = row.text.indexOf(q[3]);
            cur.qty = claim(`${q[1]} ${q[2]}`, idsIn(row, a, u + q[2].length)); cur.uqc = claim(q[2], idsIn(row, u, u + q[2].length)); cur.unit_price = claim(q[3], idsIn(row, p, p + q[3].length));
          }
        }
        break;
      }
    }
  }
  return { fields, lines: lines_.map((l) => Object.fromEntries(Object.entries(l).filter(([k]) => k !== "uqc"))) };
}

// ---------------------------------------------------------------- packing list (spreadsheet)
type PackingList = { header: { row: number; roles: Record<string, string> }; rows: Array<{ row: number; cells: Record<string, string> }>; totals: { row: number; cells: Record<string, string> } | null; cartonRows: Array<{ row: number; text: string; cartons: number }>; packages: number | null };
const LABELS: Array<[RegExp, string]> = [
  [/^invoice no\.?:?$/i, "ref.invoice_no"], [/^invoice date:?$/i, "ref.invoice_date"], [/^exporter:?$/i, "exporter.name"], [/^(consignee|buyer):?$/i, "buyer.name"],
  [/^total packages:?$/i, "totals.packages"], [/^package type:?$/i, "totals.package_type"], [/^pcs per carton:?$/i, "totals.pcs_per_package"], [/^measurement.*|^cbm.*|^volume.*/i, "totals.cbm"],
];
function packingList(text: DocText): Det {
  const pl = text.derived.packingList as PackingList | null;
  const fields: Record<string, Claim> = {}, lines: Array<Record<string, Claim>> = [];
  const sheet = text.cells[0]?.sheet ?? "";
  const cid = (col: string, row: number) => `c:${sheet}!${col}${row}`;
  const byRef = new Map(text.cells.map((c) => [c.ref, c]));
  // label / value pairs: the value is the next filled cell to the right on the same row
  for (const c of text.cells) {
    const hit = LABELS.find(([re]) => re.test(c.value));
    if (!hit) continue;
    const row = Number(c.ref.replace(/\D/g, "")), col = c.ref.replace(/\d/g, "");
    const right = text.cells.filter((x) => x.ref.replace(/\D/g, "") === String(row) && x.ref.replace(/\d/g, "") > col && !/:$/.test(x.value)).sort((a, b) => a.ref.replace(/\d/g, "").localeCompare(b.ref.replace(/\d/g, "")))[0];
    if (right && !fields[hit[1]]) fields[hit[1]] = claim(right.value, [right.id]);
  }
  if (!pl?.header) return { fields, lines };
  const r = pl.header.roles;
  for (const row of pl.rows) {
    const at = (role: string) => (r[role] && row.cells[r[role]] ? claim(row.cells[r[role]], [cid(r[role], row.row)]) : undefined);
    const ln: Record<string, Claim> = {};
    const style = at("style"), desc = at("description"), hs = at("hs"), qty = at("qty");
    if (style) ln.style_no = style; if (desc) ln.description = desc; if (hs) ln.hs_code = hs;
    if (qty) { ln.qty = qty; const u = /([A-Za-z]{2,})\s*$/.exec(qty.raw ?? ""); if (u) ln.uqc = claim(u[1], qty.tokens); }
    lines.push(ln);
  }
  if (pl.totals) {
    const t = pl.totals;
    const put = (role: string, key: string) => { if (r[role] && t.cells[r[role]]) fields[key] = claim(t.cells[r[role]], [cid(r[role], t.row)]); };
    put("qty", "totals.qty"); put("net", "totals.net_kg"); put("gross", "totals.gross_kg");
  }
  void byRef;
  return { fields, lines };
}

// ---------------------------------------------------------------- labelled identifiers
const GSTIN = "\\d{2}[A-Z]{5}\\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]";
function labelled(text: DocText, docType: DocType): Det {
  const lines = textLines(text.tokens);
  const fields: Record<string, Claim> = {};
  // a captured word is only a reference number if it looks like one: it has a digit (rejects "SHIPPER" after "Booking No.")
  const REF_KEYS = new Set(["ref.invoice_no", "ref.gst_invoice_no", "ref.supplier_invoice_no", "ref.po_no", "ref.lc_no", "ref.booking_no", "comp.lut_ref"]);
  const put = (key: string, l: TextLine, m: RegExpExecArray, group = 1) => {
    if (fields[key]) return;
    const raw = m[group];
    if (REF_KEYS.has(key) && (!/\d/.test(raw) || raw.length < 3)) return;
    const start = l.text.indexOf(raw, m.index);
    fields[key] = claim(raw, idsIn(l, start, start + raw.length));
  };
  const gstins: Array<{ l: TextLine; m: RegExpExecArray }> = [];
  for (const l of lines) {
    let m: RegExpExecArray | null;
    if ((m = /\bIEC:?\s*([A-Z0-9]{10})\b/.exec(l.text)) && ["CI", "CHK"].includes(docType)) put("exporter.iec", l, m);
    for (const g of l.text.matchAll(new RegExp(`GSTIN:?\\s*(${GSTIN})`, "g"))) gstins.push({ l, m: g as RegExpExecArray });
    if ((m = /\bAD code:?\s*(\d{7,14})\b/i.exec(l.text)) && docType === "CHK") put("exporter.ad_code", l, m);
    if ((m = /\bInvoice No\.?:?\s*(\S+)/i.exec(l.text))) {
      const key = docType === "GSTINV" ? "ref.gst_invoice_no" : docType === "SUPINV" ? "ref.supplier_invoice_no" : ["CI", "SI", "CHK", "PL"].includes(docType) ? "ref.invoice_no" : "";
      if (key) put(key, l, m);
    }
    if ((m = /\bPO No\.?:?\s*(\S+)/i.exec(l.text)) && ["PO", "CI", "PI", "EMAIL"].includes(docType)) put("ref.po_no", l, m);
    if ((m = /\bL\/C No\.?:?\s*(\S+)/i.exec(l.text)) && docType === "CI") put("ref.lc_no", l, m);
    if ((m = /\bBooking No\.?:?\s*(\S+)/i.exec(l.text)) && ["SI", "BKG"].includes(docType)) put("ref.booking_no", l, m);
    if ((m = /\bLUT ARN:?\s*(\S+)/i.exec(l.text)) && ["CI", "GSTINV"].includes(docType)) put("comp.lut_ref", l, m);
  }
  const roleFor = (i: number): string | null => {
    if (["CI", "GSTINV"].includes(docType)) return i === 0 ? "exporter.gstin" : null;
    if (docType === "CHK") return i === 0 ? "exporter.gstin" : i === 1 ? "supplier.gstin" : null;
    if (docType === "SUPINV") return i === 0 ? "supplier.gstin" : null; // the second GSTIN is the buyer (our exporter) the bill is made out to
    return null;
  };
  gstins.forEach(({ l, m }, i) => { const k = roleFor(i); if (k) put(k, l, m); });
  return { fields, lines: [] };
}

// ---------------------------------------------------------------- orchestration
export function deterministicExtract(text: DocText, docType: DocType): Det {
  const parts: Det[] = [labelled(text, docType)];
  if (docType === "LC") parts.push(mt700(text));
  if (docType === "PL" && text.format === "xlsx") parts.push(packingList(text));
  const fields: Record<string, Claim> = {};
  for (const p of parts) Object.assign(fields, p.fields);
  const lines = parts.find((p) => p.lines.length)?.lines ?? [];
  return { fields, lines };
}
