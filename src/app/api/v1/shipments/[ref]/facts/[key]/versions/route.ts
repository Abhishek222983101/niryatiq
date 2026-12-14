import { route } from "@/lib/platform/route";
import { getShipmentByRef } from "@/lib/db/repo/shipments";
import { factVersionList } from "@/lib/core/facts";

/** Newest first: every value the fact has had, who set it and when (the history is append-only). */
export const GET = route("facts.versions", async ({ db, principal, params }) => {
  const s = await getShipmentByRef(db, principal.orgId, params.ref);
  const rows = await factVersionList(db, s.id, params.key);
  return { data: rows.map((v) => ({ version: v.version, value: v.value ?? null, status: v.status as "proposed" | "verified" | "locked", changedBy: v.changedBy, approvalId: v.approvalId, at: v.at.toISOString() })) };
});
