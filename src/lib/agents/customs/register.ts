// Owner t3. `customs.assess` (SPEC §1): HS suggestion, HSC-003, SCH-002/003, PRC-004, incentive estimate.
import type { HandlerRegistry } from "@/lib/pipeline/orchestrator";
import type { JobKind } from "@/lib/core/types";
import { assessShipment } from "./assess";

export const HANDLED_KINDS: readonly JobKind[] = ["customs.assess"];
export const OWNED_KINDS: readonly JobKind[] = ["customs.assess"];

export function registerHandlers(reg: HandlerRegistry): void {
  reg.on("customs.assess", async ({ db, job, enqueue }) => {
    const { orgId, shipmentId } = job.payload as { orgId: string; shipmentId: string };
    const r = await assessShipment(db, { orgId, shipmentId });
    // new facts were proposed (HS for a line without one) -> the Examiner must look again
    if (r.proposedFacts > 0) await enqueue({ kind: "examiner.check", payload: { orgId, shipmentId }, dedupeKey: `examiner.check:${shipmentId}:customs`, delayMs: 3000 });
  });
}
