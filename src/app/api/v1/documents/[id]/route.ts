import { route } from "@/lib/platform/route";
import { getDocumentWithObservations } from "@/lib/db/repo/documents";

export const GET = route("documents.get", async ({ db, principal, params }) => ({ data: await getDocumentWithObservations(db, principal.orgId, params.id) }));
