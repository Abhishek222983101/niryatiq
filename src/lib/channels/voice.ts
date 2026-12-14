/**
 * The approval call (SPEC §9.6, THREAT-MODEL TH-02, TH-03, TH-04, D-F04, D-F14).
 *   - Only `CALL_TO` from the environment is ever dialled. No number from any request, ever.
 *   - CALLS_ENABLED / CALL_DRY_RUN / daily and total caps. Dry-run writes the script and the captions and dials nothing.
 *   - Twilio's request signature is checked against the EXACT public URL (PUBLIC_BASE_URL + path + query), then the per-action token (SHA-256 stored, single use).
 *   - A call attempt is valid for 10 minutes from the moment it was placed. One action per call, the decision is read back and logged.
 *   - The answer is read from keypad digits or from keywords. No language model is involved in an approval.
 */
import twilio from "twilio";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { callEvents, calls, users } from "@/lib/db/schema";
import { getAction, rotateToken, type ActionRow } from "@/lib/core/approvals";
import { agent, appendEvent } from "@/lib/core/events";
import { getFacts } from "@/lib/core/facts";
import { getOrgSettings } from "@/lib/core/org";
import { safeEqual, sha256Hex } from "@/lib/core/hash";
import { newId } from "@/lib/core/ids";
import { now } from "@/lib/core/clock";
import { NqError, isNqError } from "@/lib/core/errors";
import { FactView } from "@/lib/platform/factview";
import ports from "../../../data/ports.json";
import { approveAction, type ActionDeps } from "@/lib/agents/dispatcher/actions";
import { buildScript, type Lang, type Line, type Script } from "./voice-script";
import type { Correction } from "./email-templates";

export const VOICE_NAME_DEFAULT = "Polly.Kajal-Neural"; // [VERIFY in the first live call; fallback Polly.Aditi, set VOICE_NAME]
export const CALL_VALID_MS = 10 * 60_000;
export const GATHER_HINTS = "haan, haan bhej do, yes, send, nahi";

