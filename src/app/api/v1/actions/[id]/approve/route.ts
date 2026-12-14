import { route } from "@/lib/platform/route";
import { userIdFor } from "@/lib/core/org";
import { clientIdOf } from "@/lib/platform/auth";
import { approveAction, toActionDto, getActionForOrg } from "@/lib/agents/dispatcher/actions";

/** One approval = one action, once. Needs scope `actions:approve` (a browser panel key never has it). The executor runs right after the decision. */
export const POST = route<Record<string, unknown>, { channel: "app" | "api" }>("actions.approve", async ({ db, req, principal, params, body }) => {
  const userId = await userIdFor(db, principal);
  const r = await approveAction(db, { actionId: params.id, orgId: principal.orgId, channel: body.channel, userId, evidence: { ip: clientIdOf(req), userAgent: (req.headers.get("user-agent") ?? "").slice(0, 200) } });
  const { shipmentRef } = await getActionForOrg(db, principal.orgId, r.action.id);
  return { data: { action: toActionDto(r.action, shipmentRef), executed: r.executed } };
});
