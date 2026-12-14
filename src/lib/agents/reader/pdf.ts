/**
 * PDF → DocText (SPEC §5.1). Text-layer words with boxes in PDF points (origin top-left); a page with fewer than 20 words is a scan
 * and is rendered at scale 2 and read with OCR (boxes converted back to points so evidence stays in one unit).
 */
import { getDocumentProxy, renderPageAsImage } from "unpdf";
import { emptyText, type DocText, type Token } from "./types";
import { assignLines } from "./layout";
import { ocrImage } from "./scan";

const MIN_WORDS = 20;
type Item = { str: string; transform: number[]; width: number; height: number };

export async function parsePdf(bytes: Uint8Array | Buffer, opts: { ocr?: boolean } = {}): Promise<DocText> {
  const data = new Uint8Array(bytes);
  const pdf = await getDocumentProxy(data.slice());
  const out = emptyText("pdf");
  out.pages = pdf.numPages;
  let id = 0, words = 0;
  const scanPages: number[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const [x0, y0, x1, y1] = page.view;
    const W = x1 - x0, H = y1 - y0;
    out.pageSizes.push({ n, widthPt: W, heightPt: H });
    const content = await page.getTextContent();
    const pageTokens: Token[] = [];
    for (const raw of content.items as Item[]) {
      if (!raw.str || !raw.str.trim()) continue;
      const [, , , d, e, f] = raw.transform;
      const h = raw.height || Math.abs(d) || 8;
      const len = raw.str.length;
      for (const m of raw.str.matchAll(/\S+/g)) {
        const a = e + (raw.width * m.index!) / len, b = e + (raw.width * (m.index! + m[0].length)) / len;
        pageTokens.push({ id: "", text: m[0], page: n, bbox: [a - x0, H - (f - y0) - 0.8 * h, b - x0, H - (f - y0) + 0.2 * h], source: "text", line: 0 });
      }
    }
    if (pageTokens.length < MIN_WORDS && opts.ocr !== false) {
      scanPages.push(n);
      const png = Buffer.from((await renderPageAsImage(data.slice(), n, { canvasImport: () => import("@napi-rs/canvas"), scale: 2 })) as unknown as ArrayBuffer);
      const ocr = await ocrImage(png, { page: n });
      // rendered at scale 2: pixels → points
      pageTokens.splice(0, pageTokens.length, ...ocr.tokens.map((t) => ({ ...t, bbox: t.bbox.map((v) => v / 2) as Token["bbox"] })));
      out.quality.ocrMeanConf = ocr.meanConf;
    }
    for (const t of assignLines(pageTokens)) { t.id = `t${++id}`; out.tokens.push(t); }
    words += pageTokens.length;
  }
  out.quality.textDensity = Math.round(words / pdf.numPages);
  if (scanPages.length) out.quality.scanPages = scanPages;
  return out;
}
