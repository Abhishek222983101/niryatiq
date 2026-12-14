import { desc, gte, sql } from "drizzle-orm";
import { route } from "@/lib/platform/route";
import { jobs, llmCalls } from "@/lib/db/schema";
import { jobStats } from "@/lib/core/jobs";
import { sidecarStatus } from "@/lib/agents/customs/hs";
import { callAllowance } from "@/lib/channels/voice";

/** Owner-only status panel: queue, model calls today, HS sidecar, call allowance. Never returns a secret or a prompt. */
export const GET = route("system.get", async ({ db }) => {
  const stats = await jobStats(db);
  const recent = await db.select().from(jobs).orderBy(desc(jobs.createdAt)).limit(10);
  const day = new Date(); day.setUTCHours(0, 0, 0, 0);
  const byModel = await db.select({ model: llmCalls.model, n: sql<number>`count(*)::int` }).from(llmCalls).where(gte(llmCalls.at, day)).groupBy(llmCalls.model);
  const sc = await sidecarStatus();
  const c = await callAllowance(db);
  return { data: {
    jobs: { queued: stats.queued ?? 0, running: stats.running ?? 0, dead: stats.dead ?? 0, recent: recent.map((j) => ({ id: j.id, kind: j.kind, status: j.status, error: j.error?.message ?? null, at: j.createdAt.toISOString() })) },
    llm: { today: byModel.reduce((a, r) => a + r.n, 0), byModel: Object.fromEntries(byModel.map((r) => [r.model, r.n])) },
    sidecar: sc, calls: { enabled: c.enabled, dryRun: c.dryRun, usedToday: c.usedToday, cap: c.dailyCap },
  } };
});
