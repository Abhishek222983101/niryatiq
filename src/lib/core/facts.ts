/**
 * The truth record (CANON "Fact"). One current value per (shipment, fact key), every change versioned and audited.
 * Rules: a proposal never overwrites a verified value · locked facts (in a handed-off pack) only change with `force`
 * · every write leaves a `fact_versions` row and an audit event in the same transaction.
 */
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { Db, DbOrTx } from "@/lib/db/client";
import { facts, factVersions, shipments } from "@/lib/db/schema";
import { factDef } from "@/lib/canon/fields";
import { now } from "./clock";
import { NqError } from "./errors";
import { appendEvent, user, agent } from "./events";
import { sha256Hex } from "./hash";
import { newId } from "./ids";
import { jsonEqual, stableStringify } from "./json";
import type { Actor, FactStatus } from "./types";

export type FactRow = typeof facts.$inferSelect;
export type FactVersionRow = typeof factVersions.$inferSelect;

export type PutFact = {
  orgId: string; shipmentId: string; key: string; value: unknown; status: FactStatus; authority: string;
  /** user id, `agent:<id>` or `rule:<id>` */ changedBy: string; sourceObservationId?: string | null; approvalId?: string | null;
  /** allow changing a locked fact (a new pack version after a change post-handoff) */ force?: boolean; restoredFrom?: number;
};

export async function getFacts(db: DbOrTx, shipmentId: string): Promise<FactRow[]> {
  return db.select().from(facts).where(eq(facts.shipmentId, shipmentId)).orderBy(asc(facts.factKey));
}
export async function getFact(db: DbOrTx, shipmentId: string, key: string): Promise<FactRow | null> {
  const [r] = await db.select().from(facts).where(and(eq(facts.shipmentId, shipmentId), eq(facts.factKey, key))).limit(1);
  return r ?? null;
}
export async function factVersionList(db: DbOrTx, shipmentId: string, key: string): Promise<FactVersionRow[]> {
  const f = await getFact(db, shipmentId, key);
  if (!f) return [];
  return db.select().from(factVersions).where(eq(factVersions.factId, f.id)).orderBy(desc(factVersions.version));
}

const actorOf = (changedBy: string): Actor =>
  changedBy.startsWith("agent:") ? agent(changedBy.slice(6)) : changedBy.startsWith("rule:") ? { kind: "system", id: changedBy } : user(changedBy);

export async function putFact(db: Db | DbOrTx, p: PutFact): Promise<{ fact: FactRow; changed: boolean }> {
  if (!factDef(p.key)) throw new NqError("E_VALIDATION", `unknown fact key ${p.key}`);
  const run = async (tx: DbOrTx) => {
    const cur = await getFactForUpdate(tx, p.shipmentId, p.key);
    if (!cur) {
      const [row] = await tx.insert(facts).values({
        id: newId("fact"), orgId: p.orgId, shipmentId: p.shipmentId, factKey: p.key, value: p.value ?? null, status: p.status, authority: p.authority, sourceObservationId: p.sourceObservationId ?? null,
        version: 1, verifiedBy: p.status === "proposed" ? null : p.changedBy, approvalId: p.approvalId ?? null, updatedAt: now(),
      }).returning();
      await writeVersion(tx, row, p.changedBy);
      await emit(tx, p, row, null);
      return { fact: row, changed: true };
    }
    if (cur.status === "locked" && !p.force) throw new NqError("E_FORBIDDEN", "This fact is locked in a handed-off pack. Regenerate the pack to change it.");
    if (cur.status !== "proposed" && p.status === "proposed") return { fact: cur, changed: false }; // proposals never overwrite verified values
    if (jsonEqual(cur.value, p.value) && cur.status === p.status && cur.authority === p.authority) return { fact: cur, changed: false };
    const [row] = await tx.update(facts).set({
      value: p.value ?? null, status: p.status, authority: p.authority, sourceObservationId: p.sourceObservationId ?? cur.sourceObservationId, version: cur.version + 1,
      verifiedBy: p.status === "proposed" ? null : p.changedBy, approvalId: p.approvalId ?? null, updatedAt: now(),
    }).where(eq(facts.id, cur.id)).returning();
    await writeVersion(tx, row, p.changedBy);
    await emit(tx, p, row, cur);
    return { fact: row, changed: true };
  };
  return "transaction" in db ? (db as Db).transaction(run) : run(db);
}

async function getFactForUpdate(tx: DbOrTx, shipmentId: string, key: string): Promise<FactRow | null> {
  const [r] = await tx.select().from(facts).where(and(eq(facts.shipmentId, shipmentId), eq(facts.factKey, key))).for("update").limit(1);
  return r ?? null;
}
async function writeVersion(tx: DbOrTx, row: FactRow, changedBy: string): Promise<void> {
  await tx.insert(factVersions).values({ id: newId("factVersion"), factId: row.id, version: row.version, value: row.value, status: row.status, changedBy, approvalId: row.approvalId, at: now() });
}
async function emit(tx: DbOrTx, p: PutFact, row: FactRow, prev: FactRow | null): Promise<void> {
  const type = p.restoredFrom ? "fact.restored" : p.status === "proposed" ? "fact.proposed" : "fact.verified";
  await appendEvent(tx, { orgId: p.orgId, shipmentId: p.shipmentId, type, actor: actorOf(p.changedBy), data: { key: p.key, value: row.value, from: prev?.value ?? null, version: row.version, authority: p.authority, ...(p.restoredFrom ? { restoredFrom: p.restoredFrom } : {}) } });
}

