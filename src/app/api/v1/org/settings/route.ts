import { eq } from "drizzle-orm";
import { route } from "@/lib/platform/route";
import { orgs } from "@/lib/db/schema";
import { getOrgSettings, applyDemoClock } from "@/lib/core/org";
import { OrgSettings } from "@/lib/core/types";
import { NqError } from "@/lib/core/errors";
import { appendEvent, user } from "@/lib/core/events";
import { userIdFor } from "@/lib/core/org";

/** The sidecar URL is fetched by our server, so only https URLs or localhost are accepted (SSRF guard, THREAT-MODEL TH-13). */
function checkSidecarUrl(url: string | null | undefined): void {
  if (!url) return;
  const u = new URL(url);
  const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
  if (!(u.protocol === "https:" || (local && u.protocol === "http:"))) throw new NqError("E_VALIDATION", "The model URL must be https (or http on localhost).");
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(u.hostname)) throw new NqError("E_VALIDATION", "Private network addresses are not allowed.");
}

export const GET = route("org.settings.get", async ({ db, principal }) => ({ data: await getOrgSettings(db, principal.orgId) }));

export const PATCH = route<Record<string, never>, Partial<OrgSettings>>("org.settings.patch", async ({ db, principal, body }) => {
  checkSidecarUrl(body.hsModelUrl);
  const next = OrgSettings.parse({ ...(await getOrgSettings(db, principal.orgId)), ...body });
  await db.update(orgs).set({ settings: next }).where(eq(orgs.id, principal.orgId));
  await appendEvent(db, { orgId: principal.orgId, type: "org.settings_changed", actor: user((await userIdFor(db, principal)) ?? "owner"), data: { changed: Object.keys(body) } });
  await applyDemoClock(db, principal.orgId, true);
  return { data: next };
});
