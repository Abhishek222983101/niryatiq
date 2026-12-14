import { describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { SidecarResponse, suggestHs } from "@/lib/agents/customs/hs";

/** The same JSON files ml/tests validates with pydantic (ml/tests/fixtures): one recording of the real sidecar, two parsers, both must be green. */
const dir = "tests/unit/customs/fixtures/sidecar";
const files = readdirSync(dir).filter((f) => f.startsWith("classify-"));
const env = { HS_MODEL_MODE: "sidecar", HS_MODEL_URL: "http://sidecar.test", HS_SIDECAR_TOKEN: "t".repeat(24) };
const serve = (name: string) => vi.fn(async () => new Response(readFileSync(`${dir}/${name}`, "utf8"), { status: 200 })) as unknown as typeof fetch;

describe("recorded sidecar responses (P5.5 -> P5.6)", () => {
  it("there are recordings", () => { expect(files.length).toBeGreaterThanOrEqual(3); });
  it.each(files)("%s parses with the TypeScript schema", (f) => {
    const r = SidecarResponse.parse(JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));
    expect(r.model).toBe("niryat-hs-v1");
    for (const it of r.items) { expect(it.hs6.length).toBe(3); expect(it.hs6.every((h) => /^\d{6}$/.test(h.code))).toBe(true); expect(it.hs6.reduce((s, h) => s + h.p, 0)).toBeLessThanOrEqual(1.0001); }
  });
  it("T-shirt: 610910 first, not abstaining, with a CROSS neighbour and the India 8-digit line", async () => {
    const r = await suggestHs("100% cotton knitted crew neck T-shirt, men's, 180 GSM", { env, fetchFn: serve("classify-tshirt.json") });
    expect(r.fallback).toBe(false); expect(r.hs6[0].code).toBe("610910"); expect(r.abstain).toBe(false);
    expect(r.india8[0].code).toBe("61091000"); expect(r.neighbours[0].source).toMatch(/^CROSS /); expect(r.hs4[0].code).toBe("6109");
  });
  it("gibberish: the model abstains (so HSC-003 stays quiet)", async () => {
    const r = await suggestHs("zzzz qqqq xxxx", { env, fetchFn: serve("classify-gibberish.json") });
    expect(r.abstain).toBe(true); expect(r.tau).toBeGreaterThan(0);
  });
  it("mini PC: 847141 is in the top 3, so printing 84714110 raises no HSC-003 (SHP-119)", async () => {
    const r = await suggestHs("Industrial fanless mini PC, Intel N100, 8 GB", { env, fetchFn: serve("classify-minipc.json") });
    expect(r.hs6.map((h) => h.code)).toContain("847141");
  });
});
