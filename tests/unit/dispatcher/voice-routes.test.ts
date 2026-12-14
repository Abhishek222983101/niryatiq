import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import twilio from "twilio";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { withTestDb } from "../helpers";
import { heroShipment } from "../clerk/hero";
import { __useTestDb } from "@/lib/db/client";
import { resetOrgCache } from "@/lib/platform/auth";
import { actions, calls, parties } from "@/lib/db/schema";
import { createAction } from "@/lib/core/approvals";
import { newId } from "@/lib/core/ids";
import { placeCall, type VoiceDeps } from "@/lib/channels/voice";
import { gatherHandler, statusHandler, twimlHandler } from "@/lib/channels/voice-http";

/** The Twilio webhooks through their HTTP handlers with genuinely signed requests (TH-02). */
const ctx = withTestDb();
beforeAll(() => { __useTestDb(ctx.db); resetOrgCache(); });
afterAll(() => { __useTestDb(null); });

const AUTH = "a".repeat(32), BASE = "https://niryatiqai.vercel.app";
const env = { PUBLIC_BASE_URL: BASE, CALL_TO: "+919876540110", CALLS_ENABLED: "1", CALL_DRY_RUN: "0", CALL_DAILY_CAP: "1000", CALL_TOTAL_CAP: "1000", TWILIO_ACCOUNT_SID: "AC" + "0".repeat(32), TWILIO_AUTH_TOKEN: AUTH, TWILIO_CALLER_ID: "+15005550006", MAIL_ALLOWLIST: "abhi+cha@example.com", IMAP_USER: "abhi@example.com" };

async function liveCall(ref: string) {
  const s = await heroShipment(ctx, ref);
  await ctx.db.insert(parties).values({ id: newId("party"), orgId: s.orgId, kind: "cha", name: "Kumar Clearing", nameNorm: "kumar clearing", emails: ["abhi+cha@example.com"] });
  const { action } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_cha_corrections", summary: "Send 1 correction.", createdBy: "dispatcher", ttlMin: 1440,
    payload: { shipmentRef: ref, invoiceNo: "EXP/118", chaName: "Kumar Clearing", corrections: [{ field: "Unit (UQC)", chaValue: "KGS", correctValue: "PCS" }], findingIds: [] } });
  const transport = nodemailer.createTransport({ jsonTransport: true });
  const send = vi.spyOn(transport, "sendMail");
  const sid = "CA" + randomUUID().replace(/-/g, "");
  const deps: VoiceDeps = { env, baseUrl: BASE, mail: { transport, env }, createCall: vi.fn(async () => ({ sid })) };
  await placeCall(ctx.db, action.id, deps);
  const token = new URL((deps.createCall as ReturnType<typeof vi.fn>).mock.calls[0][0].url).searchParams.get("t")!;
  return { ...s, action, token, send, deps, sid };
}
/** a request exactly as Twilio sends it: form body, X-Twilio-Signature over the public URL + params */
function signed(path: string, params: Record<string, string>, o: { auth?: string; urlOverride?: string; tamper?: boolean; noSig?: boolean } = {}): Request {
  const sig = twilio.getExpectedTwilioSignature(o.auth ?? AUTH, o.urlOverride ?? `${BASE}${path}`, params);
  const body = new URLSearchParams(o.tamper ? { ...params, Digits: "1" } : params).toString();
  return new Request(`http://localhost:3002${path}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", ...(o.noSig ? {} : { "x-twilio-signature": sig }) }, body });
}
const run = async <T extends (r: Request) => Promise<Response>>(h: T, r: Request) => { const res = await h(r); return { res, text: await res.text() }; };
const withEnv = <T,>(fn: () => Promise<T>): Promise<T> => { for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v); return fn().finally(() => vi.unstubAllEnvs()); };

describe("signature first (TH-02)", () => {
  it("no signature, a wrong secret, the wrong URL, or tampered params: 403 and nothing happens", () => withEnv(async () => {
    const t = await liveCall("SHP-901");
    const path = `/api/voice/gather/${t.action.id}?t=${t.token}`;
    const params = { CallSid: t.sid, Digits: "2" };
    for (const [name, req] of [["unsigned", signed(path, params, { noSig: true })], ["wrong secret", signed(path, params, { auth: "b".repeat(32) })], ["wrong url", signed(path, params, { urlOverride: `https://evil.example${path}` })], ["tampered", signed(path, params, { tamper: true })]] as const) {
      const { res, text } = await run(gatherHandler(t.deps), req);
      expect(res.status, name).toBe(403); expect(text, name).toBe("Forbidden");
    }
    expect((await ctx.db.select().from(actions).where(eq(actions.id, t.action.id)))[0].status).toBe("pending"); expect(t.send).not.toHaveBeenCalled();
  }));
  it("the same holds for the TwiML and status routes; an unset secret or base URL fails closed", () => withEnv(async () => {
    const t = await liveCall("SHP-902");
    expect((await run(twimlHandler(t.deps), signed(`/api/voice/twiml/${t.action.id}?t=${t.token}`, { CallSid: t.sid }, { noSig: true }))).res.status).toBe(403);
    expect((await run(statusHandler(t.deps), signed("/api/voice/status", { CallSid: t.sid, CallStatus: "completed" }, { auth: "c".repeat(32) }))).res.status).toBe(403);
    vi.stubEnv("TWILIO_AUTH_TOKEN", "");
    expect((await run(twimlHandler({ ...t.deps, env: { ...env, TWILIO_AUTH_TOKEN: "" } }), signed(`/api/voice/twiml/${t.action.id}?t=${t.token}`, { CallSid: t.sid }))).res.status).toBe(403);
    vi.stubEnv("TWILIO_AUTH_TOKEN", AUTH); vi.stubEnv("PUBLIC_BASE_URL", "");
    expect((await run(twimlHandler({ ...t.deps, baseUrl: "", env: { ...env, PUBLIC_BASE_URL: "" } }), signed(`/api/voice/twiml/${t.action.id}?t=${t.token}`, { CallSid: t.sid }))).res.status).toBe(403);
  }));
  it("a valid signature with the wrong token is also a 403 (the token is a second lock)", () => withEnv(async () => {
    const t = await liveCall("SHP-903");
    const path = `/api/voice/twiml/${t.action.id}?t=not-the-token-not-the-token`;
    expect((await run(twimlHandler(t.deps), signed(path, { CallSid: t.sid }))).res.status).toBe(403);
    expect((await run(twimlHandler(t.deps), signed(`/api/voice/twiml/${t.action.id}`, { CallSid: t.sid }))).res.status).toBe(403);
  }));
});

