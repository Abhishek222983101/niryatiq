/**
 * Jobs `dispatcher.evaluate` and `dispatcher.notify` (SPEC §1, §9).
 *   evaluate (per shipment): refresh deadlines, write DLN-001..003, rerun a stranded approved action, move every pending ladder action forward,
 *                            queue `notify` for a due step, and book the next wake-up (at the next step, or when the 24 h trigger will start).
 *   notify (per action + channel): the email to the owner, or the call. Re-checks presence and status first, records what happened, books the next step.
 * Product time (`core/clock`) drives the ladder, so the demo clock offset moves it; job delays are the same difference in real milliseconds.
 */
import { sql } from "drizzle-orm";
import { notifyOwnerWhatsApp } from "@/lib/channels/whatsapp";
import { and, eq, gte } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { actions, presence, shipments, users } from "@/lib/db/schema";
import { agent, appendEvent, user } from "@/lib/core/events";
import { getAction } from "@/lib/core/approvals";
import { enqueue } from "@/lib/core/jobs";
import { getOrgSettings } from "@/lib/core/org";
import { isNqError, NqError } from "@/lib/core/errors";
import { now } from "@/lib/core/clock";
import { sendMail } from "@/lib/channels/email-out";
import { ownerEscalation } from "@/lib/channels/email-templates";
import { callAllowance, placeCall, type VoiceDeps } from "@/lib/channels/voice";
import { evaluateDeadlines, type DeadlineSpec } from "./deadlines";
import { runStrandedActions } from "./actions";
import { advanceLadder, initialLadder, LADDER_TYPES, PRESENCE_FRESH_MS, recordStep, SOON_HOURS, type LadderState, type Profile } from "./ladder";

export type EvalDeps = VoiceDeps;
const RELEVANT = new Set(["si_cutoff", "lc_latest_shipment", "lc_presentation"]);
const ladderOf = (a: { ladder: unknown }): LadderState => ({ ...initialLadder(), ...((a.ladder ?? {}) as Partial<LadderState>) });

export async function ownerPresent(db: Db, shipmentId: string, at: Date = now()): Promise<boolean> {
  const rows = await db.select({ seenAt: presence.seenAt }).from(presence).innerJoin(users, eq(presence.userId, users.id))
    .where(and(eq(presence.shipmentId, shipmentId), eq(users.role, "owner"), gte(presence.seenAt, new Date(at.getTime() - PRESENCE_FRESH_MS))));
  return rows.length > 0;
}

function triggerInfo(specs: DeadlineSpec[], at: Date): { soon: boolean; wakeAt: Date | null; nearest: DeadlineSpec | null } {
  const rel = specs.filter((s) => RELEVANT.has(s.code)).sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  const open = rel.filter((s) => s.dueAt.getTime() - at.getTime() < SOON_HOURS * 3_600_000);
  if (open.length) return { soon: true, wakeAt: null, nearest: open[0] };
  const future = rel[0];
  return { soon: false, wakeAt: future ? new Date(future.dueAt.getTime() - SOON_HOURS * 3_600_000) : null, nearest: future ?? null };
}

async function bookEvaluate(db: Db, p: { orgId: string; shipmentId: string }, at: Date | null): Promise<void> {
  if (!at) return;
  const delayMs = Math.max(1000, at.getTime() - now().getTime());
  await enqueue(db, { kind: "dispatcher.evaluate", payload: { orgId: p.orgId, shipmentId: p.shipmentId }, delayMs, dedupeKey: `dispatcher.evaluate:${p.shipmentId}:at:${Math.floor(at.getTime() / 1000)}` });
}

export type EvaluateResult = { specs: DeadlineSpec[]; ladders: Array<{ actionId: string; step: string; due: string | null; nextAt: string | null }>; stranded: number };

