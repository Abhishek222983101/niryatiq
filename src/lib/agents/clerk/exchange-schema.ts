/** Exchange package v1 (SPEC §8.3). The zod schemas are the source; `schemas/exchange.v1.json` is generated from them (tools/gen-exchange-schema.ts) and a test fails on drift. */
import { z } from "zod";

export const EXCHANGE_SCHEMA_ID = "niryatiq.exchange/v1";

export const ExchangeFile = z.object({ path: z.string(), kind: z.string(), sha256: z.string().regex(/^[0-9a-f]{64}$/), bytes: z.number().int().nonnegative() });
export const ExchangeManifest = z.object({
  schema: z.literal(EXCHANGE_SCHEMA_ID), shipment_ref: z.string(), version: z.number().int().min(1), created_at: z.string(), facts_hash: z.string().regex(/^[0-9a-f]{64}$/),
  files: z.array(ExchangeFile).min(1),
});

const Decl = z.object({ code: z.string().nullable(), text: z.string(), level: z.enum(["header", "invoice", "item"]), lineIndex: z.number().int().optional(), scheme: z.string().optional(), verified: z.boolean(), source: z.string() });
export const ShippingBill = z.object({
  header: z.object({ iec: z.string().nullable(), gstin: z.string().nullable(), ad_code: z.string().nullable(), port_code: z.string().nullable(), cha: z.string().nullable() }),
  invoice: z.object({ no: z.string().nullable(), date: z.string().nullable(), currency: z.string().nullable(), amount: z.string().nullable(), incoterm: z.string().nullable(), lut_ref: z.string().nullable(), igst: z.enum(["LUT", "IGST_PAID"]).nullable() }),
  items: z.array(z.object({
    ritc: z.string().nullable(), description: z.string().nullable(), qty: z.string().nullable(), uqc: z.string().nullable(), unit_price: z.string().nullable(), amount: z.string().nullable(),
    schemes: z.array(z.string()), manufacturer: z.object({ name: z.string().nullable(), gstin: z.string().nullable(), address: z.string().nullable(), state: z.string().nullable() }).nullable(),
  })),
  declarations: z.array(Decl),
});
export const EsanchitFile = z.array(z.object({ file: z.string(), doc_type: z.string(), label: z.string(), code: z.string().nullable(), verified: z.boolean() }));
const EvidenceItem = z.object({ document: z.string(), file: z.string(), kind: z.enum(["pdf", "image", "cell", "email"]), page: z.number().int().optional(), bbox: z.array(z.number()).length(4).optional(), sheet: z.string().optional(), cell: z.string().optional(), line: z.number().int().optional(), raw: z.string() });
export const EvidenceFile = z.record(z.string(), z.array(EvidenceItem));
export const FactsFile = z.record(z.string(), z.object({ value: z.unknown(), status: z.string() }));

/** One schema document that describes the whole package (the files' contents are referenced by `path`). */
export const ExchangePackageSchema = z.object({ manifest: ExchangeManifest, "shipping-bill.json": ShippingBill, "esanchit.json": EsanchitFile, "evidence.json": EvidenceFile, "facts.json": FactsFile });
export type ShippingBill = z.infer<typeof ShippingBill>;
