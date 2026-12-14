import { route } from "@/lib/platform/route";
import { getShipmentByRef } from "@/lib/db/repo/shipments";
import { listFindings } from "@/lib/db/repo/findings";

export const GET = route<{ status?: string }, undefined>("findings.list", async ({ db, principal, params, query }) => {
  const s = await getShipmentByRef(db, principal.orgId, params.ref);
  return { data: await listFindings(db, s.id, query.status) };
});
