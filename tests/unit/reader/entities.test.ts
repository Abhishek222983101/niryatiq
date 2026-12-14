/** E2: the eight entity groups the PS names, found on the hero commercial invoice, each with evidence inside the page. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { extractObservations, type ReadReport } from "@/lib/agents/reader";
import { parseBytes } from "@/lib/agents/reader/parse";
import { closeOcr } from "@/lib/agents/reader/scan";
import type { DocText } from "@/lib/agents/reader/types";

let rep: ReadReport, text: DocText;
beforeAll(async () => {
  const bytes = readFileSync("data/fixtures/shipments/SHP-118/02-ci.pdf");
  const p = await parseBytes(bytes, "02-ci.pdf"); text = p.text;
  rep = await extractObservations(p.text, "CI", { documentId: "doc_ci" });
}, 60_000);
afterAll(async () => { await closeOcr(); });
const o = (k: string) => { const x = rep.observations.find((y) => y.factKey === k); if (!x) throw new Error(`missing ${k}`); return x; };

const GROUPS: Record<string, Record<string, unknown>> = {
  "1 buyer": { "buyer.name": "Thames Street Apparel Ltd", "buyer.country": "GB" },
  "2 seller": { "exporter.name": "Ramesh Exports", "exporter.iec": "AABCR1234M", "exporter.gstin": "33AABCR1234M1Z5" },
  "3 product": { "lines[0].style_no": "TS-180-WHT", "lines[1].style_no": "TS-180-NVY" },
  "4 HS code": { "lines[0].hs_code": "61091000", "lines[1].hs_code": "61091000" },
  "5 quantity": { "lines[0].qty": "3000", "lines[1].qty": "2000", "totals.qty": "5000", "lines[0].uqc": "PCS" },
  "6 price": { "lines[0].unit_price": "3.4", "lines[1].unit_price": "3.2", "lines[0].amount": 1_020_000, "totals.amount": 1_660_000 },
  "7 currency": { "totals.currency": "USD" },
  "8 shipment details": { "ship.port_loading": "INTUT", "ship.port_discharge": "GBFXT", "terms.incoterm": "FOB", "terms.payment": "LC", "ref.invoice_no": "EXP/118", "ref.po_no": "TSA-PO-7781", "ref.lc_no": "ALB/LC/26/0912", "totals.packages": 100, "totals.gross_kg": "1480" },
};
describe("hero CI entity groups", () => {
  for (const [group, expected] of Object.entries(GROUPS)) {
    it(`${group}: every value correct, grounded and located on the page`, () => {
      for (const [k, v] of Object.entries(expected)) { const x = o(k); expect(x.value, k).toEqual(v); expect(x.grounded, k).toBe(true); expect(x.evidence.length, k).toBeGreaterThan(0); expect(x.confidence, k).toBeGreaterThan(0.6); }
    });
  }
  it("the planted values are read AS PRINTED (the Reader never corrects): gross 1,480, price 3.20", () => {
    expect(o("totals.gross_kg").raw).toBe("1,480.000 KGS"); expect(o("lines[1].unit_price").raw).toBe("3.20");
  });
  it("every evidence box is inside the page and encloses real tokens", () => {
    const { widthPt, heightPt } = text.pageSizes[0];
    for (const x of rep.observations) for (const ev of x.evidence) { if (ev.kind !== "pdf") continue; const [x0, y0, x1, y1] = ev.bbox; expect(x0).toBeGreaterThanOrEqual(0); expect(y0).toBeGreaterThanOrEqual(0); expect(x1).toBeLessThanOrEqual(widthPt!); expect(y1).toBeLessThanOrEqual(heightPt!); expect(ev.tokenIds.length).toBeGreaterThan(0); }
  });
  it("nothing is ungrounded or amber on a clean digital invoice, and each fact is read once", () => {
    expect(rep.ungrounded).toBe(0); expect(rep.amber).toBe(0); expect(rep.unnormalised).toEqual([]);
    const keys = rep.observations.map((x) => x.factKey); expect(new Set(keys).size).toBe(keys.length);
  });
});

/** FR-12: buyer, consignee and notify party are three facts, never merged, even when two of them carry the same name. */
describe("parties stay distinct on the hero shipping instructions", () => {
  let si: ReadReport;
  beforeAll(async () => {
    const p = await parseBytes(readFileSync("data/fixtures/shipments/SHP-118/04-si.pdf"), "04-si.pdf");
    si = await extractObservations(p.text, "SI", { documentId: "doc_si" });
  }, 60_000);
  const get = (k: string) => si.observations.find((y) => y.factKey === k);
  it("the notify party is its own fact, read as printed and grounded", () => {
    const n = get("notify.name");
    expect(n?.value).toBe("Thames Logistics UK Ltd"); expect(n?.grounded).toBe(true);
  });
  it("consignee and notify are separate keys with separate evidence; the notify name never becomes the buyer or consignee", () => {
    const c = get("consignee.name"), n = get("notify.name");
    expect(c?.value).toBe("THAMES STREET APPAREL LIMITED"); // as printed on the SI; the matrix shows it as a close match to the buyer
    expect(n?.value).not.toBe(c?.value);
    for (const k of ["buyer.name", "consignee.name"]) for (const x of si.observations.filter((y) => y.factKey === k)) expect(x.value).not.toBe("Thames Logistics UK Ltd");
    expect(JSON.stringify(c?.evidence)).not.toBe(JSON.stringify(n?.evidence));
  });
});
