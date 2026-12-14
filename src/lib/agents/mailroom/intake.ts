/**
 * Intake (SPEC §4, §9.4): every way a document can arrive ends in the same place, a `documents` row (status `received`), its bytes,
 * an audit event and a `mailroom.classify` job. Size, type and duplicates are checked here and nowhere else.
 */
import { createHash } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { assertReadable, detectKind } from "@/lib/agents/reader/parse";
import { parseEmail } from "@/lib/agents/reader/email";
import { fold } from "@/lib/canon/normalise";
import type { Db, DbOrTx } from "@/lib/db/client";
import { documentBlobs, documents, messages, parties } from "@/lib/db/schema";
import { NqError } from "@/lib/core/errors";
import { agent, appendEvent, user, type NewEvent } from "@/lib/core/events";
import { newId } from "@/lib/core/ids";
import { enqueue } from "@/lib/core/jobs";
import { now } from "@/lib/core/clock";
import type { Actor, DocChannel } from "@/lib/core/types";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export type DocRow = typeof documents.$inferSelect;
export type Incoming = { fileName: string; mime: string; bytes: Buffer };
export const MIME_BY_KIND: Record<string, string> = { pdf: "application/pdf", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", image: "image/jpeg", email: "message/rfc822", csv: "text/csv" };

/** Never trust a file name: strip paths and control characters, cap the length. */
export const safeName = (n: string): string => (n.replace(/[\\/\u0000-\u001f]+/g, "_").replace(/^\.+/, "").trim().slice(0, 200) || "file");
const sha256 = (b: Buffer): string => createHash("sha256").update(b).digest("hex");

export type CreateDoc = { orgId: string; file: Incoming; channel: DocChannel; actor: Actor; parentDocumentId?: string | null; messageId?: string | null; shipmentId?: string | null; filingReason?: string; classify?: boolean };

export async function createDocument(db: DbOrTx, o: CreateDoc): Promise<{ doc: DocRow; duplicate: boolean }> {
  if (o.file.bytes.length > MAX_FILE_BYTES) throw new NqError("E_FILE_TOO_LARGE");
  if (o.file.bytes.length === 0) throw new NqError("E_VALIDATION", "That file is empty.");
  const kind = assertReadable(o.file.bytes, o.file.fileName, o.file.mime);
  const hash = sha256(o.file.bytes);
  const [dup] = await db.select().from(documents).where(and(eq(documents.orgId, o.orgId), eq(documents.sha256, hash), ne(documents.channel, "generated"))).limit(1);
  if (dup) return { doc: dup, duplicate: true };
  const id = newId("document");
  const mime = kind === "image" ? (o.file.bytes[0] === 0xff ? "image/jpeg" : "image/png") : MIME_BY_KIND[kind];
  const [doc] = await db.insert(documents).values({
    id, orgId: o.orgId, shipmentId: o.shipmentId ?? null, parentDocumentId: o.parentDocumentId ?? null, messageId: o.messageId ?? null, channel: o.channel, status: "received",
    fileName: safeName(o.file.fileName), mime, bytes: o.file.bytes.length, sha256: hash, filing: o.shipmentId ? { reason: o.filingReason ?? "chosen by you" } : null, createdAt: now(),
  }).returning();
  await db.insert(documentBlobs).values({ documentId: id, data: o.file.bytes });
  await appendEvent(db, { orgId: o.orgId, shipmentId: o.shipmentId ?? null, type: "document.received", actor: o.actor, data: { documentId: id, file: doc.fileName, via: o.channel, bytes: doc.bytes } });
  if (o.classify !== false) await enqueue(db, { kind: "mailroom.classify", payload: { orgId: o.orgId, documentId: id, shipmentId: o.shipmentId ?? null }, dedupeKey: `mailroom.classify:${id}` });
  return { doc, duplicate: false };
}

/** Uploads from the browser, the API or the demo: each file stands alone. A `.eml` upload goes through the e-mail path. */
export async function ingestUploads(db: Db, o: { orgId: string; files: Incoming[]; shipmentId?: string | null; actor: Actor; channel?: DocChannel }): Promise<Array<{ doc: DocRow; duplicate: boolean }>> {
  if (o.files.length === 0) throw new NqError("E_VALIDATION", "No files were sent.");
  if (o.files.length > 20) throw new NqError("E_VALIDATION", "Up to 20 files at a time.");
  const out: Array<{ doc: DocRow; duplicate: boolean }> = [];
  for (const f of o.files) {
    if (detectKind(f.bytes, f.fileName, f.mime) === "email") {
      const staged = await stageEmail(db, { orgId: o.orgId, raw: f.bytes, channel: o.channel ?? "upload", actor: o.actor });
      out.push({ doc: staged.rawDoc, duplicate: staged.duplicate });
    } else out.push(await createDocument(db, { orgId: o.orgId, file: f, channel: o.channel ?? "upload", actor: o.actor, shipmentId: o.shipmentId }));
  }
  return out;
}

// ---------------------------------------------------------------- e-mail
export type MailboxRole = "exporter" | "cha" | "buyer";
export function roleFromRecipients(to: string[]): MailboxRole {
  for (const a of to.map((x) => x.toLowerCase())) { const m = /\+(cha|buyer|niryatiq)@/.exec(a); if (m) return m[1] === "cha" ? "cha" : m[1] === "buyer" ? "buyer" : "exporter"; }
  return "exporter";
}

/** `X-NQ-Party: buyer:thames` (set by demo:send) or the sender's name / address against the organisation's parties. */
export async function detectParty(db: DbOrTx, orgId: string, h: { header?: string; from: string; fromName: string | null }): Promise<{ id: string; kind: string } | null> {
  const rows = await db.select({ id: parties.id, kind: parties.kind, name: parties.name, nameNorm: parties.nameNorm, emails: parties.emails }).from(parties).where(eq(parties.orgId, orgId));
  if (h.header) {
    const [kind, hint] = h.header.toLowerCase().split(":");
    const hit = rows.find((p) => (!kind || p.kind === kind || (kind === "exporter" && p.kind === "exporter")) && hint && fold(p.name).includes(fold(hint)));
    if (hit) return hit;
  }
  const email = h.from.toLowerCase();
  const byMail = rows.find((p) => p.emails.some((e) => e.toLowerCase() === email));
  if (byMail) return byMail;
  const display = fold(h.fromName ?? "");
  return display.length >= 6 ? rows.find((p) => p.nameNorm.length >= 6 && (display.includes(p.nameNorm) || p.nameNorm.includes(display))) ?? null : null;
}

export type Staged = { message: typeof messages.$inferSelect; rawDoc: DocRow; duplicate: boolean; ingestJobQueued: boolean };

/** Step 1 of e-mail intake: the message row and the raw `.eml` as the body document. Splitting attachments is `splitStaged`. */
export async function stageEmail(db: DbOrTx, o: { orgId: string; raw: Buffer; channel: DocChannel; actor: Actor }): Promise<Staged> {
  if (o.raw.length > MAX_FILE_BYTES * 2) throw new NqError("E_FILE_TOO_LARGE");
  const mail = await parseEmail(o.raw);
  const messageId = mail.messageId ?? `<${sha256(o.raw).slice(0, 32)}@niryatiq.local>`;
  const [existing] = await db.select().from(messages).where(eq(messages.messageId, messageId)).limit(1);
  if (existing) { const [raw] = await db.select().from(documents).where(eq(documents.id, existing.rawDocumentId ?? "")).limit(1); if (raw) return { message: existing, rawDoc: raw, duplicate: true, ingestJobQueued: false }; }
  const role = roleFromRecipients(mail.to);
  const party = await detectParty(db, o.orgId, { header: mail.headers["x-nq-party"], from: mail.from, fromName: mail.fromName });
  const msgId = newId("message");
  await db.insert(messages).values({
    id: msgId, orgId: o.orgId, channel: "email", direction: role === "exporter" ? "in" : "out", messageId, mailboxRole: role, from: mail.from, to: mail.to, subject: mail.subject, partyId: party?.id ?? null, at: mail.date ? new Date(mail.date) : now(),
  }).onConflictDoNothing();
  const [message] = await db.select().from(messages).where(eq(messages.id, msgId));
  const { doc: rawDoc, duplicate } = await createDocument(db, { orgId: o.orgId, file: { fileName: `${mail.subject ?? "email"}.eml`, mime: "message/rfc822", bytes: o.raw }, channel: o.channel, actor: o.actor, messageId: msgId, classify: false });
  await db.update(messages).set({ rawDocumentId: rawDoc.id }).where(eq(messages.id, msgId));
  // +cha / +buyer mail is our own correspondence (or the demo's pretend CHA/buyer inbox): stored and shown, never read as a shipment document
  const ingest = role === "exporter" && !duplicate;
  if (ingest) await enqueue(db, { kind: "mailroom.ingest_message", payload: { orgId: o.orgId, rawDocumentId: rawDoc.id }, dedupeKey: `mailroom.ingest_message:${rawDoc.id}` });
  return { message, rawDoc, duplicate, ingestJobQueued: ingest };
}

const MIN_IMAGE_BYTES = 12_000;
/** Step 2: the body is a document; every readable, non-decorative attachment becomes a child document. */
export async function splitStaged(db: DbOrTx, rawDocumentId: string): Promise<{ bodyDoc: DocRow; attachments: DocRow[]; skipped: Array<{ fileName: string; reason: string }> }> {
  const [bodyDoc] = await db.select().from(documents).where(eq(documents.id, rawDocumentId)).limit(1);
  if (!bodyDoc) throw new NqError("E_NOT_FOUND");
  const [blob] = await db.select().from(documentBlobs).where(eq(documentBlobs.documentId, rawDocumentId)).limit(1);
  const mail = await parseEmail(blob.data);
  const attachments: DocRow[] = [], skipped: Array<{ fileName: string; reason: string }> = [];
  for (const a of mail.attachments.slice(0, 20)) {
    const kind = detectKind(a.bytes, a.fileName, a.mime);
    const reason = a.inline && kind === "image" ? "inline picture" : kind === "image" && a.bytes.length < MIN_IMAGE_BYTES ? "too small to be a document (logo or signature)" : ["unknown"].includes(kind) ? "not a type we read" : a.bytes.length > MAX_FILE_BYTES ? "larger than 10 MB" : null;
    if (reason) { skipped.push({ fileName: a.fileName, reason }); continue; }
    const { doc } = await createDocument(db, { orgId: bodyDoc.orgId, file: { fileName: a.fileName, mime: a.mime, bytes: a.bytes }, channel: bodyDoc.channel as DocChannel, actor: agent("mailroom"), parentDocumentId: rawDocumentId, messageId: bodyDoc.messageId });
    attachments.push(doc);
  }
  for (const s of skipped) await appendEvent(db, { orgId: bodyDoc.orgId, type: "document.skipped", actor: agent("mailroom"), data: { file: s.fileName, reason: s.reason, from: bodyDoc.fileName } } satisfies NewEvent);
  await enqueue(db, { kind: "mailroom.classify", payload: { orgId: bodyDoc.orgId, documentId: bodyDoc.id }, dedupeKey: `mailroom.classify:${bodyDoc.id}` });
  return { bodyDoc, attachments, skipped };
}
export { user };
