/**
 * The audit trail (DATA-MODEL `audit_events`, append-only) and the live feed the UI polls (`?after=<seq>`).
 * Every state change in the system calls `appendEvent` in the SAME transaction as the change itself.
 */
import { and, asc, eq, gt, or, sql } from "drizzle-orm";
import type { DbOrTx } from "@/lib/db/client";
import { auditEvents, jobs, webhookDeliveries, webhookEndpoints } from "@/lib/db/schema";
import { now } from "./clock";
import { newId } from "./ids";
import type { Actor, AuditEvent } from "./types";

export type NewEvent = { orgId: string; shipmentId?: string | null; type: string; actor: Actor; data?: Record<string, unknown> };

type EventRow = typeof auditEvents.$inferSelect;
export const toAuditEvent = (r: EventRow): AuditEvent => ({ seq: r.seq, id: r.id, shipmentId: r.shipmentId, type: r.type, actor: r.actor, data: r.data, at: r.at.toISOString() });

export const SYSTEM: Actor = { kind: "system", id: "system" };
export const agent = (id: string): Actor => ({ kind: "agent", id });
export const user = (id: string): Actor => ({ kind: "user", id });

export async function appendEvent(db: DbOrTx, e: NewEvent): Promise<AuditEvent> {
  const [row] = await db.insert(auditEvents).values({
    id: newId("event"), orgId: e.orgId, shipmentId: e.shipmentId ?? null, type: e.type, actor: e.actor, data: e.data ?? {}, at: now(),
  }).returning();
  await fanOutWebhooks(db, row);
  return toAuditEvent(row);
}

/**
 * For every active endpoint subscribed to this event type, create a pending delivery and queue `webhook.deliver`.
 * (Signing, HTTP and retry back-off live in platform/register.ts, T3, D-F41.)
 */
async function fanOutWebhooks(db: DbOrTx, ev: EventRow): Promise<void> {
  const endpoints = await db.select({ id: webhookEndpoints.id }).from(webhookEndpoints)
    .where(and(eq(webhookEndpoints.orgId, ev.orgId), eq(webhookEndpoints.active, true), or(sql`${ev.type} = any(${webhookEndpoints.events})`, sql`'*' = any(${webhookEndpoints.events})`)));
  for (const ep of endpoints) {
    const deliveryId = newId("delivery");
    await db.insert(webhookDeliveries).values({ id: deliveryId, endpointId: ep.id, eventSeq: ev.seq, status: "pending", nextAttemptAt: new Date() });
    await db.insert(jobs).values({ id: newId("job"), kind: "webhook.deliver", payload: { deliveryId }, dedupeKey: `webhook.deliver:${deliveryId}` }).onConflictDoNothing();
  }
}

export type EventQuery = { orgId: string; shipmentId?: string; after?: number; limit?: number };

/** Events with seq > after, oldest first. The UI keeps the last seq and polls. */
export async function listEvents(db: DbOrTx, q: EventQuery): Promise<AuditEvent[]> {
  const where = and(eq(auditEvents.orgId, q.orgId), q.shipmentId ? eq(auditEvents.shipmentId, q.shipmentId) : undefined, gt(auditEvents.seq, q.after ?? 0));
  const rows = await db.select().from(auditEvents).where(where).orderBy(asc(auditEvents.seq)).limit(Math.min(q.limit ?? 200, 500));
  return rows.map(toAuditEvent);
}

export async function lastSeq(db: DbOrTx, orgId: string, shipmentId?: string): Promise<number> {
  const [r] = await db.select({ m: sql<number>`coalesce(max(${auditEvents.seq}), 0)::int` }).from(auditEvents)
    .where(and(eq(auditEvents.orgId, orgId), shipmentId ? eq(auditEvents.shipmentId, shipmentId) : undefined));
  return r.m;
}