describe("a whole call over HTTP", () => {
  it("TwiML (200, text/xml) -> 'haan' approves -> the same signed request again is answered politely and sends nothing twice -> status callback completes the call", () => withEnv(async () => {
    const t = await liveCall("SHP-910");
    const first = await run(twimlHandler(t.deps), signed(`/api/voice/twiml/${t.action.id}?t=${t.token}`, { CallSid: t.sid, CallStatus: "in-progress" }));
    expect(first.res.status).toBe(200); expect(first.res.headers.get("content-type")).toContain("text/xml"); expect(first.res.headers.get("cache-control")).toBe("no-store");
    expect(first.text).toContain('<Gather input="dtmf speech" language="hi-IN"'); expect(first.text).toContain(`action="${BASE}/api/voice/gather/${t.action.id}?t=${t.token}"`);

    const ans = signed(`/api/voice/gather/${t.action.id}?t=${t.token}`, { CallSid: t.sid, SpeechResult: "haan, bhej do", Confidence: "0.91" });
    const gathered = await run(gatherHandler(t.deps), ans);
    expect(gathered.res.status).toBe(200); expect(gathered.text).toContain("Ho gaya."); expect(gathered.text).toContain("<Hangup/>");
    expect(t.send).toHaveBeenCalledOnce();
    expect((await ctx.db.select().from(actions).where(eq(actions.id, t.action.id)))[0]).toMatchObject({ status: "executed", decidedChannel: "voice" });

    const replay = await run(gatherHandler(t.deps), signed(`/api/voice/gather/${t.action.id}?t=${t.token}`, { CallSid: t.sid, SpeechResult: "haan, bhej do", Confidence: "0.91" }));
    expect(replay.res.status).toBe(200); expect(replay.text).toContain("Yeh approval pehle hi ho chuka hai."); expect(t.send).toHaveBeenCalledOnce();

    const st = await run(statusHandler(t.deps), signed("/api/voice/status", { CallSid: t.sid, CallStatus: "completed", CallDuration: "42" }));
    expect(st.res.status).toBe(200); expect(st.text).toBe("<Response/>");
    expect((await ctx.db.select().from(calls).where(eq(calls.actionId, t.action.id)))[0]).toMatchObject({ status: "completed" });
  }));
  it("keypad 2 over HTTP keeps the action pending; garbage input gets one more try (the retry flag is in the signed URL)", () => withEnv(async () => {
    const t = await liveCall("SHP-911");
    const two = await run(gatherHandler(t.deps), signed(`/api/voice/gather/${t.action.id}?t=${t.token}`, { CallSid: t.sid, Digits: "2" }));
    expect(two.text).toContain("Theek hai, abhi kuch nahi bheja.");
    const junk = await run(gatherHandler(t.deps), signed(`/api/voice/gather/${t.action.id}?t=${t.token}`, { CallSid: t.sid, SpeechResult: "blah" }));
    expect(junk.text).toContain("Maaf kijiye, samajh nahi aaya."); expect(junk.text).toContain("&amp;r=1");
    const give = await run(gatherHandler(t.deps), signed(`/api/voice/gather/${t.action.id}?t=${t.token}&r=1`, { CallSid: t.sid, SpeechResult: "blah" }));
    expect(give.text).toContain("Koi baat nahi"); expect(t.send).not.toHaveBeenCalled();
    expect((await ctx.db.select().from(actions).where(eq(actions.id, t.action.id)))[0].status).toBe("pending");
  }));
  it("an oversized body is refused as a bad request, not parsed", () => withEnv(async () => {
    const t = await liveCall("SHP-912");
    const path = `/api/voice/status`;
    const res = await statusHandler(t.deps)(new Request(`http://localhost:3002${path}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": "x" }, body: "a=" + "b".repeat(30_000) }));
    expect(res.status).toBe(400);
  }));
});
