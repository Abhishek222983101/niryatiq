import { route } from "@/lib/platform/route";
import { getShipmentByRef } from "@/lib/db/repo/shipments";
import { listDeadlines } from "@/lib/agents/dispatcher/deadlines";

/** Deadlines of one shipment, soonest first (SPEC §9.1). The cache is refreshed from the truth record on every read. */
export const GET = route("deadlines.get", async ({ db, principal, params }) => {
  const s = await getShipmentByRef(db, principal.orgId, params.ref);
  return { data: await listDeadlines(db, principal.orgId, { shipmentRef: s.ref }) };
});
