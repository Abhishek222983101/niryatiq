/**
 * WhatsApp in (SPEC §9.7, P8.7). Twilio's sandbox posts a form: From, MessageSid, Body, NumMedia, MediaUrl{n}, MediaContentType{n}.
 *   1. the signature was already checked on the exact public URL (voice-http `twilioRoute`)
 *   2. From must be in TWILIO_ALLOWED_NUMBERS (digits compared); anyone else gets no answer and nothing is stored
 *   3. each media URL must be an https Twilio host; it is fetched with the account's basic auth, capped at 10 MB, and only images and PDFs are kept
 *   4. every file goes through the Mailroom's `createDocument` (channel whatsapp): classification and filing to a shipment are the Mailroom's job
 *   5. the reply says what arrived and links to the inbox. A repeated MessageSid (Twilio retries) is answered but stored once.
 */
import twilio from "twilio";
import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { messages } from "@/lib/db/schema";
import { agent, appendEvent } from "@/lib/core/events";
import { newId } from "@/lib/core/ids";
import { now } from "@/lib/core/clock";
import { isNqError } from "@/lib/core/errors";
import { createDocument, MAX_FILE_BYTES } from "@/lib/agents/mailroom/intake";
import { defaultOrgId } from "@/lib/platform/auth";
import type { VoiceDeps } from "./voice";

export type WaDeps = VoiceDeps & { fetchFn?: typeof fetch };
type Env = Record<string, string | undefined>;
const MAX_MEDIA = 5;
const OK_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "application/pdf": "pdf" };
export const isTwilioMediaHost = (u: string): boolean => { try { const x = new URL(u); return x.protocol === "https:" && /(^|\.)(twilio\.com|twiliocdn\.com)$/.test(x.hostname); } catch { return false; } };
const digits = (s: string): string => s.replace(/\D/g, "");

export function allowedSender(from: string, env: Env): boolean {
  const mine = digits(from);
  if (mine.length < 8) return false;
  return (env.TWILIO_ALLOWED_NUMBERS ?? "").split(",").map(digits).filter((d) => d.length >= 8).includes(mine);
}

const reply = (text?: string): string => { const r = new twilio.twiml.MessagingResponse(); if (text) r.message(text); return r.toString(); };

async function download(url: string, env: Env, f: typeof fetch): Promise<{ bytes: Buffer; type: string } | { error: string }> {
  if (!isTwilioMediaHost(url)) return { error: "that link is not from Twilio" };
  const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64");
  try {
    const res = await f(url, { headers: { authorization: `Basic ${auth}` }, redirect: "follow", signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return { error: `download failed (${res.status})` };
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_FILE_BYTES) return { error: "file is over 10 MB" };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_FILE_BYTES) return { error: "file is over 10 MB" };
    return { bytes: buf, type: (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase() };
  } catch { return { error: "download failed" }; }
}

export async function handleWhatsApp(db: Db, p: Record<string, string>, deps: WaDeps = {}): Promise<{ twiml: string; stored: number; ignored?: "sender" | "duplicate" }> {
  const env: Env = deps.env ?? process.env;
  const base = (deps.baseUrl ?? env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");
  const sid = p.MessageSid ?? p.SmsMessageSid;
  if (!sid || !allowedSender(p.From ?? "", env)) return { twiml: reply(), stored: 0, ignored: "sender" }; // no answer, no record, nothing to learn
  const orgId = await defaultOrgId(db);
  const [seen] = await db.select({ id: messages.id }).from(messages).where(eq(messages.messageId, sid)).limit(1);
  if (seen) return { twiml: reply("Already received. Thank you."), stored: 0, ignored: "duplicate" };

  const n = Math.min(Math.max(Number(p.NumMedia ?? 0) || 0, 0), MAX_MEDIA);
  if (n === 0) return { twiml: reply("Send a photo or a PDF of the document and I will file it."), stored: 0 };
  const last4 = digits(p.From).slice(-4);
  const messageId = newId("message");
  await db.insert(messages).values({ id: messageId, orgId, shipmentId: null, channel: "whatsapp", direction: "in", messageId: sid, mailboxRole: null, from: `whatsapp:****${last4}`, to: [env.TWILIO_WHATSAPP_FROM ?? "whatsapp"], subject: (p.Body ?? "").replace(/[\r\n]+/g, " ").slice(0, 200) || null, at: now() });
  const fetchFn = deps.fetchFn ?? fetch;
  let stored = 0;
  const problems: string[] = [];
  for (let i = 0; i < n; i++) {
    const url = p[`MediaUrl${i}`] ?? "";
    const declared = (p[`MediaContentType${i}`] ?? "").toLowerCase();
    if (declared && !OK_TYPES[declared]) { problems.push(`file ${i + 1}: only photos and PDFs`); continue; }
    const got = await download(url, env, fetchFn);
    if ("error" in got) { problems.push(`file ${i + 1}: ${got.error}`); continue; }
    const type = OK_TYPES[got.type] ? got.type : declared;
    if (!OK_TYPES[type]) { problems.push(`file ${i + 1}: only photos and PDFs`); continue; }
    try {
      await createDocument(db, { orgId, file: { fileName: `whatsapp-${sid.slice(-8)}-${i + 1}.${OK_TYPES[type]}`, mime: type, bytes: got.bytes }, channel: "whatsapp", actor: agent("mailroom"), messageId });
      stored++;
    } catch (e) { problems.push(`file ${i + 1}: ${isNqError(e) ? e.message : "could not be read"}`); }
  }
  await appendEvent(db, { orgId, type: "message.received", actor: agent("mailroom"), data: { channel: "whatsapp", files: stored, skipped: problems.length } });
  const link = base ? ` See them: ${base}/app/inbox` : "";
  const text = stored ? `Got it: ${stored} file${stored === 1 ? "" : "s"} received.${link}${problems.length ? ` Skipped: ${problems.join("; ")}.` : ""}` : `I could not use that: ${problems.join("; ") || "no file"}.`;
  return { twiml: reply(text), stored };
}

// ------------------------------------------------------------------ WhatsApp out (owner alerts, 13 Dec)
/**
 * A short alert to the owner on WhatsApp, next to the e-mail. Only to CALL_TO (the owner's own number), only when WHATSAPP_ALERTS=1.
 * Twilio's sandbox delivers free text for 24 h after the owner last wrote to it ("join <code>"). Never throws: an alert is a courtesy.
 */
export async function notifyOwnerWhatsApp(text: string, deps: { env?: Env; send?: (p: { from: string; to: string; body: string }) => Promise<unknown> } = {}): Promise<"sent" | "off" | "failed"> {
  const env: Env = deps.env ?? process.env;
  if (env.WHATSAPP_ALERTS !== "1" || !env.TWILIO_WHATSAPP_FROM || !env.CALL_TO || !env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) return "off";
  const wa = (n: string) => (n.startsWith("whatsapp:") ? n : `whatsapp:${n.startsWith("+") ? n : `+${digits(n)}`}`);
  const send = deps.send ?? ((p) => twilio(env.TWILIO_ACCOUNT_SID!, env.TWILIO_AUTH_TOKEN!).messages.create(p));
  try { await send({ from: wa(env.TWILIO_WHATSAPP_FROM), to: wa(env.CALL_TO), body: text.slice(0, 1500) }); return "sent"; }
  catch { return "failed"; }
}
