import { route } from "@/lib/platform/route";
import { recentDeliveries } from "@/lib/platform/webhooks";

/** The visible delivery log (the `/embed` page polls it). Registers the demo receiver on first use. */
export const GET = route<{ limit?: number }>("webhooks.deliveries", async ({ db, principal, query }) => ({ data: await recentDeliveries(db, { orgId: principal.orgId, limit: query.limit }) }));
