import { route } from "@/lib/platform/route";
import { getDoc } from "@/lib/agents/mailroom/ops";
import { loadBlob } from "@/lib/agents/reader/read";

const INLINE = new Set(["application/pdf", "image/png", "image/jpeg"]);
/** The original bytes. Only types a browser can show safely are inline; everything is nosniff and sandboxed so an uploaded file can never run as a page. */
export const GET = route("documents.file", async ({ db, principal, params }) => {
  const d = await getDoc(db, principal.orgId, params.id);
  const bytes = await loadBlob(db, d.id);
  const inline = INLINE.has(d.mime);
  const name = d.fileName.replace(/[^\w.\- ]+/g, "_");
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": inline ? d.mime : "application/octet-stream", "Content-Length": String(bytes.length),
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${name}"; filename*=UTF-8''${encodeURIComponent(d.fileName)}`,
    "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": "no-store",
  } });
});
