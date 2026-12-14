/**
 * Run queued jobs right after this response (best effort, SPEC §1: the queue stays the durable path).
 * `runSoon` also waits out short delays (the 3 s debounce on examiner.check, a 2 s retry), because on a serverless host nothing
 * else would run a job that becomes due a few seconds after the request ended. Longer delays (the ladder at +2 min, webhook
 * retries) are picked up by the next kick: every presence beat of an open workspace kicks (W1.1, 13 Dec).
 */
import { after } from "next/server";
import { getDb, type Db } from "@/lib/db/client";
import { nextRunAfter } from "@/lib/core/jobs";
import { runJobs } from "./orchestrator";
import { buildRegistry } from "./registry";

const WAIT_UP_TO_MS = 6_000;

export async function runSoon(db: Db, budgetMs = 20_000): Promise<number> {
  const started = Date.now();
  let ran = 0;
  for (;;) {
    const left = budgetMs - (Date.now() - started);
    if (left <= 0) break;
    ran += (await runJobs(db, buildRegistry(), { budgetMs: left, max: 50 })).ran;
    const next = await nextRunAfter(db);
    if (!next) break;
    const wait = next.getTime() - Date.now();
    if (wait > WAIT_UP_TO_MS || wait > budgetMs - (Date.now() - started) - 1_000) break;
    if (wait > 0) await new Promise((r) => setTimeout(r, wait + 50));
  }
  return ran;
}

export function kickJobs(): void {
  try {
    after(async () => { try { await runSoon(getDb()); } catch (e) { console.error("[kick] job run failed:", e instanceof Error ? e.message : e); } });
  } catch { /* outside a request (tests, scripts): the worker or /api/internal/jobs/run will pick the work up */ }
}
