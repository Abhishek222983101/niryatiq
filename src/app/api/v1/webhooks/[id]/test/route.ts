import { route } from "@/lib/platform/route";
import { sendTest } from "@/lib/platform/webhooks";

/** Queues one signed `webhook.test` event for this endpoint only. 202: the delivery is made by the job runner. */
export const POST = route("webhooks.test", async ({ db, principal, params }) => ({ data: await sendTest(db, { orgId: principal.orgId, endpointId: params.id }) }));
