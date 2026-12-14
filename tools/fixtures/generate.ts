/** Pure generator: turns the shipment definitions into document bytes + golden labels. No disk writes, no clock, no randomness. */
import { createHash } from "node:crypto";
import { applyMutations, Doc, type Printed } from "./collect";
import { SHIPMENTS, type DocDef, type ShipmentDef } from "./shipments";
import * as P from "./pdf";
import { plXlsx } from "./xlsx";
import { poEmail } from "./eml";
import { phonePhoto } from "./photo";

export type Golden = {
  file: string; shipment: string; docType: string; sha256: string; planted: string[];
  facts: Record<string, { raw: string; value: unknown; where?: { sheet: string; ref: string } }>;
};
export type Output = { ref: string; file: string; bytes: Buffer; golden: Golden[]; docType: string; via: string };

const sha = (b: Buffer | string): string => createHash("sha256").update(b).digest("hex");
export const INBOX_PLACEHOLDER = "desk+niryatiq@example.test";

function toGolden(ship: ShipmentDef, file: string, docType: string, bytes: Buffer, printed: Printed[]): Golden {
  const facts: Golden["facts"] = {};
  for (const p of printed) {
    const prev = facts[p.key];
    if (prev && prev.raw !== p.raw) throw new Error(`${ship.ref}/${file}: ${p.key} printed twice with different text (${prev.raw} / ${p.raw})`);
    facts[p.key] = { raw: p.raw, value: p.value, ...(p.where ? { where: p.where } : {}) };
  }
  const planted = [...new Set(ship.mutations.filter((m) => m.doc === file).map((m) => m.planted))].sort();
  return { file, shipment: ship.ref, docType, sha256: sha(bytes), planted, facts: Object.fromEntries(Object.entries(facts).sort(([a], [b]) => a.localeCompare(b))) };
}

async function renderOne(ship: ShipmentDef, def: DocDef): Promise<Output> {
  const muts = ship.mutations.filter((m) => m.doc === def.file).map((m) => ({ key: m.key, value: m.value }));
  const view = applyMutations(ship.facts, muts);
  const d = new Doc(view, `${ship.ref}/${def.file}`);
  const golden: Golden[] = [];
  let bytes: Buffer;
  switch (def.template) {
    case "ci_pdf": bytes = await P.renderPdf(P.ci(d)); break;
    case "si_pdf": bytes = await P.renderPdf(P.si(d)); break;
    case "gstinv_pdf": bytes = await P.renderPdf(P.gstinv(d)); break;
    case "lc_pdf": bytes = await P.renderPdf(P.lc(d)); break;
    case "bkg_pdf": bytes = await P.renderPdf(P.bkg(d)); break;
    case "awb_pdf": bytes = await P.renderPdf(P.awb(d)); break;
    case "po_pdf": bytes = await P.renderPdf(P.poPdf(d)); break;
    case "chk_pdf": bytes = await P.renderPdf(P.chk(d)); break;
    case "pl_xlsx": bytes = (await plXlsx(d)).bytes; break;
    case "supinv_photo": { const pdf = await P.renderPdf(P.supinv(d)); bytes = await phonePhoto(pdf); break; }
    case "po_email": bytes = poEmail(d, { messageId: `<${ship.ref}.po@fixtures.example>`, to: INBOX_PLACEHOLDER }).bytes; break;
    case "po_email_pdf": {
      const attachDoc = new Doc(view, `${ship.ref}/${def.file}#attachment`);
      const pdf = await P.renderPdf(P.poPdf(attachDoc));
      bytes = poEmail(d, { messageId: `<${ship.ref}.po@fixtures.example>`, to: INBOX_PLACEHOLDER, attach: pdf }).bytes;
      golden.push(toGolden(ship, `${def.file}#attachment`, "PO", pdf, attachDoc.printed));
      break;
    }
    default: throw new Error(`unknown template ${def.template as string}`);
  }
  golden.unshift(toGolden(ship, def.file, def.docType, bytes, d.printed));
  return { ref: ship.ref, file: def.file, bytes, golden, docType: def.docType, via: def.via };
}

export async function generateAll(only?: string[]): Promise<Output[]> {
  const out: Output[] = [];
  for (const ship of SHIPMENTS) {
    if (only && !only.includes(ship.ref)) continue;
    for (const def of ship.docs) out.push(await renderOne(ship, def));
  }
  return out;
}
