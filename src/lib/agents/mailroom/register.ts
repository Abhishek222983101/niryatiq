/** Mailroom job handlers (SPEC §1): poll → ingest_message → classify (→ reader.parse). */
import { and, eq, sql } from "drizzle-orm";
import { classify } from "./classify";
import { fileDocument, mentionedParties, refsFromText } from "./file";
import { stageEmail, splitStaged } from "./intake";
import { ensureParsed } from "@/lib/agents/reader/read";
import { isForUs, mailSource } from "@/lib/channels/email-in";
import { documents, messages, parties } from "@/lib/db/schema";
import { agent, appendEvent } from "@/lib/core/events";
import { enqueue } from "@/lib/core/jobs";
import { addDays, now } from "@/lib/core/clock";
import type { HandlerRegistry } from "@/lib/pipeline/orchestrator";
import type { DocType, JobKind } from "@/lib/core/types";
import { NqError } from "@/lib/core/errors";

export const HANDLED_KINDS: readonly JobKind[] = ["mailroom.poll", "mailroom.ingest_message", "mailroom.classify"];
export const OWNED_KINDS: readonly JobKind[] = ["mailroom.poll", "mailroom.ingest_message", "mailroom.classify"];

const str = (v: unknown): string => { if (typeof v !== "string") throw new NqError("E_VALIDATION", "bad job payload"); return v; };

export function registerHandlers(reg: HandlerRegistry): void {
  reg.on("mailroom.poll", async ({ db, job }) => {
    const orgId = str(job.payload.orgId);
    const [last] = await db.select({ at: sql<Date | null>`max(${messages.at})` }).from(messages).where(eq(messages.orgId, orgId));
    const since = addDays(last?.at ? new Date(last.at) : now(), last?.at ? -1 : -3); // one day of overlap; Message-ID makes re-reading harmless
    let staged = 0;
    for (const m of await mailSource().fetchSince(since, 40)) {
      if (!isForUs(m.to)) continue;
      const s = await stageEmail(db, { orgId, raw: m.raw, channel: "email", actor: agent("mailroom") });
      if (!s.duplicate) staged++;
    }
    if (staged) await appendEvent(db, { orgId, type: "mailroom.polled", actor: agent("mailroom"), data: { newMessages: staged } });
  });

  reg.on("mailroom.ingest_message", async ({ db, job }) => { await splitStaged(db, str(job.payload.rawDocumentId)); });

  reg.on("mailroom.classify", async ({ db, job }) => {
    const documentId = str(job.payload.documentId);
    const { text, doc } = await ensureParsed(db, documentId);
    const [exporter] = await db.select().from(parties).where(and(eq(parties.orgId, doc.orgId), eq(parties.kind, "exporter"))).limit(1);
    const [msg] = doc.messageId ? await db.select().from(messages).where(eq(messages.id, doc.messageId)).limit(1) : [];
    const sender = msg?.partyId ? (await db.select().from(parties).where(eq(parties.id, msg.partyId)).limit(1))[0] : undefined;
    const coverNote = !doc.parentDocumentId && !!doc.messageId && (await db.select({ id: documents.id }).from(documents).where(eq(documents.parentDocumentId, doc.id)).limit(1)).length > 0;
    // a short body that only accompanies its attachments ("Please see the checklist attached") is a cover note, never a shipment document
    const cls = coverNote && text.tokens.length < 80 ? { docType: "EMAIL" as DocType, confidence: 0.9, signals: ["cover note for its attachments"], via: "signals" as const } : await classify(text, { coverNote, exporterGstin: exporter?.gstin ?? null, exporterName: exporter?.name ?? null, fileName: doc.fileName, senderIsBuyer: !doc.parentDocumentId && sender?.kind === "buyer", senderIsCha: !doc.parentDocumentId && sender?.kind === "cha" }, { db, jobId: job.id });
    const refs = refsFromText(text, cls.docType as DocType);
    const mentioned = await mentionedParties(db, doc.orgId, text);
    // an attachment follows the shipment its e-mail body was filed to
    const parent = doc.parentDocumentId ? (await db.select().from(documents).where(eq(documents.id, doc.parentDocumentId)).limit(1))[0] : undefined;
    const filing = doc.shipmentId ? { shipmentId: doc.shipmentId, reason: doc.filing?.reason ?? "chosen by you", matchedKey: doc.filing?.matchedKey } : await fileDocument(db, { orgId: doc.orgId, documentId, refs, parties: mentioned, senderPartyId: sender?.kind === "buyer" ? sender.id : null, title: undefined, subject: msg?.subject ?? null });
    const shipmentId = filing.shipmentId ?? parent?.shipmentId ?? null;
    const lowConfidence = cls.confidence < 0.7;
    await db.update(documents).set({
      docType: cls.docType, docTypeConfidence: cls.confidence, docTypeSignals: cls.signals, status: "classified", shipmentId,
      filing: shipmentId ? { reason: filing.shipmentId ? filing.reason : "with its e-mail", ...(filing.matchedKey ? { matchedKey: filing.matchedKey } : {}) } : { reason: "no match", ...("proposal" in filing && filing.proposal ? { matchedKey: filing.proposal.title } : {}) },
      quality: { ...(doc.quality ?? {}), refs, parties: mentioned.map((p) => p.id), ...("proposal" in filing && filing.proposal ? { proposal: filing.proposal } : {}) },
    }).where(eq(documents.id, documentId));
    if (shipmentId && doc.messageId && !doc.parentDocumentId) await db.update(messages).set({ shipmentId }).where(eq(messages.id, doc.messageId));
    await appendEvent(db, { orgId: doc.orgId, shipmentId, type: "document.classified", actor: agent("mailroom"), data: { documentId, file: doc.fileName, docType: cls.docType, confidence: cls.confidence, needsConfirm: lowConfidence } });
    if (shipmentId) await appendEvent(db, { orgId: doc.orgId, shipmentId, type: "document.filed", actor: agent("mailroom"), data: { documentId, file: doc.fileName, reason: filing.reason, via: filing.matchedKey ?? null } });
    await enqueue(db, { kind: "reader.parse", payload: { orgId: doc.orgId, documentId, shipmentId }, dedupeKey: `reader.parse:${documentId}` });
  });
}

