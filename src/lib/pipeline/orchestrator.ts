/**
 * The job runner. Handlers register themselves from each module's `register.ts` (T1 and T3 files),
 * so nobody edits this file to add a handler. `runJobs` is called by:
 *   (a) `after()` in the route that enqueued work, (b) POST /api/internal/jobs/run, (c) `pnpm worker`.
 */
import type { Db, DbOrTx } from "@/lib/db/client";
import { claimJob, completeJob, failJob, enqueue, type EnqueueSpec, type JobRow } from "@/lib/core/jobs";
import { NqError } from "@/lib/core/errors";
import type { JobKind } from "@/lib/core/types";

export type JobContext = { db: Db; job: JobRow; enqueue: (spec: EnqueueSpec) => Promise<JobRow | null> };
export type JobHandler = (ctx: JobContext) => Promise<void>;
export type HandlerRegistry = { on(kind: JobKind, handler: JobHandler): void; get(kind: JobKind): JobHandler | undefined; kinds(): JobKind[] };

export function createRegistry(): HandlerRegistry {
  const map = new Map<JobKind, JobHandler>();
  return {
    on(kind, handler) { if (map.has(kind)) throw new Error(`handler for ${kind} registered twice`); map.set(kind, handler); },
    get: (kind) => map.get(kind),
    kinds: () => [...map.keys()],
  };
}

export type RunResult = { ran: number; done: number; retried: number; dead: number; elapsedMs: number; stoppedBy: "empty" | "budget" | "max" };

/** Claims and runs jobs until the time budget (default 20 s, each job is < 25 s by design) or `max` is reached. */
export async function runJobs(db: Db, registry: HandlerRegistry, opts: { budgetMs?: number; max?: number; kinds?: readonly JobKind[]; lanes?: number } = {}): Promise<RunResult> {
  const started = Date.now();
  const budget = opts.budgetMs ?? 20_000;
  const max = opts.max ?? 25;
  const res: RunResult = { ran: 0, done: 0, retried: 0, dead: 0, elapsedMs: 0, stoppedBy: "empty" };
  // several lanes claim jobs side by side (claimJob uses FOR UPDATE SKIP LOCKED; the examiner locks per shipment), so eight
  // dropped papers are parsed and read about four at a time instead of one after another (owner: "fast-track reading", 13 Dec)
  const lanes = Math.max(1, opts.lanes ?? Number(process.env.JOB_LANES ?? (process.env.DB_DRIVER === "pglite" ? 1 : 4)));
  await Promise.all(Array.from({ length: lanes }, () => lane()));
  res.elapsedMs = Date.now() - started;
  return res;

  async function lane(): Promise<void> {
  while (true) {
    if (res.ran >= max) { res.stoppedBy = "max"; break; }
    if (Date.now() - started > budget) { res.stoppedBy = "budget"; break; }
    const job = await claimJob(db, { kinds: opts.kinds });
    if (!job) break;
    res.ran++;
    const handler = registry.get(job.kind as JobKind);
    try {
      if (!handler) throw new NqError("E_NOT_BUILT", `no handler registered for ${job.kind}`);
      await handler({ db, job, enqueue: (spec) => enqueue(db as DbOrTx, spec) });
      await completeJob(db, job.id);
      res.done++;
    } catch (e) {
      const outcome = await failJob(db, job, e);
      if (outcome === "dead") res.dead++; else res.retried++;
    }
  }
  }
}
