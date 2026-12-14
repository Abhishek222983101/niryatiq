import { route } from "@/lib/platform/route";
import { ringNow } from "@/lib/agents/dispatcher/evaluate";

/** "Call me about this": the owner asks for the ladder's call now. Same guards as the ladder (CALL_TO only, calls on, caps, dry run). Owner + passcode. */
export const POST = route<Record<string, unknown>>("calls.ring", async ({ db, principal, params }) => {
  return { data: await ringNow(db, { orgId: principal.orgId, actionId: params.actionId as string, userId: principal.keyId ?? principal.role }) };
});
