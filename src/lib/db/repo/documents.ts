import { and, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import type { DbOrTx } from "../client";
import { documents, observations, shipments } from "../schema";
import { NqError } from "@/lib/core/errors";
import type { DocSummary, DocumentDto, ObservationDto } from "@/lib/platform/schemas";

type DocRow = typeof documents.$inferSelect;

export const toDocSummary = (d: DocRow, shipmentRef: string | null): DocSummary => ({
  id: d.id, fileName: d.fileName, docType: d.docType, docTypeConfidence: d.docTypeConfidence, status: d.status as DocSummary["status"],
  channel: d.channel as DocSummary["channel"], shipmentRef, filing: d.filing ?? null, messageId: d.messageId, pages: d.pages, bytes: d.bytes,
  errorCode: d.errorCode, createdAt: d.createdAt.toISOString(),
});
export const toDocumentDto = (d: DocRow, shipmentRef: string | null): DocumentDto => ({
  ...toDocSummary(d, shipmentRef), mime: d.mime, sha256: d.sha256, parentDocumentId: d.parentDocumentId, quality: d.quality ?? null,
});

export async function docSummariesForShipment(db: DbOrTx, shipmentId: string): Promise<DocSummary[]> {
  const [s] = await db.select({ ref: shipments.ref }).from(shipments).where(eq(shipments.id, shipmentId)).limit(1);
  // the pack and the Exchange zip are documents too (channel generated); they are listed on the pack page, never as matrix columns (G9)
  const rows = await db.select().from(documents).where(and(eq(documents.shipmentId, shipmentId), ne(documents.channel, "generated"))).orderBy(documents.createdAt);
  return rows.map((d) => toDocSummary(d, s?.ref ?? null));
}

export async function docSummariesByIds(db: DbOrTx, ids: string[]): Promise<Map<string, DocSummary>> {
  if (!ids.length) return new Map();
  const rows = await db.select({ d: documents, ref: shipments.ref }).from(documents).leftJoin(shipments, eq(documents.shipmentId, shipments.id)).where(inArray(documents.id, ids));
  return new Map(rows.map((r) => [r.d.id, toDocSummary(r.d, r.ref)]));
}

export type DocListQuery = { orgId: string; unfiled?: boolean; shipmentRef?: string; status?: string; limit: number; offset: number };
export async function listDocuments(db: DbOrTx, q: DocListQuery): Promise<{ rows: DocSummary[]; hasMore: boolean }> {
  const where = and(
    eq(documents.orgId, q.orgId), ne(documents.channel, "generated"),
    q.unfiled ? isNull(documents.shipmentId) : undefined,
    q.shipmentRef ? eq(shipments.ref, q.shipmentRef) : undefined,
    q.status ? eq(documents.status, q.status) : undefined,
  );
  const rows = await db.select({ d: documents, ref: shipments.ref }).from(documents).leftJoin(shipments, eq(documents.shipmentId, shipments.id)).where(where)
    .orderBy(desc(documents.createdAt)).limit(q.limit + 1).offset(q.offset);
  return { rows: rows.slice(0, q.limit).map((r) => toDocSummary(r.d, r.ref)), hasMore: rows.length > q.limit };
}

const toObservationDto = (o: typeof observations.$inferSelect): ObservationDto => ({
  id: o.id, documentId: o.documentId, factKey: o.factKey, lineNo: o.lineNo, raw: o.raw, value: o.value ?? null, confidence: o.confidence, grounded: o.grounded,
  evidence: o.evidence, readers: o.readers, alt: o.alt ?? null,
});

export async function getDocumentWithObservations(db: DbOrTx, orgId: string, id: string): Promise<{ document: DocumentDto; observations: ObservationDto[] }> {
  const [r] = await db.select({ d: documents, ref: shipments.ref }).from(documents).leftJoin(shipments, eq(documents.shipmentId, shipments.id)).where(and(eq(documents.id, id), eq(documents.orgId, orgId))).limit(1);
  if (!r) throw new NqError("E_NOT_FOUND", "No such document.");
  const obs = await db.select().from(observations).where(eq(observations.documentId, id)).orderBy(observations.factKey, observations.lineNo);
  return { document: toDocumentDto(r.d, r.ref), observations: obs.map(toObservationDto) };
}

export async function refOf(db: DbOrTx, shipmentId: string | null): Promise<string | null> {
  if (!shipmentId) return null;
  const [s] = await db.select({ ref: shipments.ref }).from(shipments).where(eq(shipments.id, shipmentId)).limit(1);
  return s?.ref ?? null;
}
