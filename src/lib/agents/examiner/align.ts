/**
 * Line alignment (SPEC §6.1): which line on the PO is the same product as which line on the invoice, packing list, LC …
 * similarity = 0.45·[same style no.] + 0.30·tokenSetRatio(description) + 0.15·[same HS6] + 0.10·[qty within 5 %]
 * Greedy by descending similarity, threshold 0.55; a line that matches nothing starts its own group.
 */
import { refKey, tokenSetRatio } from "@/lib/canon/normalise";
import { relDiff, tryDec } from "@/lib/core/decimal";
import type { DocType } from "@/lib/core/types";
import type { Doc, LineGroup, Obs } from "./types";

/**
 * Similarity is judged over the features BOTH lines carry (a CHK or GST-invoice line has no style no.; a shipping-instruction line has only a description and HS),
 * so a line is not punished for what its document never prints. Two different style numbers are two different products.
 * Weights are SPEC 6.1's (style 0.45, description 0.30, HS6 0.15, qty within 5 % 0.10); `THRESHOLD` applies to the weighted share of those that could be compared.
 * A pair is only comparable when the description or the style is present on both (hs + qty alone prove nothing).
 */
export const THRESHOLD = 0.8;
export type AlignLine = { documentId: string; lineNo: number; style: string | null; description: string | null; hs6: string | null; qty: string | null };
const EPS = 1e-9;

export function similarity(a: AlignLine, b: AlignLine): number {
  const bothStyle = !!(a.style && b.style), bothDesc = !!(a.description && b.description);
  if (!bothStyle && !bothDesc) return 0;
  if (bothStyle) return refKey(a.style!) === refKey(b.style!) ? 1 : 0;
  let w = 0, got = 0;
  w += 0.3; got += 0.3 * tokenSetRatio(a.description!, b.description!);
  if (a.hs6 && b.hs6) { w += 0.15; if (a.hs6 === b.hs6) got += 0.15; }
  const qa = tryDec(a.qty), qb = tryDec(b.qty);
  if (qa && qb) { w += 0.1; if (relDiff(qa, qb) <= 0.05) got += 0.1; }
  return got / w;
}

/** The reference document sets the order of new groups: PO, else LC, else CI, else the first document that has lines. */
export function referenceDoc(docs: Doc[], withLines: Set<string>): Doc | undefined {
  for (const t of ["PO", "LC", "CI"] as DocType[]) { const d = docs.find((x) => x.docType === t && withLines.has(x.id)); if (d) return d; }
  return docs.find((x) => withLines.has(x.id));
}

export function linesOf(obs: Obs[]): AlignLine[] {
  const by = new Map<string, AlignLine>();
  for (const o of obs) {
    const m = /^lines\[(\d+)\]\.([a-z_]+)$/.exec(o.factKey);
    if (!m) continue;
    const key = `${o.documentId}#${m[1]}`;
    const l = by.get(key) ?? { documentId: o.documentId, lineNo: Number(m[1]), style: null, description: null, hs6: null, qty: null };
    const v = o.value === null || o.value === undefined ? null : String(o.value);
    if (m[2] === "style_no") l.style = v; else if (m[2] === "description") l.description = v; else if (m[2] === "hs_code") l.hs6 = v ? v.replace(/\D/g, "").slice(0, 6) || null : null; else if (m[2] === "qty") l.qty = v;
    by.set(key, l);
  }
  return [...by.values()].sort((a, b) => a.lineNo - b.lineNo);
}

/**
 * Group the lines of every document. Groups are STICKY: pass the previous run's groups and only lines that are not in any of them get aligned,
 * so a late PO can never renumber lines that already carry verified facts.
 */
export function alignLines(docs: Doc[], obs: Obs[], previous: LineGroup[] = []): LineGroup[] {
  const lines = linesOf(obs);
  const exists = new Map(lines.map((l) => [`${l.documentId}#${l.lineNo}`, l]));
  const groups: Array<{ idx: number; members: AlignLine[] }> = previous.map((g) => ({ idx: g.idx, members: g.members.map((m) => exists.get(`${m.documentId}#${m.lineNo}`)).filter((x): x is AlignLine => !!x) })).filter((g) => g.members.length);
  const placed = new Set(groups.flatMap((g) => g.members));
  const fresh = lines.filter((l) => !placed.has(l));
  if (!fresh.length) return groups.map((g) => ({ idx: g.idx, members: g.members.map((m) => ({ documentId: m.documentId, lineNo: m.lineNo })) }));
  let next = groups.reduce((m, g) => Math.max(m, g.idx + 1), 0);
  if (!groups.length) {
    const ref = referenceDoc(docs, new Set(fresh.map((l) => l.documentId)));
    if (!ref) return [];
    for (const l of fresh.filter((x) => x.documentId === ref.id)) { groups.push({ idx: next++, members: [l] }); placed.add(l); }
  }
  const pairs: Array<{ l: AlignLine; g: number; s: number }> = [];
  for (const l of fresh) if (!placed.has(l)) groups.forEach((g, gi) => { const s = Math.max(...g.members.filter((m) => m.documentId !== l.documentId).map((m) => similarity(l, m)), 0); if (s >= THRESHOLD - EPS) pairs.push({ l, g: gi, s }); });
  pairs.sort((a, b) => b.s - a.s || a.g - b.g || a.l.lineNo - b.l.lineNo);
  for (const p of pairs) {
    if (placed.has(p.l) || groups[p.g].members.some((m) => m.documentId === p.l.documentId)) continue; // a group holds one line per document
    groups[p.g].members.push(p.l); placed.add(p.l);
  }
  for (const l of fresh) if (!placed.has(l)) { groups.push({ idx: next++, members: [l] }); placed.add(l); }
  return groups.map((g) => ({ idx: g.idx, members: g.members.map((m) => ({ documentId: m.documentId, lineNo: m.lineNo })) }));
}

/** `lines[<lineNo>].f` seen on document `d` → `lines[<group idx>].f` */
export function groupKeyMap(groups: LineGroup[]): (documentId: string, factKey: string) => string {
  const at = new Map<string, number>();
  for (const g of groups) for (const m of g.members) at.set(`${m.documentId}#${m.lineNo}`, g.idx);
  return (documentId, factKey) => {
    const m = /^lines\[(\d+)\]\.([a-z_]+)$/.exec(factKey);
    if (!m) return factKey;
    const g = at.get(`${documentId}#${m[1]}`);
    return g === undefined ? factKey : `lines[${g}].${m[2]}`;
  };
}