type Env = Record<string, string | undefined>;
export type VoiceDeps = ActionDeps & {
  env?: Env;
  /** replaced in tests; the real one is `client.calls.create` */
  createCall?: (p: { to: string; from: string; url: string; statusCallback: string; statusCallbackEvent: string[] }) => Promise<{ sid: string }>;
};
const envOf = (d?: VoiceDeps): Env => d?.env ?? process.env;
const baseOf = (d?: VoiceDeps): string => (d?.baseUrl ?? envOf(d).PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");

// ------------------------------------------------------------------ intent (TH-03)
export type Intent = "approve" | "review" | "unclear";
const APPROVE = new Set(["haan", "haa", "ha", "han", "ji", "yes", "yeah", "yep", "bhej", "bhejo", "send", "ok", "okay", "theek", "thik", "karo", "sure", "हाँ", "हां", "हा", "जी", "भेज", "भेजो", "ठीक", "करो"]);
const REJECT = new Set(["nahi", "nahin", "nahee", "na", "no", "mat", "ruko", "stop", "cancel", "नहीं", "नही", "ना", "मत", "रुको"]);
export const MIN_SPEECH_CONFIDENCE = 0.5;

/** keypad 1 = approve, 2 = look on screen; speech by keywords. A "no" word, or both kinds together, never approves. */
export function intentOf(a: { digits?: string | null; speech?: string | null; confidence?: number | null }): Intent {
  const d = (a.digits ?? "").trim();
  if (d) return d === "1" ? "approve" : d === "2" ? "review" : "unclear";
  const words = (a.speech ?? "").toLowerCase().replace(/[.,!?;:"'()\-]/g, " ").split(/\s+/).filter(Boolean);
  const yes = words.some((w) => APPROVE.has(w)), no = words.some((w) => REJECT.has(w));
  if (yes && no) return "unclear";
  if (no) return "review";
  if (yes) return a.confidence != null && a.confidence < MIN_SPEECH_CONFIDENCE ? "unclear" : "approve";
  return "unclear";
}

// ------------------------------------------------------------------ Twilio signature
export function publicUrlFor(req: Request, d?: VoiceDeps): string {
  const u = new URL(req.url);
  return `${baseOf(d)}${u.pathname}${u.search}`;
}
/** true only when X-Twilio-Signature matches HMAC(authToken, exact public URL + sorted POST params). Missing config means NO. */
export function signatureValid(signature: string | null, url: string, params: Record<string, string>, d?: VoiceDeps): boolean {
  const token = envOf(d).TWILIO_AUTH_TOKEN;
  if (!token || !signature || !baseOf(d)) return false;
  try { return twilio.validateRequest(token, signature, url, params); } catch { return false; }
}
export async function formParams(req: Request): Promise<Record<string, string>> {
  const text = await req.text();
  if (text.length > 20_000) throw new NqError("E_VALIDATION", "Request too large.");
  const out: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(text)) out[k] = v;
  return out;
}
export function assertTwilioRequest(req: Request, params: Record<string, string>, d?: VoiceDeps): void {
  if (!signatureValid(req.headers.get("x-twilio-signature"), publicUrlFor(req, d), params, d)) throw new NqError("E_SIGNATURE");
}

// ------------------------------------------------------------------ TwiML
export function sayTwiml(lines: Line[], script: Pick<Script, "sayLanguage">, voice: string, hangup = true): string {
  const r = new twilio.twiml.VoiceResponse();
  r.say({ voice: voice as never, language: script.sayLanguage }, lines.map((l) => l.say).join(" "));
  if (hangup) r.hangup();
  return r.toString();
}
export function promptTwiml(script: Script, o: { base: string; actionId: string; token: string; voice: string; retry?: boolean; lines?: Line[] }): string {
  const r = new twilio.twiml.VoiceResponse();
  const action = `${o.base}/api/voice/gather/${encodeURIComponent(o.actionId)}?t=${encodeURIComponent(o.token)}${o.retry ? "&r=1" : ""}`;
  const text = (o.lines ?? [...script.prompt, script.ask]).map((l) => l.say).join(" ");
  // owner, 13 Dec: the call ended too fast. Wait 12 s for an answer, then say it once more before giving up.
  r.pause({ length: 1 });
  const g = r.gather({ input: ["dtmf", "speech"], language: "hi-IN", numDigits: 1, timeout: 12, speechTimeout: "auto", hints: GATHER_HINTS, method: "POST", action });
  g.say({ voice: o.voice as never, language: script.sayLanguage }, text);
  if (!o.retry) {
    const g2 = r.gather({ input: ["dtmf", "speech"], language: "hi-IN", numDigits: 1, timeout: 12, speechTimeout: "auto", hints: GATHER_HINTS, method: "POST", action: action + "&r=1" });
    g2.say({ voice: o.voice as never, language: script.sayLanguage }, text);
  }
  r.say({ voice: o.voice as never, language: script.sayLanguage }, script.noInput.say);
  r.hangup();
  return r.toString();
}

// ------------------------------------------------------------------ script for an action
export async function scriptForAction(db: Db, a: ActionRow, d?: VoiceDeps): Promise<{ script: Script; lang: Lang }> {
  const settings = await getOrgSettings(db, a.orgId);
  const lang = (settings.callLanguage as Lang) ?? "hinglish";
  const view = a.shipmentId ? new FactView(await getFacts(db, a.shipmentId)) : new FactView([]);
  const [owner] = await db.select({ name: users.name }).from(users).where(and(eq(users.orgId, a.orgId), eq(users.role, "owner"))).limit(1);
  const p = a.payload as { corrections?: Correction[]; invoiceNo?: string; chaName?: string; atRiskInr?: number | null; atRiskVerified?: boolean };
  const dest = view.str("ship.port_discharge");
  const place = dest ? (ports as Array<{ code: string; name: string }>).find((x) => x.code === dest)?.name ?? null : null;
  const cutoff = view.str("ship.si_cutoff");
  const corrections = p.corrections?.length ? p.corrections : [{ field: "Action", chaValue: "pending", correctValue: a.summary }];
  void d;
  return { lang, script: buildScript({ lang, ownerName: (owner?.name ?? "Sir").split(" ")[0], placeName: place, invoiceNo: p.invoiceNo ?? view.str("ref.invoice_no") ?? "", chaName: p.chaName ?? view.str("cha.name") ?? "the CHA", corrections, atRiskInr: p.atRiskInr ?? null, atRiskVerified: p.atRiskVerified, cutoff: cutoff ? new Date(cutoff) : null, now: now() }) };
}

// ------------------------------------------------------------------ call rows and captions
export async function latestCall(db: Db, actionId: string) {
  const [c] = await db.select().from(calls).where(eq(calls.actionId, actionId)).orderBy(desc(calls.startedAt)).limit(1);
  return c ?? null;
}
export async function addCallEvent(db: Db, callId: string, kind: "said" | "heard" | "status", e: { hi?: string | null; en?: string | null; confidence?: number | null }): Promise<number> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const [m] = await db.select({ n: sql<number>`coalesce(max(${callEvents.seq}), 0)::int` }).from(callEvents).where(eq(callEvents.callId, callId));
    try {
      await db.insert(callEvents).values({ id: newId("callEvent"), callId, seq: m.n + 1, kind, textHi: e.hi ?? null, textEn: e.en ?? null, confidence: e.confidence ?? null });
      return m.n + 1;
    } catch (err) { if (attempt === 2) throw err; } // unique (call, seq) race: take the next number
  }
  return 0;
}
const saidLines = async (db: Db, callId: string, lines: Line[]) => { for (const l of lines) await addCallEvent(db, callId, "said", { hi: l.say, en: l.caption }); };

