import { route } from "@/lib/platform/route";
import { getDoc } from "@/lib/agents/mailroom/ops";
import { loadBlob } from "@/lib/agents/reader/read";
import { renderPage } from "@/lib/agents/mailroom/render";
import { NqError } from "@/lib/core/errors";

export const maxDuration = 30;
/** `/pages/1.png`: the page as a picture at 2× (boxes from /text are in PDF points: divide the picture by 2). */
export const GET = route("documents.page", async ({ db, principal, params }) => {
  const m = /^(\d{1,3})\.png$/.exec(params.n);
  if (!m || Number(m[1]) < 1) throw new NqError("E_NOT_FOUND", "Pages are addressed as 1.png, 2.png …");
  const d = await getDoc(db, principal.orgId, params.id);
  const png = await renderPage({ sha256: d.sha256, fileName: d.fileName, mime: d.mime, bytes: await loadBlob(db, d.id), page: Number(m[1]) });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Content-Length": String(png.length), "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" } });
});
