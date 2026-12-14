import { route } from "@/lib/platform/route";
import { getShipmentByRef } from "@/lib/db/repo/shipments";
import { getFactDtos } from "@/lib/db/repo/matrix";

export const GET = route("facts.list", async ({ db, principal, params }) => {
  const s = await getShipmentByRef(db, principal.orgId, params.ref);
  return { data: await getFactDtos(db, s.id) };
});
