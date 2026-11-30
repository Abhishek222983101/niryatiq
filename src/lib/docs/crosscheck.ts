import type { ExtractedDoc, Mismatch, ShipmentFacts } from "./types";
import { formatINR, formatNum } from "../format";
import { formatHs } from "../hs-format";

const digits = (s: string | null) => (s ?? "").replace(/\D/g, "");
const norm = (s: string | null) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= Math.max(1, Math.abs(b)) * tol;

/**
 * Compare an invoice, a packing list and the shipment you described. Pure: same input, same output.
 * Each rule emits at most ONE finding, listing every value that disagrees, so a single mistake is one line.
 */
export function crossCheck(docs: ExtractedDoc[], shipment: ShipmentFacts): Mismatch[] {
  const inv = docs.find((d) => d.kind === "invoice");
  const pl = docs.find((d) => d.kind === "packing_list");
  const out: Mismatch[] = [];

  // 1. HS code across documents and the shipment
  const hs = [
    { source: "Your shipment", v: digits(shipment.hs8) },
    ...(inv?.hs8 ? [{ source: "Invoice", v: digits(inv.hs8) }] : []),
    ...(pl?.hs8 ? [{ source: "Packing list", v: digits(pl.hs8) }] : []),
  ];
  if (new Set(hs.map((x) => x.v.padEnd(8, "0").slice(0, 8))).size > 1)
    out.push({
      id: "hs",
      title: "Tariff code differs between documents",
      message: "Customs matches the HS code on the shipping bill, invoice and packing list. A different code means a different duty and a different incentive.",
      severity: "block",
      values: hs.map((x) => ({ source: x.source, value: x.v.length === 8 ? formatHs(x.v) : x.v })),
      fix: "Use one code on every document. Fix the one that is wrong before you file the shipping bill.",
    });

  // 2. Quantity across documents and the shipment
  const q = [
    { source: "Your shipment", v: shipment.qty },
    ...(inv?.qty != null ? [{ source: "Invoice", v: inv.qty }] : []),
    ...(pl?.qty != null ? [{ source: "Packing list", v: pl.qty }] : []),
  ];
  if (q.some((x) => !near(x.v, q[0].v, 0.0001)))
    out.push({
      id: "quantity",
      title: "Quantity does not match",
      message: "The invoice, packing list and shipping bill must show the same quantity, or customs will query the shipment.",
      severity: "block",
      values: q.map((x) => ({ source: x.source, value: formatNum(x.v) })),
      fix: "Recount the cartons or correct the document that shows the wrong figure.",
    });

  // 3. Weights: net can never exceed gross; invoice and packing list should agree
  const wts = [inv && { s: "Invoice", d: inv }, pl && { s: "Packing list", d: pl }].filter(Boolean) as { s: string; d: ExtractedDoc }[];
  const bad = wts.find((w) => w.d.net_wt_kg != null && w.d.gross_wt_kg != null && w.d.net_wt_kg > w.d.gross_wt_kg);
  if (bad)
    out.push({
      id: "weights",
      title: "Net weight is more than gross weight",
      message: "Gross weight includes packaging, so net can never be higher. This is one of the most common reasons for a customs query.",
      severity: "block",
      values: [
        { source: `${bad.s} net`, value: `${formatNum(bad.d.net_wt_kg!)} kg` },
        { source: `${bad.s} gross`, value: `${formatNum(bad.d.gross_wt_kg!)} kg` },
      ],
      fix: "Re-weigh or swap the two figures on the packing list.",
    });
  else if (inv && pl && inv.net_wt_kg != null && pl.net_wt_kg != null && !near(inv.net_wt_kg, pl.net_wt_kg, 0.005))
    out.push({
      id: "weights",
      title: "Net weight differs between invoice and packing list",
      message: "Both documents must show the same net weight.",
      severity: "warn",
      values: [
        { source: "Invoice", value: `${formatNum(inv.net_wt_kg)} kg` },
        { source: "Packing list", value: `${formatNum(pl.net_wt_kg)} kg` },
      ],
      fix: "Use the weighbridge figure on both.",
    });

  // 4. Invoice value against the FOB you entered, and unit price x quantity against the total
  if (inv?.total_amount != null && !near(inv.total_amount, shipment.fob_inr, 0.01))
    out.push({
      id: "total_vs_fob",
      title: "Invoice total differs from the FOB value you entered",
      message: "Your incentives are worked out on FOB value, so the invoice and the figure you gave us should agree.",
      severity: "warn",
      values: [
        { source: "Your shipment", value: formatINR(shipment.fob_inr) },
        { source: "Invoice total", value: formatINR(inv.total_amount) },
      ],
      fix: "Correct the invoice, or re-run the pack with the invoice value.",
    });
  if (inv?.unit_price != null && inv.qty != null && inv.total_amount != null && !near(inv.unit_price * inv.qty, inv.total_amount, 0.005))
    out.push({
      id: "arithmetic",
      title: "Unit price × quantity is not the invoice total",
      message: "The invoice does not add up.",
      severity: "block",
      values: [
        { source: "Unit price × quantity", value: formatINR(inv.unit_price * inv.qty) },
        { source: "Invoice total", value: formatINR(inv.total_amount) },
      ],
      fix: "Recalculate the line total.",
    });

  // 5. Text fields that must be identical across both documents
  if (inv && pl) {
    const same = (k: "incoterm" | "currency" | "consignee", title: string, message: string, id: Mismatch["id"], sev: Mismatch["severity"]) => {
      const a = inv[k], b = pl[k];
      if (a && b && norm(a) !== norm(b))
        out.push({ id, title, message, severity: sev, values: [{ source: "Invoice", value: a }, { source: "Packing list", value: b }], fix: "Make both documents say the same thing." });
    };
    same("incoterm", "Incoterm differs", "The delivery terms must be the same on both documents.", "incoterm", "warn");
    same("currency", "Currency differs", "Both documents must be in the same currency.", "currency", "warn");
    same("consignee", "Consignee differs", "The buyer's name and address must match exactly.", "consignee", "block");
  }
  return out;
}
