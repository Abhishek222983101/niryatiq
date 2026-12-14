export type LlmMode = "fixture" | "record" | "live";
export const MODELS_V2 = { text: "openai/gpt-oss-120b", vision: "qwen/qwen3.8-27b", fast: "openai/gpt-oss-20b" } as const;
export type LlmModel = (typeof MODELS_V2)[keyof typeof MODELS_V2];

export type JsonRequest = {
  model: string; system: string; user: string;
  /** JSON-schema name + body for strict structured output (Groq `strict: true`: every property required, additionalProperties false) */
  schemaName: string; schema: Record<string, unknown>;
  /** vision only: PNG/JPEG bytes (≤ 3 per request) */
  images?: Buffer[];
  maxTokens?: number;
};

export type LlmUsage = { inTok: number; outTok: number; ms: number; keySlot: number };
export type TransportResult = { content: string; usage: LlmUsage; remainingTokens?: number | null };
export type Transport = (req: JsonRequest, apiKey: string, slot: number) => Promise<TransportResult>;

export type FixtureMeta = { source: "recorded" | "oracle"; model: string; schemaName: string; at: string; note?: string };
export type FixtureFile = { key: string; meta: FixtureMeta; response: unknown };
