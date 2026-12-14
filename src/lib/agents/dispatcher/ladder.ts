/**
 * The escalation ladder (SPEC §9.2). Pure state machine: no clock, no database, no sending. `evaluate.ts` feeds it facts and acts on what it says.
 *
 *   trigger : an action that needs an outside party is pending AND the nearest relevant deadline is under 24 h away
 *   steps   : in_app (t0) -> email (t0 + 2 min demo / 30 min prod) -> voice (t0 + 4 min demo / 60 min prod) -> stopped
 *   stops   : the owner's presence heartbeat is under 60 s old, or the action was decided, or it expired, or the ladder finished
 *   voice   : only when calls are on and the caps allow; otherwise the ladder ends at the email and records why
 */
import type { ActionType } from "@/lib/core/types";

export const LADDER_TYPES: readonly ActionType[] = ["send_cha_corrections"];
export const LADDER_DELAYS_MIN = { demo: { email: 2, voice: 4 }, prod: { email: 30, voice: 60 } } as const;
export const PRESENCE_FRESH_MS = 60_000;
export const SOON_HOURS = 24;

export type Profile = "demo" | "prod";
export type LadderStep = "in_app" | "email" | "voice" | "stopped";
export type LadderEntry = { step: LadderStep; at: string; result?: string };
export type LadderState = { step: LadderStep; nextAt: string | null; history: LadderEntry[]; t0?: string };
export type LadderEnv = {
  now: Date; profile: Profile; deadlineSoon: boolean;
  /** when the trigger will become true (nearest deadline minus 24 h), so the caller can wake up then */
  wakeAt: Date | null; presenceFresh: boolean;
};
export type ActionFacts = { status: string; expiresAt: Date };
export type Advance = { state: LadderState; due: null | "email" | "voice"; changed: boolean };

export const initialLadder = (): LadderState => ({ step: "in_app", nextAt: null, history: [] });
const iso = (d: Date) => d.toISOString();
const done = (s: LadderState, step: LadderStep) => s.history.some((h) => h.step === step);

function stop(s: LadderState, at: Date, why: string): LadderState {
  return s.step === "stopped" ? s : { ...s, step: "stopped", nextAt: null, history: [...s.history, { step: "stopped", at: iso(at), result: why }] };
}

export function advanceLadder(action: ActionFacts, st: LadderState, env: LadderEnv): Advance {
  const unchanged = (state: LadderState): Advance => ({ state, due: null, changed: false });
  if (st.step === "stopped") return unchanged(st);
  if (action.status !== "pending") return { state: stop(st, env.now, `action ${action.status}`), due: null, changed: true };
  if (action.expiresAt.getTime() <= env.now.getTime()) return { state: stop(st, env.now, "action expired"), due: null, changed: true };
  if (env.presenceFresh) return { state: stop(st, env.now, "owner is in the app"), due: null, changed: true };

  let s = st, changed = false;
  if (!s.t0) {
    if (!env.deadlineSoon) {
      const idle = { ...s, nextAt: env.wakeAt ? iso(env.wakeAt) : null }; // remember when the 24 h window opens so the screen can say so
      return { state: idle, due: null, changed: idle.nextAt !== s.nextAt };
    }
    const d = LADDER_DELAYS_MIN[env.profile];
    s = { ...s, t0: iso(env.now), step: "in_app", nextAt: iso(new Date(env.now.getTime() + d.email * 60_000)), history: [...s.history, { step: "in_app", at: iso(env.now), result: "shown in the app" }] };
    changed = true;
  }
  const t0 = new Date(s.t0!).getTime(), d = LADDER_DELAYS_MIN[env.profile];
  const emailAt = t0 + d.email * 60_000, voiceAt = t0 + d.voice * 60_000;
  if (!done(s, "email") && env.now.getTime() >= emailAt) return { state: s, due: "email", changed };
  if (done(s, "email") && !done(s, "voice") && env.now.getTime() >= voiceAt) return { state: s, due: "voice", changed };
  const next = !done(s, "email") ? emailAt : !done(s, "voice") ? voiceAt : null;
  const nextAt = next ? iso(new Date(next)) : null;
  if (nextAt !== s.nextAt) { s = { ...s, nextAt }; changed = true; }
  if (done(s, "email") && done(s, "voice")) return { state: stop(s, env.now, "ladder finished"), due: null, changed: true };
  return { state: s, due: null, changed };
}

/** Record what a step did and move to the next one. A voice step that could not run ends the ladder at the email and says why. */
export function recordStep(st: LadderState, step: "email" | "voice", result: string, at: Date, profile: Profile): LadderState {
  const d = LADDER_DELAYS_MIN[profile];
  const t0 = st.t0 ? new Date(st.t0).getTime() : at.getTime();
  const history = [...st.history, { step, at: iso(at), result }];
  if (step === "voice") return { ...st, step: "stopped", nextAt: null, history: [...history, { step: "stopped", at: iso(at), result: "ladder finished" }] };
  return { ...st, step: "email", nextAt: iso(new Date(t0 + d.voice * 60_000)), history };
}
