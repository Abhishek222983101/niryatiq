/**
 * Photos and scanned pages → DocText (SPEC §5.1): fix EXIF rotation, estimate and remove skew, grayscale, cap the longest side at 2,000 px,
 * then OCR with Tesseract (English tessdata_fast bundled in data/tessdata, no network). Boxes are pixels of the NORMALISED image,
 * which is also what the vision model sees and what the evidence viewer shows (D-F31).
 */
import sharp from "sharp";
import path from "node:path";
import os from "node:os";
import { createWorker, type Worker } from "tesseract.js";
import { assignLines } from "./layout";
import { emptyText, type DocText, type Token } from "./types";

const MAX_SIDE = 2000;
let workerP: Promise<Worker> | null = null;
function worker(): Promise<Worker> {
  workerP ??= createWorker("eng", 1, { langPath: path.resolve(process.cwd(), "data/tessdata"), gzip: false, cachePath: path.join(os.tmpdir(), "niryatiq-tess") });
  return workerP;
}
export async function closeOcr(): Promise<void> { if (workerP) { const w = await workerP; workerP = null; await w.terminate(); } }

/** Projection-profile skew search: the angle whose horizontal row sums vary the most is the angle where text lines are level. */
export async function estimateSkew(gray: Buffer): Promise<number> {
  const small = sharp(gray).resize({ width: 700, withoutEnlargement: true }).extractChannel(0);
  const [{ data, info }, { data: blur }] = await Promise.all([
    small.clone().raw().toBuffer({ resolveWithObject: true }),
    small.clone().blur(9).raw().toBuffer({ resolveWithObject: true }),
  ]);
  const W = info.width, H = info.height;
  // text strokes = pixels clearly darker than their own neighbourhood, on bright paper (a dark desk, shadow or the paper edge does not count)
  const dark: Array<[number, number]> = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (blur[i] > 170 && data[i] < blur[i] - 28) dark.push([x - W / 2, y - H / 2]); }
  if (dark.length < 200) return 0;
  const score = (deg: number) => {
    const s = Math.sin((deg * Math.PI) / 180), c = Math.cos((deg * Math.PI) / 180);
    const rows = new Map<number, number>();
    for (const [x, y] of dark) { const r = Math.round(y * c - x * s); rows.set(r, (rows.get(r) ?? 0) + 1); }
    let sq = 0;
    for (const v of rows.values()) sq += v * v;
    return sq; // text lines level = few rows with many strokes = large sum of squares
  };
  let best = 0, bestS = -Infinity;
  for (let d = -10; d <= 10.001; d += 0.5) { const sc = score(d); if (sc > bestS) { bestS = sc; best = d; } }
  let fine = best, fineS = bestS;
  for (let d = best - 0.5; d <= best + 0.501; d += 0.1) { const sc = score(d); if (sc > fineS) { fineS = sc; fine = d; } }
  return Math.round(fine * 10) / 10;
}

export async function normaliseImage(bytes: Uint8Array | Buffer): Promise<{ png: Buffer; width: number; height: number; skewDeg: number }> {
  const base = await sharp(Buffer.from(bytes)).rotate().grayscale().resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true }).normalise().png().toBuffer();
  const skew = await estimateSkew(base);
  const fixed = Math.abs(skew) >= 0.5 ? await sharp(base).rotate(-skew, { background: "#ffffff" }).png().toBuffer() : base;
  const meta = await sharp(fixed).metadata();
  return { png: fixed, width: meta.width ?? 0, height: meta.height ?? 0, skewDeg: skew };
}

export async function ocrImage(png: Buffer, opts: { page?: number } = {}): Promise<{ tokens: Token[]; meanConf: number }> {
  const w = await worker();
  const res = await w.recognize(png, {}, { blocks: true });
  const tokens: Token[] = [];
  for (const b of res.data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const wd of l.words) {
    const text = wd.text.trim();
    if (!text || wd.confidence < 10) continue;
    tokens.push({ id: "", text, page: opts.page ?? 1, bbox: [wd.bbox.x0, wd.bbox.y0, wd.bbox.x1, wd.bbox.y1], source: "ocr", line: 0, conf: wd.confidence });
  }
  assignLines(tokens);
  const meanConf = tokens.length ? tokens.reduce((a, t) => a + (t.conf ?? 0), 0) / tokens.length : 0;
  return { tokens, meanConf };
}

export type ParsedImage = { text: DocText; png: Buffer };
export async function parseImage(bytes: Uint8Array | Buffer): Promise<ParsedImage> {
  const norm = await normaliseImage(bytes);
  const { tokens, meanConf } = await ocrImage(norm.png);
  const out = emptyText("image");
  tokens.forEach((t, i) => { t.id = `t${i + 1}`; });
  out.tokens = tokens;
  out.pageSizes = [{ n: 1, widthPx: norm.width, heightPx: norm.height }];
  out.quality = { textDensity: tokens.length, ocrMeanConf: Math.round(meanConf * 10) / 10 };
  out.derived = { skewDeg: norm.skewDeg };
  return { text: out, png: norm.png };
}
