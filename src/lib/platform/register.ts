// P10.2. `webhook.deliver`: sign, POST, record the result and book the next attempt (10 s, 1 min, 10 min, 1 h, 6 h; dead after the sixth failure).
import type { HandlerRegistry } from "@/lib/pipeline/orchestrator";
import type { JobKind } from "@/lib/core/types";
import { runDeliveryJob } from "./webhooks";

export const HANDLED_KINDS: readonly JobKind[] = ["webhook.deliver"];
export const OWNED_KINDS: readonly JobKind[] = ["webhook.deliver"];

export function registerHandlers(reg: HandlerRegistry): void {
  reg.on("webhook.deliver", async ({ db, job }) => { await runDeliveryJob(db, (job.payload as { deliveryId: string }).deliveryId); });
}
