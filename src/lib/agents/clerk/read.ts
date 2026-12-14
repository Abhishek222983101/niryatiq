/** Read side of the pack and the Exchange package: the shapes of GET /shipments/{ref}/pack and /exchange (API.md §2, platform/schemas.ts). */
import { desc, eq } from "drizzle-orm";
import type { DbOrTx } from "@/lib/db/client";
import { documents, exchangePackages, generatedDocuments } from "@/lib/db/schema";
import { computeFactsHash, getFacts } from "@/lib/core/facts";
import type { GenKind } from "@/lib/core/types";
import type { ValueCheck } from "./valuecheck";

export type PackDoc = { id: string; genKind: GenKind; version: number; documentId: string; fileName: string; factsHash: string; createdAt: string; valueCheck: { checked: number; differences: number } };
export type PackDto = { documents: PackDoc[]; needsRegen: boolean; factsHash: string | null };

export async function getPack(db: DbOrTx, shipmentId: string): Promise<PackDto> {
  const rows = await db.select({ g: generatedDocuments, d: documents }).from(generatedDocuments).innerJoin(documents, eq(generatedDocuments.documentId, documents.id))
    .where(eq(generatedDocuments.shipmentId, shipmentId)).orderBy(desc(generatedDocuments.version), desc(generatedDocuments.createdAt));
  const seen = new Set<string>();
  const latest = rows.filter((r) => r.g.genKind !== "EXCHANGE_ZIP" && (seen.has(r.g.genKind) ? false : (seen.add(r.g.genKind), true)));
  const current = computeFactsHash(await getFacts(db, shipmentId));
  const factsHash = latest[0]?.g.factsHash ?? null;
  return {
    documents: latest.map((r) => ({ id: r.g.id, genKind: r.g.genKind as GenKind, version: r.g.version, documentId: r.d.id, fileName: r.d.fileName, factsHash: r.g.factsHash, createdAt: r.g.createdAt.toISOString(),
      valueCheck: { checked: (r.d.quality as { valueCheck?: ValueCheck } | null)?.valueCheck?.checked ?? 0, differences: (r.d.quality as { valueCheck?: ValueCheck } | null)?.valueCheck?.differences ?? 0 } })),
    needsRegen: latest.length > 0 && latest.some((r) => r.g.factsHash !== current),
    factsHash,
  };
}

export async function getExchange(db: DbOrTx, shipmentId: string): Promise<{ manifest: Record<string, unknown>; downloadUrl: string } | null> {
  const [p] = await db.select().from(exchangePackages).where(eq(exchangePackages.shipmentId, shipmentId)).orderBy(desc(exchangePackages.version)).limit(1);
  if (!p) return null;
  const { factsSnapshot: _omit, ...manifest } = p.manifest as Record<string, unknown>;
  void _omit;
  return { manifest: { ...manifest, version: p.version, factsHash: p.factsHash, packageId: p.id }, downloadUrl: `/api/v1/documents/${p.documentId}/file` };
}
