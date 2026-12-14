// Loads data/seed/canned/SHP-118.json (built by tools/fixtures/canned.ts) into the database: the hero shipment as it looks after
// documents 01-08 are read and checked, in the exact row shapes the real pipeline writes (D-F24). `pnpm db:seed --canned`.
import { dedupeKeyOf } from "../../src/lib/platform/findings-out";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import type { Db } from "../../src/lib/db/client";
import { storeDocText } from "../../src/lib/agents/reader/store";
import { groundClaim } from "../../src/lib/agents/reader/ground";
import { ensureParsed } from "../../src/lib/agents/reader/read";
import type { DocText } from "../../src/lib/agents/reader/types";
import { auditEvents, deadlines, documentBlobs, documents, factVersions, facts, findings, lineGroups, messages, observations, shipments, suggestions, verdicts } from "../../src/lib/db/schema";
import { newId } from "../../src/lib/core/ids";
import type { Canned } from "../fixtures/canned";
import type { SeededMasters } from "./masters";

const DIR = "data/fixtures/shipments/SHP-118";
const batch = async <T,>(rows: T[], size: number, fn: (r: T[]) => Promise<unknown>) => { for (let i = 0; i < rows.length; i += size) await fn(rows.slice(i, i + size)); };

export async function seedCanned(db: Db, m: SeededMasters): Promise<string> {
  const c = JSON.parse(readFileSync("data/seed/canned/SHP-118.json", "utf8")) as Canned;
  const shipmentId = m.shipment[c.shipment], orgId = m.orgId;
  if (!shipmentId) throw new Error(`shipment ${c.shipment} is not seeded`);
  const docId = new Map(c.documents.map((d) => [d.key, newId("document")]));
  const msgId = new Map(c.messages.map((x) => [x.key, newId("message")]));
  const obsId = new Map(c.observations.map((o) => [o.key, newId("observation")]));
  const did = (k: string) => { const v = docId.get(k); if (!v) throw new Error(`canned: unknown document ${k}`); return v; };
  const oid = (k: string) => { const v = obsId.get(k); if (!v) throw new Error(`canned: unknown observation ${k}`); return v; };

  await batch(c.messages, 50, (b) => db.insert(messages).values(b.map((x) => ({
    id: msgId.get(x.key)!, orgId, shipmentId, channel: x.channel, direction: x.direction, messageId: x.messageId, mailboxRole: x.mailboxRole, from: x.from, to: x.to, subject: x.subject, at: new Date(x.at),
  }))));
  await batch(c.documents, 20, (b) => db.insert(documents).values(b.map((d) => ({
    id: did(d.key), orgId, shipmentId, messageId: msgId.get(d.message)!, channel: d.channel, docType: d.docType, docTypeConfidence: d.confidence, docTypeSignals: d.signals, status: "checked",
    fileName: d.fileName, mime: d.mime, bytes: d.bytes, sha256: d.sha256, pages: d.pages, filing: { reason: "ref.po_no", matchedKey: "TSA-PO-7781" }, createdAt: new Date(d.createdAt),
  }))));
  for (const d of c.documents) await db.insert(documentBlobs).values({ documentId: did(d.key), data: readFileSync(`${DIR}/${d.fileName}`) });
  const po = c.documents.find((d) => d.docType === "PO");
  if (po) await db.update(messages).set({ rawDocumentId: did(po.key) }).where(eq(messages.id, msgId.get(po.message)!));
  for (const t of c.docTexts) await storeDocText(db, did(t.doc), t.text);

  // The fixture carries cell anchors for the spreadsheet only. For PDFs, photos and mail, place each value the way the reader
  // does (groundClaim searches the stored text for exactly this value), so the evidence drawer can outline it on the page.
  const textOf = new Map<string, DocText>(c.docTexts.map((t) => [t.doc, t.text as DocText]));
  for (const d of c.documents) if (d.mime === "application/pdf" && !textOf.has(d.key)) textOf.set(d.key, (await ensureParsed(db, did(d.key))).text);
  const anchor = (o: Canned["observations"][number]) => {
    if (o.evidence.length) return o.evidence.map(({ doc, ...rest }) => ({ ...rest, documentId: did(doc) }));
    const t = textOf.get(o.doc);
    return t && o.raw ? groundClaim(t, did(o.doc), o.raw, []).evidence : [];
  };
  await batch(c.observations, 200, (b) => db.insert(observations).values(b.map((o) => ({
    id: obsId.get(o.key)!, orgId, shipmentId, documentId: did(o.doc), factKey: o.factKey, lineNo: o.lineNo, raw: o.raw, value: o.value, confidence: o.confidence, grounded: o.grounded,
    evidence: anchor(o) as never, readers: o.readers, alt: o.alt ?? null,
  }))));

  const factId = new Map<string, string>();
  const factRows = c.facts.map((f) => { const id = newId("fact"); factId.set(f.factKey, id); return { id, orgId, shipmentId, factKey: f.factKey, value: f.value, status: f.status, authority: f.authority, sourceObservationId: f.sourceObs ? oid(f.sourceObs) : null, version: 1, verifiedBy: f.verifiedBy, updatedAt: new Date(c.events[0].at) }; });
  await batch(factRows, 200, (b) => db.insert(facts).values(b));
  await batch(factRows, 200, (b) => db.insert(factVersions).values(b.map((f) => ({ id: newId("factVersion"), factId: f.id, version: 1, value: f.value, status: f.status, changedBy: f.verifiedBy ?? "agent:examiner", at: f.updatedAt }))));
  await batch(c.verdicts, 200, (b) => db.insert(verdicts).values(b.map((v) => ({ shipmentId, factKey: v.factKey, documentId: did(v.doc), verdict: v.verdict, observationId: v.obs ? oid(v.obs) : null, refObservationId: v.refObs ? oid(v.refObs) : null }))));
  await db.insert(lineGroups).values(c.lineGroups.map((g) => ({ id: newId("lineGroup"), shipmentId, idx: g.idx, members: g.members.map((x) => ({ documentId: did(x.doc), lineNo: x.lineNo })) })));

  const findingTime = new Date(c.events[c.events.length - 1].at);
  for (const f of c.findings) {
    const id = newId("finding");
    await db.insert(findings).values({
      id, orgId, shipmentId, ruleId: f.ruleId, severity: f.severity, status: "open", factKeys: f.factKeys, observationIds: f.obs.map(oid), message: f.message, impact: f.impact, source: f.source,
      related: f.related.map((r) => ({ ruleId: r.ruleId, message: r.message, observationIds: r.obs.map(oid) })), dedupeKey: dedupeKeyOf({ ruleId: f.ruleId, factKeys: f.factKeys, docIds: [] }) /* the examiner's own key: a re-check must recognise these, not raise copies (13 Dec) */, createdAt: findingTime,
    });
    await db.insert(suggestions).values({
      id: newId("suggestion"), findingId: id, factKey: f.suggestion.factKey, proposed: f.suggestion.proposed, authority: { docType: f.suggestion.authority.docType, ...(f.suggestion.authority.doc ? { documentId: did(f.suggestion.authority.doc) } : {}), reason: f.suggestion.authority.reason },
      alternatives: f.suggestion.alternatives, effect: f.suggestion.effect, status: "open",
    });
  }
  await db.insert(deadlines).values(c.deadlines.map((d) => ({ id: newId("deadline"), shipmentId, code: d.code, dueAt: new Date(d.dueAt), source: d.source })));
  await batch(c.events, 100, (b) => db.insert(auditEvents).values(b.map((e) => ({ id: newId("event"), orgId, shipmentId, type: e.type, actor: e.actor, data: e.data, at: new Date(e.at) }))));
  await db.update(shipments).set({ status: "no_go", stage: "03", updatedAt: findingTime }).where(eq(shipments.id, shipmentId));
  await seedLooseDocument(db, orgId);
  return `${c.documents.length} documents (+1 loose), ${c.observations.length} observations, ${c.facts.length} facts, ${c.verdicts.length} verdicts, ${c.findings.length} findings`;
}

/**
 * The demo's loose document: an unfiled packing list the classifier is only 52 % sure about, so the inbox asks the clerk one question
 * (confirm the type, then file it to SHP-119). Its bytes are the Hamburg packing list (SHP-119): a different file from anything seeded, so the per-organisation hash dedupe holds.
 * The signals say it is seeded, so nobody mistakes it for a real classification.
 */
export async function seedLooseDocument(db: Db, orgId: string): Promise<void> {
  const data = readFileSync("data/seed/canned/loose-packing-list.xlsx");
  const sha = createHash("sha256").update(data).digest("hex");
  await db.insert(documents).values({
    id: "doc_loose1", orgId, shipmentId: null, channel: "whatsapp", docType: "PL", docTypeConfidence: 0.52,
    docTypeSignals: ["seeded demo: low confidence on purpose, so the inbox asks one question"], status: "classified",
    fileName: "IMG_2041.xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", bytes: data.length, sha256: sha, pages: 1,
    filing: { reason: "No PO, invoice or LC number found." }, createdAt: new Date(),
  });
  await db.insert(documentBlobs).values({ documentId: "doc_loose1", data });
}