export async function evaluateShipment(db: Db, p: { orgId: string; shipmentId: string }, deps: EvalDeps = {}): Promise<EvaluateResult> {
  const at = now();
  const { specs } = await evaluateDeadlines(db, p, at);
  const stranded = await runStrandedActions(db, p.orgId, deps);
  const settings = await getOrgSettings(db, p.orgId);
  const profile: Profile = settings.escalationProfile;
  const trig = triggerInfo(specs, at);
  const fresh = await ownerPresent(db, p.shipmentId, at);
  const pending = (await db.select().from(actions).where(and(eq(actions.shipmentId, p.shipmentId), eq(actions.status, "pending")))).filter((a) => (LADDER_TYPES as readonly string[]).includes(a.type));
  const ladders: EvaluateResult["ladders"] = [];
  let nextWake: Date | null = null;
  for (const a of pending) {
    const before = ladderOf(a);
    // Demo (owner, 13 Dec): with AUTO_CALL_ON_CORRECTIONS=1 the owner's phone rings as soon as the CHA's corrections are waiting,
    // once per action, even while the owner is looking (the ladder would wait 4 min and stop for presence). Caps and CALL_TO still apply.
    if (process.env.AUTO_CALL_ON_CORRECTIONS === "1" && !before.history.some((h) => h.step === "voice") && !(a.ladder as { autoRang?: boolean } | null)?.autoRang) {
      // claim the call atomically: parallel evaluate jobs must not ring twice for one action (13 Dec: two calls, one said "expired")
      const won = await db.execute(sql`update actions set ladder = coalesce(ladder, '{}'::jsonb) || '{"autoRang": true}'::jsonb where id = ${a.id} and coalesce((ladder->>'autoRang')::boolean, false) = false returning id`);
      const rows = ((won as { rows?: unknown[] }).rows ?? (won as unknown as unknown[])) as unknown[];
      if (rows.length) try {
        await notifyOwnerWhatsApp(`NiryatIQ · ${a.summary} Calling you now to approve.`); const r = await ringNow(db, { orgId: p.orgId, actionId: a.id, userId: "auto" }, deps); ladders.push({ actionId: a.id, step: "stopped", due: null, nextAt: null }); void r; continue; }
      catch { /* fall through to the normal ladder */ }
    }
    const adv = advanceLadder({ status: a.status, expiresAt: a.expiresAt }, before, { now: at, profile, deadlineSoon: trig.soon, wakeAt: trig.wakeAt, presenceFresh: fresh });
    if (adv.changed) {
      await db.update(actions).set({ ladder: adv.state }).where(eq(actions.id, a.id));
      if (adv.state.step === "stopped" && before.step !== "stopped") await appendEvent(db, { orgId: p.orgId, shipmentId: p.shipmentId, type: "action.ladder_stopped", actor: agent("dispatcher"), data: { actionId: a.id, why: adv.state.history.at(-1)?.result } });
      else if (!before.t0 && adv.state.t0) await appendEvent(db, { orgId: p.orgId, shipmentId: p.shipmentId, type: "action.escalated", actor: agent("dispatcher"), data: { actionId: a.id, step: "in_app", result: "shown in the app", deadline: trig.nearest?.code } });
    }
    if (adv.due) await enqueue(db, { kind: "dispatcher.notify", payload: { orgId: p.orgId, shipmentId: p.shipmentId, actionId: a.id, channel: adv.due }, dedupeKey: `dispatcher.notify:${a.id}:${adv.due}` });
    ladders.push({ actionId: a.id, step: adv.state.step, due: adv.due, nextAt: adv.state.nextAt });
    if (adv.state.step !== "stopped" && adv.state.nextAt) { const t = new Date(adv.state.nextAt); if (!nextWake || t < nextWake) nextWake = t; }
  }
  await bookEvaluate(db, p, nextWake);
  return { specs, ladders, stranded };
}

export type NotifyPayload = { orgId: string; shipmentId?: string; actionId: string; channel: "email" | "voice" };

export async function runNotify(db: Db, p: NotifyPayload, deps: EvalDeps = {}): Promise<{ result: string; stopped: boolean }> {
  const a = await getAction(db, p.actionId);
  if (!a || a.orgId !== p.orgId) return { result: "gone", stopped: true };
  const at = now();
  const settings = await getOrgSettings(db, p.orgId);
  const profile: Profile = settings.escalationProfile;
  const st = ladderOf(a);
  const persist = async (state: LadderState, step: string, result: string) => {
    await db.update(actions).set({ ladder: state }).where(eq(actions.id, a.id));
    await appendEvent(db, { orgId: a.orgId, shipmentId: a.shipmentId, type: state.step === "stopped" && step === "stopped" ? "action.ladder_stopped" : "action.escalated", actor: agent("dispatcher"), data: { actionId: a.id, step, result } });
  };
  // a decision or the owner's presence since the job was booked stops the ladder before anything is sent
  if (a.status !== "pending") { const s = advanceLadder({ status: a.status, expiresAt: a.expiresAt }, st, { now: at, profile, deadlineSoon: true, wakeAt: null, presenceFresh: false }).state; await persist(s, "stopped", `action ${a.status}`); return { result: `action ${a.status}`, stopped: true }; }
  if (a.shipmentId && (await ownerPresent(db, a.shipmentId, at))) { const s = advanceLadder({ status: a.status, expiresAt: a.expiresAt }, st, { now: at, profile, deadlineSoon: true, wakeAt: null, presenceFresh: true }).state; await persist(s, "stopped", "owner is in the app"); return { result: "owner is in the app", stopped: true }; }
  if (st.history.some((h) => h.step === p.channel)) return { result: "already done", stopped: false };

  let result: string;
  if (p.channel === "email") result = await emailOwner(db, a, deps, at);
  else result = await callOwner(db, a, deps);
  const next = recordStep(st, p.channel, result, at, profile);
  await persist(next, p.channel, result);
  if (a.shipmentId && next.nextAt) await bookEvaluate(db, { orgId: a.orgId, shipmentId: a.shipmentId }, new Date(next.nextAt));
  return { result, stopped: next.step === "stopped" };
}

