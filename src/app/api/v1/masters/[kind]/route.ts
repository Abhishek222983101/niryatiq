import { route } from "@/lib/platform/route";
import { getMasters } from "@/lib/db/repo/masters";

export const GET = route("masters.get", async ({ db, principal, params }) => ({ data: await getMasters(db, principal.orgId, params.kind) }));
