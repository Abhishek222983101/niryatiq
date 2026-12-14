import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import nodemailer from "nodemailer";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { withTestDb } from "../helpers";
import { heroShipment } from "../clerk/hero";
import { actions, approvals, callEvents, calls, findings, parties } from "@/lib/db/schema";
import { createAction } from "@/lib/core/approvals";
import { newId } from "@/lib/core/ids";
import { setClock } from "@/lib/core/clock";
import { buildScript, rupees, spell, whenPhrase } from "@/lib/channels/voice-script";
import { callAllowance, callCaptions, intentOf, placeCall, processAnswer, recordStatus, simulateAnswer, twimlForCall, voiceAccess, type VoiceDeps } from "@/lib/channels/voice";

const ctx = withTestDb();
afterEach(() => setClock(null));

const corrections = [{ field: "Unit (UQC) (items 1 and 2)", chaValue: "KGS", correctValue: "PCS", evidence: "09-chk.pdf page 1" }, { field: "RoSCTL claim line", chaValue: "missing", correctValue: "add the RoSCTL claim for every item", evidence: "09-chk.pdf page 1" }];
const baseEnv = { PUBLIC_BASE_URL: "https://niryatiqai.vercel.app", CALL_TO: "+919876540110", CALLS_ENABLED: "1", CALL_DRY_RUN: "1", CALL_DAILY_CAP: "1000", CALL_TOTAL_CAP: "1000", TWILIO_ACCOUNT_SID: "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", TWILIO_AUTH_TOKEN: "t".repeat(32), TWILIO_CALLER_ID: "+15005550006", MAIL_ALLOWLIST: "abhi+cha@example.com", IMAP_USER: "abhi@example.com" };

async function setup(ref: string, env: Record<string, string | undefined> = {}) {
  const s = await heroShipment(ctx, ref);
  await ctx.db.insert(parties).values({ id: newId("party"), orgId: s.orgId, kind: "cha", name: "Kumar Clearing", nameNorm: "kumar clearing", emails: ["abhi+cha@example.com"] });
  const f = newId("finding");
  await ctx.db.insert(findings).values({ id: f, orgId: s.orgId, shipmentId: s.shipmentId, ruleId: "CHA-001", severity: "blocker", status: "open", message: "m", impact: { basis: "t", verified: true }, source: { label: "t", verified: true }, dedupeKey: `k${ref}` });
  const { action, token } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_cha_corrections", summary: "Send Kumar Clearing 2 corrections.", createdBy: "dispatcher", ttlMin: 24 * 60,
    payload: { shipmentRef: ref, invoiceNo: "EXP/118", chaName: "Kumar Clearing", corrections, findingIds: [f], atRiskInr: 123456, atRiskVerified: false } });
  const transport = nodemailer.createTransport({ jsonTransport: true });
  const send = vi.spyOn(transport, "sendMail");
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the parameter types the recorded calls
  const createCall = vi.fn(async (_p: { to: string; from: string; url: string; statusCallback: string; statusCallbackEvent: string[] }) => ({ sid: "CA" + randomUUID().replace(/-/g, "") }));
  const deps: VoiceDeps = { env: { ...baseEnv, ...env }, createCall, mail: { transport, env: { ...baseEnv, ...env } }, baseUrl: baseEnv.PUBLIC_BASE_URL };
  return { ...s, action, token, deps, send, createCall, findingId: f };
}

