import { route } from "@/lib/platform/route";
import { listDocuments, toDocumentDto, refOf } from "@/lib/db/repo/documents";
import { ingestUploads, MAX_FILE_BYTES } from "@/lib/agents/mailroom/intake";
import { getShipmentByRef } from "@/lib/db/repo/shipments";
import { kickJobs } from "@/lib/pipeline/kick";
import { NqError } from "@/lib/core/errors";
import { user } from "@/lib/core/events";

export const maxDuration = 60;
type Q = { unfiled?: "0" | "1"; shipment?: string; status?: string; limit?: number; cursor?: string };
const offsetOf = (c?: string): number => { const n = Number(c); return Number.isInteger(n) && n >= 0 ? n : 0; };

export const GET = route<Q, undefined>("documents.list", async ({ db, principal, query }) => {
  const limit = query.limit ?? 50, offset = offsetOf(query.cursor);
  const { rows, hasMore } = await listDocuments(db, { orgId: principal.orgId, unfiled: query.unfiled === "1", shipmentRef: query.shipment, status: query.status, limit, offset });
  return { data: rows, next_cursor: hasMore ? String(offset + limit) : null };
});

/** multipart/form-data: `file` (one or more) and optional `shipment` (a ref such as SHP-118) */
export const POST = route("documents.upload", async ({ req, db, principal }) => {
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("multipart/form-data")) throw new NqError("E_VALIDATION", "Send the files as multipart/form-data, field name \"file\".");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_FILE_BYTES * 3) throw new NqError("E_FILE_TOO_LARGE");
  const form = await req.formData().catch(() => { throw new NqError("E_VALIDATION", "Could not read the upload."); });
  const files = form.getAll("file").filter((f): f is File => typeof f !== "string");
  for (const f of files) if (f.size > MAX_FILE_BYTES) throw new NqError("E_FILE_TOO_LARGE", `${f.name || "A file"} is larger than 10 MB.`);
  const ref = form.get("shipment");
  const ship = typeof ref === "string" && ref ? await getShipmentByRef(db, principal.orgId, ref) : null;
  const done = await ingestUploads(db, {
    orgId: principal.orgId, shipmentId: ship?.id ?? null, actor: user(principal.keyId ?? "demo"),
    files: await Promise.all(files.map(async (f) => ({ fileName: f.name || "file", mime: f.type || "", bytes: Buffer.from(await f.arrayBuffer()) }))),
  });
  kickJobs();
  return { data: await Promise.all(done.map(async (d) => toDocumentDto(d.doc, await refOf(db, d.doc.shipmentId)))) };
});
