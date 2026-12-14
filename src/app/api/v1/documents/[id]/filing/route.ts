import { route } from "@/lib/platform/route";
import { fileTo, type FilingChoice } from "@/lib/agents/mailroom/ops";
import { toDocumentDto } from "@/lib/db/repo/documents";
import { kickJobs } from "@/lib/pipeline/kick";
import { user } from "@/lib/core/events";

export const POST = route<unknown, FilingChoice>("documents.file_to", async ({ db, principal, params, body }) => {
  const { doc, shipmentRef } = await fileTo(db, { orgId: principal.orgId, documentId: params.id, choice: body, actor: user(principal.keyId ?? "demo") });
  kickJobs();
  return { data: toDocumentDto(doc, shipmentRef) };
});
