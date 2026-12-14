/** Embeddings from the sidecar (`/v1/embed`, 384-d bge-small). Optional: no sidecar, a slow one or a wrong answer means `null` and search stays on keywords. */
type Env = Record<string, string | undefined>;
export type EmbedDeps = { env?: Env; fetchFn?: typeof fetch };

export async function embedTexts(texts: string[], deps: EmbedDeps = {}): Promise<number[][] | null> {
  const env = deps.env ?? process.env;
  const url = (env.HS_MODEL_URL ?? "").replace(/\/+$/, "");
  if (!url || texts.length === 0 || env.EMBED_MODE === "off") return null; // its own switch: HS_MODEL_MODE is about the classifier, not about search
  try {
    const res = await (deps.fetchFn ?? fetch)(`${url}/v1/embed`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${env.HS_SIDECAR_TOKEN ?? ""}` }, body: JSON.stringify({ texts }), signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    const j = (await res.json()) as { dim?: number; embeddings?: unknown };
    const e = j.embeddings;
    if (j.dim !== 384 || !Array.isArray(e) || e.length !== texts.length) return null;
    if (!e.every((v) => Array.isArray(v) && v.length === 384 && v.every((x) => typeof x === "number" && Number.isFinite(x)))) return null;
    return e as number[][];
  } catch { return null; }
}
