/** Human decisions on a document (SPEC §4): confirm its type, file it to a shipment. Always recorded in the audit log. */
import { and, eq, isNull } from "drizzle-orm";
import { moveObservations } from "@/lib/agents/reader/read";
import { createShipment, getShipmentByRef } from "@/lib/db/repo/shipments";
import type { Db, DbOrTx } from "@/lib/db/client";
import { documents, messages, parties, shipments } from "@/lib/db/schema";
import { NqError } from "@/lib/core/errors";
import { appendEvent } from "@/lib/core/events";
import { enqueue } from "@/lib/core/jobs";
import type { Actor, DocType } from "@/lib/core/types";

type DocRow = typeof documents.$inferSelect;
export async function getDoc(db: DbOrTx, orgId: string, id: string): Promise<DocRow> {
  const [d] = await db.select().from(documents).where(and(eq(documents.id, id), eq(documents.orgId, orgId))).limit(1);
  if (!d) throw new NqError("E_NOT_FOUND", "No such document.");
  return d;
}
const recheck = (db: DbOrTx, orgId: string, shipmentId: string | null) => (shipmentId ? enqueue(db, { kind: "examiner.check", payload: { orgId, shipmentId }, dedupeKey: `examiner.check:${shipmentId}`, delayMs: 1500 }) : Promise.resolve(null));

/** "This is a packing list": the person overrules the classifier; the document is read again as that type. */
export async function setDocType(db: Db, o: { orgId: string; documentId: string; docType: DocType; actor: Actor }): Promise<DocRow> {
  const d = await getDoc(db, o.orgId, o.documentId);
  if (d.docType === o.docType && d.docTypeConfidence === 1) return d;
  const [row] = await db.update(documents).set({ docType: o.docType, docTypeConfidence: 1, docTypeSignals: ["confirmed by a person"], status: "classified", errorCode: null }).where(eq(documents.id, d.id)).returning();
  await appendEvent(db, { orgId: o.orgId, shipmentId: d.shipmentId, type: "document.classified", actor: o.actor, data: { documentId: d.id, file: d.fileName, docType: o.docType, confidence: 1, confirmed: true, was: d.docType } });
  await enqueue(db, { kind: "reader.extract", payload: { orgId: o.orgId, documentId: d.id, shipmentId: d.shipmentId }, dedupeKey: `reader.extract:${d.id}:${o.docType}` });
  return row;
}

export type FilingChoice = { shipment: string } | { newShipment: { title: string; buyerPartyId?: string } };

/** File a document (and the attachments that travelled with it) to a shipment, or to a brand-new one. */
export async function fileTo(db: Db, o: { orgId: string; documentId: string; choice: FilingChoice; actor: Actor }): Promise<{ doc: DocRow; shipmentRef: string }> {
  const d = await getDoc(db, o.orgId, o.documentId);
  let ship;
  if ("shipment" in o.choice) ship = await getShipmentByRef(db, o.orgId, o.choice.shipment);
  else {
    if (o.choice.newShipment.buyerPartyId) { const [p] = await db.select({ id: parties.id }).from(parties).where(and(eq(parties.id, o.choice.newShipment.buyerPartyId), eq(parties.orgId, o.orgId))).limit(1); if (!p) throw new NqError("E_VALIDATION", "That buyer is not in your masters."); }
    ship = await createShipment(db, { orgId: o.orgId, title: o.choice.newShipment.title.trim(), buyerPartyId: o.choice.newShipment.buyerPartyId, actorId: o.actor.id });
  }
  if (ship.isHistory) throw new NqError("E_VALIDATION", "Past shipments are read-only.");
  const previous = d.shipmentId;
  const family = [d, ...(await db.select().from(documents).where(and(eq(documents.parentDocumentId, d.id), isNull(documents.shipmentId))))];
  for (const x of family) {
    await db.update(documents).set({ shipmentId: ship.id, filing: { reason: "chosen by you" } }).where(eq(documents.id, x.id));
    await moveObservations(db, x.id, ship.id);
    if (x.messageId && !x.parentDocumentId) await db.update(messages).set({ shipmentId: ship.id }).where(eq(messages.id, x.messageId));
    await appendEvent(db, { orgId: o.orgId, shipmentId: ship.id, type: "document.filed", actor: o.actor, data: { documentId: x.id, file: x.fileName, reason: "chosen by you", from: previous ? "another shipment" : "the inbox" } });
  }
  if (ship.status === "draft") await db.update(shipments).set({ status: "intake", updatedAt: new Date() }).where(eq(shipments.id, ship.id));
  await recheck(db, o.orgId, ship.id);
  if (previous && previous !== ship.id) await recheck(db, o.orgId, previous);
  const [doc] = await db.select().from(documents).where(eq(documents.id, d.id));
  return { doc, shipmentRef: ship.ref };
}
