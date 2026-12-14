import { route } from "@/lib/platform/route";
import { simulateAnswer } from "@/lib/channels/voice";
import { getActionForOrg, toActionDto } from "@/lib/agents/dispatcher/actions";

/** Dry-run only: a stand-in for the owner's answer ("1", "2" or words), through the same decision path as a real <Gather>. Owner + passcode. */
export const POST = route<Record<string, unknown>, { answer: string }>("calls.simulate", async ({ db, principal, params, body }) => {
  await simulateAnswer(db, { actionId: params.actionId, orgId: principal.orgId, answer: body.answer });
  const { action, shipmentRef } = await getActionForOrg(db, principal.orgId, params.actionId);
  return { data: { action: toActionDto(action, shipmentRef) } };
});
