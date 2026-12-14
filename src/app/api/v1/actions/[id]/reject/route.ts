import { route } from "@/lib/platform/route";
import { userIdFor } from "@/lib/core/org";
import { clientIdOf } from "@/lib/platform/auth";
import { rejectAction, toActionDto, getActionForOrg } from "@/lib/agents/dispatcher/actions";

export const POST = route<Record<string, unknown>, { reason?: string }>("actions.reject", async ({ db, req, principal, params, body }) => {
  const userId = await userIdFor(db, principal);
  const r = await rejectAction(db, { actionId: params.id, orgId: principal.orgId, channel: principal.kind === "secret" ? "api" : "app", userId, reason: body?.reason, evidence: { ip: clientIdOf(req) } });
  const { shipmentRef } = await getActionForOrg(db, principal.orgId, r.action.id);
  return { data: { action: toActionDto(r.action, shipmentRef) } };
});
