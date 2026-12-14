import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { fixtureKey, readFixture, writeFixture } from "@/lib/llm/fixtures";
import { estimateTokens, TokenBudget } from "@/lib/llm/budget";
import { __setLlmTransport, liveCallCount, llmJson } from "@/lib/llm/structured";
import type { JsonRequest, Transport } from "@/lib/llm/types";
import { NqError } from "@/lib/core/errors";

const req = (over: Partial<JsonRequest> = {}): JsonRequest => ({ model: "openai/gpt-oss-120b", system: "sys", user: "user text", schemaName: "t", schema: { type: "object" }, ...over });
const Out = z.object({ a: z.string() }).strict();
let dir: string;
const env = { ...process.env };
beforeEach(() => { dir = mkdtempSync(path.join(os.tmpdir(), "nq-llm-")); process.env.LLM_FIXTURE_DIR = dir; });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); process.env = { ...env }; __setLlmTransport(null); });
const code = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return e instanceof NqError ? e.code : "other"; } };

describe("fixture keys", () => {
  it("are stable and change with anything that changes the answer", () => {
    const k = fixtureKey(req());
    expect(k).toMatch(/^[0-9a-f]{64}$/); expect(fixtureKey(req())).toBe(k);
    for (const o of [{ model: "openai/gpt-oss-20b" }, { system: "sys2" }, { user: "user text." }, { schemaName: "u" }, { schema: { type: "array" } }, { images: [Buffer.from("x")] }]) expect(fixtureKey(req(o as Partial<JsonRequest>)), JSON.stringify(Object.keys(o))).not.toBe(k);
    expect(fixtureKey(req({ images: [Buffer.from("a")] }))).not.toBe(fixtureKey(req({ images: [Buffer.from("b")] })));
    expect(fixtureKey(req({ schema: { b: 1, a: 2 } }))).toBe(fixtureKey(req({ schema: { a: 2, b: 1 } }))); // key order does not matter
  });
  it("write then read round-trips with its provenance", () => {
    const key = writeFixture(req(), { a: "x" }, { source: "oracle", note: "built from golden" });
    const f = readFixture(key)!;
    expect(f.response).toEqual({ a: "x" }); expect(f.meta).toMatchObject({ source: "oracle", model: "openai/gpt-oss-120b", schemaName: "t" });
    expect(readFixture("0".repeat(64))).toBeNull(); expect(readdirSync(dir)).toEqual([`${key}.json`]);
  });
});

describe("llmJson in fixture mode (the default)", () => {
  it("answers from a fixture without any key or network", async () => {
    process.env.LLM_MODE = "fixture"; delete process.env.GROQ_API_KEY;
    writeFixture(req(), { a: "hello" }, { source: "recorded" });
    const r = await llmJson(req(), Out);
    expect(r).toMatchObject({ data: { a: "hello" }, mode: "fixture", source: "recorded" });
  });
  it("throws E_FIXTURE_MISSING for an unknown input, naming the key", async () => {
    process.env.LLM_MODE = "fixture";
    try { await llmJson(req({ user: "never seen" }), Out); throw new Error("should not get here"); } catch (e) { expect(e).toBeInstanceOf(NqError); expect((e as NqError).code).toBe("E_FIXTURE_MISSING"); expect((e as NqError).details?.key).toBe(fixtureKey(req({ user: "never seen" }))); }
  });
  it("a recorded answer that no longer fits the schema is E_LLM_SCHEMA, never silently used", async () => {
    writeFixture(req(), { a: 1 }, { source: "recorded" });
    expect(await code(llmJson(req(), Out))).toBe("E_LLM_SCHEMA");
  });
  it("is the default when LLM_MODE is unset or unknown, and never calls the transport", async () => {
    delete process.env.LLM_MODE; let called = 0;
    __setLlmTransport(async () => { called++; throw new Error("no"); });
    expect(await code(llmJson(req(), Out))).toBe("E_FIXTURE_MISSING"); process.env.LLM_MODE = "banana"; expect(await code(llmJson(req(), Out))).toBe("E_FIXTURE_MISSING"); expect(called).toBe(0);
  });
});

