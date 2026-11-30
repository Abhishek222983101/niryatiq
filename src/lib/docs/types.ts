import { z } from "zod";

/** What we read off an invoice or packing list. Every field is nullable: a missing field is a finding, not a crash. */
export const ExtractedDoc = z.object({
  kind: z.enum(["invoice", "packing_list", "other"]),
  doc_no: z.string().nullable(),
  consignee: z.string().nullable(),
  incoterm: z.string().nullable(),
  currency: z.string().nullable(),
  hs8: z.string().nullable(),
  description: z.string().nullable(),
  qty: z.number().nullable(),
  unit: z.string().nullable(),
  unit_price: z.number().nullable(),
  total_amount: z.number().nullable(),
  packages: z.number().nullable(),
  net_wt_kg: z.number().nullable(),
  gross_wt_kg: z.number().nullable(),
});
export type ExtractedDoc = z.infer<typeof ExtractedDoc>;
export type ExtractResult = { doc: ExtractedDoc; method: "ai" | "pattern"; filename: string };

export type Mismatch = {
  id: "hs" | "quantity" | "weights" | "total_vs_fob" | "arithmetic" | "incoterm" | "consignee" | "currency";
  title: string;
  message: string;
  severity: "block" | "warn";
  values: { source: string; value: string }[];
  fix: string;
};

export type ShipmentFacts = { hs8: string; qty: number; fob_inr: number };
