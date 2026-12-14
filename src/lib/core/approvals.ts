/**
 * Actions and approvals (SPEC §9, THREAT-MODEL TH-02..04). An action is something that touches the outside world.
 * One human yes approves exactly ONE action, once:
 *   - the phone/email/WhatsApp path carries a single-use token (only its SHA-256 is stored; the token dies when used)
 *   - an action expires after 10 minutes (demo clock aware)
 *   - the DB itself refuses a second approval row for the same action (unique index), so a race cannot double-approve
 */
import { randomBytes } from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import type { Db, DbOrTx } from "@/lib/db/client";
import { actions, approvals } from "@/lib/db/schema";
import { addMinutes, now } from "./clock";
import { NqError } from "./errors";
import { appendEvent, agent, user, type NewEvent } from "./events";
import { safeEqual, sha256Hex } from "./hash";
import { newId } from "./ids";
import type { ActionType, ApprovalChannel } from "./types";

export const ACTION_TTL_MIN = 10;
export type ActionRow = typeof actions.$inferSelect;
export type ApprovalRow = typeof approvals.$inferSelect;
const TOKEN_CHANNELS: ApprovalChannel[] = ["voice", "email", "whatsapp"];

export type CreateActionInput = { orgId: string; shipmentId?: string | null; type: ActionType; payload?: Record<string, unknown>; summary: string; createdBy: string; ttlMin?: number };

/** Returns the action and its token. The token is shown here ONCE (it goes into the call/email URL); only its hash is stored. */
export async function createAction(db: DbOrTx, input: CreateActionInput): Promise<{ action: ActionRow; token: string }> {
  const token = randomBytes(24).toString("base64url");
  const [action] = await db.insert(actions).values({
    id: newId("action"), orgId: input.orgId, shipmentId: input.shipmentId ?? null, type: input.type, payload: input.payload ?? {},
    summary: input.summary, status: "pending", tokenHash: sha256Hex(token), expiresAt: addMinutes(now(), input.ttlMin ?? ACTION_TTL_MIN), createdBy: input.createdBy,
  }).returning();
  await appendEvent(db, { orgId: input.orgId, shipmentId: input.shipmentId, type: "action.created", actor: agent(input.createdBy), data: { actionId: action.id, type: input.type, summary: input.summary } });
  return { action, token };
}

/** A new token for a new attempt (second call, resent email). The expiry does NOT move. Old token stops working. */
export async function rotateToken(db: DbOrTx, actionId: string): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  const [row] = await db.update(actions).set({ tokenHash: sha256Hex(token) }).where(and(eq(actions.id, actionId), eq(actions.status, "pending"))).returning({ id: actions.id });
  if (!row) throw new NqError("E_ACTION_USED");
  return token;
}

export type DecideInput = {
  actionId: string; decision: "approve" | "reject"; channel: ApprovalChannel;
  /** required on voice / email / whatsapp */ token?: string;
  /** session or key principal for app / api */ userId?: string | null;
  reason?: string; evidence?: ApprovalRow["evidence"];
};