// ------------------------------------------------------------------ placing a call (ladder step 3)
export type Placed = { placed: true; dryRun: boolean; callId: string; callSid: string | null } | { placed: false; reason: "calls_off" | "daily_cap" | "total_cap" | "no_destination" };

export async function callAllowance(db: Db, d?: VoiceDeps): Promise<{ enabled: boolean; dryRun: boolean; usedToday: number; usedTotal: number; dailyCap: number; totalCap: number; blocked: null | "daily_cap" | "total_cap" }> {
  const env = envOf(d);
  const dailyCap = Number(env.CALL_DAILY_CAP ?? 6), totalCap = Number(env.CALL_TOTAL_CAP ?? 15);
  const ist0 = new Date(now().getTime() + 330 * 60_000); ist0.setUTCHours(0, 0, 0, 0);
  const dayStart = new Date(ist0.getTime() - 330 * 60_000);
  const [t] = await db.select({ n: sql<number>`count(*)::int` }).from(calls).where(eq(calls.dryRun, false));
  const [dd] = await db.select({ n: sql<number>`count(*)::int` }).from(calls).where(and(eq(calls.dryRun, false), gte(calls.startedAt, dayStart)));
  return { enabled: env.CALLS_ENABLED === "1", dryRun: env.CALL_DRY_RUN !== "0", usedToday: dd.n, usedTotal: t.n, dailyCap, totalCap, blocked: t.n >= totalCap ? "total_cap" : dd.n >= dailyCap ? "daily_cap" : null };
}

const lastFour = (n: string): string => n.replace(/\D/g, "").slice(-4);