describe("what the owner said (TH-03: keywords or digits, never a model)", () => {
  it.each([
    [{ digits: "1" }, "approve"], [{ digits: "2" }, "review"], [{ digits: "3" }, "unclear"], [{ digits: "1", speech: "nahi" }, "approve"], [{ digits: "9" }, "unclear"],
    [{ speech: "haan bhej do" }, "approve"], [{ speech: "Haan." }, "approve"], [{ speech: "yes, send" }, "approve"], [{ speech: "ji theek hai" }, "approve"], [{ speech: "हाँ भेज दो" }, "approve"],
    [{ speech: "nahi" }, "review"], [{ speech: "no thanks" }, "review"], [{ speech: "ruko ruko" }, "review"], [{ speech: "नहीं" }, "review"],
    [{ speech: "haan nahi" }, "unclear"], [{ speech: "mat bhejo" }, "unclear"], [{ speech: "hello who is this" }, "unclear"], [{ speech: "" }, "unclear"], [{}, "unclear"],
    [{ speech: "bhej do", confidence: 0.3 }, "unclear"], [{ speech: "bhej do", confidence: 0.8 }, "approve"],
  ] as const)("%j -> %s", (a, want) => { expect(intentOf(a)).toBe(want); });
  it("a word that only contains an approve word does not count (no substring matching)", () => { expect(intentOf({ speech: "hanging" })).toBe("unclear"); expect(intentOf({ speech: "okayish maybe" })).toBe("unclear"); });
});

describe("the words of the call", () => {
  const now = new Date("2026-12-12T20:00:00+05:30");
  const input = { lang: "hinglish" as const, ownerName: "Ramesh", placeName: "Felixstowe", invoiceNo: "EXP/118", chaName: "Kumar Clearing", corrections, atRiskInr: 123456, cutoff: new Date("2026-12-13T10:00:00+05:30"), now };
  it("hinglish: every variable comes from the data, the unit is spelled, the amount is in lakh grouping, the cut-off is 'kal subah 10 baje'", () => {
    const s = buildScript(input);
    const said = s.prompt.map((l) => l.say).join(" ");
    expect(s.prompt[0].say).toBe("Namaste Ramesh ji, main NiryatIQ bol rahi hoon. Felixstowe wala shipment, invoice EXP/118.");
    expect(said).toContain("Kumar Clearing ki checklist mein 2 galtiyan hain.");
    expect(said).toContain("Pehli: unit K G S likha hai, P C S hona chahiye.");
    expect(said).toContain("Doosri: RoSCTL claim ki line missing hai, isse 1,23,500 rupaye ka refund risk pe hai.");
    expect(said).toContain("Cut-off kal subah 10 baje hai.");
    expect(s.ask.say).toBe("Kya main yeh 2 corrections Kumar Clearing ko bhej doon? Haan bolein, ya 1 dabayein. Screen pe dekhna ho to 2.");
    expect(s.sayLanguage).toBe("hi-IN");
    expect(s.confirm(new Date("2026-12-12T14:32:00+05:30")).say).toBe("Ho gaya. 2 corrections Kumar Clearing ko bhej di hain, aur aapke dashboard pe update ho gaya hai. Approval aapke naam se 2 baj kar 32 minute pe record hua. Dhanyavaad!");
    expect(s.unclear.say).toBe("Maaf kijiye, samajh nahi aaya. Bhejne ke liye 1 dabayein."); expect(s.noInput.say).toBe("Koi baat nahi, maine screen pe reminder chhod diya hai.");
  });
  it("every spoken line has an English caption", () => {
    const s = buildScript(input);
    expect(s.prompt.map((l) => l.caption)).toEqual(["Hello Ramesh, this is NiryatIQ. The Felixstowe shipment, invoice EXP/118.", "Kumar Clearing's checklist has 2 mistakes.", "First: the unit says K G S but it should be P C S.", "Second: there is no RoSCTL claim line, which puts 1,23,500 rupees of refund at risk.", "The cut-off is tomorrow at 10 in the morning."]);
    expect(s.ask.caption).toBe("Shall I send these 2 corrections to Kumar Clearing? Say yes, or press 1. To look on screen, press 2.");
  });
  it("English and Hindi variants exist and keep the facts", () => {
    const en = buildScript({ ...input, lang: "en" }), hi = buildScript({ ...input, lang: "hi" });
    expect(en.sayLanguage).toBe("en-IN"); expect(en.ask.say).toContain("Say yes, or press 1");
    expect(hi.prompt[0].say).toBe("नमस्ते Ramesh जी, मैं NiryatIQ बोल रही हूँ। Felixstowe वाला शिपमेंट, इनवॉइस EXP/118।"); expect(hi.prompt.map((l) => l.say).join(" ")).toContain("1,23,500");
  });
  it("one correction is singular; more than four are summarised; no cut-off means no cut-off line", () => {
    const one = buildScript({ ...input, corrections: [corrections[0]], cutoff: null });
    expect(one.prompt.map((l) => l.say).join(" ")).toContain("ek galti hai"); expect(one.ask.say).toContain("yeh correction"); expect(one.prompt.some((l) => /Cut-off/.test(l.say))).toBe(false);
    expect(buildScript({ ...input, corrections: Array(6).fill(corrections[0]) }).prompt.some((l) => l.say === "Aur 2 screen pe hain.")).toBe(true);
  });
  it("helpers: spelling codes, rupee grouping, day words", () => {
    expect(spell("KGS")).toBe("K G S"); expect(spell("61091000")).toBe("61091000"); expect(spell("Cotton")).toBe("Cotton");
    expect(rupees(123456)).toBe("1,23,500"); expect(rupees(980)).toBe("1,000"); expect(rupees(12_000_000)).toBe("1,20,00,000");
    expect(whenPhrase(new Date("2026-12-12T18:00:00+05:30"), now, "hinglish")).toBe("aaj shaam 6 baje"); expect(whenPhrase(new Date("2026-12-15T09:30:00+05:30"), now, "en")).toBe("on 15/12 at 9:30 in the morning");
  });
});

