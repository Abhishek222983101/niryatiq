import { route } from "@/lib/platform/route";
import { setDocType } from "@/lib/agents/mailroom/ops";
import { toDocumentDto, refOf } from "@/lib/db/repo/documents";
import { kickJobs } from "@/lib/pipeline/kick";
import { user } from "@/lib/core/events";
import type { DocType } from "@/lib/core/types";

export const POST = route<unknown, { docType: DocType }>("documents.setType", async ({ db, principal, params, body }) => {
  const d = await setDocType(db, { orgId: principal.orgId, documentId: params.id, docType: body.docType, actor: user(principal.keyId ?? "demo") });
  kickJobs();
  return { data: toDocumentDto(d, await refOf(db, d.shipmentId)) };
});