export async function placeCall(db: Db, actionId: string, d: VoiceDeps = {}): Promise<Placed> {
  const env = envOf(d);
  const a = await getAction(db, actionId);
  if (!a || a.status !== "pending") throw new NqError("E_ACTION_USED", "That action is no longer waiting for an answer.");
  const allow = await callAllowance(db, d);
  if (!allow.enabled) return { placed: false, reason: "calls_off" };
  const to = env.CALL_TO; // THE only number this system dials
  if (!to) return { placed: false, reason: "no_destination" };
  if (allow.blocked && !allow.dryRun) return { placed: false, reason: allow.blocked };
  const { script } = await scriptForAction(db, a, d);
  const id = newId("call");
  if (allow.dryRun) {
    await db.insert(calls).values({ id, actionId, status: "dry_run", dryRun: true, toLast4: lastFour(to), startedAt: now() });
    await saidLines(db, id, [...script.prompt, script.ask]);
    await addCallEvent(db, id, "status", { en: "Dry run: nothing was dialled. Use Simulate answer.", hi: "dry_run" });
    await appendEvent(db, { orgId: a.orgId, shipmentId: a.shipmentId, type: "call.started", actor: agent("dispatcher"), data: { actionId, callId: id, dryRun: true } });
    return { placed: true, dryRun: true, callId: id, callSid: null };
  }
  const base = baseOf(d);
  if (!/^https:\/\//.test(base) || /localhost|127\.0\.0\.1/.test(base)) throw new NqError("E_VALIDATION", "A live call needs PUBLIC_BASE_URL to be a public https address.");
  if (!env.TWILIO_CALLER_ID || !env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) throw new NqError("E_INTERNAL", "Twilio is not configured.");
  const token = await rotateToken(db, actionId); // this attempt's token; the previous one stops working
  await db.insert(calls).values({ id, actionId, status: "queued", dryRun: false, toLast4: lastFour(to), startedAt: now() });
  const create = d.createCall ?? ((p) => twilio(env.TWILIO_ACCOUNT_SID!, env.TWILIO_AUTH_TOKEN!).calls.create({ ...p, method: "POST" } as never).then((c) => ({ sid: c.sid })));
  try {
    const r = await create({ to, from: env.TWILIO_CALLER_ID, url: `${base}/api/voice/twiml/${encodeURIComponent(actionId)}?t=${encodeURIComponent(token)}`, statusCallback: `${base}/api/voice/status`, statusCallbackEvent: ["initiated", "ringing", "answered", "completed"] });
    await db.update(calls).set({ callSid: r.sid }).where(eq(calls.id, id));
    await addCallEvent(db, id, "status", { en: "Calling the owner.", hi: "queued" });
    await appendEvent(db, { orgId: a.orgId, shipmentId: a.shipmentId, type: "call.started", actor: agent("dispatcher"), data: { actionId, callId: id, dryRun: false } });
    return { placed: true, dryRun: false, callId: id, callSid: r.sid };
  } catch (e) {
    await db.update(calls).set({ status: "failed", endedAt: now() }).where(eq(calls.id, id));
    await addCallEvent(db, id, "status", { en: `The call could not be placed (${isNqError(e) ? e.code : "provider error"}).`, hi: "failed" });
    throw isNqError(e) ? e : new NqError("E_INTERNAL", "The call could not be placed.");
  }
}

// ------------------------------------------------------------------ the two webhooks
export type Access = { action: ActionRow; call: NonNullable<Awaited<ReturnType<typeof latestCall>>> | null; state: "live" | "used" | "expired" };

/** After the signature: is this token the current one, for a call placed in the last 10 minutes? A wrong token is E_AUTH (403); a finished action is an apology, not an error. */
export async function voiceAccess(db: Db, actionId: string, token: string | null, d?: VoiceDeps): Promise<Access> {
  const a = await getAction(db, actionId);
  if (!a) throw new NqError("E_AUTH");
  const call = await latestCall(db, actionId);
  if (a.status === "expired") return { action: a, call, state: "expired" };
  if (a.status !== "pending") return { action: a, call, state: "used" };
  if (!token || !a.tokenHash || !safeEqual(sha256Hex(token), a.tokenHash)) throw new NqError("E_AUTH");
  if (a.expiresAt.getTime() <= now().getTime()) return { action: a, call, state: "expired" };
  if (!call || (call.startedAt && now().getTime() - call.startedAt.getTime() > CALL_VALID_MS)) return { action: a, call, state: "expired" };
  void d;
  return { action: a, call, state: "live" };
}

export async function twimlForCall(db: Db, actionId: string, token: string | null, d: VoiceDeps = {}): Promise<{ twiml: string; state: Access["state"] }> {
  const acc = await voiceAccess(db, actionId, token, d);
  const { script } = await scriptForAction(db, acc.action, d);
  const voice = envOf(d).VOICE_NAME || VOICE_NAME_DEFAULT;
  if (acc.state !== "live") return { twiml: sayTwiml([acc.state === "used" ? script.used : script.expired], script, voice), state: acc.state };
  if (acc.call) {
    await db.update(calls).set({ status: "in_progress" }).where(eq(calls.id, acc.call.id));
    if (acc.call.dryRun === false) await saidLines(db, acc.call.id, [...script.prompt, script.ask]);
  }
  return { twiml: promptTwiml(script, { base: baseOf(d), actionId, token: token!, voice }), state: "live" };
}

export type Outcome = { kind: "approved" | "review" | "reprompt" | "giveup" | "used" | "expired"; code?: string; executed?: boolean };
export type Answer = { digits?: string | null; speech?: string | null; confidence?: number | null; callSid?: string | null; retry?: boolean; simulated?: boolean };

/** One answer, one decision. Used by the real <Gather> webhook and by the dry-run "Simulate answer". */
export async function processAnswer(db: Db, actionId: string, token: string | null, ans: Answer, d: VoiceDeps = {}): Promise<{ twiml: string; outcome: Outcome }> {
  const acc = await voiceAccess(db, actionId, token, d);
  const { script } = await scriptForAction(db, acc.action, d);
  const voice = envOf(d).VOICE_NAME || VOICE_NAME_DEFAULT;
  const say = (l: Line, kind: Outcome["kind"], extra: Partial<Outcome> = {}) => ({ twiml: sayTwiml([l], script, voice), outcome: { kind, ...extra } as Outcome });
  if (acc.state !== "live") return say(acc.state === "used" ? script.used : script.expired, acc.state === "used" ? "used" : "expired", { code: acc.state === "used" ? "E_ACTION_USED" : "E_ACTION_EXPIRED" });
  const callId = acc.call?.id ?? null;
  const heard = ans.digits?.trim() ? `Pressed ${ans.digits.trim()}` : (ans.speech ?? "").trim();
  if (callId && heard) await addCallEvent(db, callId, "heard", { en: heard, hi: heard, confidence: ans.confidence ?? null });
  const intent = intentOf(ans);
  const finish = async (status: "completed" | "failed" = "completed") => { if (callId) await db.update(calls).set({ status, endedAt: now() }).where(eq(calls.id, callId)); }; // a simulated call also ends as "completed" so the phone mirror can show the result

  if (intent === "approve") {
    try {
      const r = await approveAction(db, { actionId, orgId: acc.action.orgId, channel: "voice", token: token ?? undefined, evidence: { speech: ans.speech ?? undefined, confidence: ans.confidence ?? undefined, digits: ans.digits ?? undefined, callSid: ans.callSid ?? undefined, ...(ans.simulated ? { simulated: true } : {}) } as never }, d);
      const line = r.executed ? script.confirm(now()) : script.sendFailed;
      if (callId) await saidLines(db, callId, [line]);
      await finish();
      await appendEvent(db, { orgId: acc.action.orgId, shipmentId: acc.action.shipmentId, type: "call.answered", actor: agent("dispatcher"), data: { actionId, callId, decision: "approved", heard, simulated: !!ans.simulated } });
      return { twiml: sayTwiml([line], script, voice), outcome: { kind: "approved", executed: r.executed, ...(r.errorCode ? { code: r.errorCode } : {}) } };
    } catch (e) {
      if (isNqError(e) && (e.code === "E_ACTION_USED" || e.code === "E_ACTION_EXPIRED")) return say(e.code === "E_ACTION_USED" ? script.used : script.expired, e.code === "E_ACTION_USED" ? "used" : "expired", { code: e.code });
      throw e;
    }
  }
  if (intent === "review") {
    if (callId) { await saidLines(db, callId, [script.review]); await finish(); }
    await appendEvent(db, { orgId: acc.action.orgId, shipmentId: acc.action.shipmentId, type: "call.answered", actor: agent("dispatcher"), data: { actionId, callId, decision: "review_on_screen", heard, simulated: !!ans.simulated } });
    return say(script.review, "review");
  }
  // unclear: one re-prompt, then nothing happens (TH-03)
  if (!ans.retry) {
    if (callId) await saidLines(db, callId, [script.unclear]);
    return { twiml: promptTwiml(script, { base: baseOf(d), actionId, token: token!, voice, retry: true, lines: [script.unclear] }), outcome: { kind: "reprompt" } };
  }
  if (callId) { await saidLines(db, callId, [script.noInput]); await finish(); }
  return say(script.noInput, "giveup");
}

/** The status callback: queued / ringing / in_progress / completed / no_answer / failed, with a cost estimate once it ends. */
const STATUS_MAP: Record<string, "queued" | "ringing" | "in_progress" | "completed" | "no_answer" | "failed"> = { queued: "queued", initiated: "queued", ringing: "ringing", "in-progress": "in_progress", answered: "in_progress", completed: "completed", busy: "no_answer", "no-answer": "no_answer", failed: "failed", canceled: "failed" };
export async function recordStatus(db: Db, p: { CallSid?: string; CallStatus?: string; CallDuration?: string }): Promise<boolean> {
  if (!p.CallSid || !p.CallStatus) return false;
  const [c] = await db.select().from(calls).where(eq(calls.callSid, p.CallSid)).limit(1);
  const status = STATUS_MAP[p.CallStatus];
  if (!c || !status) return false;
  const ended = status === "completed" || status === "no_answer" || status === "failed";
  const minutes = Math.max(1, Math.ceil(Number(p.CallDuration ?? 0) / 60));
  const cost = ended && status === "completed" ? (minutes * 0.0496 + 0.02 + 0.02).toFixed(3) : undefined;
  // an answered call that already ended through the gather route stays "completed"
  if (c.status === "completed" && status === "in_progress") return true;
  await db.update(calls).set({ status, ...(ended ? { endedAt: now() } : {}), ...(cost ? { costEstimateUsd: cost } : {}) }).where(eq(calls.id, c.id));
  await addCallEvent(db, c.id, "status", { en: `Call ${p.CallStatus}`, hi: status });
  return true;
}

// ------------------------------------------------------------------ dry-run: "Simulate answer"
export async function ensureDryRunCall(db: Db, actionId: string, d: VoiceDeps = {}): Promise<string> {
  const c = await latestCall(db, actionId);
  if (c && c.dryRun && (c.status === "dry_run" || c.status === "in_progress") && c.startedAt && now().getTime() - c.startedAt.getTime() <= CALL_VALID_MS && !c.endedAt) return c.id;
  if (c && !c.dryRun) throw new NqError("E_FORBIDDEN", "Simulate is for dry-run calls only.");
  const a = await getAction(db, actionId);
  if (!a || a.status !== "pending") throw new NqError("E_ACTION_USED", "That action is no longer waiting for an answer.");
  const { script } = await scriptForAction(db, a, d);
  const id = newId("call");
  await db.insert(calls).values({ id, actionId, status: "dry_run", dryRun: true, toLast4: lastFour(envOf(d).CALL_TO ?? "0000"), startedAt: now() });
  await saidLines(db, id, [...script.prompt, script.ask]);
  await addCallEvent(db, id, "status", { en: "Dry run: nothing was dialled. Use Simulate answer.", hi: "dry_run" });
  return id;
}

export async function simulateAnswer(db: Db, p: { actionId: string; orgId: string; answer: string }, d: VoiceDeps = {}): Promise<Outcome> {
  const a = await getAction(db, p.actionId);
  if (!a || a.orgId !== p.orgId) throw new NqError("E_NOT_FOUND");
  if (envOf(d).CALL_DRY_RUN === "0" && envOf(d).CALLS_ENABLED === "1") throw new NqError("E_FORBIDDEN", "Simulate is for dry-run calls only.");
  await ensureDryRunCall(db, p.actionId, d);
  const token = await rotateToken(db, p.actionId); // internal: this process holds the token, nobody else does
  const raw = p.answer.trim();
  const answer: Answer = /^[12]$/.test(raw) ? { digits: raw, simulated: true } : { speech: raw, confidence: 0.9, simulated: true };
  const r = await processAnswer(db, p.actionId, token, answer, d);
  if (r.outcome.kind === "reprompt") await processAnswer(db, p.actionId, token, { ...answer, retry: true }, d).then((x) => Object.assign(r, x)); // the dry run plays both turns
  return r.outcome;
}

export async function callCaptions(db: Db, orgId: string, actionId: string, after = 0) {
  const a = await getAction(db, actionId);
  if (!a || a.orgId !== orgId) throw new NqError("E_NOT_FOUND");
  const c = await latestCall(db, actionId);
  if (!c) return { call: null, events: [] };
  const ev = await db.select().from(callEvents).where(and(eq(callEvents.callId, c.id), gte(callEvents.seq, after + 1))).orderBy(callEvents.seq);
  return {
    call: { id: c.id, actionId: c.actionId, status: c.status as "dry_run", dryRun: c.dryRun, toLast4: c.toLast4, startedAt: c.startedAt?.toISOString() ?? null, endedAt: c.endedAt?.toISOString() ?? null },
    events: ev.map((e) => ({ seq: e.seq, kind: e.kind as "said" | "heard" | "status", textHi: e.textHi, textEn: e.textEn, confidence: e.confidence, at: e.at.toISOString() })),
  };
}
