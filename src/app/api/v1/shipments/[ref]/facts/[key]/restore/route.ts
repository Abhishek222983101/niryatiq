import { route } from "@/lib/platform/route";
import { runCheck } from "@/lib/agents/examiner/check";
import { getShipmentByRef } from "@/lib/db/repo/shipments";
import { getFactDtos } from "@/lib/db/repo/matrix";
import { restoreFact } from "@/lib/core/facts";
import { verdicts } from "@/lib/db/schema";
import { NqError } from "@/lib/core/errors";
import { eq } from "drizzle-orm";

export const maxDuration = 30;
/** "Restore v1": the old value becomes a NEW verified version (history stays intact), then the shipment is checked again and the changed verdicts are returned. */
export const POST = route<unknown, { version: number }>("facts.restore", async ({ db, principal, params, body }) => {
  const s = await getShipmentByRef(db, principal.orgId, params.ref);
  const before = await db.select().from(verdicts).where(eq(verdicts.shipmentId, s.id));
  await restoreFact(db, { orgId: principal.orgId, shipmentId: s.id, key: params.key, version: body.version, changedBy: principal.keyId ?? "demo" });
  await runCheck(db, { orgId: principal.orgId, shipmentId: s.id });
  const after = await db.select().from(verdicts).where(eq(verdicts.shipmentId, s.id));
  const was = new Map(before.map((v) => [`${v.factKey}|${v.documentId}`, v.verdict]));
  const fact = (await getFactDtos(db, s.id)).find((f) => f.key === params.key);
  if (!fact) throw new NqError("E_NOT_FOUND");
  return { data: { fact, verdicts: after.filter((v) => was.get(`${v.factKey}|${v.documentId}`) !== v.verdict).map((v) => ({ factKey: v.factKey, documentId: v.documentId, verdict: v.verdict as "match" })) } };
});