export async function decideAction(db: Db, input: DecideInput): Promise<{ action: ActionRow; approval: ApprovalRow }> {
  type Outcome = { kind: "ok"; action: ActionRow; approval: ApprovalRow } | { kind: "expired" } | { kind: "used" } | { kind: "missing" } | { kind: "bad_token" };
  const outcome: Outcome = await db.transaction(async (tx): Promise<Outcome> => {
    const [a] = await tx.select().from(actions).where(eq(actions.id, input.actionId)).for("update");
    if (!a) return { kind: "missing" };
    if (a.status === "expired") return { kind: "expired" };
    if (a.status !== "pending") return { kind: "used" };
    if (TOKEN_CHANNELS.includes(input.channel)) {
      if (!input.token || !a.tokenHash || !safeEqual(sha256Hex(input.token), a.tokenHash)) return { kind: "bad_token" };
    }
    if (a.expiresAt.getTime() <= now().getTime()) {
      await tx.update(actions).set({ status: "expired", tokenHash: null }).where(eq(actions.id, a.id));
      await appendEvent(tx, { orgId: a.orgId, shipmentId: a.shipmentId, type: "action.expired", actor: agent("dispatcher"), data: { actionId: a.id } });
      return { kind: "expired" };
    }
    const decision = input.decision;
    const [approval] = await tx.insert(approvals).values({
      id: newId("approval"), orgId: a.orgId, actionId: a.id, userId: input.userId ?? null, channel: input.channel, decision, reason: input.reason ?? null, evidence: input.evidence ?? {},
    }).returning();
    const [updated] = await tx.update(actions).set({
      status: decision === "approve" ? "approved" : "rejected", decidedAt: now(), decidedChannel: input.channel, tokenHash: null, // single use: the token dies here
    }).where(eq(actions.id, a.id)).returning();
    const ev: NewEvent = {
      orgId: a.orgId, shipmentId: a.shipmentId, type: decision === "approve" ? "action.approved" : "action.rejected",
      actor: input.userId ? user(input.userId) : { kind: "system", id: input.channel },
      data: { actionId: a.id, channel: input.channel, approvalId: approval.id, summary: a.summary, ...(input.evidence?.speech ? { heard: input.evidence.speech } : {}) },
    };
    await appendEvent(tx, ev);
    return { kind: "ok", action: updated, approval };
  }).catch((e: unknown) => {
    // the unique index on approvals(action_id) turns a race between two deciders into "already decided"
    if (/approvals_one_per_action_uq|duplicate key/i.test(e instanceof Error ? `${e.message} ${(e as { cause?: Error }).cause?.message ?? ""}` : "")) return { kind: "used" } as Outcome;
    throw e;
  });
  switch (outcome.kind) {
    case "ok": return { action: outcome.action, approval: outcome.approval };
    case "expired": throw new NqError("E_ACTION_EXPIRED");
    case "used": throw new NqError("E_ACTION_USED");
    case "bad_token": throw new NqError("E_AUTH");
    default: throw new NqError("E_NOT_FOUND");
  }
}

export async function markExecuted(db: DbOrTx, actionId: string, result: { ok: true } | { ok: false; errorCode: string }): Promise<ActionRow> {
  const [row] = await db.update(actions).set(result.ok ? { status: "executed", executedAt: now() } : { status: "failed", errorCode: result.errorCode, executedAt: now() })
    .where(and(eq(actions.id, actionId), eq(actions.status, "approved"))).returning();
  if (!row) throw new NqError("E_ACTION_USED", "Only an approved action can be executed.");
  await appendEvent(db, { orgId: row.orgId, shipmentId: row.shipmentId, type: "action.executed", actor: agent("dispatcher"), data: { actionId, ok: result.ok, ...(result.ok ? {} : { errorCode: result.errorCode }) } });
  return row;
}

/** Sweep: pending actions past their expiry become `expired` (called by the dispatcher job and before listing). */
export async function expireStale(db: Db): Promise<number> {
  return db.transaction(async (tx) => {
    const rows = await tx.update(actions).set({ status: "expired", tokenHash: null }).where(and(eq(actions.status, "pending"), lt(actions.expiresAt, now()))).returning();
    for (const a of rows) await appendEvent(tx, { orgId: a.orgId, shipmentId: a.shipmentId, type: "action.expired", actor: agent("dispatcher"), data: { actionId: a.id } });
    return rows.length;
  });
}

export async function getAction(db: DbOrTx, id: string): Promise<ActionRow | null> {
  const [r] = await db.select().from(actions).where(eq(actions.id, id)).limit(1);
  return r ?? null;
}

export async function pendingActionCount(db: DbOrTx, shipmentId: string): Promise<number> {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(actions).where(and(eq(actions.shipmentId, shipmentId), eq(actions.status, "pending")));
  return r.n;
}
