/** What the parsers produce (SPEC §5.1). `DocText` is what the LLM reads and what evidence boxes are computed from. */
export type Bbox = [number, number, number, number];
export type Token = {
  /** 't12' — the id the LLM cites */
  id: string; text: string; page: number;
  /** PDF: points, origin top-left (D-F31). Image: pixels of the normalised image. Email: zeros. */
  bbox: Bbox; source: "text" | "ocr";
  /** reading-order line within the page (or the email line number) */
  line: number;
  /** OCR word confidence 0..100 */ conf?: number;
  /** email only: character range inside the numbered line */ charStart?: number; charEnd?: number;
};
export type Cell = { id: string; sheet: string; ref: string; value: string; merged?: string };
export type PageSize = { n: number; widthPt?: number; heightPt?: number; widthPx?: number; heightPx?: number };
export type DocFormat = "pdf" | "xlsx" | "image" | "email";

export type DocText = {
  format: DocFormat;
  pages: number;
  pageSizes: PageSize[];
  tokens: Token[];
  cells: Cell[];
  /** email: numbered, cleaned body lines */
  lines: string[];
  quality: { textDensity: number; ocrMeanConf?: number; scanPages?: number[] };
  /** deterministic by-products (carton math, totals row, header map, subject, sender, …) */
  derived: Record<string, unknown>;
};

export type EmailAttachment = { fileName: string; mime: string; bytes: Buffer; inline: boolean };
export type ParsedEmail = {
  text: DocText;
  subject: string | null; from: string; fromName: string | null; to: string[]; messageId: string | null; date: string | null;
  headers: Record<string, string>; attachments: EmailAttachment[];
};

export const emptyText = (format: DocFormat): DocText => ({ format, pages: 1, pageSizes: [], tokens: [], cells: [], lines: [], quality: { textDensity: 0 }, derived: {} });
export const tokenText = (tokens: Token[]): string => tokens.map((t) => t.text).join(" ");
export const unionBbox = (boxes: Bbox[]): Bbox => boxes.reduce<Bbox>((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity]);
