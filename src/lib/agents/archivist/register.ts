// P9.1. `archivist.index` rebuilds one shipment's chunks (document text, summary line, findings); idempotent.
import type { HandlerRegistry } from "@/lib/pipeline/orchestrator";
import type { JobKind } from "@/lib/core/types";
import { indexShipment } from "./index-job";

export const HANDLED_KINDS: readonly JobKind[] = ["archivist.index"];
export const OWNED_KINDS: readonly JobKind[] = ["archivist.index"];

export function registerHandlers(reg: HandlerRegistry): void {
  reg.on("archivist.index", async ({ db, job }) => {
    const p = job.payload as { orgId: string; shipmentId: string };
    await indexShipment(db, { orgId: p.orgId, shipmentId: p.shipmentId });
  });
}
