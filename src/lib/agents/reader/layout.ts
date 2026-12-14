import type { Token } from "./types";

/**
 * Put tokens of ONE page into reading order and number the lines. Two tokens are on the same line when their vertical centres are
 * within 0.6 × the smaller height. Within a line, left to right. Mutates and returns the same array, sorted.
 */
export function assignLines(tokens: Token[]): Token[] {
  const cy = (t: Token) => (t.bbox[1] + t.bbox[3]) / 2, h = (t: Token) => Math.max(1, t.bbox[3] - t.bbox[1]);
  const sorted = [...tokens].sort((a, b) => cy(a) - cy(b) || a.bbox[0] - b.bbox[0]);
  const lines: Token[][] = [];
  for (const t of sorted) {
    const last = lines[lines.length - 1];
    if (last) {
      const ref = last[0];
      if (Math.abs(cy(t) - cy(ref)) <= 0.6 * Math.min(h(t), h(ref))) { last.push(t); continue; }
    }
    lines.push([t]);
  }
  const ordered: Token[] = [];
  lines.forEach((l, i) => { l.sort((a, b) => a.bbox[0] - b.bbox[0]); for (const t of l) { t.line = i + 1; ordered.push(t); } });
  tokens.splice(0, tokens.length, ...ordered);
  return tokens;
}

/** "[t1] Invoice [t2] No.: [t3] EXP/118" per line, one text line per physical line (what the model reads). */
export function tokenStream(tokens: Token[]): string {
  const rows: string[] = [];
  let cur = -1, buf: string[] = [];
  let page = 0;
  for (const t of tokens) {
    if (t.page !== page) { if (buf.length) rows.push(buf.join(" ")); buf = []; cur = -1; page = t.page; rows.push(`--- page ${page} ---`); }
    if (t.line !== cur) { if (buf.length) rows.push(buf.join(" ")); buf = []; cur = t.line; }
    buf.push(`[${t.id}] ${t.text}`);
  }
  if (buf.length) rows.push(buf.join(" "));
  return rows.join("\n");
}
