import { afterEach, describe, expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import { and, eq } from "drizzle-orm";
import { withTestDb } from "../helpers";
import { heroShipment } from "../clerk/hero";
import { actions, auditEvents, calls, findings, jobs, messages, parties, presence, users } from "@/lib/db/schema";
import { createAction, decideAction } from "@/lib/core/approvals";
import { setClock } from "@/lib/core/clock";
import { newId } from "@/lib/core/ids";
import { advanceLadder, initialLadder, recordStep, type LadderEnv, type LadderState } from "@/lib/agents/dispatcher/ladder";
import { evaluateShipment, runNotify, ownerPresent, type EvalDeps } from "@/lib/agents/dispatcher/evaluate";
import { registerHandlers, HANDLED_KINDS, OWNED_KINDS } from "@/lib/agents/dispatcher/register";
import { createRegistry } from "@/lib/pipeline/orchestrator";

const ctx = withTestDb();
afterEach(() => setClock(null));
const IST = (s: string) => new Date(`${s}+05:30`).getTime();
const T0 = new Date("2026-12-12T20:00:00+05:30"), min = (n: number) => new Date(T0.getTime() + n * 60_000);

describe("the ladder as a pure state machine", () => {
  const exp = new Date(T0.getTime() + 86_400_000);
  const pending = { status: "pending", expiresAt: exp };
  const env = (now: Date, o: Partial<LadderEnv> = {}): LadderEnv => ({ now, profile: "demo", deadlineSoon: true, wakeAt: null, presenceFresh: false, ...o });

  it("idle until a relevant deadline is under 24 h away; it remembers when to wake up", () => {
    const wake = new Date(T0.getTime() + 3 * 86_400_000);
    const a = advanceLadder(pending, initialLadder(), env(T0, { deadlineSoon: false, wakeAt: wake }));
    expect(a).toMatchObject({ due: null, changed: true }); expect(a.state.t0).toBeUndefined(); expect(a.state.nextAt).toBe(wake.toISOString());
    expect(advanceLadder(pending, a.state, env(T0, { deadlineSoon: false, wakeAt: wake }))).toMatchObject({ due: null, changed: false }); // the second look changes nothing
  });
  it("demo profile: in_app at t0, email at +2 min, voice at +4 min, then finished", () => {
    let s: LadderState = initialLadder();
    let a = advanceLadder(pending, s, env(T0)); s = a.state;
    expect(a.due).toBeNull(); expect(s.t0).toBe(T0.toISOString()); expect(s.history.map((h) => h.step)).toEqual(["in_app"]); expect(s.nextAt).toBe(min(2).toISOString());
    a = advanceLadder(pending, s, env(new Date(min(2).getTime() - 1000))); expect(a.due).toBeNull();
    a = advanceLadder(pending, s, env(min(2))); expect(a.due).toBe("email");
    s = recordStep(a.state, "email", "email sent", min(2), "demo"); expect(s.step).toBe("email"); expect(s.nextAt).toBe(min(4).toISOString());
    a = advanceLadder(pending, s, env(min(3))); expect(a.due).toBeNull();
    a = advanceLadder(pending, s, env(min(4))); expect(a.due).toBe("voice");
    s = recordStep(a.state, "voice", "dry run", min(4), "demo");
    expect(s.step).toBe("stopped"); expect(s.nextAt).toBeNull(); expect(s.history.map((h) => h.step)).toEqual(["in_app", "email", "voice", "stopped"]);
    expect(advanceLadder(pending, s, env(min(10)))).toMatchObject({ due: null, changed: false }); // finished stays finished
  });
  it("prod profile waits 30 and 60 minutes", () => {
    const s = advanceLadder(pending, initialLadder(), env(T0, { profile: "prod" })).state;
    expect(s.nextAt).toBe(min(30).toISOString());
    expect(advanceLadder(pending, s, env(min(29), { profile: "prod" })).due).toBeNull(); expect(advanceLadder(pending, s, env(min(30), { profile: "prod" })).due).toBe("email");
    const e = recordStep(s, "email", "sent", min(30), "prod"); expect(e.nextAt).toBe(min(60).toISOString());
  });
  it("late evaluation: the email goes first, the voice step only after it has been recorded (never both at once)", () => {
    const s = advanceLadder(pending, initialLadder(), env(T0)).state;
    expect(advanceLadder(pending, s, env(min(30))).due).toBe("email");
    expect(advanceLadder(pending, recordStep(s, "email", "sent", min(30), "demo"), env(min(30))).due).toBe("voice");
  });
  it("stops: the owner is present, the action was decided, the action expired", () => {
    const s = advanceLadder(pending, initialLadder(), env(T0)).state;
    const p = advanceLadder(pending, s, env(min(1), { presenceFresh: true }));
    expect(p.state.step).toBe("stopped"); expect(p.state.history.at(-1)).toMatchObject({ step: "stopped", result: "owner is in the app" }); expect(p.due).toBeNull();
    expect(advanceLadder({ status: "approved", expiresAt: exp }, s, env(min(3))).state.history.at(-1)!.result).toBe("action approved");
    expect(advanceLadder({ status: "pending", expiresAt: min(1) }, s, env(min(3))).state.history.at(-1)!.result).toBe("action expired");
    expect(advanceLadder({ status: "rejected", expiresAt: exp }, initialLadder(), env(T0)).state.step).toBe("stopped"); // even before it ever started
  });
});

// ------------------------------------------------------------------ with the database
const mailEnv = { MAIL_ALLOWLIST: "abhi+niryatiq@example.com,abhi+cha@example.com", IMAP_USER: "abhi@example.com" };
const callEnv = { PUBLIC_BASE_URL: "https://niryatiqai.vercel.app", CALL_TO: "+919876540110", CALLS_ENABLED: "1", CALL_DRY_RUN: "1", CALL_DAILY_CAP: "1000", CALL_TOTAL_CAP: "1000" };

async function scene(ref: string, env: Record<string, string> = {}, facts: Record<string, unknown> = {}) {
  const s = await heroShipment(ctx, ref, facts);
  await ctx.db.update(users).set({ email: "abhi+niryatiq@example.com" }).where(eq(users.id, s.userId));
  await ctx.db.insert(parties).values({ id: newId("party"), orgId: s.orgId, kind: "cha", name: "Kumar Clearing", nameNorm: "kumar clearing", emails: ["abhi+cha@example.com"] });
  const { action } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_cha_corrections", summary: "Send Kumar Clearing 2 corrections for invoice EXP/118.", createdBy: "dispatcher", ttlMin: 1440,
    payload: { shipmentRef: ref, invoiceNo: "EXP/118", chaName: "Kumar Clearing", corrections: [{ field: "Unit (UQC)", chaValue: "KGS", correctValue: "PCS" }], findingIds: [] } });
  const transport = nodemailer.createTransport({ jsonTransport: true });
  const send = vi.spyOn(transport, "sendMail");
  const e = { ...mailEnv, ...callEnv, ...env };
  const deps: EvalDeps = { env: e, baseUrl: callEnv.PUBLIC_BASE_URL, mail: { transport, env: e }, createCall: vi.fn(async () => ({ sid: "CA" + "9".repeat(32) })) };
  const ladder = async () => (await ctx.db.select().from(actions).where(eq(actions.id, action.id)))[0].ladder as LadderState;
  const queued = async (kind: string) => (await ctx.db.select().from(jobs)).filter((j) => j.kind === kind && (j.payload as { shipmentId?: string }).shipmentId === s.shipmentId && (j.status === "queued" || j.status === "running"));
  return { ...s, action, deps, send, ladder, queued };
}