export const proposeFact = (db: Db | DbOrTx, p: Omit<PutFact, "status">) => putFact(db, { ...p, status: "proposed" });
export const verifyFact = (db: Db | DbOrTx, p: Omit<PutFact, "status">) => putFact(db, { ...p, status: "verified" });

/** "Restore v1" (API §2.1): writes the old value as a NEW version, history stays intact. */
export async function restoreFact(db: Db, p: { orgId: string; shipmentId: string; key: string; version: number; changedBy: string; approvalId?: string | null }): Promise<FactRow> {
  const f = await getFact(db, p.shipmentId, p.key);
  if (!f) throw new NqError("E_NOT_FOUND");
  const [old] = await db.select().from(factVersions).where(and(eq(factVersions.factId, f.id), eq(factVersions.version, p.version))).limit(1);
  if (!old) throw new NqError("E_NOT_FOUND", `No version ${p.version} of ${p.key}.`);
  const { fact } = await putFact(db, { orgId: p.orgId, shipmentId: p.shipmentId, key: p.key, value: old.value, status: "verified", authority: f.authority, changedBy: p.changedBy, approvalId: p.approvalId, restoredFrom: p.version, force: false });
  return fact;
}

/** SHA-256 over the verified + locked facts, sorted. A pack records the hash it was generated from (`needsRegen` = hashes differ). */
export function computeFactsHash(rows: Array<Pick<FactRow, "factKey" | "value" | "status">>): string {
  const lines = rows.filter((r) => r.status !== "proposed").map((r) => `${r.factKey}=${stableStringify(r.value)}`).sort();
  return sha256Hex(lines.join("\n"));
}
export async function refreshFactsHash(db: DbOrTx, shipmentId: string): Promise<string> {
  const hash = computeFactsHash(await getFacts(db, shipmentId));
  await db.update(shipments).set({ factsHash: hash, updatedAt: now() }).where(eq(shipments.id, shipmentId));
  return hash;
}

/**
 * On handoff: every fact of the truth record becomes `locked` (the CHA package is a snapshot of all of them).
 * Proposed facts are included: the owner approved the handoff sheet, which shows every value with its source, so that approval
 * is the confirmation (D-F130, 13 Dec). Before this, proposed facts stayed proposed and the CHA back-check (which compares only
 * settled facts) could never raise CHA-001 / SCH-001 on the real journey.
 */
export async function lockVerifiedFacts(db: Db, p: { orgId: string; shipmentId: string; changedBy: string }): Promise<number> {
  return db.transaction(async (tx) => {
    const rows = await tx.select().from(facts).where(and(eq(facts.shipmentId, p.shipmentId), inArray(facts.status, ["verified", "proposed"]))).for("update");
    for (const r of rows) {
      const [u] = await tx.update(facts).set({ status: "locked", version: r.version + 1, updatedAt: now() }).where(eq(facts.id, r.id)).returning();
      await writeVersion(tx, u, p.changedBy);
    }
    if (rows.length) await appendEvent(tx, { orgId: p.orgId, shipmentId: p.shipmentId, type: "fact.verified", actor: actorOf(p.changedBy), data: { locked: rows.length } });
    return rows.length;
  });
}

/**
 * Undo: write the value AND status a fact had at `version` as a new version (history stays append-only). Unlike `restoreFact`,
 * this can go back to `proposed`; it is only for reopening a decision. A locked fact (in a handed-off pack) is refused.
 */
export async function revertFact(db: Db, p: { orgId: string; shipmentId: string; key: string; toVersion: number; changedBy: string }): Promise<FactRow> {
  return db.transaction(async (tx) => {
    const cur = await getFactForUpdate(tx, p.shipmentId, p.key);
    if (!cur) throw new NqError("E_NOT_FOUND", `No fact ${p.key}.`);
    if (cur.status === "locked") throw new NqError("E_FORBIDDEN", "This fact is locked in a handed-off pack. Regenerate the pack to change it.");
    const [old] = await tx.select().from(factVersions).where(and(eq(factVersions.factId, cur.id), eq(factVersions.version, p.toVersion))).limit(1);
    if (!old) throw new NqError("E_NOT_FOUND", `No version ${p.toVersion} of ${p.key}.`);
    const [row] = await tx.update(facts).set({ value: old.value, status: old.status, version: cur.version + 1, verifiedBy: old.status === "proposed" ? null : p.changedBy, approvalId: null, updatedAt: now() }).where(eq(facts.id, cur.id)).returning();
    await writeVersion(tx, row, p.changedBy);
    await appendEvent(tx, { orgId: p.orgId, shipmentId: p.shipmentId, type: "fact.restored", actor: actorOf(p.changedBy), data: { key: p.key, value: row.value, from: cur.value, version: row.version, restoredFrom: p.toVersion, status: row.status } });
    return row;
  });
}