describe("live and record modes fail closed", () => {
  const ok: Transport = async (_r, _k, slot) => ({ content: JSON.stringify({ a: "live" }), usage: { inTok: 100, outTok: 10, ms: 5, keySlot: slot }, remainingTokens: null });
  it("refuse to call without LLM_LIVE_CALL_CAP", async () => {
    process.env.LLM_MODE = "live"; process.env.GROQ_API_KEY = "k".repeat(20); delete process.env.LLM_LIVE_CALL_CAP; __setLlmTransport(ok);
    expect(await code(llmJson(req(), Out))).toBe("E_LLM_BUDGET"); expect(liveCallCount()).toBe(0);
  });
  it("record writes the fixture and counts against the cap, then stops", async () => {
    process.env.LLM_MODE = "record"; process.env.GROQ_API_KEY = "k".repeat(20); process.env.LLM_LIVE_CALL_CAP = "2"; __setLlmTransport(ok);
    const r = await llmJson(req(), Out); expect(r).toMatchObject({ data: { a: "live" }, mode: "record", source: "live" });
    expect(JSON.parse(readFileSync(path.join(dir, `${r.key}.json`), "utf8")).meta.source).toBe("recorded");
    await llmJson(req({ user: "two" }), Out);
    expect(await code(llmJson(req({ user: "three" }), Out))).toBe("E_LLM_BUDGET"); expect(liveCallCount()).toBe(2);
  });
  it("live mode never writes a fixture", async () => {
    process.env.LLM_MODE = "live"; process.env.GROQ_API_KEY = "k".repeat(20); process.env.LLM_LIVE_CALL_CAP = "5"; __setLlmTransport(ok);
    await llmJson(req(), Out); expect(readdirSync(dir)).toEqual([]);
  });
  it("one repair call on a schema failure (with the error), then success; two failures → E_LLM_SCHEMA", async () => {
    process.env.LLM_MODE = "live"; process.env.GROQ_API_KEY = "k".repeat(20); process.env.LLM_LIVE_CALL_CAP = "9";
    const seen: string[] = [];
    __setLlmTransport(async (r, _k, slot) => { seen.push(r.user); return { content: seen.length === 1 ? "{\"a\": 5}" : "{\"a\": \"fixed\"}", usage: { inTok: 1, outTok: 1, ms: 1, keySlot: slot } }; });
    expect((await llmJson(req(), Out)).data).toEqual({ a: "fixed" }); expect(seen).toHaveLength(2); expect(seen[1]).toContain("rejected");
    seen.length = 0; __setLlmTransport(async (_r, _k, slot) => ({ content: "{\"a\": 5}", usage: { inTok: 1, outTok: 1, ms: 1, keySlot: slot } }));
    expect(await code(llmJson(req({ user: "x" }), Out))).toBe("E_LLM_SCHEMA");
  });
  it("a missing key is E_AUTH, a provider 429 is E_LLM_BUDGET", async () => {
    process.env.LLM_MODE = "live"; process.env.LLM_LIVE_CALL_CAP = "9"; delete process.env.GROQ_API_KEY; delete process.env.GROQ_API_KEY_2;
    expect(await code(llmJson(req(), Out))).toBe("E_AUTH");
    process.env.GROQ_API_KEY = "k".repeat(20); __setLlmTransport(async () => { throw Object.assign(new Error("rate"), { status: 429 }); });
    expect(await code(llmJson(req({ user: "y" }), Out))).toBe("E_LLM_BUDGET");
  });
});

