/**
 * Email out (SPEC §9.5, THREAT-MODEL TH-05). Gmail SMTP through nodemailer.
 *  - The allow-list is the ONLY gate: every recipient must be in MAIL_ALLOWLIST (exact address, case-insensitive, plus-addresses count as different addresses).
 *    One refused recipient refuses the whole message: nothing is sent, `E_NOT_ALLOWED_RECIPIENT` (422) lists them.
 *  - Recipients never come from a request body: callers pass addresses read from the organisation's masters or from env.
 *  - No CR/LF in any header field (header injection), subject capped, body is text plus an escaped HTML twin.
 *  - Every sent message is stored in `messages` (direction out) so it appears on the timeline and in the demo CHA / buyer inbox pane.
 */
import nodemailer, { type Transporter } from "nodemailer";
import { randomUUID } from "node:crypto";
import type { DbOrTx } from "@/lib/db/client";
import { messages } from "@/lib/db/schema";
import { NqError } from "@/lib/core/errors";
import { newId } from "@/lib/core/ids";
import { appendEvent, agent } from "@/lib/core/events";
import { now } from "@/lib/core/clock";

export type MailRole = "exporter" | "cha" | "buyer";
export type Attachment = { filename: string; content: Buffer; contentType: string };
export type MailInput = {
  orgId: string; shipmentId?: string | null; to: string[]; subject: string; text: string; html?: string; templateId: string;
  partyId?: string | null; attachments?: Attachment[];
};
export type MailDeps = { transport?: Pick<Transporter, "sendMail">; env?: Record<string, string | undefined>; from?: string };

const ADDR = /^[^\s<>@,;"']+@[^\s<>@,;"']+\.[^\s<>@,;"']+$/;
const clean = (s: string): string => s.replace(/[\r\n\u0000-\u001f]+/g, " ").trim();

export function allowList(env: Record<string, string | undefined> = process.env): Set<string> {
  return new Set((env.MAIL_ALLOWLIST ?? "").split(",").map((a) => a.trim().toLowerCase()).filter(Boolean));
}

/** Throws before anything is sent. */
export function assertAllowedRecipients(to: string[], env: Record<string, string | undefined> = process.env): string[] {
  if (!to.length) throw new NqError("E_VALIDATION", "A message needs at least one recipient.");
  if (to.length > 5) throw new NqError("E_VALIDATION", "A message goes to at most 5 recipients.");
  const bad: string[] = [];
  const out: string[] = [];
  const allowed = allowList(env);
  for (const raw of to) {
    if (/[\r\n]/.test(raw)) throw new NqError("E_VALIDATION", "That address is not valid.");
    const a = raw.trim();
    if (!ADDR.test(a)) throw new NqError("E_VALIDATION", "That address is not valid.");
    if (!allowed.has(a.toLowerCase())) bad.push(a); else out.push(a);
  }
  if (bad.length) throw new NqError("E_NOT_ALLOWED_RECIPIENT", undefined, { rejected: bad });
  return out;
}

export const roleOfRecipients = (to: string[]): MailRole => {
  for (const a of to.map((x) => x.toLowerCase())) { const m = /\+(cha|buyer|niryatiq)@/.exec(a); if (m) return m[1] === "cha" ? "cha" : m[1] === "buyer" ? "buyer" : "exporter"; }
  return "exporter";
};

export const smtpConfigured = (env: Record<string, string | undefined> = process.env): boolean => !!(env.SMTP_HOST && env.IMAP_USER && env.IMAP_APP_PASSWORD);

function defaultTransport(env: Record<string, string | undefined>): Pick<Transporter, "sendMail"> {
  if (!smtpConfigured(env)) throw new NqError("E_INTERNAL", "Email is not set up on this server (SMTP_HOST, IMAP_USER, IMAP_APP_PASSWORD).");
  const port = Number(env.SMTP_PORT ?? 465);
  return nodemailer.createTransport({ host: env.SMTP_HOST, port, secure: port === 465, auth: { user: env.IMAP_USER, pass: env.IMAP_APP_PASSWORD }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
}

export async function sendMail(db: DbOrTx, m: MailInput, deps: MailDeps = {}): Promise<{ messageId: string; to: string[]; role: MailRole }> {
  const env = deps.env ?? process.env;
  const to = assertAllowedRecipients(m.to, env); // first: nothing else happens for a refused recipient
  const subject = clean(m.subject).slice(0, 200);
  if (!subject) throw new NqError("E_VALIDATION", "A message needs a subject.");
  if (m.text.length > 100_000) throw new NqError("E_VALIDATION", "That message is too long.");
  const from = deps.from ?? env.IMAP_USER ?? "niryatiq@localhost";
  const transport = deps.transport ?? defaultTransport(env);
  const rfcId = `<${randomUUID()}@niryatiq>`;
  const info = await transport.sendMail({ from: `NiryatIQ <${clean(from)}>`, to, subject, text: m.text, html: m.html, messageId: rfcId, attachments: m.attachments?.map((a) => ({ filename: clean(a.filename), content: a.content, contentType: a.contentType })) });
  const messageId = String((info as { messageId?: string }).messageId ?? rfcId);
  const role = roleOfRecipients(to);
  await db.insert(messages).values({ id: newId("message"), orgId: m.orgId, shipmentId: m.shipmentId ?? null, channel: "email", direction: "out", messageId, mailboxRole: role, from: clean(from), to, subject, partyId: m.partyId ?? null, at: now() });
  await appendEvent(db, { orgId: m.orgId, shipmentId: m.shipmentId ?? null, type: "message.sent", actor: agent("dispatcher"), data: { template: m.templateId, to, subject, role } });
  return { messageId, to, role };
}
