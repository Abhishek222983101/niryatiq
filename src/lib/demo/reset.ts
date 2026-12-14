/**
 * Demo reset (API §, P12.4): put the live demo back to its seeded state between rehearsals.
 * Scope: the organisation's LIVE shipments (not history) with everything that hangs off them, every message and unfiled document, the job queue and the demo clock.
 * Kept: masters, history, users, API keys, webhooks, org settings (except the clock). Then the three demo shipments and the canned hero are seeded again.
 * The append-only guards are lifted for this one transaction (`nq.allow_reset`), exactly as the schema documents.
 */
import { sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { seedCanned, seedLooseDocument } from "../../../tools/seed/canned";
import { loadMasters, seedLiveShipments } from "../../../tools/seed/masters";
import { bySlug } from "../../../tools/fixtures/shipments";
import { resetClockMemo } from "@/lib/core/org";

/** The hero story says "SI cut-off in about 14 h". Its cut-off is printed on the booking PDF (a fixed date), so once real time gets
 *  close, the reset moves the demo clock back until the cut-off is 14 h ahead again. A non-zero offset shows a "demo clock" chip. */
export const HERO_SI_CUTOFF = String(bySlug("SHP-118").facts["ship.si_cutoff"]);
export function heroClockOffsetMin(at = Date.now()): number {
  const min = Math.round((Date.parse(HERO_SI_CUTOFF) - 14 * 3_600_000 - at) / 60_000);
  return min >= 0 ? 0 : Math.max(-43_200, min);
}

export type ResetState = "canned" | "empty";

/**
 * `canned` (default): the hero SHP-118 already read and checked (5 blockers), the loose WhatsApp packing list in the inbox.
 * `empty`: the three live shipments with no documents (the hero journey starts at the drop zone), the loose document still in the inbox.
 */
/** A background check still writing to a demo shipment can make one attempt fail on a foreign key; the reset is one transaction, so try again (13 Dec). */
export async function resetDemo(db: Db, opts: { state?: ResetState } = {}): Promise<{ shipments: number; state: ResetState }> {
  for (let i = 1; ; i++) {
    try { return await resetOnce(db, opts); } catch (e) { if (i >= 3) throw e; await new Promise((r) => setTimeout(r, 400 * i)); }
  }
}

async function resetOnce(db: Db, opts: { state?: ResetState }): Promise<{ shipments: number; state: ResetState }> {
  const state = opts.state ?? "canned";
  const m0 = await loadMasters(db);
  const org = m0.orgId;
  await db.transaction(async (tx) => {
    await tx.execute(sql`set local nq.allow_reset = 'on'`);
    // lock the live shipments first: a job or a heartbeat that writes a row pointing at one of them now waits for this reset
    // instead of slipping a child row in between the deletes below (FK error on `delete from shipments`, seen 13 Dec with calls on)
    await tx.execute(sql`select id from shipments where org_id = ${org} and is_history = false for update`);
    const live = sql`(select id from shipments where org_id = ${org} and is_history = false)`;
    const mine = sql`(shipment_id in ${live} or shipment_id is null)`;
    const acts = sql`(select id from actions where org_id = ${org} and (shipment_id in ${live} or shipment_id is null))`;
    // children without ON DELETE CASCADE first, in dependency order (guarded by tests/unit/mailroom/reset.test.ts)
    await tx.execute(sql`delete from call_events where call_id in (select id from calls where action_id in ${acts})`);
    await tx.execute(sql`delete from calls where action_id in ${acts}`);
    await tx.execute(sql`delete from approvals where action_id in ${acts}`);
    await tx.execute(sql`update exchange_packages set sent_action_id = null where sent_action_id in ${acts}`);
    await tx.execute(sql`delete from webhook_deliveries where event_seq in (select seq from audit_events where org_id = ${org} and ${mine})`);
    await tx.execute(sql`delete from audit_events where org_id = ${org} and ${mine}`);
    await tx.execute(sql`delete from exchange_packages where shipment_id in ${live}`);
    await tx.execute(sql`delete from generated_documents where shipment_id in ${live}`);
    await tx.execute(sql`update lc_master set source_document_id = null where org_id = ${org}`);
    await tx.execute(sql`update messages set raw_document_id = null where org_id = ${org}`);
    await tx.execute(sql`update documents set message_id = null, parent_document_id = null where org_id = ${org} and ${mine}`);
    await tx.execute(sql`delete from observations where org_id = ${org} and ${mine}`);
    await tx.execute(sql`delete from documents where org_id = ${org} and ${mine}`);
    await tx.execute(sql`delete from messages where org_id = ${org}`);
    await tx.execute(sql`delete from actions where id in ${acts}`);
    await tx.execute(sql`delete from shipments where org_id = ${org} and is_history = false`);
    await tx.execute(sql`delete from jobs`);
    await tx.execute(sql`update orgs set settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{demoClockOffsetMin}', ${String(heroClockOffsetMin())}::jsonb) where id = ${org}`);
  });
  resetClockMemo();
  const party = m0.party;
  const shipment = await seedLiveShipments(db, org, party);
  if (state === "canned") await seedCanned(db, { ...m0, shipment });
  else await seedLooseDocument(db, org);
  return { shipments: Object.keys(shipment).length, state };
}
