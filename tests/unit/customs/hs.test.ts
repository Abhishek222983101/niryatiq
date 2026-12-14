import { describe, expect, it, vi } from "vitest";
import { fallbackSuggest, sidecarConfig, sidecarStatus, suggestHs } from "@/lib/agents/customs/hs";

const item = { hs6: [{ code: "610910", p: 0.71, desc: "T-shirts" }, { code: "610990", p: 0.1 }, { code: "611020", p: 0.04 }], hs4: [{ code: "6109", p: 0.93 }], abstain: false, tau: 0.42,
  neighbours: [{ source: "CROSS N312345", text: "cotton t-shirt", hs6: "610910", score: 0.9 }], india8: [{ code: "61091000", desc: "Of cotton", score: 0.88 }] };
const body = { model: "niryat-hs-v1", version: "2026-12-13", items: [item] };
const env = { HS_MODEL_MODE: "sidecar", HS_MODEL_URL: "http://sidecar.test/", HS_SIDECAR_TOKEN: "tok_" + "x".repeat(20) };
const ok = (b: unknown = body) => vi.fn(async () => new Response(JSON.stringify(b), { status: 200 }));

describe("sidecar client (SPEC §7.1)", () => {
  it("maps the sidecar answer and sends the bearer HS_SIDECAR_TOKEN", async () => {
    const f = ok();
    const r = await suggestHs("men cotton knitted t-shirt", { env, fetchFn: f as unknown as typeof fetch });
    expect(r).toMatchObject({ model: "niryat-hs-v1", fallback: false, abstain: false, tau: 0.42 });
    expect(r.hs6[0]).toEqual({ code: "610910", p: 0.71 });
    expect(r.neighbours[0]).toEqual({ source: "CROSS N312345", text: "cotton t-shirt", hs6: "610910" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://sidecar.test/v1/classify");
    expect((init.headers as Record<string, string>).authorization).toBe(`Bearer ${env.HS_SIDECAR_TOKEN}`);
    expect(JSON.parse(init.body as string)).toEqual({ texts: ["men cotton knitted t-shirt"], k: 3 });
  });
  it("org setting beats HS_MODEL_URL", () => {
    expect(sidecarConfig({ env, hsModelUrl: "https://abc.trycloudflare.com/" }).url).toBe("https://abc.trycloudflare.com");
    expect(sidecarConfig({ env }).url).toBe("http://sidecar.test");
  });
  it("mode off, no url or no token -> labelled fallback, no network call", async () => {
    for (const e of [{ ...env, HS_MODEL_MODE: "off" }, { ...env, HS_MODEL_URL: "" }, { ...env, HS_SIDECAR_TOKEN: "" }]) {
      const f = ok();
      const r = await suggestHs("cotton t-shirt", { env: e, fetchFn: f as unknown as typeof fetch });
      expect(r.fallback).toBe(true); expect(r.model).toBe("rules-keyword"); expect(f).not.toHaveBeenCalled();
    }
  });
  it("retries once, then falls back on 5xx, timeout and malformed JSON", async () => {
    const bad500 = vi.fn(async () => new Response("no", { status: 502 }));
    expect((await suggestHs("cotton t-shirt", { env, fetchFn: bad500 as unknown as typeof fetch })).fallback).toBe(true);
    expect(bad500).toHaveBeenCalledTimes(2);
    const hang = vi.fn((_u: unknown, init?: RequestInit) => new Promise<Response>((_, rej) => init?.signal?.addEventListener("abort", () => rej(new Error("timeout")))));
    expect((await suggestHs("cotton t-shirt", { env, fetchFn: hang as unknown as typeof fetch, timeoutMs: 30 })).fallback).toBe(true);
    expect((await suggestHs("cotton t-shirt", { env, fetchFn: ok({ nope: 1 }) as unknown as typeof fetch })).fallback).toBe(true);
  });
  it("a first failure then success still uses the model", async () => {
    let n = 0;
    const f = vi.fn(async () => (n++ === 0 ? new Response("x", { status: 500 }) : new Response(JSON.stringify(body), { status: 200 })));
    expect((await suggestHs("cotton t-shirt", { env, fetchFn: f as unknown as typeof fetch })).fallback).toBe(false);
  });
  it("fallback finds a plausible code from keywords and says why", () => {
    const r = fallbackSuggest("cotton knitted t-shirt");
    expect(r.fallback).toBe(true); expect(r.hs6.length).toBeGreaterThan(0); expect(r.hs6[0].code).toMatch(/^61/);
    expect(fallbackSuggest("zzzz qqqq").abstain).toBe(true);
  });
  it("status: off / unconfigured / healthy / down", async () => {
    expect(await sidecarStatus({ env: { HS_MODEL_MODE: "off" } })).toEqual({ mode: "off", configured: false, healthy: null });
    expect(await sidecarStatus({ env: { ...env, HS_MODEL_URL: "" } })).toMatchObject({ configured: false });
    expect(await sidecarStatus({ env, fetchFn: (async () => new Response("{}", { status: 200 })) as unknown as typeof fetch })).toMatchObject({ configured: true, healthy: true });
    expect(await sidecarStatus({ env, fetchFn: (async () => { throw new Error("down"); }) as unknown as typeof fetch })).toMatchObject({ healthy: false });
  });
});
