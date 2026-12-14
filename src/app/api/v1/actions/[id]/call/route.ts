import { route } from "@/lib/platform/route";
import { callCaptions } from "@/lib/channels/voice";

/** What the phone mirror shows: the latest call for this action and its captions after `?after=<seq>`. */
export const GET = route<{ after?: number }>("actions.call", async ({ db, principal, params, query }) => ({ data: await callCaptions(db, principal.orgId, params.id, query.after ?? 0) }));
