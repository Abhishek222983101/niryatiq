import { route } from "@/lib/platform/route";
import { ingestUploads } from "@/lib/agents/mailroom/intake";
import { fixtureFiles } from "@/lib/channels/demo-mail";
import { toDocumentDto, refOf } from "@/lib/db/repo/documents";
import { kickJobs } from "@/lib/pipeline/kick";
import { user } from "@/lib/core/events";

export const maxDuration = 60;
/** "Use the demo documents": the fixture files of one demo shipment go through the real pipeline, exactly as if they had been uploaded. */
export const POST = route<unknown, { shipment: string }>("demo.load", async ({ db, principal, body }) => {
  const done = await ingestUploads(db, { orgId: principal.orgId, files: await fixtureFiles(body.shipment), actor: user(principal.keyId ?? "demo") });
  kickJobs();
  return { data: await Promise.all(done.map(async (d) => toDocumentDto(d.doc, await refOf(db, d.doc.shipmentId)))) };
});
