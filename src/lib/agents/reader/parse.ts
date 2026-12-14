/** One entry point: bytes → DocText, format decided by content (magic bytes), not by file name alone. */
import ExcelJS from "exceljs";
import { parseEmail } from "./email";
import { parsePdf } from "./pdf";
import { parseImage } from "./scan";
import { parseXlsx } from "./xlsx";
import { NqError } from "@/lib/core/errors";
import { emptyText, type DocText } from "./types";

export type DetectedKind = "pdf" | "xlsx" | "image" | "email" | "csv" | "unknown";

export function detectKind(bytes: Uint8Array | Buffer, fileName = "", mime = ""): DetectedKind {
  const b = Buffer.from(bytes.subarray(0, 16));
  if (b.subarray(0, 4).toString("latin1") === "%PDF") return "pdf";
  if (b[0] === 0xff && b[1] === 0xd8) return "image";
  if (b.subarray(1, 4).toString("latin1") === "PNG") return "image";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && Buffer.from(bytes.subarray(8, 12)).toString("latin1") === "WEBP") return "image";
  if (b[0] === 0x50 && b[1] === 0x4b) return /\.xlsx?$/i.test(fileName) || /sheet|excel/i.test(mime) || /\.xlsx$/i.test(fileName) ? "xlsx" : "xlsx";
  if (/\.eml$/i.test(fileName) || /rfc822/i.test(mime) || /^(from|received|return-path|mime-version|message-id|date|to|subject):/i.test(Buffer.from(bytes.subarray(0, 400)).toString("utf8"))) return "email";
  if (/\.csv$/i.test(fileName) || /csv/i.test(mime)) return "csv";
  return "unknown";
}

export const ALLOWED_KINDS: DetectedKind[] = ["pdf", "xlsx", "image", "email", "csv"];

async function parseCsv(bytes: Buffer): Promise<DocText> {
  const wb = new ExcelJS.Workbook();
  const { Readable } = await import("node:stream");
  await wb.csv.read(Readable.from(bytes));
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  return parseXlsx(buf);
}

export type ParseResult = { kind: DetectedKind; text: DocText; /** normalised image (photos and scans) for the vision pass */ png?: Buffer; email?: Awaited<ReturnType<typeof parseEmail>> };

export async function parseBytes(bytes: Uint8Array | Buffer, fileName = "", mime = ""): Promise<ParseResult> {
  const kind = detectKind(bytes, fileName, mime);
  switch (kind) {
    case "pdf": return { kind, text: await parsePdf(bytes) };
    case "xlsx": return { kind, text: await parseXlsx(bytes) };
    case "csv": return { kind, text: await parseCsv(Buffer.from(bytes)) };
    case "image": { const r = await parseImage(bytes); return { kind, text: r.text, png: r.png }; }
    case "email": { const e = await parseEmail(bytes); return { kind, text: e.text, email: e }; }
    default: return { kind: "unknown", text: emptyText("email") };
  }
}

/** Used by upload routes: refuse anything we cannot read, with the plain message from SPEC §13. */
export function assertReadable(bytes: Uint8Array | Buffer, fileName: string, mime: string): DetectedKind {
  const kind = detectKind(bytes, fileName, mime);
  if (!ALLOWED_KINDS.includes(kind)) throw new NqError("E_UNSUPPORTED_TYPE");
  return kind;
}
