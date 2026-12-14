import { route } from "@/lib/platform/route";
import { getShipmentByRef } from "@/lib/db/repo/shipments";
import { buildMatrix } from "@/lib/db/repo/matrix";

export const GET = route("matrix.get", async ({ db, principal, params }) => buildMatrix(db, (await getShipmentByRef(db, principal.orgId, params.ref)).id));
