import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import twilio from "twilio";
import { eq } from "drizzle-orm";
import { withTestDb, seedBasics } from "../helpers";
import { __useTestDb } from "@/lib/db/client";
import { resetOrgCache } from "@/lib/platform/auth";
import { documents, jobs, messages } from "@/lib/db/schema";
import { whatsappHandler } from "@/lib/channels/voice-http";
import { allowedSender, isTwilioMediaHost } from "@/lib/channels/whatsapp";

const ctx = withTestDb();
let orgId = "";
beforeAll(async () => { orgId = (await seedBasics(ctx.db, "SHP-118")).orgId; __useTestDb(ctx.db); resetOrgCache(); });
afterAll(() => { __useTestDb(null); });

const AUTH = "w".repeat(32), BASE = "https://niryatiqai.vercel.app", PATH = "/api/whatsapp/inbound";
const env = { PUBLIC_BASE_URL: BASE, TWILIO_AUTH_TOKEN: AUTH, TWILIO_ACCOUNT_SID: "AC" + "1".repeat(32), TWILIO_ALLOWED_NUMBERS: "whatsapp:+919876540110, +14155238886", TWILIO_WHATSAPP_FROM: "placeholder-not-a-real-value" };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Count 0/Kids[]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF");

const serve = (map: Record<string, { body: Buffer; type: string; status?: number }>) => vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
  const hit = map[String(url)];
  if (!hit) return new Response("nope", { status: 404 });
  void init;
  return new Response(new Uint8Array(hit.body), { status: hit.status ?? 200, headers: { "content-type": hit.type, "content-length": String(hit.body.length) } });
});
function post(params: Record<string, string>, o: { auth?: string; noSig?: boolean } = {}): Request {
  const sig = twilio.getExpectedTwilioSignature(o.auth ?? AUTH, `${BASE}${PATH}`, params);
  return new Request(`http://localhost:3002${PATH}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", ...(o.noSig ? {} : { "x-twilio-signature": sig }) }, body: new URLSearchParams(params).toString() });
}
const send = async (params: Record<string, string>, fetchFn = serve({}), o: Parameters<typeof post>[1] = {}) => { const r = await whatsappHandler({ env, baseUrl: BASE, fetchFn: fetchFn as unknown as typeof fetch })(post(params, o)); return { res: r, text: await r.text(), fetchFn }; };
const msg = (sid: string, extra: Record<string, string> = {}) => ({ MessageSid: sid, From: "whatsapp:+919876540110", To: "placeholder-not-a-real-value", Body: "supplier bill", NumMedia: "0", ...extra });
const MEDIA = "https://api.twilio.com/2010-04-01/Accounts/AC1/Messages/MM1/Media/ME1";

describe("who may send, and what is a Twilio link", () => {
  it("compares digits against the allow-list; short or empty numbers never match", () => {
    expect(allowedSender("whatsapp:+919876540110", env)).toBe(true); expect(allowedSender("+14155238886", env)).toBe(true);
    expect(allowedSender("whatsapp:+919876540111", env)).toBe(false); expect(allowedSender("", env)).toBe(false); expect(allowedSender("whatsapp:+1", { TWILIO_ALLOWED_NUMBERS: "+1" })).toBe(false); expect(allowedSender("whatsapp:+919876540110", {})).toBe(false);
  });
  it("only https links on twilio.com or twiliocdn.com are fetched", () => {
    for (const ok of [MEDIA, "https://media.twiliocdn.com/x/y"]) expect(isTwilioMediaHost(ok), ok).toBe(true);
    for (const bad of ["http://api.twilio.com/x", "https://evil.com/api.twilio.com", "https://api.twilio.com.evil.io/x", "https://169.254.169.254/latest", "https://localhost/x", "ftp://api.twilio.com/x", "not a url"]) expect(isTwilioMediaHost(bad), bad).toBe(false);
  });
});

describe("POST /api/whatsapp/inbound (P8.7)", () => {
  it("a bad or missing signature is a bare 403 and nothing is stored or fetched", async () => {
    const f = serve({ [MEDIA]: { body: PNG, type: "image/png" } });
    for (const o of [{ noSig: true }, { auth: "x".repeat(32) }]) { const r = await send(msg("SM-bad", { NumMedia: "1", MediaUrl0: MEDIA }), f, o); expect(r.res.status).toBe(403); expect(r.text).toBe("Forbidden"); }
    expect(f).not.toHaveBeenCalled(); expect(await ctx.db.select().from(messages).where(eq(messages.messageId, "SM-bad"))).toHaveLength(0);
  });
  it("a sender that is not allow-listed gets an empty answer and leaves no trace", async () => {
    const f = serve({ [MEDIA]: { body: PNG, type: "image/png" } });
    const r = await send(msg("SM-stranger", { From: "whatsapp:+910000000000", NumMedia: "1", MediaUrl0: MEDIA, MediaContentType0: "image/png" }), f);
    expect(r.res.status).toBe(200); expect(r.text).toMatch(/^(<\?xml[^>]*\?>)?<Response\/>$/); expect(f).not.toHaveBeenCalled();
    expect(await ctx.db.select().from(messages).where(eq(messages.messageId, "SM-stranger"))).toHaveLength(0);
  });
  it("a photo from the owner's phone becomes a whatsapp document, linked to its message, with a classify job and a reply that links to the inbox", async () => {
    const f = serve({ [MEDIA]: { body: PNG, type: "image/png" } });
    const r = await send(msg("SM-photo1", { NumMedia: "1", MediaUrl0: MEDIA, MediaContentType0: "image/png" }), f);
    expect(r.res.status).toBe(200); expect(r.res.headers.get("content-type")).toContain("text/xml");
    expect(r.text).toContain("<Message>Got it: 1 file received. See them: https://niryatiqai.vercel.app/app/inbox</Message>");
    const [call] = f.mock.calls as unknown as Array<[string, { headers: { authorization: string } }]>;
    expect(call[0]).toBe(MEDIA); expect(call[1].headers.authorization).toBe(`Basic ${Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${AUTH}`).toString("base64")}`);
    const [m] = await ctx.db.select().from(messages).where(eq(messages.messageId, "SM-photo1"));
    expect(m).toMatchObject({ channel: "whatsapp", direction: "in", from: "whatsapp:****0110", subject: "supplier bill", orgId });
    const [d] = await ctx.db.select().from(documents).where(eq(documents.messageId, m.id));
    expect(d).toMatchObject({ channel: "whatsapp", status: "received", mime: "image/png", shipmentId: null }); expect(d.fileName).toBe("whatsapp-M-photo1-1.png"); // last 8 characters of the SID
    expect((await ctx.db.select().from(jobs)).some((j) => j.kind === "mailroom.classify" && (j.payload as { documentId?: string }).documentId === d.id)).toBe(true);
  });
  it("a repeated MessageSid (Twilio retries) is answered but stored once", async () => {
    const f = serve({ [MEDIA + "2"]: { body: PDF, type: "application/pdf" } });
    const p = msg("SM-retry", { NumMedia: "1", MediaUrl0: MEDIA + "2", MediaContentType0: "application/pdf" });
    expect((await send(p, f)).text).toContain("Got it: 1 file received.");
    const again = await send(p, f);
    expect(again.text).toContain("Already received."); expect(f).toHaveBeenCalledOnce();
    expect(await ctx.db.select().from(messages).where(eq(messages.messageId, "SM-retry"))).toHaveLength(1);
  });
  it("text without a file gets a hint; unsupported, oversize, off-host and failing files are skipped one by one and named", async () => {
    expect((await send(msg("SM-text"))).text).toContain("Send a photo or a PDF of the document and I will file it.");
    const big = Buffer.alloc(11 * 1024 * 1024, 1);
    const f = serve({ [MEDIA + "a"]: { body: PNG, type: "image/png" }, [MEDIA + "b"]: { body: big, type: "image/png" }, [MEDIA + "c"]: { body: PNG, type: "image/png", status: 500 } });
    const r = await send(msg("SM-mix", { NumMedia: "5", MediaUrl0: MEDIA + "a", MediaContentType0: "image/png", MediaUrl1: MEDIA + "b", MediaContentType1: "image/png", MediaUrl2: "https://evil.example/x.png", MediaContentType2: "image/png", MediaUrl3: MEDIA + "c", MediaContentType3: "image/png", MediaUrl4: MEDIA + "d", MediaContentType4: "video/mp4" }), f);
    expect(r.text).toContain("Got it: 1 file received.");
    for (const s of ["file 2: file is over 10 MB", "file 3: that link is not from Twilio", "file 4: download failed (500)", "file 5: only photos and PDFs"]) expect(r.text, s).toContain(s);
    expect(f.mock.calls.map((c) => String(c[0]))).not.toContain("https://evil.example/x.png"); // never fetched
  });
  it("at most five files are looked at, whatever NumMedia claims", async () => {
    const f = serve({});
    await send(msg("SM-many", { NumMedia: "999", ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`MediaUrl${i}`, `${MEDIA}${i}`])) }), f);
    expect(f.mock.calls.length).toBeLessThanOrEqual(5);
  });
  it("a file that is not what it says (text posing as a PNG) is refused by the Mailroom, not stored", async () => {
    const f = serve({ [MEDIA + "x"]: { body: Buffer.from("just some text, not an image"), type: "image/png" } });
    const r = await send(msg("SM-fake", { NumMedia: "1", MediaUrl0: MEDIA + "x", MediaContentType0: "image/png" }), f);
    expect(r.text).toContain("I could not use that"); expect((await ctx.db.select().from(messages).where(eq(messages.messageId, "SM-fake")))).toHaveLength(1);
    expect(await ctx.db.select().from(documents).where(eq(documents.channel, "whatsapp"))).toHaveLength(2); // only the two real files of the earlier tests
  });
});
