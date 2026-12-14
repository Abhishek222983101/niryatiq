import { route } from "@/lib/platform/route";
import { getShipmentDto } from "@/lib/db/repo/shipments";

export const GET = route("shipments.get", async ({ db, principal, params }) => getShipmentDto(db, principal.orgId, params.ref));
