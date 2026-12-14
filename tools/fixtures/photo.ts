/** "Phone photo of a printed bill": render the page, put it on a desk, rotate 4°, blur a little, darken the edges, JPEG q70. Deterministic. */
import sharp from "sharp";
import { renderPageAsImage } from "unpdf";

export async function phonePhoto(pdf: Buffer): Promise<Buffer> {
  const page = Buffer.from((await renderPageAsImage(new Uint8Array(pdf), 1, { canvasImport: () => import("@napi-rs/canvas"), scale: 2 })) as unknown as ArrayBuffer);
  const pm = await sharp(page).metadata();
  // a printed half-page bill, not a whole A4 sheet: keep the top half so the text is large in the frame
  const top = await sharp(page).extract({ left: 0, top: 0, width: pm.width ?? 1190, height: Math.round((pm.height ?? 1684) * 0.5) }).png().toBuffer();
  const base = await sharp(top).flatten({ background: "#fbfaf6" }).resize({ width: 1500 }).extend({ top: 90, bottom: 90, left: 90, right: 90, background: "#fbfaf6" }).png().toBuffer();
  const rotated = await sharp(base).rotate(4, { background: "#8a7f70" }).png().toBuffer();
  const meta = await sharp(rotated).metadata();
  const w = meta.width ?? 1500, h = meta.height ?? 2000;
  const vignette = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><radialGradient id="g" cx="50%" cy="48%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.38"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  return sharp(rotated).composite([{ input: vignette }]).blur(0.6).modulate({ brightness: 1.03, saturation: 0.92 }).linear(1.08, -6).jpeg({ quality: 70, mozjpeg: false, chromaSubsampling: "4:2:0" }).toBuffer();
}
