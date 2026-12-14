/**
 * Postgres job queue (D-F06). Durable, serverless-safe, no extra vendor.
 *  - enqueue: idempotent through `dedupe_key` (unique while queued/running)
 *  - claim:   one statement, `FOR UPDATE SKIP LOCKED`, so two runners never take the same job
 *  - fail:    back-off 2 s / 8 s / 30 s, then `dead` plus a visible `job.failed` event
 * Job timing uses REAL time. The demo clock only shifts product deadlines, never infrastructure.
 */
import { and, eq, sql } from "drizzle-orm";
import type { DbOrTx } from "@/lib/db/client";
import { jobs } from "@/lib/db/schema";
import { appendEvent, SYSTEM } from "./events";
import { newId } from "./ids";
import { isNqError } from "./errors";
import type { JobKind } from "./types";

export type JobRow = typeof jobs.$inferSelect;
export const MAX_ATTEMPTS = 3;
export const BACKOFF_MS = [2_000, 8_000, 30_000] as const;
/** a job stuck in `running` this long is considered abandoned (the serverless function died) and is re-claimed */
export const STALE_RUNNING_MS = 120_000;

export type EnqueueSpec = { kind: JobKind; payload?: Record<string, unknown>; dedupeKey?: string; delayMs?: number };

/** Returns the new job, or null when an identical job (same dedupe key) is already queued or running. */
export async function enqueue(db: DbOrTx, spec: EnqueueSpec): Promise<JobRow | null> {
  const [row] = await db.insert(jobs).values({
    id: newId("job"), kind: spec.kind, payload: spec.payload ?? {}, dedupeKey: spec.dedupeKey ?? null,
    runAfter: new Date(Date.now() + (spec.delayMs ?? 0)),
  }).onConflictDoNothing().returning();
  return row ?? null;
}

export async function claimJob(db: DbOrTx, opts: { kinds?: readonly JobKind[]; at?: Date } = {}): Promise<JobRow | null> {
  const at = opts.at ?? new Date();
  const stale = new Date(at.getTime() - STALE_RUNNING_MS);
  const kindFilter = opts.kinds?.length ? sql` and kind in (${sql.join(opts.kinds.map((k) => sql`${k}`), sql`, `)})` : sql``;
  const [row] = await db.update(jobs)
    .set({ status: "running", lockedAt: at, attempts: sql`${jobs.attempts} + 1` })
    .where(eq(jobs.id, sql`(select id from jobs where ((status = 'queued' and run_after <= ${at.toISOString()}::timestamptz) or (status = 'running' and locked_at < ${stale.toISOString()}::timestamptz))${kindFilter} order by created_at limit 1 for update skip locked)`))
    .returning();
  return row ?? null;
}

export async function completeJob(db: DbOrTx, id: string): Promise<void> {
  await db.update(jobs).set({ status: "done", lockedAt: null, error: null }).where(eq(jobs.id, id));
}

/** Retry with back-off, or mark dead and tell the user's timeline. A non-retryable error (E_NOT_BUILT, E_FIXTURE_MISSING) goes straight to dead. */
export async function failJob(db: DbOrTx, job: JobRow, err: unknown, opts: { retryable?: boolean } = {}): Promise<"queued" | "dead"> {
  const code = isNqError(err) ? err.code : "E_INTERNAL";
  const message = (err instanceof Error ? err.message : String(err)).slice(0, 500);
  const retryable = (opts.retryable ?? true) && code !== "E_NOT_BUILT" && code !== "E_FIXTURE_MISSING";
  if (retryable && job.attempts < MAX_ATTEMPTS) {
    await db.update(jobs).set({ status: "queued", lockedAt: null, error: { code, message }, runAfter: new Date(Date.now() + BACKOFF_MS[Math.min(job.attempts - 1, BACKOFF_MS.length - 1)]) }).where(eq(jobs.id, job.id));
    return "queued";
  }
  await db.update(jobs).set({ status: "dead", lockedAt: null, error: { code, message } }).where(eq(jobs.id, job.id));
  const shipmentId = typeof job.payload?.shipmentId === "string" ? job.payload.shipmentId : null;
  const orgId = typeof job.payload?.orgId === "string" ? job.payload.orgId : null;
  if (orgId) await appendEvent(db, { orgId, shipmentId, type: "job.failed", actor: SYSTEM, data: { jobId: job.id, kind: job.kind, code, attempts: job.attempts } });
  return "dead";
}

export async function jobStats(db: DbOrTx): Promise<Record<string, number>> {
  const rows = await db.select({ status: jobs.status, n: sql<number>`count(*)::int` }).from(jobs).groupBy(jobs.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.n]));
}

/** Job kinds whose result can still change a shipment's Go / No-Go (reading, checking, the customs desk). Deadline reminders, the search index and webhooks cannot. */
export const VERDICT_JOB_KINDS = ["mailroom.ingest_message", "mailroom.classify", "reader.parse", "reader.extract", "examiner.check", "customs.assess"] as const;

/**
 * Jobs still queued or running. `verdictOnly`: only kinds that can change the verdict and that are due within a minute, so a
 * deadline reminder scheduled for next week never keeps a shipment "checking" (W1.2 follow-up, 13 Dec).
 */
export async function pendingJobCount(db: DbOrTx, filter?: { shipmentId?: string; verdictOnly?: boolean }): Promise<number> {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(jobs)
    .where(and(
      sql`status in ('queued','running')`,
      filter?.shipmentId ? sql`payload->>'shipmentId' = ${filter.shipmentId}` : undefined,
      filter?.verdictOnly ? sql`kind in (${sql.join(VERDICT_JOB_KINDS.map((k) => sql`${k}`), sql`, `)}) and run_after <= now() + interval '60 seconds'` : undefined,
    ));
  return r.n;
}

/** When the next queued job becomes due (null when the queue is empty). Lets a short-lived runner wait out a small delay. */
export async function nextRunAfter(db: DbOrTx): Promise<Date | null> {
  const [r] = await db.select({ at: sql<Date | null>`min(${jobs.runAfter})` }).from(jobs).where(sql`${jobs.status} = 'queued'`);
  return r?.at ? new Date(r.at) : null;
}
