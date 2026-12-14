import { route } from "@/lib/platform/route";
import { decideFinding, type Decision } from "@/lib/agents/examiner/decision";

export const maxDuration = 30;
/** Accept the proposal, override with a reason, or dismiss. Needs the `findings:write` scope (a viewer key is refused). Re-checks the shipment before answering. */
export const POST = route<unknown, { decision: Decision; value?: unknown; reason?: string }>("findings.decide", async ({ db, principal, params, body }) => ({
  data: await decideFinding(db, { orgId: principal.orgId, findingId: params.id, actorId: principal.keyId ?? "demo", decision: body.decision, value: body.value, reason: body.reason }),
}));
