/**
 * Repository search (SPEC §10.2). Three candidate lists, fused by reciprocal rank (k = 60):
 *   keyword  FTS `websearch_to_tsquery('english', q)` ranked by ts_rank_cd
 *   fuzzy    pg_trgm `word_similarity` on shipment summaries (typos, partial names)
 *   semantic pgvector `<=>` when the sidecar embedded the question and the chunks have embeddings
 * Filters are exact SQL on the shipment (buyer, country, HS prefix, date range, rule id). Every value is a bound parameter.
 */
import { sql, type SQL } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { NqError } from "@/lib/core/errors";
import { embedTexts, type EmbedDeps } from "./embed";

export type SearchFilters = { buyer?: string; country?: string; hs?: string; from?: string; to?: string; rule?: string };
export type SearchHit = { kind: "shipment" | "document" | "finding"; shipmentRef: string; shipmentTitle: string; documentId: string | null; docType: string | null; snippet: string; score: number; matchedBy: "keyword" | "fuzzy" | "semantic" };
export const RRF_K = 60;
const esc = (s: string): string => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const isoDate = /^\d{4}-\d{2}-\d{2}$/;

export function filterSql(orgId: string, f: SearchFilters): SQL {
  const w: SQL[] = [sql`s.org_id = ${orgId}`];
  if (f.buyer) w.push(sql`exists (select 1 from parties p where p.id = s.buyer_party_id and (p.name ilike ${"%" + esc(f.buyer.trim()) + "%"} or p.name_norm ilike ${"%" + esc(f.buyer.trim().toLowerCase()) + "%"}))`);
  if (f.country) w.push(sql`exists (select 1 from facts x where x.shipment_id = s.id and x.fact_key in ('buyer.country','ship.country_destination') and upper(x.value #>> '{}') = ${f.country.toUpperCase()})`);
  if (f.hs) w.push(sql`exists (select 1 from facts x where x.shipment_id = s.id and x.fact_key like 'lines[%].hs_code' and replace(x.value #>> '{}', '.', '') like ${esc(f.hs.replace(/\D/g, "")) + "%"})`);
  if (f.from) w.push(sql`s.export_date >= ${f.from}::date`);
  if (f.to) w.push(sql`s.export_date <= ${f.to}::date`);
  if (f.rule) w.push(sql`exists (select 1 from findings g where g.shipment_id = s.id and g.rule_id = ${f.rule.toUpperCase()})`);
  return sql.join(w, sql` and `);
}

type Cand = { id: string; kind: string; text: string; documentId: string | null; shipmentRef: string; shipmentTitle: string; docType: string | null };
const rowsOf = <T,>(r: unknown): T[] => ((r as { rows?: T[] }).rows ?? (r as T[]));
const cols = sql`c.id, c.kind, c.text, c.document_id as "documentId", s.ref as "shipmentRef", s.title as "shipmentTitle", (select d.doc_type from documents d where d.id = c.document_id) as "docType"`;
const vecLit = (v: number[]): string => `[${v.join(",")}]`;

export function snippetOf(text: string, q: string, max = 220): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const words = q.toLowerCase().split(/[^a-z0-9.]+/).filter((w) => w.length > 1);
  const at = Math.min(...words.map((w) => flat.toLowerCase().indexOf(w)).filter((i) => i >= 0), flat.length);
  const start = at === flat.length ? 0 : Math.max(0, at - 60);
  return (start > 0 ? "…" : "") + flat.slice(start, start + max) + (start + max < flat.length ? "…" : "");
}

export async function searchRepository(db: Db, o: { orgId: string; q?: string; filters?: SearchFilters; limit?: number }, deps: EmbedDeps = {}): Promise<SearchHit[]> {
  const f = o.filters ?? {};
  for (const d of [f.from, f.to]) if (d && !isoDate.test(d)) throw new NqError("E_VALIDATION", "Dates look like 2026-01-31.");
  const limit = Math.min(Math.max(o.limit ?? 10, 1), 50);
  const where = filterSql(o.orgId, f);
  const q = (o.q ?? "").trim();
  const kindOf = (k: string): SearchHit["kind"] => (k === "finding" ? "finding" : k === "doc_text" ? "document" : "shipment");

  if (!q) { // filters only: the matching shipments, newest first, shown by their summary line
    const r = rowsOf<Cand>(await db.execute(sql`select ${cols} from chunks c join shipments s on s.id = c.shipment_id where c.kind = 'shipment_summary' and ${where} order by s.export_date desc nulls last, s.ref limit ${limit}`));
    return r.map((c, i) => ({ kind: "shipment", shipmentRef: c.shipmentRef, shipmentTitle: c.shipmentTitle, documentId: null, docType: null, snippet: snippetOf(c.text, ""), score: 1 / (RRF_K + i + 1), matchedBy: "keyword" }));
  }

  const by: Array<{ via: SearchHit["matchedBy"]; rows: Cand[] }> = [];
  by.push({ via: "keyword", rows: rowsOf<Cand>(await db.execute(sql`select ${cols} from chunks c join shipments s on s.id = c.shipment_id where c.tsv @@ websearch_to_tsquery('english', ${q}) and ${where} order by ts_rank_cd(c.tsv, websearch_to_tsquery('english', ${q})) desc, c.id limit 30`)) });
  by.push({ via: "fuzzy", rows: rowsOf<Cand>(await db.execute(sql`select ${cols} from chunks c join shipments s on s.id = c.shipment_id where c.kind = 'shipment_summary' and word_similarity(${q}, c.text) > 0.35 and ${where} order by word_similarity(${q}, c.text) desc, c.id limit 30`)) });
  const emb = await embedTexts([q], deps);
  if (emb) by.push({ via: "semantic", rows: rowsOf<Cand>(await db.execute(sql`select ${cols} from chunks c join shipments s on s.id = c.shipment_id where c.embedding is not null and ${where} order by c.embedding <=> ${vecLit(emb[0])}::vector limit 30`)) });

  const fused = new Map<string, { c: Cand; score: number; via: SearchHit["matchedBy"]; best: number }>();
  for (const list of by) list.rows.forEach((c, i) => {
    const add = 1 / (RRF_K + i + 1), e = fused.get(c.id);
    if (!e) fused.set(c.id, { c, score: add, via: list.via, best: i });
    else { e.score += add; if (i < e.best) { e.best = i; e.via = list.via; } }
  });
  return [...fused.values()].sort((a, b) => b.score - a.score || a.c.id.localeCompare(b.c.id)).slice(0, limit).map(({ c, score, via }) => ({
    kind: kindOf(c.kind), shipmentRef: c.shipmentRef, shipmentTitle: c.shipmentTitle, documentId: c.documentId, docType: c.docType, snippet: snippetOf(c.text, q), score: Math.round(score * 1e6) / 1e6, matchedBy: via,
  }));
}
