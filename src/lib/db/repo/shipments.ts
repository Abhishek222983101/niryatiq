import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type { DbOrTx } from "../client";
import { deadlines, documents, facts, findings, parties, shipments } from "../schema";
import { portByCode } from "@/lib/canon/normalise/port";
import { now } from "@/lib/core/clock";
import { NqError } from "@/lib/core/errors";
import { newId } from "@/lib/core/ids";
import { pendingJobCount } from "@/lib/core/jobs";
import { appendEvent, user } from "@/lib/core/events";
import type { Readiness, Shipment } from "@/lib/platform/schemas";

export type ShipmentRow = typeof shipments.$inferSelect;

export async function getShipmentByRef(db: DbOrTx, orgId: string, ref: string): Promise<ShipmentRow> {
  const [s] = await db.select().from(shipments).where(and(eq(shipments.orgId, orgId), eq(shipments.ref, ref))).limit(1);
  if (!s) throw new NqError("E_NOT_FOUND", `No shipment ${ref}.`);
  return s;
}

/** Go / No-Go. `checking` while jobs are pending or nothing has been read yet; `no_go` while any blocker is open; else `go`. */
export async function computeReadiness(db: DbOrTx, s: Pick<ShipmentRow, "id" | "status">): Promise<Readiness> {
  const open = await db.select().from(findings).where(and(eq(findings.shipmentId, s.id), eq(findings.status, "open")));
  const blockers = open.filter((f) => f.severity === "blocker").map((f) => ({ findingId: f.id, ruleId: f.ruleId, message: f.message }));
  const counted = open.filter((f) => f.severity !== "info");
  const [next] = await db.select({ code: deadlines.code, dueAt: deadlines.dueAt }).from(deadlines)
    .where(and(eq(deadlines.shipmentId, s.id), sql`${deadlines.dueAt} >= ${now().toISOString()}::timestamptz`, sql`${deadlines.code} not like 'DLN-%'`)).orderBy(deadlines.dueAt).limit(1); // a rule id is never a deadline (I-6)
  const pending = await pendingJobCount(db, { shipmentId: s.id, verdictOnly: true });
  const unread = s.status === "draft" || s.status === "intake";
  return {
    verdict: pending > 0 || unread ? "checking" : blockers.length ? "no_go" : "go",
    blockers, warnings: open.filter((f) => f.severity === "warning").length,
    inrAtRisk: counted.reduce((a, f) => a + (f.impact.inr ?? 0), 0),
    inrVerified: counted.every((f) => f.impact.verified),
    nextDeadline: next ? { code: next.code, dueAt: next.dueAt.toISOString() } : null,
  };
}

/** Port code → its country; no discharge fact yet → the buyer's country (the best early guess); neither → null. */
export function destinationOf(portCode: string | null, buyerCountry: string | null): { portCode: string | null; country: string | null } | null {
  const p = portCode ? portByCode(portCode) : undefined;
  if (p) return { portCode: p.code, country: p.country };
  return portCode || buyerCountry ? { portCode: portCode ?? null, country: portCode ? portCode.slice(0, 2) : buyerCountry } : null;
}

async function toDto(db: DbOrTx, rows: Array<{ s: ShipmentRow; buyer: { id: string; name: string; country: string | null } | null }>, withReadiness: boolean): Promise<Shipment[]> {
  const ids = rows.map((r) => r.s.id);
  const docCounts = ids.length ? await db.select({ id: documents.shipmentId, n: sql<number>`count(*)::int` }).from(documents).where(inArray(documents.shipmentId, ids)).groupBy(documents.shipmentId) : [];
  const openCounts = ids.length ? await db.select({ id: findings.shipmentId, n: sql<number>`count(*)::int` }).from(findings).where(and(inArray(findings.shipmentId, ids), eq(findings.status, "open"))).groupBy(findings.shipmentId) : [];
  const dc = new Map(docCounts.map((r) => [r.id, r.n])), oc = new Map(openCounts.map((r) => [r.id, r.n]));
  const ports = ids.length ? await db.select({ id: facts.shipmentId, v: facts.value }).from(facts).where(and(inArray(facts.shipmentId, ids), eq(facts.factKey, "ship.port_discharge"))) : [];
  const port = new Map(ports.map((r) => [r.id, typeof r.v === "string" ? r.v : null]));
  const out: Shipment[] = [];
  for (const { s, buyer } of rows) {
    out.push({
      id: s.id, ref: s.ref, title: s.title, status: s.status as Shipment["status"], stage: s.stage as Shipment["stage"], mode: (s.mode as "SEA" | "AIR" | null) ?? null,
      buyer, destination: destinationOf(port.get(s.id) ?? null, buyer?.country ?? null), isHistory: s.isHistory, exportDate: s.exportDate, documentCount: dc.get(s.id) ?? 0, openFindings: oc.get(s.id) ?? 0,
      createdAt: s.createdAt.toISOString(), updatedAt: s.updatedAt.toISOString(),
      ...(withReadiness ? { readiness: await computeReadiness(db, s) } : {}),
    });
  }
  return out;
}

