import { route } from "@/lib/platform/route";
import { sql } from "drizzle-orm";
import { presence } from "@/lib/db/schema";
import { getShipmentByRef } from "@/lib/db/repo/shipments";
import { userIdFor } from "@/lib/core/org";
import { now } from "@/lib/core/clock";
import { kickJobs } from "@/lib/pipeline/kick";

/** Heartbeat from an open workspace; the escalation ladder reads it to stop nagging a person who is already looking (SPEC §9.2). */
export const POST = route("presence.beat", async ({ db, principal, params }) => {
  const s = await getShipmentByRef(db, principal.orgId, params.ref);
  const userId = await userIdFor(db, principal);
  if (userId) await db.insert(presence).values({ userId, shipmentId: s.id, seenAt: now() }).onConflictDoUpdate({ target: [presence.userId, presence.shipmentId], set: { seenAt: sql`excluded.seen_at` } });
  kickJobs(); // the job clock while a workspace is open: future-dated jobs (ladder steps, webhook retries) run within one beat of being due
  return undefined;
});
