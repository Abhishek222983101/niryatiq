import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { exchangeJsonSchema } from "../../../tools/gen-exchange-schema";
import { ExchangeManifest } from "@/lib/agents/clerk/exchange-schema";
import { diffFacts } from "@/lib/agents/clerk/exchange";

describe("schemas/exchange.v1.json", () => {
  it("is exactly what the zod schemas generate (run `tsx tools/gen-exchange-schema.ts` after changing them)", () => {
    expect(JSON.parse(readFileSync("schemas/exchange.v1.json", "utf8"))).toEqual(JSON.parse(JSON.stringify(exchangeJsonSchema())));
  });
  it("describes the five JSON files of the package and pins the schema id", () => {
    const s = JSON.parse(readFileSync("schemas/exchange.v1.json", "utf8"));
    expect(Object.keys(s.properties)).toEqual(["manifest", "shipping-bill.json", "esanchit.json", "evidence.json", "facts.json"]);
    expect(s.properties.manifest.properties.schema.const).toBe("niryatiq.exchange/v1");
  });
  it("manifest rejects a bad hash, an empty file list and a wrong schema id", () => {
    const ok = { schema: "niryatiq.exchange/v1", shipment_ref: "SHP-118", version: 1, created_at: "2026-12-12T00:00:00Z", facts_hash: "a".repeat(64), files: [{ path: "x", kind: "k", sha256: "b".repeat(64), bytes: 1 }] };
    expect(ExchangeManifest.safeParse(ok).success).toBe(true);
    expect(ExchangeManifest.safeParse({ ...ok, files: [] }).success).toBe(false);
    expect(ExchangeManifest.safeParse({ ...ok, facts_hash: "zz" }).success).toBe(false);
    expect(ExchangeManifest.safeParse({ ...ok, schema: "v2" }).success).toBe(false);
  });
});

describe("what changed since the last package", () => {
  it("lists changed, added and removed facts in key order", () => {
    expect(diffFacts({ a: 1, b: "x", c: 3 }, { a: 1, b: "y", d: 4 })).toEqual([{ key: "b", from: "x", to: "y" }, { key: "c", from: 3, to: null }, { key: "d", from: null, to: 4 }]);
    expect(diffFacts({ a: ["x"] }, { a: ["x"] })).toEqual([]);
  });
});
