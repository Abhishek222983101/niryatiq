import { NqError } from "@/lib/core/errors";

/**
 * Token budgeter (SPEC §11). Free tier = 8,000 tokens per minute per key; we hold two keys. A request waits for headroom instead of
 * looping on 429s. The estimate is chars / 3.5 + 2,048 per image, corrected from the `x-ratelimit-remaining-tokens` header after each call.
 */
export type Slot = { key: number; at: number; est: number; id: number };
export type BudgetOpts = { keys: number; tpm?: number; windowMs?: number; now?: () => number; sleep?: (ms: number) => Promise<void> };

export const estimateTokens = (chars: number, images = 0): number => Math.ceil(chars / 3.5) + 2048 * images;

export class TokenBudget {
  private readonly tpm: number; private readonly windowMs: number; private readonly nKeys: number;
  private readonly now: () => number; private readonly sleep: (ms: number) => Promise<void>;
  private ledger: Array<{ key: number; at: number; tokens: number; id: number }> = [];
  private seq = 0;
  /** key → time until which it must not be used (the provider said 429) */
  private cooled = new Map<number, number>();
  constructor(o: BudgetOpts) {
    this.nKeys = Math.max(1, o.keys); this.tpm = o.tpm ?? 8000; this.windowMs = o.windowMs ?? 60_000;
    this.now = o.now ?? (() => Date.now()); this.sleep = o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }
  private used(key: number, t: number): number { return this.ledger.filter((e) => e.key === key && t - e.at < this.windowMs).reduce((a, e) => a + e.tokens, 0); }
  headroom(key: number): number { return this.tpm - this.used(key, this.now()); }

  /**
   * Reserve `est` tokens on the key with the most headroom. A request that can never fit a window is refused (callers chunk);
   * waiting longer than `maxWaitMs` is refused too, so a serverless job is re-queued instead of being killed mid-sleep.
   */
  async acquire(est: number, opts: { maxWaitMs?: number } = {}): Promise<Slot> {
    if (est > this.tpm) throw new NqError("E_LLM_BUDGET", `A request of ~${est} tokens cannot fit the ${this.tpm}-token minute window; it must be split.`, { estimate: est, tpm: this.tpm });
    const need = est;
    const started = this.now();
    for (;;) {
      const t = this.now();
      this.ledger = this.ledger.filter((e) => t - e.at < this.windowMs);
      let best = 0, bestRoom = -Infinity;
      for (let k = 0; k < this.nKeys; k++) { if ((this.cooled.get(k) ?? 0) > t) continue; const room = this.tpm - this.used(k, t); if (room > bestRoom) { bestRoom = room; best = k; } }
      if (bestRoom >= need) { const id = ++this.seq; this.ledger.push({ key: best, at: t, tokens: est, id }); return { key: best, at: t, est, id }; }
      // wait until the oldest entries on the least-loaded key age out
      let wait = Infinity;
      for (const until of this.cooled.values()) if (until > t) wait = Math.min(wait, until - t);
      for (let k = 0; k < this.nKeys; k++) {
        if ((this.cooled.get(k) ?? 0) > t) continue;
        const entries = this.ledger.filter((e) => e.key === k).sort((a, b) => a.at - b.at);
        let room = this.tpm - this.used(k, t);
        for (const e of entries) { room += e.tokens; if (room >= need) { wait = Math.min(wait, e.at + this.windowMs - t); break; } }
      }
      const pause = Math.max(50, Math.min(Number.isFinite(wait) ? wait : 1000, 60_000));
      if (opts.maxWaitMs !== undefined && t - started + pause > opts.maxWaitMs) throw new NqError("E_LLM_BUDGET", "Busy reading other files; this one is queued.", { retryInMs: pause });
      await this.sleep(pause);
    }
  }
  /** The provider answered 429 for this key: skip it until `ms` from now (its own Retry-After, or a minute). */
  cooldown(key: number, ms: number): void { this.cooled.set(key, this.now() + Math.max(1000, Math.min(ms, 24 * 3600_000))); }
  /** keys that may be used right now */
  available(): number { const t = this.now(); let n = 0; for (let k = 0; k < this.nKeys; k++) if ((this.cooled.get(k) ?? 0) <= t) n++; return n; }
  /** Replace the estimate with what the call really used. */
  settle(slot: Slot, actualTokens: number): void { const e = this.ledger.find((x) => x.id === slot.id); if (e) e.tokens = actualTokens; }
  /** The provider says this many tokens remain in the window: trust it over our own sum. */
  observeRemaining(slot: Slot, remaining: number): void {
    const t = this.now();
    const ours = this.tpm - this.used(slot.key, t);
    if (remaining < ours) this.ledger.push({ key: slot.key, at: t, tokens: ours - remaining, id: ++this.seq });
  }
}
