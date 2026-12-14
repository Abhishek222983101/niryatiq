/**
 * Archivist index (SPEC §10.1). One job per shipment: rebuild its chunks.
 *  - doc_text: each parsed document, cut at about 800 characters on line boundaries
 *  - shipment_summary: one synthetic line from the shipment's facts (history shipments keep the line they were seeded with)
 *  - finding: one chunk per finding
 * Idempotent: the shipment's chunks are deleted and re-inserted in one transaction, so running it twice leaves the same rows.
 * Embeddings are added when the sidecar answers; otherwise the column stays null and keyword search still works.
 */
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { chunks, docTexts, documents, facts, findings, shipments } from "@/lib/db/schema";
import { newId } from "@/lib/core/ids";
import { NqError } from "@/lib/core/errors";
import { FactView } from "@/lib/platform/factview";
import { embedTexts, type EmbedDeps } from "./embed";

export const CHUNK_CHARS = 800;

/** Cut text at line boundaries so no chunk is much over `max`; a single over-long line is split on spaces. */
export function chunkLines(lines: string[], max = CHUNK_CHARS): string[] {
  const out: string[] = [];
  let cur = "";
  const flush = () => { if (cur.trim()) out.push(cur.trim()); cur = ""; };
  for (const raw of lines) {
    let line = raw.replace(/\s+/g, " ").trim();
    if (!line) continue;
    while (line.length > max) { const cut = line.lastIndexOf(" ", max); const at = cut > max / 2 ? cut : max; flush(); out.push(line.slice(0, at).trim()); line = line.slice(at).trim(); }
    if (cur && cur.length + line.length + 1 > max) flush();
    cur += (cur ? "\n" : "") + line;
  }
  flush();
  return out;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const num = (n: number): string => n.toLocaleString("en-US");
const get = (v: FactView, k: string): string | null => v.str(k);

export async function summaryFor(db: Db, shipmentId: string): Promise<string> {
  const [s] = await db.select().from(shipments).where(eq(shipments.id, shipmentId)).limit(1);
  if (!s) throw new NqError("E_NOT_FOUND", "Shipment not found.");
  const v = new FactView(await db.select().from(facts).where(eq(facts.shipmentId, shipmentId)));
  const rules = (await db.select({ r: findings.ruleId }).from(findings).where(eq(findings.shipmentId, shipmentId))).map((x) => x.r);
  const hs = [...new Set(v.lines().map((l) => (l.hs8 ?? "").replace(/\D/g, "")).filter((h) => h.length >= 6).map((h) => `${h.slice(0, 4)}.${h.slice(4, 6)}`))];
  const qty = get(v, "totals.qty"), kg = get(v, "totals.gross_kg"), date = s.exportDate ? `${MONTHS[Number(s.exportDate.slice(5, 7)) - 1]} ${s.exportDate.slice(0, 4)}` : null;
  return [
    `${s.ref}`, get(v, "buyer.name") ?? s.title, get(v, "buyer.country") ?? get(v, "ship.country_destination"),
    hs.length ? hs.join(", ") : null, qty ? `${num(Number(qty))} pcs` : null, kg ? `${num(Math.round(Number(kg)))} kg` : null, s.mode ? s.mode.toLowerCase() : null, date,
    `findings: ${rules.length ? [...new Set(rules)].join(", ") : "none"}`,
  ].filter(Boolean).join(" · ");
}

export type IndexResult = { shipmentId: string; docText: number; summary: number; findings: number; embedded: boolean };

export async function indexShipment(db: Db, o: { orgId: string; shipmentId: string }, deps: EmbedDeps = {}): Promise<IndexResult> {
  const [s] = await db.select().from(shipments).where(and(eq(shipments.id, o.shipmentId), eq(shipments.orgId, o.orgId))).limit(1);
  if (!s) throw new NqError("E_NOT_FOUND", "Shipment not found.");
  type Row = typeof chunks.$inferInsert;
  const rows: Row[] = [];
  const add = (kind: Row["kind"], text: string, documentId: string | null) => rows.push({ id: newId("chunk"), orgId: o.orgId, shipmentId: o.shipmentId, documentId, kind, text });

  const docs = await db.select({ id: documents.id }).from(documents).where(and(eq(documents.shipmentId, o.shipmentId), ne(documents.channel, "generated")));
  if (docs.length) {
    const texts = await db.select({ id: docTexts.documentId, lines: docTexts.lines }).from(docTexts).where(inArray(docTexts.documentId, docs.map((d) => d.id)));
    for (const t of texts.sort((a, b) => a.id.localeCompare(b.id))) for (const c of chunkLines(t.lines ?? [])) add("doc_text", c, t.id);
  }
  const docCount = rows.length;
  let keep: string | null = null;
  if (s.isHistory) { const [old] = await db.select({ text: chunks.text }).from(chunks).where(and(eq(chunks.shipmentId, o.shipmentId), eq(chunks.kind, "shipment_summary"))).limit(1); keep = old?.text ?? null; }
  add("shipment_summary", keep ?? (await summaryFor(db, o.shipmentId)), null);
  const fs = await db.select().from(findings).where(eq(findings.shipmentId, o.shipmentId)).orderBy(asc(findings.createdAt));
  for (const f of fs) add("finding", `${f.ruleId} (${f.severity}, ${f.status}): ${f.message}`, null);

  const vecs = await embedTexts(rows.map((r) => r.text), deps);
  if (vecs) rows.forEach((r, i) => { r.embedding = vecs[i]; });
  await db.transaction(async (tx) => {
    await tx.delete(chunks).where(eq(chunks.shipmentId, o.shipmentId));
    for (let i = 0; i < rows.length; i += 100) await tx.insert(chunks).values(rows.slice(i, i + 100));
  });
  return { shipmentId: o.shipmentId, docText: docCount, summary: 1, findings: fs.length, embedded: !!vecs };
}
