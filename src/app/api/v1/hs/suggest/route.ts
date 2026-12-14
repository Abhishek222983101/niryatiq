import { route } from "@/lib/platform/route";
import { getOrgSettings } from "@/lib/core/org";
import { suggestHs } from "@/lib/agents/customs";

/** POST /hs/suggest: our model through the sidecar, or the labelled rules fallback (SPEC §7.1). Suggestion only. */
export const POST = route<Record<string, unknown>, { description: string }>("hs.suggest", async ({ db, principal, body }) => {
  const settings = await getOrgSettings(db, principal.orgId);
  return { data: await suggestHs(body.description, { hsModelUrl: settings.hsModelUrl }) };
});
