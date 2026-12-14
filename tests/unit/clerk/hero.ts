import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import type { withTestDb } from "../helpers";
import { seedBasics } from "../helpers";
import { auditEvents, documents, observations } from "@/lib/db/schema";
import { verifyFact } from "@/lib/core/facts";
import { newId } from "@/lib/core/ids";
import { sha256Hex } from "@/lib/core/hash";

type Ctx = ReturnType<typeof withTestDb>;
export const hero = JSON.parse(readFileSync("data/fixtures/shipments/SHP-118/facts.json", "utf8")).facts as Record<string, unknown>;

/** a shipment with the hero's verified facts, a source document and one grounded observation (pdf evidence) per fact */
export async function heroShipment(ctx: Ctx, ref: string, over: Record<string, unknown> = {}) {
  const { orgId, userId, shipmentId } = await seedBasics(ctx.db, ref);
  const docId = newId("document");
  await ctx.db.insert(documents).values({ id: docId, orgId, shipmentId, channel: "email", docType: "CI", status: "read", fileName: "02-ci.pdf", mime: "application/pdf", bytes: 10, sha256: sha256Hex(ref) });
  const facts = { ...hero, ...over };
  for (const [key, value] of Object.entries(facts)) {
    const obsId = newId("observation");
    await ctx.db.insert(observations).values({ id: obsId, orgId, shipmentId, documentId: docId, factKey: key, raw: String(value), value: value as never, confidence: 0.95, grounded: true, evidence: [{ kind: "pdf", documentId: docId, page: 1, bbox: [10, 10, 80, 20], tokenIds: ["t1"] }], readers: ["text"] });
    await verifyFact(ctx.db, { orgId, shipmentId, key, value, authority: "CI", changedBy: "agent:test", sourceObservationId: obsId });
  }
  return { orgId, userId, shipmentId, ref, docId };
}
export const eventTypes = async (ctx: Ctx, shipmentId: string) => (await ctx.db.select().from(auditEvents).where(eq(auditEvents.shipmentId, shipmentId))).map((e) => e.type);
