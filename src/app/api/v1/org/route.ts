import { route } from "@/lib/platform/route";
import { getMasters } from "@/lib/db/repo/masters";

export const GET = route("org.get", async ({ db, principal }) => ({ data: (await getMasters(db, principal.orgId, "org"))[0] }));
