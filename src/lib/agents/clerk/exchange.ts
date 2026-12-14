/**
 * Job `clerk.exchange` (SPEC §8.3, P6.3): build `exchange-<ref>-v<n>.zip` from the latest pack and the truth record.
 *   manifest.json · shipping-bill.json · esanchit.json · evidence.json · facts.json · docs/<generated files>
 * Every file is hashed in the manifest. Facts in a sent package are locked (handoff.ts); a later change makes v2 with a "what changed" list.
 */
import JSZip from "jszip";
import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { actions, documentBlobs, documents, exchangePackages, generatedDocuments, observations } from "@/lib/db/schema";
import { agent, appendEvent } from "@/lib/core/events";
import { createAction } from "@/lib/core/approvals";
import { getFacts, refreshFactsHash } from "@/lib/core/facts";
import { sha256Hex } from "@/lib/core/hash";
import { newId } from "@/lib/core/ids";
import { now } from "@/lib/core/clock";
import { NqError } from "@/lib/core/errors";
import { FactView } from "@/lib/platform/factview";
import type { Evidence } from "@/lib/core/types";
import { esanchitFor } from "@/lib/agents/customs/esanchit";
import { buildDeclarations } from "@/lib/agents/customs/declarations";
import { claimsForLine } from "@/lib/agents/customs/schemes";
import { moneyText, printedValue } from "./format";
import { assertGate, evaluateGate } from "./gate";
import { latestGenerated } from "./generate";
import { EXCHANGE_SCHEMA_ID, EsanchitFile, EvidenceFile, ExchangeManifest, FactsFile, ShippingBill } from "./exchange-schema";

const HANDOFF_TTL_MIN = 24 * 60; // SPEC §9.3: 24 h for actions that are not approved by phone

/** SB fields and the fact each one comes from. Counted in the manifest as sbFields / sbFieldsWithEvidence. */
export function sbFieldMap(view: FactView): Array<{ path: string; factKey: string }> {
  const base = [["header.iec", "exporter.iec"], ["header.gstin", "exporter.gstin"], ["header.ad_code", "exporter.ad_code"], ["header.port_code", "ship.port_loading"], ["invoice.no", "ref.invoice_no"], ["invoice.date", "ref.invoice_date"],
    ["invoice.currency", "totals.currency"], ["invoice.amount", "totals.amount"], ["invoice.incoterm", "terms.incoterm"]].map(([path, factKey]) => ({ path, factKey }));
  const items = view.lineIndexes().flatMap((i) => ["hs_code", "description", "qty", "uqc", "unit_price"].map((f) => ({ path: `items[${i}].${f}`, factKey: `lines[${i}].${f}` })));
  return [...base, ...items].filter((x) => view.has(x.factKey));
}

export function buildShippingBill(view: FactView): ShippingBill {
  const cur = view.str("totals.currency") ?? "USD";
  const mode = view.str("comp.igst_mode");
  const schemes = view.list("comp.schemes");
  const lines = view.lines();
  const merchant = view.has("supplier.name") && view.str("supplier.name") !== view.str("exporter.name");
  return {
    header: { iec: view.str("exporter.iec"), gstin: view.str("exporter.gstin"), ad_code: view.str("exporter.ad_code"), port_code: view.str("ship.port_loading"), cha: view.str("cha.name") },
    invoice: { no: view.str("ref.invoice_no"), date: view.str("ref.invoice_date"), currency: view.str("totals.currency"), amount: view.has("totals.amount") ? moneyText(view.raw("totals.amount"), cur) : null, incoterm: view.str("terms.incoterm"), lut_ref: view.str("comp.lut_ref"), igst: mode === "LUT" || mode === "IGST_PAID" ? mode : null },
    items: lines.map((l) => ({
      ritc: l.hs8, description: l.description, qty: l.qty, uqc: l.uqc, unit_price: l.unitPrice, amount: l.amountMinor != null ? moneyText(l.amountMinor, cur) : null,
      schemes: l.hs8 ? claimsForLine(l.hs8).map((c) => c.scheme).filter((s) => !schemes.length || schemes.map((x) => x.toUpperCase()).includes(s)) : [],
      manufacturer: merchant ? { name: view.str("supplier.name"), gstin: view.str("supplier.gstin"), address: view.str("supplier.address"), state: view.str("supplier.state") } : null,
    })),
    declarations: buildDeclarations({ lines: lines.filter((l) => l.hs8).map((l) => ({ index: l.index, hs8: l.hs8! })), schemes, igstMode: mode === "LUT" || mode === "IGST_PAID" ? mode : null, lutRef: view.str("comp.lut_ref"), merchant,
      supplier: { name: view.str("supplier.name") ?? undefined, gstin: view.str("supplier.gstin") ?? undefined, address: view.str("supplier.address") ?? undefined, state: view.str("supplier.state") ?? undefined } }),
  };
}

