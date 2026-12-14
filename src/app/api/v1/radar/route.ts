import { route } from "@/lib/platform/route";
import { listDeadlines } from "@/lib/agents/dispatcher/deadlines";

/** The deadline radar: every live shipment's deadlines, soonest first. History shipments and closed ones are left out. */
export const GET = route("radar.get", async ({ db, principal }) => ({ data: await listDeadlines(db, principal.orgId) }));
