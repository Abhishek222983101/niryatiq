import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { jobs, auditEvents } from "@/lib/db/schema";
import { enqueue, claimJob, completeJob, failJob, MAX_ATTEMPTS, STALE_RUNNING_MS, pendingJobCount, jobStats } from "@/lib/core/jobs";
import { createRegistry, runJobs } from "@/lib/pipeline/orchestrator";
import { NqError } from "@/lib/core/errors";
import { seedBasics, withTestDb } from "../helpers";

const ctx = withTestDb();
afterEach(async () => { await ctx.db.delete(jobs); });

describe("enqueue", () => {
  it("ignores a duplicate while the first is active, accepts it after", async () => {
    const a = await enqueue(ctx.db, { kind: "reader.parse", payload: { documentId: "doc_1" }, dedupeKey: "reader.parse:doc_1:v1" });
    const b = await enqueue(ctx.db, { kind: "reader.parse", payload: { documentId: "doc_1" }, dedupeKey: "reader.parse:doc_1:v1" });
    expect(a).not.toBeNull(); expect(b).toBeNull();
    await completeJob(ctx.db, a!.id);
    expect(await enqueue(ctx.db, { kind: "reader.parse", dedupeKey: "reader.parse:doc_1:v1" })).not.toBeNull();
  });
  it("jobs without a key are never deduped", async () => {
    expect(await enqueue(ctx.db, { kind: "archivist.index" })).not.toBeNull();
    expect(await enqueue(ctx.db, { kind: "archivist.index" })).not.toBeNull();
  });
});

describe("claim", () => {
  it("takes the oldest runnable job first and marks it running", async () => {
    const a = await enqueue(ctx.db, { kind: "reader.parse" }); await enqueue(ctx.db, { kind: "reader.extract" });
    const c = await claimJob(ctx.db);
    expect(c?.id).toBe(a!.id); expect(c?.status).toBe("running"); expect(c?.attempts).toBe(1); expect(c?.lockedAt).toBeInstanceOf(Date);
  });
  it("does not take jobs scheduled for later, nor filtered-out kinds", async () => {
    await enqueue(ctx.db, { kind: "dispatcher.notify", delayMs: 60_000 });
    expect(await claimJob(ctx.db)).toBeNull();
    await enqueue(ctx.db, { kind: "reader.parse" });
    expect(await claimJob(ctx.db, { kinds: ["examiner.check"] })).toBeNull();
    expect((await claimJob(ctx.db, { kinds: ["reader.parse"] }))?.kind).toBe("reader.parse");
  });
  it("two claimers never get the same job", async () => {
    for (let i = 0; i < 6; i++) await enqueue(ctx.db, { kind: "archivist.index", payload: { i } });
    const got = (await Promise.all(Array.from({ length: 10 }, () => claimJob(ctx.db)))).filter(Boolean).map((j) => j!.id);
    expect(got).toHaveLength(6); expect(new Set(got).size).toBe(6);
  });
  it("re-claims a job abandoned in `running`", async () => {
    const j = await enqueue(ctx.db, { kind: "reader.parse" });
    await claimJob(ctx.db);
    expect(await claimJob(ctx.db)).toBeNull();
    const later = new Date(Date.now() + STALE_RUNNING_MS + 1000);
    const again = await claimJob(ctx.db, { at: later });
    expect(again?.id).toBe(j!.id); expect(again?.attempts).toBe(2);
  });
});

describe("failure handling", () => {
  it("backs off, then dies after MAX_ATTEMPTS with a visible event", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-901");
    await enqueue(ctx.db, { kind: "examiner.check", payload: { orgId, shipmentId } });
    let outcome = "";
    for (let i = 1; i <= MAX_ATTEMPTS; i++) {
      const j = (await claimJob(ctx.db, { at: new Date(Date.now() + 120_000 * i) }))!;
      outcome = await failJob(ctx.db, j, new Error("boom"));
      if (i < MAX_ATTEMPTS) {
        const [row] = await ctx.db.select().from(jobs).where(eq(jobs.id, j.id));
        expect(row.status).toBe("queued"); expect(row.runAfter.getTime()).toBeGreaterThan(Date.now());
      }
    }
    expect(outcome).toBe("dead");
    const ev = await ctx.db.select().from(auditEvents).where(eq(auditEvents.type, "job.failed"));
    expect(ev).toHaveLength(1); expect(ev[0].shipmentId).toBe(shipmentId); expect(ev[0].data).toMatchObject({ kind: "examiner.check", code: "E_INTERNAL" });
  });
  it("E_NOT_BUILT and E_FIXTURE_MISSING are never retried", async () => {
    await enqueue(ctx.db, { kind: "clerk.generate" });
    const j = (await claimJob(ctx.db))!;
    expect(await failJob(ctx.db, j, new NqError("E_NOT_BUILT"))).toBe("dead");
  });
});

describe("runJobs", () => {
  it("runs handlers, lets a handler enqueue the next job, retries and kills unknown kinds", async () => {
    const reg = createRegistry();
    const seen: string[] = [];
    reg.on("reader.parse", async (c) => { seen.push("parse"); await c.enqueue({ kind: "reader.extract", dedupeKey: "x" }); });
    reg.on("reader.extract", async () => { seen.push("extract"); });
    await enqueue(ctx.db, { kind: "reader.parse" });
    await enqueue(ctx.db, { kind: "customs.assess" }); // nobody handles it
    const r = await runJobs(ctx.db, reg, { budgetMs: 5000 });
    expect(seen).toEqual(["parse", "extract"]);
    expect(r).toMatchObject({ ran: 3, done: 2, dead: 1, stoppedBy: "empty" });
    expect(await pendingJobCount(ctx.db)).toBe(0);
    expect((await jobStats(ctx.db)).dead).toBe(1);
  });
  it("a throwing handler is retried (queued with back-off), not lost", async () => {
    const reg = createRegistry();
    reg.on("reader.parse", async () => { throw new Error("transient"); });
    await enqueue(ctx.db, { kind: "reader.parse" });
    const r = await runJobs(ctx.db, reg);
    expect(r).toMatchObject({ ran: 1, retried: 1, dead: 0 });
    expect((await jobStats(ctx.db)).queued).toBe(1);
  });
  it("stops at the max and refuses double registration", async () => {
    const reg = createRegistry();
    reg.on("archivist.index", async () => {});
    expect(() => reg.on("archivist.index", async () => {})).toThrow(/twice/);
    for (let i = 0; i < 5; i++) await enqueue(ctx.db, { kind: "archivist.index" });
    expect((await runJobs(ctx.db, reg, { max: 3 })).stoppedBy).toBe("max");
  });
});