type ObsRow = typeof observations.$inferSelect;
function evidenceItem(o: ObsRow, files: Map<string, string>): { document: string; file: string; kind: Evidence["kind"]; page?: number; bbox?: number[]; sheet?: string; cell?: string; line?: number; raw: string } | null {
  const e = (o.evidence as Evidence[])?.[0];
  if (!e) return null;
  const file = files.get(o.documentId) ?? "";
  const base = { document: o.documentId, file, kind: e.kind, raw: o.raw };
  if (e.kind === "pdf" || e.kind === "image") return { ...base, page: e.page, bbox: [...e.bbox] };
  if (e.kind === "cell") return { ...base, sheet: e.sheet, cell: e.ref };
  return { ...base, line: e.line };
}

export type FactChange = { key: string; from: unknown; to: unknown };
export function diffFacts(prev: Record<string, unknown>, cur: Record<string, unknown>): FactChange[] {
  const keys = new Set([...Object.keys(prev), ...Object.keys(cur)]);
  const out: FactChange[] = [];
  for (const k of [...keys].sort()) if (JSON.stringify(prev[k] ?? null) !== JSON.stringify(cur[k] ?? null)) out.push({ key: k, from: prev[k] ?? null, to: cur[k] ?? null });
  return out;
}

export type ExchangeBuild = { packageId: string; version: number; documentId: string; factsHash: string; created: boolean; actionId: string | null; sbFields: number; sbFieldsWithEvidence: number; changes: FactChange[] };