async function emailOwner(db: Db, a: NonNullable<Awaited<ReturnType<typeof getAction>>>, deps: EvalDeps, at: Date): Promise<string> {
  const [owner] = await db.select({ email: users.email }).from(users).where(and(eq(users.orgId, a.orgId), eq(users.role, "owner"))).limit(1);
  if (!owner?.email) return "skipped: no email address for the owner";
  const [s] = a.shipmentId ? await db.select({ ref: shipments.ref }).from(shipments).where(eq(shipments.id, a.shipmentId)).limit(1) : [];
  const specs = a.shipmentId ? (await evaluateDeadlines(db, { orgId: a.orgId, shipmentId: a.shipmentId }, at)).specs : [];
  const near = triggerInfo(specs, at).nearest;
  const base = (deps.baseUrl ?? process.env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");
  const t = ownerEscalation({ shipmentRef: s?.ref ?? "", summary: a.summary, deadlineLabel: near?.label, hoursLeft: near ? (near.dueAt.getTime() - at.getTime()) / 3_600_000 : null, appUrl: base && s ? `${base}/app/s/${s.ref}` : undefined });
  try { await sendMail(db, { orgId: a.orgId, shipmentId: a.shipmentId, to: [owner.email], ...t, templateId: "owner-escalation" }, deps.mail); return `email sent to ${owner.email}`; }
  catch (e) { return isNqError(e) && e.code === "E_NOT_ALLOWED_RECIPIENT" ? "blocked: the owner's address is not on the mail allow-list" : `failed: ${isNqError(e) ? e.code : "error"}`; }
}

async function callOwner(db: Db, a: NonNullable<Awaited<ReturnType<typeof getAction>>>, deps: EvalDeps): Promise<string> {
  try {
    const r = await placeCall(db, a.id, deps);
    if (!r.placed) return r.reason === "calls_off" ? "skipped: phone calls are switched off, the ladder ends at the email" : r.reason === "no_destination" ? "skipped: no phone number is configured" : `skipped: call limit reached (${r.reason === "daily_cap" ? "today" : "in total"}), the ladder ends at the email`;
    return r.dryRun ? "dry run: the script is ready, use Simulate answer" : "calling the owner";
  } catch (e) { return `failed: ${isNqError(e) ? e.code : "error"}`; }
}

/**
 * The owner asks for the call now ("Call me about this"), instead of waiting for the ladder's voice step.
 * Same path and guards as the ladder: only a pending ladder action, only CALL_TO, calls on, caps respected, dry-run honoured.
 */
export async function ringNow(db: Db, p: { orgId: string; actionId: string; userId: string }, deps: EvalDeps = {}): Promise<{ result: string }> {
  const a = await getAction(db, p.actionId);
  if (!a || a.orgId !== p.orgId) throw new NqError("E_NOT_FOUND", "No such action");
  if (a.status !== "pending") throw new NqError(a.status === "expired" ? "E_ACTION_EXPIRED" : "E_ACTION_USED", `This action is already ${a.status}`);
  if (!LADDER_TYPES.includes(a.type as never)) throw new NqError("E_VALIDATION", "Only reminders that need an outside party can be answered by phone");
  const at = now();
  const settings = await getOrgSettings(db, p.orgId);
  const result = await callOwner(db, a, deps);
  const st = ladderOf(a);
  const next = recordStep({ ...st, t0: st.t0 ?? at.toISOString() }, "voice", result, at, settings.escalationProfile);
  await db.update(actions).set({ ladder: next }).where(eq(actions.id, a.id));
  await appendEvent(db, { orgId: a.orgId, shipmentId: a.shipmentId, type: "action.escalated", actor: user(p.userId), data: { actionId: a.id, step: "voice", result, asked: true } });
  return { result };
}

export { callAllowance };
