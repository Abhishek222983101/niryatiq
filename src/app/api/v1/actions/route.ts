import { route } from "@/lib/platform/route";
import { listActions } from "@/lib/agents/dispatcher/actions";

/** Pending approvals (and, with ?status=, any other state). Expired offers are swept to `expired` first. */
export const GET = route<{ status?: string; shipment?: string }>("actions.list", async ({ db, principal, query }) => ({
  data: await listActions(db, principal.orgId, { status: query.status, shipmentRef: query.shipment }),
}));
