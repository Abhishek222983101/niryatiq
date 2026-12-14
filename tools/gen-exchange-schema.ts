/** Writes schemas/exchange.v1.json from the zod schemas in src/lib/agents/clerk/exchange-schema.ts (`tsx tools/gen-exchange-schema.ts`). A unit test fails if the file drifts. */
import { writeFileSync } from "node:fs";
import { z } from "zod";
import { ExchangePackageSchema } from "../src/lib/agents/clerk/exchange-schema";

export function exchangeJsonSchema(): Record<string, unknown> {
  return { $id: "https://niryatiqai.vercel.app/schemas/exchange.v1.json", title: "NiryatIQ Exchange package v1", description: "Contents of exchange-<ref>-v<n>.zip: one JSON file per key (manifest.json, shipping-bill.json, esanchit.json, evidence.json, facts.json) plus docs/*. Money in shipping-bill.json is a decimal string in the invoice currency; the facts file keeps integer minor units.", ...z.toJSONSchema(ExchangePackageSchema) };
}
if (process.argv[1]?.endsWith("gen-exchange-schema.ts")) {
  writeFileSync("schemas/exchange.v1.json", JSON.stringify(exchangeJsonSchema(), null, 2) + "\n");
  console.log("wrote schemas/exchange.v1.json");
}