describe("token budget (8,000 tokens per minute per key)", () => {
  const mk = (keys = 2) => { let t = 0; const sleeps: number[] = []; const b = new TokenBudget({ keys, now: () => t, sleep: async (ms) => { sleeps.push(ms); t += ms; } }); return { b, sleeps, at: () => t, advance: (ms: number) => { t += ms; } }; };
  it("spreads load over two keys and only waits when both are full", async () => {
    const { b, sleeps } = mk();
    const a = await b.acquire(5000), c = await b.acquire(5000);
    expect(new Set([a.key, c.key]).size).toBe(2); expect(sleeps).toEqual([]);
    await b.acquire(5000); expect(sleeps.length).toBeGreaterThan(0); // third must wait for a window to free
  });
  it("waits roughly until the oldest entry leaves the 60 s window", async () => {
    const { b, sleeps, at } = mk(1);
    await b.acquire(7000); const t0 = at(); await b.acquire(3000);
    expect(at() - t0).toBeGreaterThanOrEqual(59_000); expect(at() - t0).toBeLessThanOrEqual(61_000); expect(sleeps.reduce((x, y) => x + y, 0)).toBeGreaterThan(50_000);
  });
  it("a request that can never fit a window is refused (callers must split it), not let through", async () => {
    const { b } = mk(1); await expect(b.acquire(20_000)).rejects.toMatchObject({ code: "E_LLM_BUDGET" });
  });
  it("waiting longer than the caller allows is refused so the job is re-queued", async () => {
    const { b } = mk(1); await b.acquire(7000);
    await expect(b.acquire(5000, { maxWaitMs: 100 })).rejects.toMatchObject({ code: "E_LLM_BUDGET" });
  });
  it("settle replaces the estimate; the provider's remaining count can only tighten it", async () => {
    const { b } = mk(1);
    const s = await b.acquire(6000); expect(b.headroom(0)).toBe(2000);
    b.settle(s, 1000); expect(b.headroom(0)).toBe(7000);
    b.observeRemaining(s, 3000); expect(b.headroom(0)).toBe(3000);
    b.observeRemaining(s, 9000); expect(b.headroom(0)).toBe(3000); // never loosens
  });
  it("window expiry frees the key", async () => {
    const { b, advance } = mk(1); await b.acquire(8000); expect(b.headroom(0)).toBe(0); advance(60_001); expect(b.headroom(0)).toBe(8000);
  });
  it("estimates tokens from characters and images", () => { expect(estimateTokens(3500)).toBe(1000); expect(estimateTokens(0, 2)).toBe(4096); });
});

describe("round robin across Groq keys (13 Dec)", () => {
  it("a 429 on one key cools it and the next key answers; the cap still counts both calls", async () => {
    process.env.LLM_MODE = "live"; process.env.GROQ_API_KEY = "a".repeat(20); process.env.GROQ_API_KEY_2 = "b".repeat(20); process.env.GROQ_API_KEY_3 = "c".repeat(20); process.env.LLM_LIVE_CALL_CAP = "50";
    const used: string[] = [];
    __setLlmTransport(async (_req, key) => {
      used.push(key[0]);
      if (key.startsWith("a")) throw Object.assign(new Error("rate limited"), { status: 429, headers: { "retry-after": "30" } });
      return { content: JSON.stringify({ a: "x" }), usage: { inTok: 10, outTok: 5, ms: 1, keySlot: 0 }, remainingTokens: null };
    });
    const before = liveCallCount();
    const r1 = await llmJson(req(), Out); expect(r1.data).toEqual({ a: "x" });
    const r2 = await llmJson(req(), Out); expect(r2.data).toEqual({ a: "x" });
    expect(used.filter((k) => k === "a").length).toBeLessThanOrEqual(1); // key a is not tried again while it is cooling
    expect(new Set(used.filter((k) => k !== "a")).size).toBeGreaterThanOrEqual(1);
    expect(liveCallCount() - before).toBe(used.length);
  });
  it("when every key is rate limited the call is refused with E_LLM_BUDGET (the job is queued again), not retried forever", async () => {
    process.env.LLM_MODE = "live"; process.env.GROQ_API_KEY = "d".repeat(20); process.env.GROQ_API_KEY_2 = "e".repeat(20); delete process.env.GROQ_API_KEY_3; process.env.LLM_LIVE_CALL_CAP = "50";
    let n = 0;
    __setLlmTransport(async () => { n++; throw Object.assign(new Error("rate limited"), { status: 429 }); });
    expect(await code(llmJson(req(), Out))).toBe("E_LLM_BUDGET");
    expect(n).toBe(2);
  });
});

