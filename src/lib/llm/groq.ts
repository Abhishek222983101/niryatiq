/** The only file that talks to Groq. Strict structured output; `reasoning_effort` low for gpt-oss, none for qwen. */
import Groq from "groq-sdk";
// [CONFIRMED 13 Dec] Groq strict json_schema (constrained decoding) is supported on openai/gpt-oss-20b, openai/gpt-oss-120b and qwen/qwen3.8-27b: console.groq.com/docs/structured-outputs.
// [VERIFY at H-5] that an image input is accepted together with json_schema on qwen; if not the call fails with a 400 -> E_LLM_SCHEMA and the photo falls back to OCR alone.
import { NqError } from "@/lib/core/errors";
import type { JsonRequest, Transport } from "./types";

const clients = new Map<string, Groq>();
const clientFor = (apiKey: string): Groq => { let c = clients.get(apiKey); if (!c) { c = new Groq({ apiKey, maxRetries: 0, timeout: 40_000 }); clients.set(apiKey, c); } return c; };

export const groqTransport: Transport = async (req: JsonRequest, apiKey: string, slot: number) => {
  const started = Date.now();
  const content = req.images?.length
    ? [{ type: "text" as const, text: req.user }, ...req.images.map((b) => ({ type: "image_url" as const, image_url: { url: `data:${b[0] === 0xff ? "image/jpeg" : "image/png"};base64,${b.toString("base64")}` } }))]
    : req.user;
  const params = {
    model: req.model, temperature: 0, max_completion_tokens: req.maxTokens ?? 4096,
    reasoning_effort: req.model.includes("gpt-oss") ? "low" : "none",
    messages: [{ role: "system", content: req.system }, { role: "user", content }],
    response_format: { type: "json_schema", json_schema: { name: req.schemaName, strict: true, schema: req.schema } },
  };
  let result;
  try { result = await clientFor(apiKey).chat.completions.create(params as never).withResponse(); } catch (e) {
    const status = (e as { status?: number }).status, msg = String((e as { message?: string }).message ?? "");
    if (status === 400 && /json|schema|validate|generat/i.test(msg)) throw new NqError("E_LLM_SCHEMA", "The model's answer was not valid for the schema.", { badJson: true });
    throw e;
  }
  const { data, response } = result;
  if ((data as { choices?: Array<{ finish_reason?: string }> }).choices?.[0]?.finish_reason === "length") throw new NqError("E_LLM_SCHEMA", "The model's answer was cut off.", { truncated: true });
  const text = (data as { choices?: Array<{ message?: { content?: string | null } }> }).choices?.[0]?.message?.content;
  if (!text) throw new NqError("E_LLM_SCHEMA", "The model returned nothing.");
  const usage = (data as { usage?: { prompt_tokens?: number; completion_tokens?: number } }).usage ?? {};
  const rem = Number(response.headers.get("x-ratelimit-remaining-tokens"));
  return { content: text, usage: { inTok: usage.prompt_tokens ?? 0, outTok: usage.completion_tokens ?? 0, ms: Date.now() - started, keySlot: slot }, remainingTokens: Number.isFinite(rem) ? rem : null };
};
