/** The Reader's database half: parse once and cache, extract observations, replace them atomically, announce it. */
import { eq } from "drizzle-orm";
import { extractObservations, type ReadReport } from "./index";
import { parseBytes, type ParseResult } from "./parse";
import { loadDocText, storeDocText } from "./store";
import type { DocText } from "./types";
import type { Db, DbOrTx } from "@/lib/db/client";
import { documentBlobs, documents, observations } from "@/lib/db/schema";
import { NqError } from "@/lib/core/errors";
import { agent, appendEvent } from "@/lib/core/events";
import { newId } from "@/lib/core/ids";
import { enqueue } from "@/lib/core/jobs";
import type { DocType } from "@/lib/core/types";

export async function loadBlob(db: DbOrTx, documentId: string): Promise<Buffer> {
  const [b] = await db.select().from(documentBlobs).where(eq(documentBlobs.documentId, documentId)).limit(1);
  if (!b) throw new NqError("E_NOT_FOUND", "The file's bytes are missing.");
  return b.data;
}

async function fail(db: DbOrTx, doc: typeof documents.$inferSelect, code: "E_OCR_FAILED" | "E_UNSUPPORTED_TYPE" | "E_LLM_SCHEMA", note: string): Promise<never> {
  await db.update(documents).set({ status: "failed", errorCode: code }).where(eq(documents.id, doc.id));
  await appendEvent(db, { orgId: doc.orgId, shipmentId: doc.shipmentId, type: "document.failed", actor: agent("reader"), data: { documentId: doc.id, file: doc.fileName, code, note } });
  throw new NqError(code, note);
}

/** Parse the file once and cache the text; returns the parse result (with the leveled photo for the vision pass when it is an image). */
export async function ensureParsed(db: Db, documentId: string, opts: { needPng?: boolean } = {}): Promise<{ text: DocText; png?: Buffer; doc: typeof documents.$inferSelect }> {
  const [doc] = await db.select().from(documents).where(eq(documents.id, documentId)).limit(1);
  if (!doc) throw new NqError("E_NOT_FOUND");
  const cached = await loadDocText(db, documentId);
  if (cached && !(opts.needPng && cached.format === "image")) return { text: cached, doc };
  const bytes = await loadBlob(db, documentId);
  let parsed: ParseResult;
  try { parsed = await parseBytes(bytes, doc.fileName, doc.mime); } catch { return fail(db, doc, "E_UNSUPPORTED_TYPE", "We could not open this file."); }
  if (parsed.kind === "unknown") return fail(db, doc, "E_UNSUPPORTED_TYPE", "We read PDF, Excel, CSV, images and emails.");
  if (parsed.kind === "image" && parsed.text.tokens.length === 0) return fail(db, doc, "E_OCR_FAILED", "No text could be read from this picture.");
  if (!cached) await storeDocText(db, documentId, parsed.text);
  if (doc.pages !== parsed.text.pages && parsed.kind !== "email" && parsed.kind !== "xlsx") await db.update(documents).set({ pages: parsed.text.pages }).where(eq(documents.id, documentId));
  return { text: parsed.text, png: parsed.png, doc };
}

export type ReadResult = ReadReport & { documentId: string };

export async function readStoredDocument(db: Db, documentId: string, ctx: { jobId?: string } = {}): Promise<ReadResult> {
  const { text, png, doc } = await ensureParsed(db, documentId, { needPng: true });
  const docType = (doc.docType ?? "OTHER") as DocType;
  const report = await extractObservations(text, docType, { documentId, png, ctx: { db, jobId: ctx.jobId } }).catch(async (e) => {
    if (e instanceof NqError && e.code === "E_LLM_SCHEMA") return fail(db, doc, "E_LLM_SCHEMA", e.message);
    throw e;
  });
  await db.transaction(async (tx) => {
    await tx.delete(observations).where(eq(observations.documentId, documentId));
    for (let i = 0; i < report.observations.length; i += 200) {
      await tx.insert(observations).values(report.observations.slice(i, i + 200).map((o) => ({
        id: newId("observation"), orgId: doc.orgId, shipmentId: doc.shipmentId, documentId, factKey: o.factKey, lineNo: o.lineNo, raw: o.raw, value: o.value ?? null, confidence: o.confidence, grounded: o.grounded,
        evidence: o.evidence, readers: o.readers, alt: o.alt ?? null,
      })));
    }
    await tx.update(documents).set({ status: "read", errorCode: null, quality: { ...(doc.quality ?? {}), read: { observations: report.observations.length, ungrounded: report.ungrounded, amber: report.amber, injectionLines: report.injectionLines, llm: report.sources.llmSource } } }).where(eq(documents.id, documentId));
    await appendEvent(tx, { orgId: doc.orgId, shipmentId: doc.shipmentId, type: "document.read", actor: agent("reader"), data: { documentId, file: doc.fileName, facts: report.observations.length, ungrounded: report.ungrounded, amber: report.amber, ...(report.injectionLines.length ? { suspiciousLines: report.injectionLines.length } : {}) } });
  });
  if (doc.shipmentId) await enqueue(db, { kind: "examiner.check", payload: { orgId: doc.orgId, shipmentId: doc.shipmentId }, dedupeKey: `examiner.check:${doc.shipmentId}`, delayMs: 3000 });
  // the search index learns the new document (integration hook I-2)
  if (doc.shipmentId) await enqueue(db, { kind: "archivist.index", payload: { orgId: doc.orgId, shipmentId: doc.shipmentId }, dedupeKey: `archivist.index:${doc.shipmentId}`, delayMs: 5_000 });
  return { ...report, documentId };
}

/** After a human files a document, its observations belong to that shipment too. */
export async function moveObservations(db: DbOrTx, documentId: string, shipmentId: string | null): Promise<void> {
  await db.update(observations).set({ shipmentId }).where(eq(observations.documentId, documentId));
}
