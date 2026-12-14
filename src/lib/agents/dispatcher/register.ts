// Owner t3. `dispatcher.evaluate` (deadlines, DLN findings, ladder) and `dispatcher.notify` (email to the owner, the call). SPEC §1, §9.
import type { HandlerRegistry } from "@/lib/pipeline/orchestrator";
import type { JobKind } from "@/lib/core/types";
import { evaluateShipment, runNotify, type NotifyPayload } from "./evaluate";

export const HANDLED_KINDS: readonly JobKind[] = ["dispatcher.evaluate", "dispatcher.notify"];
export const OWNED_KINDS: readonly JobKind[] = ["dispatcher.evaluate", "dispatcher.notify"];

export function registerHandlers(reg: HandlerRegistry): void {
  reg.on("dispatcher.evaluate", async ({ db, job }) => {
    const { orgId, shipmentId } = job.payload as { orgId: string; shipmentId: string };
    await evaluateShipment(db, { orgId, shipmentId });
  });
  reg.on("dispatcher.notify", async ({ db, job }) => { await runNotify(db, job.payload as NotifyPayload); });
}
