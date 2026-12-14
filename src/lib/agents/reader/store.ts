/** Parsed text lives in `doc_texts` so a document is parsed once (classification and reading share it). */
import { eq } from "drizzle-orm";
import type { DbOrTx } from "@/lib/db/client";
import { docTexts } from "@/lib/db/schema";
import type { Cell, DocFormat, DocText, PageSize, Token } from "./types";

type Quality = DocText["quality"] & { pages: number; pageSizes: PageSize[]; derived: Record<string, unknown> };

export async function storeDocText(db: DbOrTx, documentId: string, t: DocText): Promise<void> {
  const quality: Quality = { ...t.quality, pages: t.pages, pageSizes: t.pageSizes, derived: t.derived };
  const row = { documentId, format: t.format, tokens: t.tokens, cells: t.cells, lines: t.lines, quality };
  await db.insert(docTexts).values(row).onConflictDoUpdate({ target: docTexts.documentId, set: { format: row.format, tokens: row.tokens, cells: row.cells, lines: row.lines, quality: row.quality } });
}

export async function loadDocText(db: DbOrTx, documentId: string): Promise<DocText | null> {
  const [r] = await db.select().from(docTexts).where(eq(docTexts.documentId, documentId)).limit(1);
  if (!r) return null;
  const q = (r.quality ?? {}) as unknown as Quality;
  return {
    format: r.format as DocFormat, pages: q.pages ?? 1, pageSizes: q.pageSizes ?? [], tokens: (r.tokens ?? []) as Token[], cells: (r.cells ?? []) as Cell[], lines: r.lines ?? [],
    quality: { textDensity: q.textDensity ?? 0, ...(q.ocrMeanConf !== undefined ? { ocrMeanConf: q.ocrMeanConf } : {}), ...(q.scanPages ? { scanPages: q.scanPages } : {}) }, derived: q.derived ?? {},
  };
}
