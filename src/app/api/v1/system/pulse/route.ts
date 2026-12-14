import { and, desc, eq, gt, inArray } from "drizzle-orm";
import { route } from "@/lib/platform/route";
import { auditEvents, jobs, shipments } from "@/lib/db/schema";

/**
 * The live architecture page polls this every 1.5 s: the last 40 agent runs from the job queue and the org's audit events after
 * `after`. Kinds, statuses, times and shipment refs only: never a payload, a prompt or a secret.
 */
export const GET = route<{ after?: number }, undefined>("system.pulse", async ({ db, principal, query }) => {
  const recentJobs = await db.select({ id: jobs.id, kind: jobs.kind, status: jobs.status, attempts: jobs.attempts, at: jobs.createdAt, lockedAt: jobs.lockedAt, payload: jobs.payload })
    .from(jobs).orderBy(desc(jobs.createdAt)).limit(40);
  const after = query.after ?? 0;
  const evs = await db.select({ seq: auditEvents.seq, type: auditEvents.type, actor: auditEvents.actor, shipmentId: auditEvents.shipmentId, at: auditEvents.at })
    .from(auditEvents).where(and(eq(auditEvents.orgId, principal.orgId), gt(auditEvents.seq, after))).orderBy(desc(auditEvents.seq)).limit(after ? 200 : 60);
  const ids = [...new Set([...evs.map((e) => e.shipmentId), ...recentJobs.map((j) => String((j.payload as { shipmentId?: string })?.shipmentId ?? ""))].filter(Boolean))] as string[];
  const refs = ids.length ? await db.select({ id: shipments.id, ref: shipments.ref }).from(shipments).where(and(eq(shipments.orgId, principal.orgId), inArray(shipments.id, ids))) : [];
  const refOf = new Map(refs.map((r) => [r.id, r.ref]));
  const mine = recentJobs.filter((j) => { const sid = (j.payload as { shipmentId?: string })?.shipmentId; return !sid || refOf.has(sid); });
  const events = evs.reverse();
  return { data: {
    now: new Date().toISOString(),
    jobs: mine.reverse().map((j) => ({ id: j.id, kind: j.kind, status: j.status, attempts: j.attempts, at: j.at.toISOString(), startedAt: j.lockedAt ? j.lockedAt.toISOString() : null, shipmentRef: refOf.get(String((j.payload as { shipmentId?: string })?.shipmentId ?? "")) ?? null })),
    events: events.map((e) => ({ seq: e.seq, type: e.type, actor: e.actor, shipmentRef: e.shipmentId ? refOf.get(e.shipmentId) ?? null : null, at: e.at.toISOString() })),
    lastSeq: events.length ? events[events.length - 1].seq : after,
  } };
});
