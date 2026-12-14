import { and, desc, eq, inArray } from "drizzle-orm";
import type { DbOrTx } from "../client";
import { documents, docTexts, messages, shipments } from "../schema";
import type { z } from "zod";
import type { MessageDto as MessageDtoSchema } from "@/lib/platform/schemas";
type MessageDto = z.infer<typeof MessageDtoSchema>;

export type MessageListQuery = { orgId: string; mailbox?: "exporter" | "cha" | "buyer"; shipmentRef?: string; limit: number; offset: number };

export async function listMessages(db: DbOrTx, q: MessageListQuery): Promise<{ rows: MessageDto[]; hasMore: boolean }> {
  const where = and(eq(messages.orgId, q.orgId), q.mailbox ? eq(messages.mailboxRole, q.mailbox) : undefined, q.shipmentRef ? eq(shipments.ref, q.shipmentRef) : undefined);
  const rows = await db.select({ m: messages, ref: shipments.ref }).from(messages).leftJoin(shipments, eq(messages.shipmentId, shipments.id)).where(where).orderBy(desc(messages.at)).limit(q.limit + 1).offset(q.offset);
  const page = rows.slice(0, q.limit);
  const ids = page.map((r) => r.m.id);
  const docs = ids.length ? await db.select({ id: documents.id, messageId: documents.messageId }).from(documents).where(inArray(documents.messageId, ids)).orderBy(documents.createdAt) : [];
  const raws = page.map((r) => r.m.rawDocumentId).filter((x): x is string => !!x);
  const texts = raws.length ? await db.select({ id: docTexts.documentId, lines: docTexts.lines }).from(docTexts).where(inArray(docTexts.documentId, raws)) : [];
  const body = new Map(texts.map((t) => [t.id, (t.lines ?? []).join("\n")]));
  return {
    rows: page.map(({ m, ref }) => ({
      id: m.id, direction: m.direction as "in" | "out", mailboxRole: (m.mailboxRole as MessageDto["mailboxRole"]) ?? null, from: m.from, to: m.to, subject: m.subject, at: m.at.toISOString(),
      documentIds: docs.filter((d) => d.messageId === m.id).map((d) => d.id), body: m.rawDocumentId ? body.get(m.rawDocumentId) ?? null : null, shipmentRef: ref,
    })),
    hasMore: rows.length > q.limit,
  };
}
