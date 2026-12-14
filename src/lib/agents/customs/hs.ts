/**
 * HS suggestion (SPEC §7.1). Calls our sidecar (`niryat-hs-v1`) when configured, otherwise falls back to the round-1 keyword search and says so.
 * URL precedence: orgs.settings.hsModelUrl, then HS_MODEL_URL, then fallback (D-F41). Bearer HS_SIDECAR_TOKEN (never INTERNAL_SECRET).
 * 2.5 s timeout and one retry. Model output never overwrites a printed HS code; it only raises HSC-003.
 */
import { z } from "zod";
import { searchHs } from "@/lib/hs/search";
import type { HsSuggestResult } from "@/lib/platform/schemas";

const TIMEOUT_MS = 2500;
const Hs6Item = z.object({ code: z.string(), p: z.number(), desc: z.string().optional() });
const SidecarItem = z.object({
  hs6: z.array(Hs6Item), hs4: z.array(z.object({ code: z.string(), p: z.number() })), abstain: z.boolean(), tau: z.number().nullable(),
  neighbours: z.array(z.object({ source: z.string(), text: z.string(), hs6: z.string(), score: z.number().optional() })),
  india8: z.array(z.object({ code: z.string(), desc: z.string(), score: z.number() })),
});
export const SidecarResponse = z.object({ model: z.string(), version: z.string(), items: z.array(SidecarItem).min(1) });
export type SidecarResponse = z.infer<typeof SidecarResponse>;
export type Hs = z.infer<typeof HsSuggestResult>;

export type HsOptions = { hsModelUrl?: string | null; fetchFn?: typeof fetch; env?: Record<string, string | undefined>; timeoutMs?: number };

export function sidecarConfig(o: HsOptions = {}): { mode: "sidecar" | "off"; url: string | null; token: string | null } {
  const env = o.env ?? process.env;
  const mode = env.HS_MODEL_MODE === "sidecar" ? "sidecar" : "off";
  const url = (o.hsModelUrl || env.HS_MODEL_URL || "").replace(/\/+$/, "") || null;
  return { mode, url: mode === "sidecar" ? url : null, token: env.HS_SIDECAR_TOKEN || null };
}

async function callSidecar(url: string, token: string, texts: string[], k: number, f: typeof fetch, timeoutMs: number): Promise<SidecarResponse> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await f(`${url}/v1/classify`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ texts, k }), signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) throw new Error(`sidecar ${res.status}`);
      return SidecarResponse.parse(await res.json());
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

/** Round-1 keyword fallback, shaped like the sidecar answer. Labelled `fallback: true` so the UI says "fallback: rules". */
export function fallbackSuggest(description: string): Hs {
  const hits = searchHs(description, 8);
  const sum = hits.slice(0, 5).reduce((s, h) => s + h.score, 0) || 1;
  const by6 = new Map<string, number>();
  for (const h of hits.slice(0, 5)) by6.set(h.line.hs8.slice(0, 6), (by6.get(h.line.hs8.slice(0, 6)) ?? 0) + h.score / sum);
  const hs6 = [...by6].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([code, p]) => ({ code, p: Math.round(p * 1000) / 1000 }));
  const by4 = new Map<string, number>();
  for (const [c, p] of by6) by4.set(c.slice(0, 4), (by4.get(c.slice(0, 4)) ?? 0) + p);
  return {
    model: "rules-keyword", version: "round-1", fallback: true, abstain: hs6.length === 0 || hs6[0].p < 0.4, tau: null,
    hs6, hs4: [...by4].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([code, p]) => ({ code, p: Math.round(p * 1000) / 1000 })),
    india8: hits.slice(0, 3).map((h) => ({ code: h.line.hs8, desc: h.line.description, score: Math.round(h.score * 1000) / 1000 })), neighbours: [], latencyMs: null,
  };
}

export async function suggestHs(description: string, o: HsOptions = {}): Promise<Hs> {
  const cfg = sidecarConfig(o);
  if (cfg.mode !== "sidecar" || !cfg.url || !cfg.token) return fallbackSuggest(description);
  const t0 = Date.now();
  try {
    const r = await callSidecar(cfg.url, cfg.token, [description], 3, o.fetchFn ?? fetch, o.timeoutMs ?? TIMEOUT_MS);
    const it = r.items[0];
    return {
      model: r.model, version: r.version, fallback: false, abstain: it.abstain, tau: it.tau,
      hs6: it.hs6.map(({ code, p }) => ({ code, p })), hs4: it.hs4, india8: it.india8,
      neighbours: it.neighbours.map(({ source, text, hs6 }) => ({ source, text, hs6 })), latencyMs: Date.now() - t0,
    };
  } catch {
    return fallbackSuggest(description); // unavailable, slow, or malformed: never block the shipment
  }
}

/** For GET /system: is the sidecar configured and answering? */
export async function sidecarStatus(o: HsOptions = {}): Promise<{ mode: "sidecar" | "off"; configured: boolean; healthy: boolean | null }> {
  const cfg = sidecarConfig(o);
  if (cfg.mode !== "sidecar") return { mode: "off", configured: false, healthy: null };
  if (!cfg.url) return { mode: "sidecar", configured: false, healthy: null };
  try {
    const r = await (o.fetchFn ?? fetch)(`${cfg.url}/health`, { signal: AbortSignal.timeout(o.timeoutMs ?? TIMEOUT_MS) });
    return { mode: "sidecar", configured: true, healthy: r.ok };
  } catch { return { mode: "sidecar", configured: true, healthy: false }; }
}
