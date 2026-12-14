/**
 * P6.4: what happens when the owner approves the `handoff_exchange` action (called by the dispatcher's executor, P8; `deps.sendEmail` is the allow-listed email channel).
 * Verified facts become `locked` (the CHA package is a snapshot), the package is marked sent, the shipment moves to handed_off, `handoff.ready` is emitted.
 * A later change to a locked fact needs `force` and produces package v2 with a "what changed" list (exchange.ts).
 */
import { and, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { documents, exchangePackages, shipments } from "@/lib/db/schema";
import type { ActionRow } from "@/lib/core/approvals";
import { agent, appendEvent } from "@/lib/core/events";
import { lockVerifiedFacts } from "@/lib/core/facts";
import { NqError } from "@/lib/core/errors";
import { now } from "@/lib/core/clock";

export type OutgoingMail = { to: string[]; subject: string; text: string; link: string; shipmentRef: string; packageVersion: number };
export type HandoffDeps = { sendEmail?: (m: OutgoingMail) => Promise<void>; chaEmails?: string[]; baseUrl?: string };

export async function executeHandoff(db: Db, action: Pick<ActionRow, "id" | "orgId" | "shipmentId" | "payload" | "summary">, deps: HandoffDeps = {}): Promise<{ packageId: string; lockedFacts: number; emailed: boolean }> {
  const payload = action.payload as { packageId?: string; version?: number; shipmentRef?: string };
  if (!action.shipmentId || !payload.packageId) throw new NqError("E_VALIDATION", "This action has no exchange package.");
  const [pkg] = await db.select().from(exchangePackages).where(and(eq(exchangePackages.id, payload.packageId), eq(exchangePackages.shipmentId, action.shipmentId))).limit(1);
  if (!pkg) throw new NqError("E_NOT_FOUND", "The exchange package is gone.");
  const [doc] = await db.select({ id: documents.id, fileName: documents.fileName }).from(documents).where(eq(documents.id, pkg.documentId)).limit(1);

  const lockedFacts = await lockVerifiedFacts(db, { orgId: action.orgId, shipmentId: action.shipmentId, changedBy: "agent:clerk" });
  await db.update(exchangePackages).set({ sentActionId: action.id, manifest: { ...pkg.manifest, sent: true } }).where(eq(exchangePackages.id, pkg.id));
  await db.update(shipments).set({ status: "handed_off", stage: "04", updatedAt: now() }).where(and(eq(shipments.id, action.shipmentId), eq(shipments.status, "pack_ready")));

  let emailed = false;
  if (deps.sendEmail && deps.chaEmails?.length) {
    const link = `${(deps.baseUrl ?? process.env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "")}/app/s/${encodeURIComponent(payload.shipmentRef ?? "")}/pack`; // the pack page (the raw API file needs a key, so a mail click got E_AUTH; 13 Dec)
    await deps.sendEmail({ to: deps.chaEmails, subject: `${payload.shipmentRef ?? "Shipment"}: exchange package v${pkg.version}`, shipmentRef: payload.shipmentRef ?? "", packageVersion: pkg.version, link,
      text: `${action.summary}\n\nDownload: ${link}\n\nEvery value in the package comes from the verified record, with its source on evidence.json.` });
    emailed = true;
  }
  await appendEvent(db, { orgId: action.orgId, shipmentId: action.shipmentId, type: "handoff.ready", actor: agent("clerk"), data: { packageId: pkg.id, version: pkg.version, lockedFacts, emailed, actionId: action.id } });
  return { packageId: pkg.id, lockedFacts, emailed };
}
