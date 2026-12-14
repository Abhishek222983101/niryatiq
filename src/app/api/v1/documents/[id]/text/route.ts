import { route } from "@/lib/platform/route";
import { getDoc } from "@/lib/agents/mailroom/ops";
import { ensureParsed } from "@/lib/agents/reader/read";

export const maxDuration = 30;
/** What the evidence viewer needs to place a box (PDF/photo) or a cell window (Excel) or a character range (e-mail), D-F31. */
export const GET = route("documents.text", async ({ db, principal, params }) => {
  const d = await getDoc(db, principal.orgId, params.id);
  const { text } = await ensureParsed(db, d.id);
  const cells: Record<string, Record<string, { v: string; merged?: string }>> = {};
  for (const c of text.cells) (cells[c.sheet] ??= {})[c.ref] = { v: c.value, ...(c.merged ? { merged: c.merged } : {}) };
  return { data: {
    format: text.format,
    pages: text.pageSizes.length ? text.pageSizes : Array.from({ length: text.pages }, (_, i) => ({ n: i + 1 })),
    ...(text.format === "xlsx" ? { cells } : { tokens: text.tokens.map((t) => ({ id: t.id, text: t.text, page: t.page, bbox: t.bbox, source: t.source })) }),
    ...(text.format === "email" ? { lines: text.lines } : {}),
  } };
});
