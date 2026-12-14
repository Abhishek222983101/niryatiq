import { route } from "@/lib/platform/route";
import { stageEmail, MAX_FILE_BYTES } from "@/lib/agents/mailroom/intake";
import { toDocumentDto, refOf } from "@/lib/db/repo/documents";
import { kickJobs } from "@/lib/pipeline/kick";
import { NqError } from "@/lib/core/errors";
import { user } from "@/lib/core/events";

/** Body: one raw RFC 822 message (`Content-Type: message/rfc822`). Its attachments become their own documents a moment later. */
export const POST = route("documents.email", async ({ req, db, principal }) => {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_FILE_BYTES * 2) throw new NqError("E_FILE_TOO_LARGE");
  const raw = Buffer.from(await req.arrayBuffer());
  if (!raw.length) throw new NqError("E_VALIDATION", "The message is empty.");
  const staged = await stageEmail(db, { orgId: principal.orgId, raw, channel: "api", actor: user(principal.keyId ?? "api") }).catch((e: unknown) => { if (e instanceof NqError) throw e; throw new NqError("E_UNSUPPORTED_TYPE", "That is not an e-mail message."); });
  kickJobs();
  return { data: [toDocumentDto(staged.rawDoc, await refOf(db, staged.rawDoc.shipmentId))] };
});
