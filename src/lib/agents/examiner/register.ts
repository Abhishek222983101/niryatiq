/** Job handler: examiner.check. A run that finds new `document.read` events landed while it ran is repeated once more. */
import { and, desc, eq, gt } from "drizzle-orm";
import type { HandlerRegistry } from "@/lib/pipeline/orchestrator";
import type { JobKind } from "@/lib/core/types";
import { auditEvents } from "@/lib/db/schema";
import { NqError } from "@/lib/core/errors";
import { enqueue } from "@/lib/core/jobs";
import { runCheck } from "./check";

export const HANDLED_KINDS: readonly JobKind[] = ["examiner.check"];
export const OWNED_KINDS: readonly JobKind[] = ["examiner.check"];

export function registerHandlers(reg: HandlerRegistry): void {
  reg.on("examiner.check", async ({ db, job }) => {
    const orgId = job.payload.orgId, shipmentId = job.payload.shipmentId;
    if (typeof orgId !== "string" || typeof shipmentId !== "string") throw new NqError("E_VALIDATION", "bad job payload");
    const [before] = await db.select({ seq: auditEvents.seq }).from(auditEvents).where(and(eq(auditEvents.shipmentId, shipmentId), eq(auditEvents.type, "document.read"))).orderBy(desc(auditEvents.seq)).limit(1);
    await runCheck(db, { orgId, shipmentId });
    const [late] = await db.select({ seq: auditEvents.seq }).from(auditEvents).where(and(eq(auditEvents.shipmentId, shipmentId), eq(auditEvents.type, "document.read"), gt(auditEvents.seq, before?.seq ?? 0))).limit(1);
    if (late) await enqueue(db, { kind: "examiner.check", payload: { orgId, shipmentId }, dedupeKey: `examiner.check:${shipmentId}:again`, delayMs: 500 });
  });
}
