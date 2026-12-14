/** Reader job handlers: parse (cache the text) → extract (observations). */
import { ensureParsed, readStoredDocument } from "./read";
import type { HandlerRegistry } from "@/lib/pipeline/orchestrator";
import type { JobKind } from "@/lib/core/types";
import { enqueue } from "@/lib/core/jobs";
import { NqError } from "@/lib/core/errors";

export const HANDLED_KINDS: readonly JobKind[] = ["reader.parse", "reader.extract"];
export const OWNED_KINDS: readonly JobKind[] = ["reader.parse", "reader.extract"];
const id = (v: unknown): string => { if (typeof v !== "string") throw new NqError("E_VALIDATION", "bad job payload"); return v; };

export function registerHandlers(reg: HandlerRegistry): void {
  reg.on("reader.parse", async ({ db, job }) => {
    const documentId = id(job.payload.documentId);
    const { doc } = await ensureParsed(db, documentId);
    await enqueue(db, { kind: "reader.extract", payload: { orgId: doc.orgId, documentId, shipmentId: doc.shipmentId }, dedupeKey: `reader.extract:${documentId}` });
  });
  reg.on("reader.extract", async ({ db, job }) => { await readStoredDocument(db, id(job.payload.documentId), { jobId: job.id }); });
}