export type ShipmentListQuery = { orgId: string; status?: string; q?: string; stage?: string; history: boolean; limit: number; offset: number };
export async function listShipments(db: DbOrTx, q: ShipmentListQuery): Promise<{ rows: Shipment[]; hasMore: boolean }> {
  const like = q.q ? `%${q.q.replace(/[%_\\]/g, "\\$&")}%` : null;
  const where = and(
    eq(shipments.orgId, q.orgId), eq(shipments.isHistory, q.history),
    q.status ? eq(shipments.status, q.status) : undefined, q.stage ? eq(shipments.stage, q.stage) : undefined,
    like ? or(ilike(shipments.ref, like), ilike(shipments.title, like), ilike(parties.name, like)) : undefined,
  );
  const rows = await db.select({ s: shipments, buyer: { id: parties.id, name: parties.name, country: parties.country } }).from(shipments)
    .leftJoin(parties, eq(shipments.buyerPartyId, parties.id)).where(where)
    .orderBy(q.history ? desc(shipments.exportDate) : desc(shipments.ref), desc(shipments.createdAt)).limit(q.limit + 1).offset(q.offset);
  const page = rows.slice(0, q.limit).map((r) => ({ s: r.s, buyer: r.buyer?.id ? r.buyer : null }));
  return { rows: await toDto(db, page, !q.history), hasMore: rows.length > q.limit };
}

export async function getShipmentDto(db: DbOrTx, orgId: string, ref: string): Promise<{ shipment: Shipment; readiness: Readiness }> {
  const s = await getShipmentByRef(db, orgId, ref);
  const [r] = await db.select({ s: shipments, buyer: { id: parties.id, name: parties.name, country: parties.country } }).from(shipments).leftJoin(parties, eq(shipments.buyerPartyId, parties.id)).where(eq(shipments.id, s.id));
  const [dto] = await toDto(db, [{ s: r.s, buyer: r.buyer?.id ? r.buyer : null }], false);
  return { shipment: dto, readiness: await computeReadiness(db, s) };
}

/** Next free `SHP-<n>`: max numeric suffix + 1, never below 121 (118–120 are the demo shipments). */
export async function nextShipmentRef(db: DbOrTx): Promise<string> {
  const [r] = await db.select({ m: sql<number>`coalesce(max((substring(${shipments.ref} from 5))::int), 0)::int` }).from(shipments).where(sql`${shipments.ref} ~ '^SHP-[0-9]+$' and not ${shipments.isHistory}`);
  return `SHP-${Math.max(r.m + 1, 121)}`;
}

export async function createShipment(db: DbOrTx, p: { orgId: string; title: string; buyerPartyId?: string; actorId: string }): Promise<ShipmentRow> {
  const id = newId("shipment");
  const [row] = await db.insert(shipments).values({ id, orgId: p.orgId, ref: await nextShipmentRef(db), title: p.title, buyerPartyId: p.buyerPartyId ?? null, status: "draft", stage: "02" }).returning();
  await appendEvent(db, { orgId: p.orgId, shipmentId: id, type: "shipment.status", actor: user(p.actorId), data: { ref: row.ref, status: "draft", created: true } });
  return row;
}