describe("placing a call (TH-04)", () => {
  it("calls switched off: nothing is dialled and no row is written", async () => {
    const t = await setup("SHP-801", { CALLS_ENABLED: "0" });
    expect(await placeCall(ctx.db, t.action.id, t.deps)).toEqual({ placed: false, reason: "calls_off" });
    expect(await ctx.db.select().from(calls).where(eq(calls.actionId, t.action.id))).toHaveLength(0); expect(t.createCall).not.toHaveBeenCalled();
  });
  it("dry run: a dry_run call row, the whole script as captions, no dial", async () => {
    const t = await setup("SHP-802");
    const r = await placeCall(ctx.db, t.action.id, t.deps);
    expect(r).toMatchObject({ placed: true, dryRun: true, callSid: null }); expect(t.createCall).not.toHaveBeenCalled();
    const [c] = await ctx.db.select().from(calls).where(eq(calls.actionId, t.action.id));
    expect(c).toMatchObject({ status: "dry_run", dryRun: true, toLast4: "0110" });
    const ev = await ctx.db.select().from(callEvents).where(eq(callEvents.callId, c.id)).orderBy(callEvents.seq);
    expect(ev.filter((e) => e.kind === "said").length).toBeGreaterThanOrEqual(5); expect(ev[0].textHi).toMatch(/^Namaste Ramesh ji/); expect(ev[0].textEn).toMatch(/^Hello Ramesh/); expect(ev.at(-1)).toMatchObject({ kind: "status" });
  });
  it("live: dials only CALL_TO, with a fresh single-use token in the signed URL; the previous token stops working", async () => {
    const t = await setup("SHP-803", { CALL_DRY_RUN: "0" });
    const r = await placeCall(ctx.db, t.action.id, t.deps);
    expect(r).toMatchObject({ placed: true, dryRun: false }); expect(t.createCall).toHaveBeenCalledOnce();
    const arg = t.createCall.mock.calls[0][0] as unknown as { to: string; from: string; url: string; statusCallback: string; statusCallbackEvent: string[] };
    expect(arg.to).toBe("+919876540110"); expect(arg.from).toBe("+15005550006"); expect(arg.statusCallbackEvent).toEqual(["initiated", "ringing", "answered", "completed"]);
    expect(arg.url).toMatch(new RegExp(`^https://niryatiqai.vercel.app/api/voice/twiml/${t.action.id}\\?t=[A-Za-z0-9_-]{20,}$`)); expect(arg.statusCallback).toBe("https://niryatiqai.vercel.app/api/voice/status");
    const fresh = new URL(arg.url).searchParams.get("t")!;
    await expect(voiceAccess(ctx.db, t.action.id, t.token)).rejects.toMatchObject({ code: "E_AUTH" });
    expect((await voiceAccess(ctx.db, t.action.id, fresh)).state).toBe("live");
    expect((await ctx.db.select().from(calls).where(eq(calls.actionId, t.action.id)))[0]).toMatchObject({ status: "queued", dryRun: false, callSid: (await t.createCall.mock.results[0].value).sid });
  });
  it("the number comes from the environment and nowhere else (grep check)", () => {
    const src = readFileSync("src/lib/channels/voice.ts", "utf8");
    expect(src.match(/\bto\s*[:=]/g)?.length).toBeGreaterThan(0);
    expect(src).toMatch(/const to = env\.CALL_TO;/); expect(src).toMatch(/createCall[\s\S]{0,200}\{ to, from:/);
    expect(src).not.toMatch(/searchParams\.get\(["']to["']\)|params\.To\b|body\.to\b|req\.[a-z]+\.to\b/);
  });
  it("caps: the daily cap and the total cap each stop a live call; a dry run is never capped", async () => {
    const t = await setup("SHP-804", { CALL_DRY_RUN: "0" });
    const before = await callAllowance(ctx.db, t.deps); // calls made earlier in this file count too: the caps are global on purpose
    const capped = (o: Record<string, string>) => ({ ...t.deps, env: { ...t.deps.env, ...o } });
    const day = capped({ CALL_DAILY_CAP: String(before.usedToday), CALL_TOTAL_CAP: "1000" });
    expect(await callAllowance(ctx.db, day)).toMatchObject({ usedToday: before.usedToday, blocked: "daily_cap" });
    expect(await placeCall(ctx.db, t.action.id, day)).toEqual({ placed: false, reason: "daily_cap" });
    const total = capped({ CALL_DAILY_CAP: "1000", CALL_TOTAL_CAP: String(before.usedTotal) });
    expect((await callAllowance(ctx.db, total)).blocked).toBe("total_cap");
    expect(await placeCall(ctx.db, t.action.id, total)).toEqual({ placed: false, reason: "total_cap" });
    expect(t.createCall).not.toHaveBeenCalled();
    expect(await ctx.db.select().from(calls).where(eq(calls.actionId, t.action.id))).toHaveLength(0); // refused before any row or token change
    expect(await placeCall(ctx.db, t.action.id, capped({ CALL_DAILY_CAP: "0", CALL_TOTAL_CAP: "0", CALL_DRY_RUN: "1" }))).toMatchObject({ placed: true, dryRun: true });
    expect((await voiceAccess(ctx.db, t.action.id, t.token)).state).toBe("live"); // the original token was not burned by the refused attempts
  });
  it("no CALL_TO, a non-public base URL, missing Twilio settings and a decided action are refused plainly", async () => {
    const a = await setup("SHP-805", { CALL_DRY_RUN: "0", CALL_TO: undefined });
    expect(await placeCall(ctx.db, a.action.id, a.deps)).toEqual({ placed: false, reason: "no_destination" });
    const b = await setup("SHP-806", { CALL_DRY_RUN: "0", PUBLIC_BASE_URL: "http://localhost:3002" });
    await expect(placeCall(ctx.db, b.action.id, { ...b.deps, baseUrl: "http://localhost:3002" })).rejects.toMatchObject({ code: "E_VALIDATION" });
    const c = await setup("SHP-807", { CALL_DRY_RUN: "0", TWILIO_CALLER_ID: undefined });
    await expect(placeCall(ctx.db, c.action.id, c.deps)).rejects.toMatchObject({ code: "E_INTERNAL" });
    const d = await setup("SHP-808");
    await ctx.db.update(actions).set({ status: "rejected" }).where(eq(actions.id, d.action.id));
    await expect(placeCall(ctx.db, d.action.id, d.deps)).rejects.toMatchObject({ code: "E_ACTION_USED" });
  });
  it("a provider failure marks the call failed and says so in the captions", async () => {
    const t = await setup("SHP-809", { CALL_DRY_RUN: "0" });
    t.createCall.mockRejectedValueOnce(new Error("twilio down"));
    await expect(placeCall(ctx.db, t.action.id, t.deps)).rejects.toMatchObject({ code: "E_INTERNAL" });
    const cap = await callCaptions(ctx.db, t.orgId, t.action.id);
    expect(cap.call).toMatchObject({ status: "failed", dryRun: false }); expect(cap.events.at(-1)!.textEn).toMatch(/could not be placed/);
  });
});

describe("the answer (P8.5 Done-when)", () => {
  async function live(ref: string) { const t = await setup(ref, { CALL_DRY_RUN: "0" }); await placeCall(ctx.db, t.action.id, t.deps); const token = new URL((t.createCall.mock.calls[0][0] as unknown as { url: string }).url).searchParams.get("t")!; return { ...t, token }; }

  it("the first TwiML: <Gather input='dtmf speech' language='hi-IN'> with the prompt, the hints and a signed action URL, then the no-input line and a hangup", async () => {
    const t = await live("SHP-820");
    const { twiml, state } = await twimlForCall(ctx.db, t.action.id, t.token, t.deps);
    expect(state).toBe("live");
    expect(twiml).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?><Response><Pause length="1"\/><Gather /);
    const g = twiml.match(/<Gather ([^>]+)>/)![1];
    for (const attr of ['input="dtmf speech"', 'language="hi-IN"', 'numDigits="1"', 'timeout="12"', 'speechTimeout="auto"', 'hints="haan, haan bhej do, yes, send, nahi"', 'method="POST"']) expect(g, attr).toContain(attr);
    expect(g).toContain(`action="https://niryatiqai.vercel.app/api/voice/gather/${t.action.id}?t=${t.token}"`);
    expect(twiml).toContain('<Say voice="Polly.Kajal-Neural" language="hi-IN">Namaste Ramesh ji, main NiryatIQ bol rahi hoon.');
    expect(twiml).toMatch(/Haan bolein, ya 1 dabayein\. Screen pe dekhna ho to 2\.<\/Say><\/Gather><Say [^>]+>Koi baat nahi, maine screen pe reminder chhod diya hai\.<\/Say><Hangup\/><\/Response>$/);
    expect((await ctx.db.select().from(calls).where(eq(calls.actionId, t.action.id)))[0].status).toBe("in_progress");
  });

  it("'haan, bhej do' approves exactly this action: email to the CHA, findings accepted, call completed, speech and call SID stored as evidence, a spoken read-back", async () => {
    const t = await live("SHP-821");
    const r = await processAnswer(ctx.db, t.action.id, t.token, { speech: "haan, bhej do", confidence: 0.92, callSid: "CA123" }, t.deps);
    expect(r.outcome).toEqual({ kind: "approved", executed: true });
    expect(r.twiml).toContain("Ho gaya. 2 corrections Kumar Clearing ko bhej di hain"); expect(r.twiml).toMatch(/<Hangup\/>/);
    expect(t.send).toHaveBeenCalledOnce();
    const [a] = await ctx.db.select().from(actions).where(eq(actions.id, t.action.id));
    expect(a).toMatchObject({ status: "executed", decidedChannel: "voice", tokenHash: null });
    const [ap] = await ctx.db.select().from(approvals).where(eq(approvals.actionId, t.action.id));
    expect(ap).toMatchObject({ channel: "voice", decision: "approve" }); expect(ap.evidence).toMatchObject({ speech: "haan, bhej do", confidence: 0.92, callSid: "CA123" });
    expect((await ctx.db.select().from(findings).where(eq(findings.id, t.findingId)))[0].status).toBe("accepted");
    const [c] = await ctx.db.select().from(calls).where(eq(calls.actionId, t.action.id));
    expect(c.status).toBe("completed"); expect(c.endedAt).not.toBeNull();
    const ev = (await ctx.db.select().from(callEvents).where(eq(callEvents.callId, c.id)).orderBy(callEvents.seq)).filter((e) => e.kind !== "status");
    expect(ev.find((e) => e.kind === "heard")).toMatchObject({ textEn: "haan, bhej do", confidence: 0.92 }); expect(ev.at(-1)!.textEn).toMatch(/^Done\. 2 corrections have gone to Kumar Clearing/);
  });

  it("keypad 1 works the same way", async () => {
    const t = await live("SHP-822");
    expect((await processAnswer(ctx.db, t.action.id, t.token, { digits: "1" }, t.deps)).outcome).toMatchObject({ kind: "approved", executed: true });
  });

  it("replay: the same call answered again is E_ACTION_USED and nothing is sent twice", async () => {
    const t = await live("SHP-823");
    await processAnswer(ctx.db, t.action.id, t.token, { digits: "1" }, t.deps);
    const again = await processAnswer(ctx.db, t.action.id, t.token, { digits: "1" }, t.deps);
    expect(again.outcome).toEqual({ kind: "used", code: "E_ACTION_USED" }); expect(again.twiml).toContain("Yeh approval pehle hi ho chuka hai."); expect(t.send).toHaveBeenCalledOnce();
  });

  it("expired: a call attempt older than 10 minutes, and an action past its own expiry, both give E_ACTION_EXPIRED and approve nothing", async () => {
    const t = await live("SHP-824");
    await ctx.db.update(calls).set({ startedAt: new Date(Date.now() - 11 * 60_000) }).where(eq(calls.actionId, t.action.id));
    expect((await processAnswer(ctx.db, t.action.id, t.token, { digits: "1" }, t.deps)).outcome).toEqual({ kind: "expired", code: "E_ACTION_EXPIRED" });
    const u = await live("SHP-825");
    await ctx.db.update(actions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(actions.id, u.action.id));
    expect((await processAnswer(ctx.db, u.action.id, u.token, { digits: "1" }, u.deps)).outcome.code).toBe("E_ACTION_EXPIRED");
    expect(t.send).not.toHaveBeenCalled(); expect(u.send).not.toHaveBeenCalled();
    expect((await ctx.db.select().from(actions).where(eq(actions.id, t.action.id)))[0].status).toBe("pending");
  });

  it("a wrong or old token is E_AUTH (the route answers 403) and approves nothing", async () => {
    const t = await live("SHP-826");
    await expect(processAnswer(ctx.db, t.action.id, "wrong-token-wrong-token", { digits: "1" }, t.deps)).rejects.toMatchObject({ code: "E_AUTH" });
    await expect(processAnswer(ctx.db, t.action.id, null, { digits: "1" }, t.deps)).rejects.toMatchObject({ code: "E_AUTH" });
    await expect(processAnswer(ctx.db, t.action.id, t.token, { digits: "1" }, t.deps).then(() => voiceAccess(ctx.db, "act_nope", "x"))).rejects.toMatchObject({ code: "E_AUTH" });
    expect(t.send).toHaveBeenCalledOnce(); // only the one valid answer sent anything
  });

  it("2 or 'nahi': nothing is sent, the action stays pending for the screen; unclear gets one more try then is dropped", async () => {
    const t = await live("SHP-827");
    expect((await processAnswer(ctx.db, t.action.id, t.token, { digits: "2" }, t.deps)).outcome).toEqual({ kind: "review" });
    expect((await processAnswer(ctx.db, t.action.id, t.token, { speech: "nahi" }, t.deps)).outcome.kind).toBe("review");
    const first = await processAnswer(ctx.db, t.action.id, t.token, { speech: "mumble" }, t.deps);
    expect(first.outcome).toEqual({ kind: "reprompt" }); expect(first.twiml).toContain("Maaf kijiye, samajh nahi aaya."); expect(first.twiml).toContain(`gather/${t.action.id}?t=${t.token}&amp;r=1`);
    const second = await processAnswer(ctx.db, t.action.id, t.token, { speech: "mumble", retry: true }, t.deps);
    expect(second.outcome).toEqual({ kind: "giveup" }); expect(second.twiml).toContain("Koi baat nahi, maine screen pe reminder chhod diya hai.");
    expect(t.send).not.toHaveBeenCalled(); expect((await ctx.db.select().from(actions).where(eq(actions.id, t.action.id)))[0].status).toBe("pending");
  });

  it("a low-confidence 'yes' is asked again instead of approving", async () => {
    const t = await live("SHP-828");
    expect((await processAnswer(ctx.db, t.action.id, t.token, { speech: "bhej do", confidence: 0.2 }, t.deps)).outcome.kind).toBe("reprompt");
    expect(t.send).not.toHaveBeenCalled();
  });

  it("approved but the email failed: the owner hears the truth, the action is failed", async () => {
    const t = await live("SHP-829");
    t.send.mockRejectedValueOnce(Object.assign(new Error("smtp"), {}));
    const r = await processAnswer(ctx.db, t.action.id, t.token, { digits: "1" }, t.deps);
    expect(r.outcome).toMatchObject({ kind: "approved", executed: false }); expect(r.twiml).toContain("email bhejne mein dikkat aayi");
    expect((await ctx.db.select().from(actions).where(eq(actions.id, t.action.id)))[0].status).toBe("failed");
  });
});

describe("dry run: Simulate answer (owner + passcode)", () => {
  it("'1' approves through the same path; the call ends completed and the captions say what was heard", async () => {
    const t = await setup("SHP-840");
    const o = await simulateAnswer(ctx.db, { actionId: t.action.id, orgId: t.orgId, answer: "1" }, t.deps);
    expect(o).toMatchObject({ kind: "approved", executed: true }); expect(t.send).toHaveBeenCalledOnce();
    const cap = await callCaptions(ctx.db, t.orgId, t.action.id);
    expect(cap.call).toMatchObject({ status: "completed", dryRun: true }); expect(cap.events.map((e) => e.kind)).toContain("heard");
    const [ap] = await ctx.db.select().from(approvals).where(eq(approvals.actionId, t.action.id)); expect(ap.evidence).toMatchObject({ simulated: true, digits: "1" });
  });
  it("words work, 'nahi' leaves it pending, gibberish plays the re-prompt and the give-up", async () => {
    const a = await setup("SHP-841");
    expect(await simulateAnswer(ctx.db, { actionId: a.action.id, orgId: a.orgId, answer: "haan bhej do" }, a.deps)).toMatchObject({ kind: "approved" });
    const b = await setup("SHP-842");
    expect(await simulateAnswer(ctx.db, { actionId: b.action.id, orgId: b.orgId, answer: "nahi" }, b.deps)).toEqual({ kind: "review" });
    const c = await setup("SHP-843");
    expect(await simulateAnswer(ctx.db, { actionId: c.action.id, orgId: c.orgId, answer: "xyz" }, c.deps)).toEqual({ kind: "giveup" });
    expect(b.send).not.toHaveBeenCalled(); expect(c.send).not.toHaveBeenCalled();
  });
  it("refused for another organisation, after a live call exists, and when live calling is on", async () => {
    const a = await setup("SHP-844");
    await expect(simulateAnswer(ctx.db, { actionId: a.action.id, orgId: "org_x", answer: "1" }, a.deps)).rejects.toMatchObject({ code: "E_NOT_FOUND" });
    await expect(simulateAnswer(ctx.db, { actionId: a.action.id, orgId: a.orgId, answer: "1" }, { ...a.deps, env: { ...a.deps.env, CALL_DRY_RUN: "0" } })).rejects.toMatchObject({ code: "E_FORBIDDEN" });
    const b = await setup("SHP-845", { CALL_DRY_RUN: "0" });
    await placeCall(ctx.db, b.action.id, b.deps);
    await expect(simulateAnswer(ctx.db, { actionId: b.action.id, orgId: b.orgId, answer: "1" }, { ...b.deps, env: { ...b.deps.env, CALL_DRY_RUN: "1", CALLS_ENABLED: "0" } })).rejects.toMatchObject({ code: "E_FORBIDDEN" });
  });
  it("a second simulate after the action was decided is E_ACTION_USED", async () => {
    const t = await setup("SHP-846");
    await simulateAnswer(ctx.db, { actionId: t.action.id, orgId: t.orgId, answer: "1" }, t.deps);
    await expect(simulateAnswer(ctx.db, { actionId: t.action.id, orgId: t.orgId, answer: "1" }, t.deps)).rejects.toMatchObject({ code: "E_ACTION_USED" });
  });
});

describe("status callbacks and captions", () => {
  it("statuses map onto the call row, a finished call gets a cost estimate, an unknown SID is ignored", async () => {
    const t = await setup("SHP-850", { CALL_DRY_RUN: "0" });
    await placeCall(ctx.db, t.action.id, t.deps);
    const sid = (await t.createCall.mock.results[0].value).sid as string;
    const status = async () => (await ctx.db.select().from(calls).where(eq(calls.actionId, t.action.id)))[0];
    expect(await recordStatus(ctx.db, { CallSid: sid, CallStatus: "ringing" })).toBe(true); expect((await status()).status).toBe("ringing");
    await recordStatus(ctx.db, { CallSid: sid, CallStatus: "in-progress" }); expect((await status()).status).toBe("in_progress");
    await recordStatus(ctx.db, { CallSid: sid, CallStatus: "completed", CallDuration: "70" });
    const done = await status(); expect(done.status).toBe("completed"); expect(done.endedAt).not.toBeNull(); expect(Number(done.costEstimateUsd)).toBeCloseTo(2 * 0.0496 + 0.04, 3);
    expect(await recordStatus(ctx.db, { CallSid: "CA-unknown", CallStatus: "completed" })).toBe(false); expect(await recordStatus(ctx.db, {})).toBe(false);
    const u = await setup("SHP-851", { CALL_DRY_RUN: "0" }); await placeCall(ctx.db, u.action.id, u.deps);
    await recordStatus(ctx.db, { CallSid: (await u.createCall.mock.results[0].value).sid, CallStatus: "no-answer" });
    expect((await ctx.db.select().from(calls).where(eq(calls.actionId, u.action.id)))[0].status).toBe("no_answer");
  });
  it("captions can be fetched after a sequence number, and only for the caller's organisation", async () => {
    const t = await setup("SHP-852"); await placeCall(ctx.db, t.action.id, t.deps);
    const all = await callCaptions(ctx.db, t.orgId, t.action.id), later = await callCaptions(ctx.db, t.orgId, t.action.id, all.events[2].seq);
    expect(later.events[0].seq).toBe(all.events[2].seq + 1); expect(later.events.length).toBe(all.events.length - 3);
    await expect(callCaptions(ctx.db, "org_x", t.action.id)).rejects.toMatchObject({ code: "E_NOT_FOUND" });
    const quiet = await setup("SHP-853");
    expect(await callCaptions(ctx.db, quiet.orgId, quiet.action.id)).toEqual({ call: null, events: [] });
    void and;
  });
});
