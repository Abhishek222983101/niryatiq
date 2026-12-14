// Owner t3. `clerk.generate` (gate, render the pack, value-check, store) then `clerk.exchange` (package + pending handoff action). SPEC §1, §8.
import { eq } from "drizzle-orm";
import type { HandlerRegistry } from "@/lib/pipeline/orchestrator";
import type { JobKind } from "@/lib/core/types";
import { NqError } from "@/lib/core/errors";
import { agent, appendEvent } from "@/lib/core/events";
import { shipments } from "@/lib/db/schema";
import { generatePack } from "./generate";
import { buildExchange } from "./exchange";

export const HANDLED_KINDS: readonly JobKind[] = ["clerk.generate", "clerk.exchange"];
export const OWNED_KINDS: readonly JobKind[] = ["clerk.generate", "clerk.exchange"];

type Payload = { orgId: string; shipmentId: string };
export function registerHandlers(reg: HandlerRegistry): void {
  reg.on("clerk.generate", async ({ db, job, enqueue }) => {
    const { orgId, shipmentId } = job.payload as Payload;
    const [s] = await db.select({ ref: shipments.ref }).from(shipments).where(eq(shipments.id, shipmentId)).limit(1);
    if (!s) throw new NqError("E_NOT_FOUND");
    try {
      const r = await generatePack(db, { orgId, shipmentId, ref: s.ref });
      await enqueue({ kind: "clerk.exchange", payload: { orgId, shipmentId }, dedupeKey: `clerk.exchange:${shipmentId}:${r.factsHash}` });
    } catch (e) {
      // a blocker that appeared after the request is an answer for the person, not a failure to retry
      if (e instanceof NqError && e.code === "E_BLOCKERS_OPEN") { await appendEvent(db, { orgId, shipmentId, type: "pack.blocked", actor: agent("clerk"), data: { message: e.message, ...(e.details ?? {}) } }); return; }
      throw e;
    }
  });
  reg.on("clerk.exchange", async ({ db, job }) => {
    const { orgId, shipmentId } = job.payload as Payload;
    const [s] = await db.select({ ref: shipments.ref }).from(shipments).where(eq(shipments.id, shipmentId)).limit(1);
    if (!s) throw new NqError("E_NOT_FOUND");
    try { await buildExchange(db, { orgId, shipmentId, ref: s.ref }); } catch (e) {
      if (e instanceof NqError && (e.code === "E_BLOCKERS_OPEN" || e.code === "E_VALIDATION")) { await appendEvent(db, { orgId, shipmentId, type: "exchange.blocked", actor: agent("clerk"), data: { message: e.message } }); return; }
      throw e;
    }
  });
}
