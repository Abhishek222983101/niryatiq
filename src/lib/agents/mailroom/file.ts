/**
 * Filing a document to a shipment (SPEC §4.3), in this order:
 *   1. a reference it shares with a filed document: PO no. → invoice no. → L/C no. → booking no.
 *   2. a buyer named in the text who has exactly one open shipment (or exactly one empty one)
 *   3. the only shipment that is active right now (documents in the last 24 h)
 *   4. no match → stays in the inbox with a proposal for a new shipment, one click to confirm
 * Never guesses between several candidates: ambiguity means "ask a person".
 */
import { and, eq, gt, inArray, ne, sql } from "drizzle-orm";
import { deterministicExtract } from "@/lib/agents/reader/deterministic";
import type { DocText } from "@/lib/agents/reader/types";
import { fold, normaliseParty, refKey } from "@/lib/canon/normalise";
import type { DbOrTx } from "@/lib/db/client";
import { documents, parties, shipments } from "@/lib/db/schema";
import { addHours, now } from "@/lib/core/clock";
import type { DocType } from "@/lib/core/types";

export type Refs = { poNo?: string; invoiceNo?: string; lcNo?: string; bookingNo?: string };
export type PartyHit = { id: string; kind: string; name: string };
export type FilingResult = { shipmentId: string | null; reason: string; matchedKey?: string; proposal?: { title: string; buyerPartyId: string | null } };

const REF_FIELDS: Array<[keyof Refs, string]> = [["poNo", "ref.po_no"], ["invoiceNo", "ref.invoice_no"], ["lcNo", "ref.lc_no"], ["bookingNo", "ref.booking_no"]];

export function refsFromText(text: DocText, docType: DocType): Refs {
  const f = deterministicExtract(text, docType).fields;
  const out: Refs = {};
  for (const [k, fact] of REF_FIELDS) if (f[fact]?.raw) out[k] = f[fact].raw!;
  return out;
}

/** Buyers and consignees named anywhere in the document (case, punctuation and "Ltd/Limited" ignored). */
export async function mentionedParties(db: DbOrTx, orgId: string, text: DocText): Promise<PartyHit[]> {
  const hay = ` ${fold((text.format === "xlsx" ? text.cells.map((c) => c.value) : text.tokens.map((t) => t.text)).join(" "))} `;
  const subject = typeof text.derived.subject === "string" ? ` ${fold(text.derived.subject)} ` : "";
  const rows = await db.select({ id: parties.id, kind: parties.kind, name: parties.name, nameNorm: parties.nameNorm, aliases: parties.aliases }).from(parties).where(and(eq(parties.orgId, orgId), inArray(parties.kind, ["buyer", "consignee", "notify"])));
  return rows.filter((p) => [p.nameNorm, ...p.aliases.map(normaliseParty)].some((n) => n.length >= 6 && (hay.includes(` ${n} `) || subject.includes(` ${n} `)))).map(({ id, kind, name }) => ({ id, kind, name }));
}

export async function fileDocument(db: DbOrTx, o: { orgId: string; documentId: string; refs: Refs; parties: PartyHit[]; senderPartyId?: string | null; title?: string; subject?: string | null }): Promise<FilingResult> {
  const open = await db.select({ id: shipments.id, ref: shipments.ref, buyer: shipments.buyerPartyId }).from(shipments).where(and(eq(shipments.orgId, o.orgId), eq(shipments.isHistory, false), ne(shipments.status, "closed")));
  const ids = open.map((s) => s.id);
  const docs = ids.length ? await db.select({ id: documents.id, shipmentId: documents.shipmentId, quality: documents.quality, createdAt: documents.createdAt }).from(documents).where(and(inArray(documents.shipmentId, ids), ne(documents.id, o.documentId))) : [];

  // 0. the e-mail subject names one of our open shipments ("Customs checklist for SHP-118")
  const named = o.subject?.match(/\bSHP-\d{3,}\b/i)?.[0]?.toUpperCase();
  const byName = named ? open.find((s) => s.ref === named) : undefined;
  if (byName) return { shipmentId: byName.id, reason: "shipment named in the subject", matchedKey: byName.ref };
  // 1. shared references
  for (const [k] of REF_FIELDS) {
    const mine = o.refs[k];
    if (!mine) continue;
    const hit = docs.find((d) => { const theirs = (d.quality as { refs?: Refs } | null)?.refs?.[k]; return theirs && refKey(theirs) === refKey(mine); });
    if (hit) return { shipmentId: hit.shipmentId, reason: `shared ${k}`, matchedKey: mine };
  }
  // 2. a named buyer with one open (or one empty) shipment
  const buyers = [...new Set([...o.parties.filter((p) => p.kind === "buyer").map((p) => p.id), ...(o.senderPartyId ? [o.senderPartyId] : [])])];
  if (buyers.length) {
    const cands = open.filter((s) => s.buyer && buyers.includes(s.buyer));
    const withDocs = (id: string) => docs.some((d) => d.shipmentId === id);
    const empty = cands.filter((s) => !withDocs(s.id));
    const pick = cands.length === 1 ? cands[0] : empty.length === 1 ? empty[0] : null;
    if (pick) return { shipmentId: pick.id, reason: "buyer named in the document", matchedKey: o.parties.find((p) => p.id === pick.buyer)?.name ?? pick.ref };
  }
  // 3. the only shipment with recent activity
  const since = addHours(now(), -24);
  const active = [...new Set(docs.filter((d) => d.createdAt > since && d.shipmentId).map((d) => d.shipmentId!))];
  if (active.length === 1) return { shipmentId: active[0], reason: "only active shipment", matchedKey: open.find((s) => s.id === active[0])?.ref };
  // 4. propose a new one
  const buyer = o.parties.find((p) => p.kind === "buyer");
  return { shipmentId: null, reason: "no match", proposal: { title: o.title ?? (buyer ? `New order for ${buyer.name}` : "New shipment"), buyerPartyId: buyer?.id ?? o.senderPartyId ?? null } };
}

void gt; void sql;
