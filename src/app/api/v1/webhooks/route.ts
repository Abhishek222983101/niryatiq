import { route } from "@/lib/platform/route";
import { createEndpoint, listEndpoints, toEndpointDto } from "@/lib/platform/webhooks";

/** Owner only. Addresses must be public https; events are names like `finding.created`, or `*`. */
export const GET = route("webhooks.list", async ({ db, principal }) => ({ data: await listEndpoints(db, principal.orgId) }));
export const POST = route<unknown, { url: string; events: string[] }>("webhooks.create", async ({ db, principal, body }) => ({ data: toEndpointDto(await createEndpoint(db, { orgId: principal.orgId, ...body })) }));