export async function buildExchange(db: Db, p: { orgId: string; shipmentId: string; ref: string }): Promise<ExchangeBuild> {
  assertGate(await evaluateGate(db, p.shipmentId));
  const rows = await getFacts(db, p.shipmentId);
  const view = new FactView(rows);
  const factsHash = await refreshFactsHash(db, p.shipmentId);
  const gens = (await latestGenerated(db, p.shipmentId)).filter((g) => g.genKind !== "EXCHANGE_ZIP");
  if (!gens.length) throw new NqError("E_VALIDATION", "Generate the pack first.");
  if (gens.some((g) => g.factsHash !== factsHash)) throw new NqError("E_VALIDATION", "The pack is out of date with the record. Regenerate the pack first.");

  const [latest] = await db.select().from(exchangePackages).where(eq(exchangePackages.shipmentId, p.shipmentId)).orderBy(desc(exchangePackages.version)).limit(1);
  if (latest && latest.factsHash === factsHash) return { packageId: latest.id, version: latest.version, documentId: latest.documentId, factsHash, created: false, actionId: latest.sentActionId, ...(summaryOf(latest.manifest)) , changes: [] };
  const version = (latest?.version ?? 0) + 1;

  // documents of the pack, evidence from the observations of the shipment
  const docRows = await db.select({ d: documents, b: documentBlobs }).from(generatedDocuments).innerJoin(documents, eq(generatedDocuments.documentId, documents.id)).innerJoin(documentBlobs, eq(documentBlobs.documentId, documents.id)).where(eq(generatedDocuments.shipmentId, p.shipmentId));
  const pack = gens.map((g) => docRows.find((r) => r.d.id === g.documentId)!).filter(Boolean);
  const sources = await db.select().from(documents).where(and(eq(documents.shipmentId, p.shipmentId)));
  const fileOf = new Map(sources.map((d) => [d.id, d.fileName]));
  const obs = await db.select().from(observations).where(and(eq(observations.shipmentId, p.shipmentId), eq(observations.grounded, true)));
  const sbMap = sbFieldMap(view);
  const evidence: Record<string, ReturnType<typeof evidenceItem>[]> = {};
  const keys = new Set([...rows.map((r) => r.factKey)]);
  for (const o of obs) {
    if (!keys.has(o.factKey)) continue;
    const it = evidenceItem(o, fileOf);
    if (it) (evidence[o.factKey] ??= []).push(it);
  }
  const evidenceFile = EvidenceFile.parse(Object.fromEntries(Object.entries(evidence).map(([k, v]) => [k, v.filter((x): x is NonNullable<typeof x> => !!x)])));
  const sbWith = sbMap.filter((f) => (evidenceFile[f.factKey]?.length ?? 0) > 0).length;

  const factsSnapshot = Object.fromEntries(rows.filter((r) => r.status !== "proposed").map((r) => [r.factKey, r.value]));
  const factsFile = FactsFile.parse(Object.fromEntries(rows.filter((r) => r.status !== "proposed").map((r) => [r.factKey, { value: r.value ?? null, status: r.status }])));
  const sbJson = ShippingBill.parse(buildShippingBill(view));
  const esanchit = EsanchitFile.parse(sources.filter((d) => d.channel !== "generated" && d.docType && d.docType !== "OTHER" && d.docType !== "EMAIL").map((d) => { const e = esanchitFor(d.docType!); return { file: d.fileName, doc_type: d.docType!, label: e.label, code: e.code, verified: e.verified }; }));

  const createdAt = now().toISOString();
  const entries: Array<{ path: string; kind: string; data: Buffer }> = [
    { path: "shipping-bill.json", kind: "shipping_bill", data: Buffer.from(JSON.stringify(sbJson, null, 2)) },
    { path: "esanchit.json", kind: "esanchit", data: Buffer.from(JSON.stringify(esanchit, null, 2)) },
    { path: "evidence.json", kind: "evidence", data: Buffer.from(JSON.stringify(evidenceFile, null, 2)) },
    { path: "facts.json", kind: "facts", data: Buffer.from(JSON.stringify(factsFile, null, 2)) },
    ...pack.map((r) => ({ path: `docs/${r.d.fileName}`, kind: "document", data: r.b.data })),
  ];
  const manifest = ExchangeManifest.parse({ schema: EXCHANGE_SCHEMA_ID, shipment_ref: p.ref, version, created_at: createdAt, facts_hash: factsHash, files: entries.map((e) => ({ path: e.path, kind: e.kind, sha256: sha256Hex(e.data), bytes: e.data.length })) });
  const zip = new JSZip();
  zip.file("manifest.json", JSON.stringify(manifest, null, 2));
  for (const e of entries) zip.file(e.path, e.data);
  const zipBuf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });

  const prevSnapshot = (latest?.manifest as { factsSnapshot?: Record<string, unknown> } | undefined)?.factsSnapshot ?? {};
  const changes = latest ? diffFacts(prevSnapshot, factsSnapshot) : [];
  const documentId = newId("document"), packageId = newId("exchange");
  const fileName = `exchange-${p.ref}-v${version}.zip`;
  const dbManifest = { ...manifest, sb_fields: sbMap.length, sb_fields_with_evidence: sbWith, changes, factsSnapshot, handoffActionId: null as string | null, sent: false };
  let actionId: string | null = null;
  await db.transaction(async (tx) => {
    await tx.insert(documents).values({ id: documentId, orgId: p.orgId, shipmentId: p.shipmentId, channel: "generated", docType: "OTHER", status: "checked", fileName, mime: "application/zip", bytes: zipBuf.length, sha256: sha256Hex(zipBuf), quality: { genKind: "EXCHANGE_ZIP" } });
    await tx.insert(documentBlobs).values({ documentId, data: zipBuf });
    await tx.insert(generatedDocuments).values({ id: newId("generated"), shipmentId: p.shipmentId, genKind: "EXCHANGE_ZIP", version, factsHash, documentId });
    await tx.insert(exchangePackages).values({ id: packageId, shipmentId: p.shipmentId, version, manifest: dbManifest, documentId, factsHash });
    // older handoff offers are superseded by this package
    await tx.update(actions).set({ status: "expired", tokenHash: null }).where(and(eq(actions.shipmentId, p.shipmentId), eq(actions.type, "handoff_exchange"), eq(actions.status, "pending")));
    const summary = handoffSummary(view, version, changes.length);
    const a = await createAction(tx, { orgId: p.orgId, shipmentId: p.shipmentId, type: "handoff_exchange", summary, createdBy: "clerk", ttlMin: HANDOFF_TTL_MIN, payload: { packageId, version, shipmentRef: p.ref, factsHash, documentId } });
    actionId = a.action.id;
    await tx.update(exchangePackages).set({ manifest: { ...dbManifest, handoffActionId: actionId } }).where(eq(exchangePackages.id, packageId));
    await appendEvent(tx, { orgId: p.orgId, shipmentId: p.shipmentId, type: "exchange.built", actor: agent("clerk"), data: { packageId, version, factsHash, files: entries.length, sbFields: sbMap.length, sbFieldsWithEvidence: sbWith, changes: changes.length } });
  });
  return { packageId, version, documentId, factsHash, created: true, actionId, sbFields: sbMap.length, sbFieldsWithEvidence: sbWith, changes };
}

function summaryOf(m: Record<string, unknown>): { sbFields: number; sbFieldsWithEvidence: number } {
  return { sbFields: Number(m.sb_fields ?? 0), sbFieldsWithEvidence: Number(m.sb_fields_with_evidence ?? 0) };
}

/** The sentence read aloud on a call and shown on the handoff sheet. Built from facts only. */
export function handoffSummary(view: FactView, version: number, changed: number): string {
  const cur = view.str("totals.currency") ?? "USD";
  const parts = [
    `Send exchange package v${version}${changed ? ` (${changed} change${changed === 1 ? "" : "s"} since the last one)` : ""} to ${view.str("cha.name") ?? "the CHA"}`,
    `invoice ${view.str("ref.invoice_no") ?? "?"}`, `${printedValue("totals.qty", view.raw("totals.qty"))} ${view.str("lines[0].uqc") ?? "units"}`, view.has("totals.amount") ? `${cur} ${moneyText(view.raw("totals.amount"), cur)}` : "",
    view.str("lines[0].hs_code") ? `HS ${view.str("lines[0].hs_code")}` : "", view.list("comp.schemes").length ? `schemes ${view.list("comp.schemes").join(", ")}` : "",
  ];
  return parts.filter(Boolean).join(", ") + ".";
}
