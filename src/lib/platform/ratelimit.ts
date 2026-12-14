/**
 * Rate limit (API §1): 60 requests a minute per key; callers without a key (the host shell, the public demo) are counted per IP with a higher ceiling
 * because the screen itself polls. Fixed one-minute window, in memory per warm instance: enough to stop a loop or a scraper, not a billing meter.
 * Headers follow the IETF draft: RateLimit-Limit / -Remaining / -Reset (seconds until the window ends).
 */
import { NqError } from "@/lib/core/errors";

export const KEY_LIMIT = 60;
export const SESSION_LIMIT = Number(process.env.RATE_LIMIT_SESSION ?? 600);
const WINDOW_MS = 60_000;
type Win = { start: number; n: number };
const wins = new Map<string, Win>();

export type RateInfo = { limit: number; remaining: number; reset: number };
export function rateHeaders(r: RateInfo, extra: Record<string, string> = {}): Record<string, string> {
  return { "RateLimit-Limit": String(r.limit), "RateLimit-Remaining": String(r.remaining), "RateLimit-Reset": String(r.reset), ...extra };
}

/** Counts one request. Throws E_RATE_LIMIT (with `details.rate`) when the window is full. */
export function takeToken(id: string, limit: number, nowMs = Date.now()): RateInfo {
  let w = wins.get(id);
  if (!w || nowMs - w.start >= WINDOW_MS) { w = { start: nowMs, n: 0 }; wins.set(id, w); }
  const reset = Math.max(1, Math.ceil((w.start + WINDOW_MS - nowMs) / 1000));
  if (w.n >= limit) throw new NqError("E_RATE_LIMIT", undefined, { rate: { limit, remaining: 0, reset } });
  w.n++;
  if (wins.size > 10_000) for (const [k, v] of wins) if (nowMs - v.start >= WINDOW_MS) wins.delete(k);
  return { limit, remaining: limit - w.n, reset };
}
export const __resetRateLimit = (): void => wins.clear();
