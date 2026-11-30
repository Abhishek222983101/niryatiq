import { createHash } from "node:crypto";
import { z } from "zod";
import fixtures from "@data/fixtures/fixtures.json";
import { allowLiveCall } from "./ratelimit";

/**
 * One door to the model.
 * LLM_MODE:
 *  - fixture: recorded answers only (dev, tests). A miss throws LlmUnavailable.
 *  - live:    recorded answer if one exists, otherwise a protected live call.
 *  - record:  always call live and save the answer (owner-run script only).
 * The API key is read here and only here; it never reaches the client bundle.
 */
export const MODELS = { reason: "openai/gpt-oss-120b", fast: "openai/gpt-oss-20b", guard: "meta-llama/llama-prompt-guard-2-86m" } as const;

export class LlmUnavailable extends Error {}
export class LlmBlocked extends Error {}

type Mode = "fixture" | "live" | "record";
const mode = (): Mode => {
  const m = process.env.LLM_MODE;
  return m === "live" || m === "record" ? m : "fixture";
};

const store = fixtures as Record<string, unknown>;
export const fixtureKey = (model: string, system: string, user: string) =>
  createHash("sha1").update(`${model}\n${system}\n${user}`).digest("hex");

async function groq(body: Record<string, unknown>, timeoutMs = 15000): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new LlmUnavailable("No model key configured");
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new LlmUnavailable(`Model call failed (${res.status})${process.env.LLM_DEBUG ? " " + (await res.text()).slice(0, 300) : ""}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new LlmUnavailable("Empty model response");
  return content;
}

/** Prompt-injection screen on untrusted user text before it reaches a model. */
async function screen(text: string) {
  const score = Number(await groq({ model: MODELS.guard, messages: [{ role: "user", content: text }] }, 5000));
  if (Number.isFinite(score) && score > 0.8) throw new LlmBlocked("That text looks like an instruction to the AI, not a product description.");
}

export async function callJSON<T extends z.ZodType>(opts: {
  name: string;
  model: (typeof MODELS)["reason" | "fast"];
  system: string;
  user: string;
  schema: T;
  untrusted: string;
  ip?: string;
}): Promise<z.infer<T>> {
  const key = fixtureKey(opts.model, opts.system, opts.user);
  const m = mode();
  if ((m !== "record" || !process.env.RECORD_FORCE) && key in store) return opts.schema.parse(store[key]);
  if (m === "fixture") throw new LlmUnavailable("No recorded answer for this input");

  if (m === "live" && !allowLiveCall(opts.ip ?? "anon")) throw new LlmUnavailable("Live AI limit reached; using keyword search");
  await screen(opts.untrusted);
  const raw = await groq({
    model: opts.model,
    temperature: 0,
    reasoning_effort: "low",
    max_completion_tokens: 1200,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: opts.name, strict: true, schema: z.toJSONSchema(opts.schema) },
    },
  });
  const parsed = opts.schema.parse(JSON.parse(raw));
  if (m === "record") await saveFixture(key, parsed);
  return parsed;
}

async function saveFixture(key: string, value: unknown) {
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const file = path.join(process.cwd(), "data/fixtures/fixtures.json");
  const cur = JSON.parse(await fs.readFile(file, "utf8")) as Record<string, unknown>;
  cur[key] = value;
  store[key] = value;
  await fs.writeFile(file, JSON.stringify(cur, null, 1) + "\n");
}
