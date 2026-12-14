/** Page pictures for the evidence viewer: PDF pages rendered at scale 2 (bbox ÷ 2 = PDF points), photos as the levelled PNG the OCR read. */
import { renderPageAsImage } from "unpdf";
import { normaliseImage } from "@/lib/agents/reader/scan";
import { detectKind } from "@/lib/agents/reader/parse";
import { NqError } from "@/lib/core/errors";

const cache = new Map<string, Buffer>();
const CAP = 24;
const remember = (k: string, v: Buffer): Buffer => { cache.set(k, v); if (cache.size > CAP) cache.delete(cache.keys().next().value as string); return v; };

export async function renderPage(o: { sha256: string; fileName: string; mime: string; bytes: Buffer; page: number }): Promise<Buffer> {
  const key = `${o.sha256}:${o.page}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const kind = detectKind(o.bytes, o.fileName, o.mime);
  if (kind === "pdf") {
    try { return remember(key, Buffer.from((await renderPageAsImage(new Uint8Array(o.bytes), o.page, { canvasImport: () => import("@napi-rs/canvas"), scale: 2 })) as unknown as ArrayBuffer)); }
    catch { throw new NqError("E_NOT_FOUND", "That page does not exist."); }
  }
  if (kind === "image") { if (o.page !== 1) throw new NqError("E_NOT_FOUND", "That page does not exist."); return remember(key, (await normaliseImage(o.bytes)).png); }
  throw new NqError("E_NOT_FOUND", "This kind of file has no page pictures.");
}
