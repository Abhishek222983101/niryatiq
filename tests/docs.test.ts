import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { crossCheck } from "@/lib/docs/crosscheck";
import { parseLabelled, pdfText } from "@/lib/docs/extract";

const shipment = { hs8: "61091000", qty: 5000, fob_inr: 1200000 };
const read = async (f: string) => parseLabelled(await pdfText(readFileSync(`public/demo/${f}`).buffer.slice(0) as ArrayBuffer));

describe("document check on the real demo PDFs", () => {
  it("reads every field off the clean invoice", async () => {
    const d = await read("invoice-clean.pdf");
    expect(d).toMatchObject({ kind: "invoice", hs8: "61091000", qty: 5000, unit_price: 240, total_amount: 1200000, net_wt_kg: 1250, gross_wt_kg: 1420, incoterm: "FOB Chennai", currency: "INR" });
  });
  it("reads the packing list", async () => {
    const d = await read("packing-clean.pdf");
    expect(d).toMatchObject({ kind: "packing_list", hs8: "61091000", qty: 5000, packages: 125, net_wt_kg: 1250 });
  });
  it("clean set: zero findings", async () => {
    expect(crossCheck([await read("invoice-clean.pdf"), await read("packing-clean.pdf")], shipment)).toEqual([]);
  });
  it("faulty set: exactly the three seeded errors", async () => {
    const m = crossCheck([await read("invoice-faulty.pdf"), await read("packing-faulty.pdf")], shipment);
    expect(m.map((x) => x.id).sort()).toEqual(["hs", "quantity", "weights"]);
    expect(m.find((x) => x.id === "quantity")!.values.map((v) => v.value)).toEqual(["5,000", "5,000", "4,800"]);
  });
  it("invoice total that is not unit price × quantity is caught", () => {
    const inv = { kind: "invoice" as const, doc_no: null, consignee: null, incoterm: null, currency: null, hs8: "61091000", description: null, qty: 5000, unit: "pcs", unit_price: 240, total_amount: 1250000, packages: null, net_wt_kg: null, gross_wt_kg: null };
    expect(crossCheck([inv], shipment).map((x) => x.id)).toEqual(expect.arrayContaining(["arithmetic", "total_vs_fob"]));
  });
});
