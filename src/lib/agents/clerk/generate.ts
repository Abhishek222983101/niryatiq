/**
 * Job `clerk.generate` (SPEC §8): render every applicable document from the truth record, store each as a `generated` document with its
 * value check, record `generated_documents` rows with the facts hash, emit `pack.generated`. Idempotent: the same facts hash makes no new versions.
 * Generated documents are views of the facts; they never become inputs of the Examiner (channel 'generated', docType OTHER).
 */
import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { documentBlobs, documents, generatedDocuments, shipments } from "@/lib/db/schema";
import { agent, appendEvent } from "@/lib/core/events";
import { getFacts, refreshFactsHash } from "@/lib/core/facts";
import { sha256Hex } from "@/lib/core/hash";
import { newId } from "@/lib/core/ids";
import { now } from "@/lib/core/clock";
import { NqError } from "@/lib/core/errors";
import type { GenKind } from "@/lib/core/types";
import { FactView } from "@/lib/platform/factview";
import { renderPack } from "./render";
import { assertGate, evaluateGate } from "./gate";
import { TEMPLATES } from "./templates";
import type { ValueCheck } from "./valuecheck";

export type GeneratedItem = { genKind: GenKind; version: number; documentId: string; fileName: string; factsHash: string; valueCheck: { checked: number; differences: number } };
export type GenerateResult = { factsHash: string; created: boolean; documents: GeneratedItem[] };

export async function latestGenerated(db: Db, shipmentId: string) {
  const rows = await db.select().from(generatedDocuments).where(eq(generatedDocuments.shipmentId, shipmentId)).orderBy(desc(generatedDocuments.version), desc(generatedDocuments.createdAt));
  const seen = new Set<string>();
  return rows.filter((r) => (seen.has(r.genKind) ? false : (seen.add(r.genKind), true)));
}

export async function generatePack(db: Db, p: { orgId: string; shipmentId: string; ref: string }): Promise<GenerateResult> {
  assertGate(await evaluateGate(db, p.shipmentId));
  const view = new FactView(await getFacts(db, p.shipmentId));
  const factsHash = await refreshFactsHash(db, p.shipmentId);
  const applicable = TEMPLATES.filter((t) => t.applies(view));
  const prev = await latestGenerated(db, p.shipmentId);
  const upToDate = applicable.every((t) => prev.find((g) => g.genKind === t.kind)?.factsHash === factsHash);
  if (upToDate && prev.length) return { factsHash, created: false, documents: await describe(db, prev.map((g) => g.id)) };

  const generatedOn = now().toISOString().slice(0, 10);
  // 1. render + check everything first: nothing is stored unless every file agrees with the record
  const versions = Object.fromEntries(applicable.map((t) => [t.kind, (prev.find((g) => g.genKind === t.kind)?.version ?? 0) + 1])) as Partial<Record<GenKind, number>>;
  const rendered = (await renderPack(p.ref, view, { versions, generatedOn })).map((r) => ({ ...r, t: r.t }));
  const bad = rendered.filter((r) => r.check.differences > 0);
  if (bad.length) throw new NqError("E_INTERNAL", `Generated documents disagree with the record (${bad.map((b) => `${b.t.kind}: ${b.check.details.map((x) => x.key).join(", ")}`).join("; ")}). Nothing was stored.`, { kinds: bad.map((b) => b.t.kind) });
  // 2. store all of it in one transaction
  const out: GeneratedItem[] = [];
  await db.transaction(async (tx) => {
    for (const r of rendered) {
      const documentId = newId("document");
      await tx.insert(documents).values({ id: documentId, orgId: p.orgId, shipmentId: p.shipmentId, channel: "generated", docType: "OTHER", status: "checked", fileName: r.fileName, mime: r.t.mime, bytes: r.file.length, sha256: sha256Hex(r.file), quality: { valueCheck: { checked: r.check.checked, differences: 0, details: [] }, genKind: r.t.kind } });
      await tx.insert(documentBlobs).values({ documentId, data: r.file });
      await tx.insert(generatedDocuments).values({ id: newId("generated"), shipmentId: p.shipmentId, genKind: r.t.kind, version: r.version, factsHash, documentId });
      out.push({ genKind: r.t.kind, version: r.version, documentId, fileName: r.fileName, factsHash, valueCheck: { checked: r.check.checked, differences: 0 } });
    }
    await appendEvent(tx, { orgId: p.orgId, shipmentId: p.shipmentId, type: "pack.generated", actor: agent("clerk"), data: { count: out.length, factsHash, kinds: out.map((o) => o.genKind), valueDifferences: 0 } });
  });
  await markPackReady(db, p.shipmentId);
  return { factsHash, created: true, documents: out };
}

async function describe(db: Db, genIds: string[]): Promise<GeneratedItem[]> {
  const rows = await db.select({ g: generatedDocuments, d: documents }).from(generatedDocuments).innerJoin(documents, eq(generatedDocuments.documentId, documents.id));
  return rows.filter((r) => genIds.includes(r.g.id)).map((r) => ({ genKind: r.g.genKind as GenKind, version: r.g.version, documentId: r.d.id, fileName: r.d.fileName, factsHash: r.g.factsHash, valueCheck: { checked: (r.d.quality as { valueCheck?: ValueCheck } | null)?.valueCheck?.checked ?? 0, differences: (r.d.quality as { valueCheck?: ValueCheck } | null)?.valueCheck?.differences ?? 0 } }));
}

/**
 * Fallback status move until T1's computed status reads `generated_documents` (SPEC §1: pack_ready after clerk.generate succeeds).
 * Monotone and guarded: only from go / no_go-free states, never backwards, never past handed_off. T1 may delete this once status is computed.
 */
async function markPackReady(db: Db, shipmentId: string): Promise<void> {
  await db.update(shipments).set({ status: "pack_ready", stage: "03", updatedAt: now() }).where(and(eq(shipments.id, shipmentId), eq(shipments.status, "go")));
}
