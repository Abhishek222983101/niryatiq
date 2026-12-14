/**
 * The one door for structured model calls (SPEC §11). (round-1 `client.ts` stays untouched for the old HS/chat code)
 *   fixture (default, tests): read the recorded answer or throw E_FIXTURE_MISSING. No network, no key.
 *   record  (owner step H-5): call live, validate, write the fixture.
 *   live:                     call live, validate, no write.
 * Live calls FAIL CLOSED: they need LLM_LIVE_CALL_CAP (a number) in the environment and stop when it is used up, so a loop or a bug
 * cannot spend the key. One repair call on a schema failure, then E_LLM_SCHEMA.
 */
import { z } from "zod";
import type { Db } from "@/lib/db/client";
import { llmCalls } from "@/lib/db/schema";
import { NqError } from "@/lib/core/errors";
import { newId } from "@/lib/core/ids";
import { estimateTokens, TokenBudget } from "./budget";
import { fixtureKey, missingFixture, readFixture, writeFixture } from "./fixtures";
import { groqTransport } from "./groq";
import type { JsonRequest, LlmMode, Transport } from "./types";

export const llmMode = (): LlmMode => { const m = process.env.LLM_MODE; return m === "record" || m === "live" ? m : "fixture"; };

let transport: Transport = groqTransport;
let budget: TokenBudget | null = null;
let liveCalls = 0;
/** tests */ export function __setLlmTransport(t: Transport | null, b: TokenBudget | null = null): void { transport = t ?? groqTransport; budget = b; liveCalls = 0; }
export const liveCallCount = (): number => liveCalls;

/** GROQ_API_KEY, GROQ_API_KEY_2 … GROQ_API_KEY_9: every key that is set joins the rotation (the budget picks the one with most headroom). */
const apiKeys = (): string[] => [process.env.GROQ_API_KEY, ...Array.from({ length: 8 }, (_, i) => process.env[`GROQ_API_KEY_${i + 2}`])].filter((k): k is string => !!k && k.length > 10);
const retryAfterMs = (e: unknown): number => {
  const h = (e as { headers?: Record<string, string> | Headers }).headers;
  const v = h ? (typeof (h as Headers).get === "function" ? (h as Headers).get("retry-after") : (h as Record<string, string>)["retry-after"]) : null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n * 1000 : 60_000;
};
let budgetKeys = 0;
/** One budget per process; rebuilt when the number of configured keys changes, so a new key joins the rotation. */
function theBudget(): TokenBudget { const n = Math.max(1, apiKeys().length); if (!budget || budgetKeys !== n) { budget = new TokenBudget({ keys: n }); budgetKeys = n; } return budget; }

export type LlmCtx = { db?: Db; jobId?: string };
export type JsonResult<T> = { data: T; mode: LlmMode; key: string; source: "recorded" | "oracle" | "live" };

/** Check AND reserve in one synchronous step: concurrent callers cannot all pass the check before any of them counts. */
function reserveLive(): void {
  const cap = Number(process.env.LLM_LIVE_CALL_CAP);
  if (!Number.isFinite(cap) || cap <= 0) throw new NqError("E_LLM_BUDGET", "Live model calls are switched off (set LLM_LIVE_CALL_CAP with the owner's approval).");
  if (liveCalls >= cap) throw new NqError("E_LLM_BUDGET", `Live call cap of ${cap} reached.`);
  liveCalls++;
}
const MAX_WAIT_MS = Number(process.env.LLM_MAX_WAIT_MS ?? 20_000);

async function callLive(req: JsonRequest, ctx: LlmCtx, mode: LlmMode): Promise<string> {
  const keys = apiKeys();
  if (!keys.length) throw new NqError("E_AUTH", "No GROQ_API_KEY configured.");
  const b = theBudget();
  const est = estimateTokens(req.system.length + req.user.length, req.images?.length ?? 0) + (req.maxTokens ?? 1500);
  // one try per key at most: a 429 cools that key and the next key with headroom answers (round robin, inference does not stop on one key)
  for (let attempt = 0; attempt < keys.length; attempt++) {
    reserveLive();
    let reachedTransport = false;
    try {
      const slot = await b.acquire(est, { maxWaitMs: MAX_WAIT_MS });
      reachedTransport = true;
      try {
        const r = await transport(req, keys[slot.key] ?? keys[0], slot.key);
        b.settle(slot, r.usage.inTok + r.usage.outTok || est);
        if (r.remainingTokens != null) b.observeRemaining(slot, r.remainingTokens);
        if (ctx.db) await ctx.db.insert(llmCalls).values({ id: newId("llmCall"), jobId: ctx.jobId ?? null, model: req.model, inTok: r.usage.inTok, outTok: r.usage.outTok, ms: r.usage.ms, keySlot: slot.key, mode });
        return r.content;
      } catch (e) {
        b.settle(slot, est);
        if (e instanceof NqError) throw e;
        const status = (e as { status?: number }).status;
        if (status === 429) { b.cooldown(slot.key, retryAfterMs(e)); if (b.available() > 0) continue; throw new NqError("E_LLM_BUDGET"); }
        throw new NqError("E_LLM_SCHEMA", `Model call failed${status ? ` (${status})` : ""}.`);
      }
    } catch (e) {
      if (!reachedTransport) liveCalls--; // it never left this process: give the reservation back
      throw e;
    }
  }
  throw new NqError("E_LLM_BUDGET");
}

function parseWith<T>(schema: z.ZodType<T>, text: string): { ok: true; data: T } | { ok: false; error: string } {
  let json: unknown;
  try { json = JSON.parse(text); } catch { return { ok: false, error: "not valid JSON" }; }
  const r = schema.safeParse(json);
  return r.success ? { ok: true, data: r.data } : { ok: false, error: r.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
}

export async function llmJson<T>(req: JsonRequest, schema: z.ZodType<T>, ctx: LlmCtx = {}): Promise<JsonResult<T>> {
  const mode = llmMode();
  const key = fixtureKey(req);
  if (mode === "fixture") {
    const fx = readFixture(key);
    if (!fx) throw missingFixture(req, key);
    const p = parseWith(schema, typeof fx.response === "string" ? fx.response : JSON.stringify(fx.response));
    if (!p.ok) throw new NqError("E_LLM_SCHEMA", `Recorded answer does not match the schema: ${p.error}`);
    return { data: p.data, mode, key, source: fx.meta.source };
  }
  let p: ReturnType<typeof parseWith<T>> | null = null;
  let why = "";
  let truncated = false;
  try { p = parseWith(schema, await callLive(req, ctx, mode)); if (!p.ok) why = p.error; } catch (e) {
    if (e instanceof NqError && e.code === "E_LLM_SCHEMA" && (e.details?.truncated || e.details?.badJson)) { truncated = !!e.details?.truncated; why = truncated ? "the answer was cut off before the JSON ended" : "the JSON did not match the schema"; } else throw e;
  }
  if (!p || !p.ok) { // exactly one repair call, with the reason; a cut-off answer gets more room
    const room = truncated ? Math.min(6000, Math.round((req.maxTokens ?? 2500) * 1.6)) : req.maxTokens;
    p = parseWith(schema, await callLive({ ...req, maxTokens: room, user: `${req.user}\n\nYour previous answer was rejected: ${why}. Return ONLY JSON that matches the schema.` }, ctx, mode));
    if (!p.ok) throw new NqError("E_LLM_SCHEMA", `The model's answer did not match the schema (${p.error}).`);
  }
  if (mode === "record") writeFixture(req, p.data, { source: "recorded" });
  return { data: p.data, mode, key, source: "live" };
}