describe("the ladder through dispatcher.evaluate and dispatcher.notify (P8.4 Done-when)", () => {
  it("the whole walk with a fake clock: in_app now, the email at +2 min, a dry-run call at +4 min, then it stops", async () => {
    const t = await scene("SHP-1001");
    setClock(T0.getTime()); // 14 h before the 13 Dec 10:00 cut-off
    const e0 = await evaluateShipment(ctx.db, t, t.deps);
    expect(e0.ladders[0]).toMatchObject({ step: "in_app", due: null }); expect((await t.ladder()).t0).toBe(T0.toISOString());
    expect(await t.queued("dispatcher.notify")).toHaveLength(0);
    const wake = (await t.queued("dispatcher.evaluate")).find((j) => j.runAfter.getTime() > Date.now() - 1);
    expect(wake).toBeDefined(); // the next look is booked, not left to chance

    setClock(min(2).getTime());
    expect((await evaluateShipment(ctx.db, t, t.deps)).ladders[0].due).toBe("email");
    expect((await t.queued("dispatcher.notify")).map((j) => (j.payload as { channel: string }).channel)).toEqual(["email"]);
    await evaluateShipment(ctx.db, t, t.deps); expect(await t.queued("dispatcher.notify")).toHaveLength(1); // running it twice does not queue it twice
    const r1 = await runNotify(ctx.db, { orgId: t.orgId, shipmentId: t.shipmentId, actionId: t.action.id, channel: "email" }, t.deps);
    expect(r1).toEqual({ result: "email sent to abhi+niryatiq@example.com", stopped: false });
    const mail = t.send.mock.calls[0][0] as { to: string[]; subject: string; text: string };
    expect(mail.to).toEqual(["abhi+niryatiq@example.com"]); expect(mail.subject).toBe("Action needed on SHP-1001: SI cut-off"); expect(mail.text).toContain("SI cut-off in 14 h."); expect(mail.text).toContain("https://niryatiqai.vercel.app/app/s/SHP-1001");
    expect((await t.ladder()).nextAt).toBe(min(4).toISOString());

    setClock(min(4).getTime());
    expect((await evaluateShipment(ctx.db, t, t.deps)).ladders[0].due).toBe("voice");
    const r2 = await runNotify(ctx.db, { orgId: t.orgId, shipmentId: t.shipmentId, actionId: t.action.id, channel: "voice" }, t.deps);
    expect(r2).toEqual({ result: "dry run: the script is ready, use Simulate answer", stopped: true });
    const l = await t.ladder();
    expect(l.step).toBe("stopped"); expect(l.history.map((h) => h.step)).toEqual(["in_app", "email", "voice", "stopped"]);
    expect(await ctx.db.select().from(calls).where(eq(calls.actionId, t.action.id))).toHaveLength(1);
    expect(t.deps.createCall).not.toHaveBeenCalled(); // dry run dials nothing
    const ev = (await ctx.db.select().from(auditEvents).where(eq(auditEvents.shipmentId, t.shipmentId))).map((e) => e.type);
    expect(ev).toContain("action.escalated"); expect(ev).toContain("finding.created"); // DLN-001 was written by the same pass
    await runNotify(ctx.db, { orgId: t.orgId, shipmentId: t.shipmentId, actionId: t.action.id, channel: "voice" }, t.deps);
    expect(await ctx.db.select().from(calls).where(eq(calls.actionId, t.action.id))).toHaveLength(1); // a repeated job does nothing
  });

  it("the owner opens the workspace (presence under 60 s): the ladder stops and nothing is sent; presence older than 60 s does not", async () => {
    const t = await scene("SHP-1002");
    setClock(T0.getTime()); await evaluateShipment(ctx.db, t, t.deps);
    await ctx.db.insert(presence).values({ userId: t.userId, shipmentId: t.shipmentId, seenAt: new Date(T0.getTime() + 90_000) });
    setClock(min(2).getTime());
    expect(await ownerPresent(ctx.db, t.shipmentId)).toBe(true); // 30 s old
    const e = await evaluateShipment(ctx.db, t, t.deps);
    expect(e.ladders[0]).toMatchObject({ step: "stopped", due: null }); expect((await t.ladder()).history.at(-1)).toMatchObject({ step: "stopped", result: "owner is in the app" });
    expect(await t.queued("dispatcher.notify")).toHaveLength(0); expect(t.send).not.toHaveBeenCalled();
    const stale = await scene("SHP-1003");
    setClock(T0.getTime()); await evaluateShipment(ctx.db, stale, stale.deps);
    await ctx.db.insert(presence).values({ userId: stale.userId, shipmentId: stale.shipmentId, seenAt: new Date(T0.getTime() - 5 * 60_000) });
    setClock(min(2).getTime());
    expect(await ownerPresent(ctx.db, stale.shipmentId)).toBe(false);
    expect((await evaluateShipment(ctx.db, stale, stale.deps)).ladders[0].due).toBe("email");
  });

  it("presence that starts after the job was booked still wins: notify re-checks before sending", async () => {
    const t = await scene("SHP-1004");
    setClock(T0.getTime()); await evaluateShipment(ctx.db, t, t.deps);
    setClock(min(2).getTime()); await evaluateShipment(ctx.db, t, t.deps);
    await ctx.db.insert(presence).values({ userId: t.userId, shipmentId: t.shipmentId, seenAt: min(2) });
    expect(await runNotify(ctx.db, { orgId: t.orgId, shipmentId: t.shipmentId, actionId: t.action.id, channel: "email" }, t.deps)).toEqual({ result: "owner is in the app", stopped: true });
    expect(t.send).not.toHaveBeenCalled();
  });

  it("a decision stops it: approved (by anyone) before the email step means no email and no call", async () => {
    const t = await scene("SHP-1005");
    setClock(T0.getTime()); await evaluateShipment(ctx.db, t, t.deps);
    await decideAction(ctx.db, { actionId: t.action.id, decision: "reject", channel: "app", userId: t.userId });
    setClock(min(2).getTime());
    expect(await runNotify(ctx.db, { orgId: t.orgId, shipmentId: t.shipmentId, actionId: t.action.id, channel: "email" }, t.deps)).toEqual({ result: "action rejected", stopped: true });
    expect((await t.ladder()).step).toBe("stopped"); expect(t.send).not.toHaveBeenCalled();
    expect((await evaluateShipment(ctx.db, t, t.deps)).ladders).toEqual([]); // a decided action is not a ladder action any more
  });

  it("calls off or capped: the ladder ends at the email and records why", async () => {
    const off = await scene("SHP-1006", { CALLS_ENABLED: "0" });
    setClock(T0.getTime()); await evaluateShipment(ctx.db, off, off.deps);
    setClock(min(2).getTime()); await runNotify(ctx.db, { orgId: off.orgId, shipmentId: off.shipmentId, actionId: off.action.id, channel: "email" }, off.deps);
    setClock(min(4).getTime());
    const r = await runNotify(ctx.db, { orgId: off.orgId, shipmentId: off.shipmentId, actionId: off.action.id, channel: "voice" }, off.deps);
    expect(r).toEqual({ result: "skipped: phone calls are switched off, the ladder ends at the email", stopped: true }); expect(await ctx.db.select().from(calls).where(eq(calls.actionId, off.action.id))).toHaveLength(0);
    const cap = await scene("SHP-1007", { CALL_DRY_RUN: "0", CALL_DAILY_CAP: "0" });
    setClock(T0.getTime()); await evaluateShipment(ctx.db, cap, cap.deps);
    setClock(min(2).getTime()); await runNotify(ctx.db, { orgId: cap.orgId, shipmentId: cap.shipmentId, actionId: cap.action.id, channel: "email" }, cap.deps);
    setClock(min(4).getTime());
    expect((await runNotify(ctx.db, { orgId: cap.orgId, shipmentId: cap.shipmentId, actionId: cap.action.id, channel: "voice" }, cap.deps)).result).toBe("skipped: call limit reached (today), the ladder ends at the email");
    expect(cap.deps.createCall).not.toHaveBeenCalled();
  });

  it("an owner address that is not on the allow-list is recorded as blocked and the ladder still moves on", async () => {
    const t = await scene("SHP-1008", { MAIL_ALLOWLIST: "abhi+cha@example.com" });
    setClock(T0.getTime()); await evaluateShipment(ctx.db, t, t.deps);
    setClock(min(2).getTime());
    expect((await runNotify(ctx.db, { orgId: t.orgId, shipmentId: t.shipmentId, actionId: t.action.id, channel: "email" }, t.deps)).result).toBe("blocked: the owner's address is not on the mail allow-list");
    expect((await t.ladder()).nextAt).toBe(min(4).toISOString()); expect(await ctx.db.select().from(messages).where(eq(messages.shipmentId, t.shipmentId))).toHaveLength(0);
  });

  it("far from the cut-off nothing starts, and a wake-up is booked for 24 h before it", async () => {
    const t = await scene("SHP-1009", {}, { "ship.si_cutoff": "2026-12-20T10:00:00+05:30", "ref.lc_latest_shipment": "2027-01-30", "ship.etd": "2027-01-10", "ref.lc_expiry": "2027-02-20" });
    setClock(T0.getTime());
    const e = await evaluateShipment(ctx.db, t, t.deps);
    expect(e.ladders[0]).toMatchObject({ step: "in_app", due: null }); expect((await t.ladder()).t0).toBeUndefined();
    expect((await t.ladder()).nextAt).toBe(new Date(IST("2026-12-19T10:00:00")).toISOString());
    const wake = (await t.queued("dispatcher.evaluate")).sort((a, b) => b.runAfter.getTime() - a.runAfter.getTime())[0];
    expect(wake.runAfter.getTime() - Date.now()).toBeGreaterThan(6 * 86_400_000 - 3_600_000); // about 7 days of product time away: T0 is in the past of the real clock, so the delay is huge or immediate
  });

  it("only escalation types ride the ladder; an unrelated pending action is left alone", async () => {
    const t = await scene("SHP-1010");
    const other = await createAction(ctx.db, { orgId: t.orgId, shipmentId: t.shipmentId, type: "send_ship_advice", summary: "x", createdBy: "d" });
    setClock(T0.getTime()); const e = await evaluateShipment(ctx.db, t, t.deps);
    expect(e.ladders.map((l) => l.actionId)).toEqual([t.action.id]);
    expect((await ctx.db.select().from(actions).where(eq(actions.id, other.action.id)))[0].ladder).toMatchObject({ step: "in_app", nextAt: null, history: [] });
  });

  it("the same pass writes the DLN findings and re-runs an approved action that never executed", async () => {
    const t = await scene("SHP-1011");
    setClock(T0.getTime());
    await ctx.db.insert(parties).values({ id: newId("party"), orgId: t.orgId, kind: "buyer", name: "Thames Street Apparel Ltd", nameNorm: "thames street apparel ltd", emails: ["abhi+cha@example.com"] });
    const adv = await createAction(ctx.db, { orgId: t.orgId, shipmentId: t.shipmentId, type: "send_ship_advice", summary: "x", createdBy: "d" });
    await decideAction(ctx.db, { actionId: adv.action.id, decision: "approve", channel: "app", userId: t.userId });
    await ctx.db.update(actions).set({ decidedAt: new Date(T0.getTime() - 5 * 60_000) }).where(eq(actions.id, adv.action.id));
    const e = await evaluateShipment(ctx.db, t, t.deps);
    expect(e.stranded).toBe(1);
    expect((await ctx.db.select().from(actions).where(eq(actions.id, adv.action.id)))[0].status).toBe("executed");
    expect((await ctx.db.select().from(findings).where(and(eq(findings.shipmentId, t.shipmentId), eq(findings.ruleId, "DLN-001"))))[0]).toMatchObject({ severity: "warning", message: "SI cut-off in 14 h." });
  });
});

describe("registration", () => {
  it("handles exactly dispatcher.evaluate and dispatcher.notify", () => {
    expect([...HANDLED_KINDS]).toEqual(["dispatcher.evaluate", "dispatcher.notify"]); expect([...OWNED_KINDS]).toEqual(["dispatcher.evaluate", "dispatcher.notify"]);
    const reg = createRegistry(); registerHandlers(reg); expect(reg.kinds().sort()).toEqual(["dispatcher.evaluate", "dispatcher.notify"]);
  });
});
