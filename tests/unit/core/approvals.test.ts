import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { actions, approvals, auditEvents } from "@/lib/db/schema";
import { createAction, decideAction, markExecuted, rotateToken, expireStale, getAction, ACTION_TTL_MIN } from "@/lib/core/approvals";
import { setClock } from "@/lib/core/clock";
import { sha256Hex } from "@/lib/core/hash";
import { NqError } from "@/lib/core/errors";
import { seedBasics, withTestDb } from "../helpers";

const ctx = withTestDb();
afterEach(() => setClock(null));

const mk = async (ref: string) => {
  const b = await seedBasics(ctx.db, ref);
  const { action, token } = await createAction(ctx.db, { orgId: b.orgId, shipmentId: b.shipmentId, type: "send_cha_corrections", summary: "Send the correction email to Kumar Clearing", createdBy: "dispatcher" });
  return { ...b, action, token };
};
const codeOf = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return e instanceof NqError ? e.code : "other"; } };

describe("create", () => {
  it("stores only the token hash and expires in 10 minutes", async () => {
    setClock(Date.parse("2026-12-12T10:00:00Z"));
    const { action, token } = await mk("SHP-801");
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(action.tokenHash).toBe(sha256Hex(token)); expect(JSON.stringify(action)).not.toContain(token);
    expect(action.expiresAt.toISOString()).toBe(new Date(Date.parse("2026-12-12T10:00:00Z") + ACTION_TTL_MIN * 60_000).toISOString());
    expect(action.status).toBe("pending");
  });
});

describe("decide: single use, one action", () => {
  it("voice approval needs the right token, works once, and kills the token", async () => {
    const { action, token } = await mk("SHP-802");
    expect(await codeOf(decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "voice" }))).toBe("E_AUTH");
    expect(await codeOf(decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "voice", token: "wrong" }))).toBe("E_AUTH");
    const r = await decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "voice", token, evidence: { speech: "haan bhej do", confidence: 0.91, callSid: "CA123" } });
    expect(r.action.status).toBe("approved"); expect(r.action.tokenHash).toBeNull(); expect(r.action.decidedChannel).toBe("voice");
    expect(r.approval.evidence).toMatchObject({ speech: "haan bhej do" });
    expect(await codeOf(decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "voice", token }))).toBe("E_ACTION_USED");
  });
  it("app approval needs no token (the route already authenticated the user)", async () => {
    const { action, userId } = await mk("SHP-803");
    const r = await decideAction(ctx.db, { actionId: action.id, decision: "reject", channel: "app", userId, reason: "wrong buyer" });
    expect(r.action.status).toBe("rejected"); expect(r.approval.reason).toBe("wrong buyer");
  });
  it("two simultaneous deciders: exactly one wins", async () => {
    const { action, userId } = await mk("SHP-804");
    const codes = await Promise.all([
      codeOf(decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "app", userId })),
      codeOf(decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "api", userId })),
    ]);
    expect(codes.sort()).toEqual(["E_ACTION_USED", "ok"]);
    expect(await ctx.db.select().from(approvals).where(eq(approvals.actionId, action.id))).toHaveLength(1);
  });
  it("an unknown action is E_NOT_FOUND", async () => {
    expect(await codeOf(decideAction(ctx.db, { actionId: "act_missing", decision: "approve", channel: "app" }))).toBe("E_NOT_FOUND");
  });
  it("logs who decided and what was heard in the audit trail", async () => {
    const { action, token, shipmentId } = await mk("SHP-805");
    await decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "voice", token, evidence: { speech: "haan" } });
    const ev = (await ctx.db.select().from(auditEvents).where(eq(auditEvents.shipmentId, shipmentId))).map((e) => e.type);
    expect(ev).toEqual(expect.arrayContaining(["action.created", "action.approved"]));
  });
});

describe("expiry", () => {
  it("rejects a late approval, marks it expired and kills the token", async () => {
    setClock(Date.parse("2026-12-12T10:00:00Z"));
    const { action, token } = await mk("SHP-806");
    setClock(Date.parse("2026-12-12T10:11:00Z"));
    expect(await codeOf(decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "voice", token }))).toBe("E_ACTION_EXPIRED");
    const a = (await getAction(ctx.db, action.id))!;
    expect(a.status).toBe("expired"); expect(a.tokenHash).toBeNull();
    expect(await codeOf(decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "voice", token }))).toBe("E_ACTION_EXPIRED");
  });
  it("still valid at 9:59", async () => {
    setClock(Date.parse("2026-12-12T10:00:00Z"));
    const { action, token } = await mk("SHP-807");
    setClock(Date.parse("2026-12-12T10:09:59Z"));
    expect(await codeOf(decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "voice", token }))).toBe("ok");
  });
  it("sweep expires stale pending actions and leaves fresh ones", async () => {
    setClock(Date.parse("2026-12-12T10:00:00Z"));
    const old = await mk("SHP-808");
    setClock(Date.parse("2026-12-12T10:08:00Z"));
    const fresh = await mk("SHP-809");
    setClock(Date.parse("2026-12-12T10:12:00Z"));
    expect(await expireStale(ctx.db)).toBeGreaterThanOrEqual(1);
    expect((await getAction(ctx.db, old.action.id))!.status).toBe("expired");
    expect((await getAction(ctx.db, fresh.action.id))!.status).toBe("pending");
  });
});

describe("rotate + execute", () => {
  it("a new token replaces the old one without moving the expiry", async () => {
    const { action, token } = await mk("SHP-810");
    const t2 = await rotateToken(ctx.db, action.id);
    expect(t2).not.toBe(token);
    expect(await codeOf(decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "voice", token }))).toBe("E_AUTH");
    expect(await codeOf(decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "voice", token: t2 }))).toBe("ok");
    expect(await codeOf(rotateToken(ctx.db, action.id))).toBe("E_ACTION_USED");
  });
  it("only an approved action can be executed, and only once", async () => {
    const { action, userId } = await mk("SHP-811");
    expect(await codeOf(markExecuted(ctx.db, action.id, { ok: true }))).toBe("E_ACTION_USED");
    await decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "app", userId });
    expect((await markExecuted(ctx.db, action.id, { ok: true })).status).toBe("executed");
    expect(await codeOf(markExecuted(ctx.db, action.id, { ok: true }))).toBe("E_ACTION_USED");
  });
  it("a failed execution is recorded with its code", async () => {
    const { action, userId } = await mk("SHP-812");
    await decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "app", userId });
    const r = await markExecuted(ctx.db, action.id, { ok: false, errorCode: "E_NOT_ALLOWED_RECIPIENT" });
    expect(r.status).toBe("failed"); expect(r.errorCode).toBe("E_NOT_ALLOWED_RECIPIENT");
    expect((await ctx.db.select().from(actions).where(eq(actions.id, action.id)))[0].status).toBe("failed");
  });
});
