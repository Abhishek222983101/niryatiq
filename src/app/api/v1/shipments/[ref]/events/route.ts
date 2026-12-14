import { route } from "@/lib/platform/route";
import { getShipmentByRef } from "@/lib/db/repo/shipments";
import { lastSeq, listEvents } from "@/lib/core/events";

/** Live updates: the UI keeps `last_seq` and polls `?after=<last_seq>` every 1.5 s. */
export const GET = route<{ after?: number; limit?: number }, undefined>("events.list", async ({ db, principal, params, query }) => {
  const s = await getShipmentByRef(db, principal.orgId, params.ref);
  const data = await listEvents(db, { orgId: principal.orgId, shipmentId: s.id, after: query.after ?? 0, limit: query.limit });
  // a page with rows: the last one is the cursor for the next poll; an empty page: the newest seq, never older than `after` (I-8)
  return { data, last_seq: data.length ? data[data.length - 1].seq : Math.max(query.after ?? 0, await lastSeq(db, principal.orgId, s.id)) };
});
