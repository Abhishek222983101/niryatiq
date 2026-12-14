/**
 * The host shell talks to the API through T1's typed SDK (`@/lib/sdk/client`, API.md §8) and nothing else. This file maps the
 * SDK's contract shapes onto the view types the components read (`./types`), turns SDK errors into one `NqError`, and unwraps `{data}`.
 * Contract drift shows up here, as a zod error, and surfaces on screen as "unexpected response", never as a silent wrong number.
 */
import { createClient } from "@/lib/sdk/client";
import { NqError as SdkError } from "@/lib/core/errors";
import type { Observation } from "@/lib/core/types";
import { NqError } from "./nq";
import { fmtMoney } from "./format";
import type {
  Action, AskResponse, CallEvent, Deadline, DocSummary, DocText, ExchangePackage, GeneratedDocument, Matrix, MasterKind, Message, OrgSettingsView, Readiness,
  SearchHit, SessionInfo, Shipment, ShipmentRow, SystemStatus, DecisionBody,
} from "./types";

const sdk = createClient();
const NO_READINESS: Readiness = { verdict: "checking", blockers: [], warnings: 0, inrAtRisk: 0, inrVerified: true, nextDeadline: null };

async function w<T>(p: Promise<T>): Promise<T> {
  try { return await p; }
  catch (e) {
    if (e instanceof NqError) throw e;
    if (e instanceof SdkError) throw new NqError(e.code, e.message, e.status, e.details);
    if (e instanceof Error && e.name === "ZodError") { console.error("API contract drift:", e.message); throw new NqError("E_CONTRACT", "The server answered in a shape we don't expect.", 502, e.message); }
    throw new NqError("E_NETWORK", "Can't reach NiryatIQ. Your changes are safe; retrying.");
  }
}

type SdkShipment = Awaited<ReturnType<typeof sdk.shipments.list>>["data"][number];
const ship = (s: SdkShipment): Shipment => ({
  id: s.id, ref: s.ref, title: s.title, status: s.status, stage: s.stage, mode: s.mode, buyer: s.buyer,
  // [ASSUMED] the API has no destination yet: the buyer's country stands in, the port is unknown (LANE-NOTES ask to T1)
  destination: s.buyer?.country ? { portCode: null, country: s.buyer.country } : null,
  isHistory: s.isHistory, exportDate: s.exportDate, createdAt: s.createdAt, updatedAt: s.updatedAt, documentCount: s.documentCount, openFindings: s.openFindings,
});
const row = (s: SdkShipment): ShipmentRow => ({ ...ship(s), readiness: s.readiness ?? NO_READINESS });

type SdkDoc = Awaited<ReturnType<typeof sdk.documents.list>>["data"][number];
const doc = (d: SdkDoc): DocSummary => ({
  id: d.id, fileName: d.fileName, docType: d.docType ?? "OTHER", docTypeConfidence: d.docTypeConfidence ?? 0, status: d.status, channel: d.channel, shipmentRef: d.shipmentRef,
  filing: d.filing ? { reason: d.filing.reason, matchedKey: d.filing.matchedKey ?? null } : null, messageId: d.messageId, pages: d.pages, errorCode: d.errorCode, createdAt: d.createdAt,
});

type SdkAction = Awaited<ReturnType<typeof sdk.actions.list>>["data"][number];
const action = (a: SdkAction): Action => ({
  id: a.id, shipmentId: "", shipmentRef: a.shipmentRef ?? undefined, type: a.type, summary: a.summary, status: a.status, expiresAt: a.expiresAt, createdBy: a.createdBy,
  decidedChannel: a.decidedChannel, decidedAt: a.decidedAt, ladder: { step: a.ladder.step as NonNullable<Action["ladder"]>["step"], nextAt: a.ladder.nextAt },
});
const deadline = (d: { code: string; label: string; dueAt: string; source: string; state: string; shipmentRef: string }): Deadline => ({ code: d.code, label: d.label, dueAt: d.dueAt, source: d.source, shipmentRef: d.shipmentRef, state: d.state as Deadline["state"] });

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

export function makeNq() {
  return {
    shipments: {
      list: async (o?: { history?: boolean; status?: string; stage?: string; q?: string }) => (await w(sdk.shipments.list({ status: o?.status, stage: o?.stage, q: o?.q, history: o?.history === undefined ? undefined : o.history ? "1" : "0" }))).data.map(row),
      get: async (ref: string) => { const r = await w(sdk.shipments.get(ref)); return { shipment: ship(r.shipment), readiness: r.readiness }; },
      create: async (b: { title: string; buyerPartyId?: string }) => row((await w(sdk.shipments.create(b))).data),
      matrix: async (ref: string): Promise<Matrix> => {
        const m = await w(sdk.matrix.get(ref));
        const cells: Matrix["cells"] = {};
        for (const [k, byDoc] of Object.entries(m.cells)) { cells[k] = {}; for (const [d, c] of Object.entries(byDoc)) cells[k][d] = { verdict: c.verdict, raw: c.raw ?? "", value: c.value, observationId: c.observationId, after: c.after }; }
        return { facts: m.facts, truth: m.truth, documents: m.documents.map(doc), cells };
      },
      findings: async (ref: string, status?: string) => (await w(sdk.findings.list(ref, { status }))).data,
      events: async (ref: string, after: number) => ({ events: (await w(sdk.events.list(ref, { after }))).data }),
      presence: async (ref: string) => { await w(sdk.presence.beat(ref)); },
      deadlines: async (ref: string) => (await w(sdk.deadlines.forShipment(ref))).data.map(deadline),
      pack: async (ref: string): Promise<GeneratedDocument[]> => { const r = (await w(sdk.pack.get(ref))).data; return r.documents.map((g) => ({ ...g, needsRegen: r.needsRegen })); },
      generatePack: async (ref: string) => (await w(sdk.pack.generate(ref))).data,
      exchange: async (ref: string): Promise<ExchangePackage> => {
        const r = (await w(sdk.exchange.get(ref))).data;
        const m = r.manifest as Record<string, unknown>;
        const files = (Array.isArray(m.files) ? m.files : []) as Record<string, unknown>[];
        return { version: Number(m.version ?? 1) || 1, factsHash: str(m.facts_hash ?? m.factsHash), downloadUrl: r.downloadUrl, manifest: { files: files.map((f) => ({ name: str(f.path ?? f.name), sha256: str(f.sha256), bytes: Number(f.bytes ?? 0) })), schema: str(m.schema) || undefined, sbFields: m.sb_fields == null ? undefined : Number(m.sb_fields), sbFieldsWithEvidence: m.sb_fields_with_evidence == null ? undefined : Number(m.sb_fields_with_evidence) } };
      },
      buildExchange: async (ref: string) => (await w(sdk.exchange.build(ref))).data,
      factVersions: async (ref: string, key: string) => (await w(sdk.facts.versions(ref, key))).data.map((v) => ({ version: v.version, value: v.value, status: v.status, changedBy: v.changedBy, approvalId: v.approvalId, at: v.at })),
      restoreFact: async (ref: string, key: string, version: number) => { const r = (await w(sdk.facts.restore(ref, key, version))).data; return { verdicts: r.verdicts }; },
    },
    findings: {
      decide: async (id: string, b: DecisionBody) => {
        const r = (await w(sdk.findings.decide(id, b))).data;
        return { finding: r.finding, changedFacts: r.changedFacts.map((c) => c.key), verdicts: r.verdicts, readiness: r.readiness as Readiness };
      },
    },
    documents: {
      list: async (o?: { unfiled?: boolean; shipment?: string; status?: string }) => (await w(sdk.documents.list({ unfiled: o?.unfiled ? "1" : undefined, shipment: o?.shipment, status: o?.status }))).data.map(doc),
      get: async (id: string) => {
        const r = (await w(sdk.documents.get(id))).data;
        const observations = r.observations.map((o): Observation => ({ ...o, shipmentId: null, alt: o.alt ?? undefined, readers: o.readers as Observation["readers"] }));
        return { document: doc(r.document), observations };
      },
      text: async (id: string): Promise<DocText> => { const t = (await w(sdk.documents.text(id))).data; return { format: t.format, pages: t.pages, cells: t.cells, lines: t.lines }; },
      pageUrl: (id: string, n: number) => sdk.documents.pageUrl(id, n),
      fileUrl: (id: string) => sdk.documents.fileUrl(id),
      upload: async (files: File[], shipment?: string) => (await w(sdk.documents.upload(files, shipment))).data.map(doc),
      setType: async (id: string, docType: string) => doc((await w(sdk.documents.setType(id, docType as never))).data),
      file: async (id: string, to: { shipment: string } | { newShipment: { title: string; buyerPartyId?: string } }) => doc((await w(sdk.documents.fileTo(id, to))).data),
      demoLoad: async (shipment: string) => (await w(sdk.demo.load(shipment))).data.map(doc),
    },
    messages: {
      list: async (o: { mailbox: "exporter" | "cha" | "buyer"; shipment?: string }): Promise<Message[]> =>
        (await w(sdk.messages.list({ mailbox: o.mailbox, shipment: o.shipment }))).data.map((m) => ({ id: m.id, direction: m.direction, mailboxRole: m.mailboxRole ?? o.mailbox, from: m.from, to: m.to, subject: m.subject ?? "(no subject)", at: m.at, documentIds: m.documentIds })),
    },
    actions: {
      list: async (o?: { status?: string; shipment?: string }) => (await w(sdk.actions.list(o ?? {}))).data.map(action),
      approve: async (id: string, channel: "app" | "api" = "app") => { const r = (await w(sdk.actions.approve(id, channel))).data; return { action: action(r.action), executed: r.executed }; },
      reject: async (id: string, reason?: string) => ({ action: action((await w(sdk.actions.reject(id, reason))).data.action) }),
      call: async (id: string, after = 0) => { const r = (await w(sdk.actions.call(id, after))).data; return { call: r.call ? { ...r.call, startedAt: r.call.startedAt, endedAt: r.call.endedAt } : null, events: r.events as CallEvent[] }; },
      simulate: async (id: string, answer: string) => { await w(sdk.calls.simulate(id, answer)); return {}; },
      ring: async (id: string) => (await w(sdk.calls.ring(id))).data,
    },
    radar: async () => (await w(sdk.deadlines.radar())).data.map(deadline),
    ask: async (question: string): Promise<AskResponse> => {
      const r = (await w(sdk.ask(question))).data;
      if ("clarify" in r) return { rows: [], answer: "", clarify: r.clarify, options: r.options };
      return { query: r.query, rows: r.rows, answer: r.answer, sql: r.sql };
    },
    search: async (o: { q: string; buyer?: string; country?: string; hs?: string; from?: string; to?: string; rule?: string }): Promise<SearchHit[]> =>
      (await w(sdk.search(o))).data.map((h) => ({ kind: h.kind, shipmentRef: h.shipmentRef, documentId: h.documentId, title: `${h.shipmentRef} · ${h.shipmentTitle}${h.docType ? ` · ${h.docType}` : ""}`, snippet: h.snippet, score: h.score })),
    masters: async (kind: MasterKind): Promise<Record<string, unknown>[]> => {
      const rows = (await w(sdk.masters.get(kind))).data as Record<string, unknown>[];
      if (kind === "org") {
        const o = rows[0] as { name: string; settings: Record<string, unknown> } | undefined;
        const ex = ((await w(sdk.masters.get("parties"))).data as Record<string, unknown>[]).find((p) => p.kind === "exporter");
        const out = [{ field: "Name", value: o?.name ?? ex?.name }, { field: "Address", value: ex?.address }, { field: "IEC", value: ex?.iec }, { field: "GSTIN", value: ex?.gstin }, { field: "AD code", value: ex?.adCode }];
        return out.filter((r) => r.value);
      }
      if (kind === "parties") return rows.map((p) => ({ kind: p.kind, name: p.name, country: p.country, gstin: p.gstin, iec: p.iec, adCode: p.adCode }));
      if (kind === "products") return rows.map((p) => ({ styleNo: p.styleNo, description: p.description, hs8: p.hs8, verified: p.hsVerified, uqc: p.uqc, pcsPerPackage: p.pcsPerPackage }));
      if (kind === "lc") return rows.map((l) => ({ lcNo: l.lcNo, bank: l.issuingBank, amount: fmtMoney(Number(l.amountMinor), str(l.currency)), expiry: l.expiry, latestShipment: l.latestShipment, partial: l.partialAllowed ? "Allowed" : "Not allowed", tolerance: `${l.tolerancePct} %` }));
      return rows.map((l) => ({ licenceNo: l.licenceNo, kind: l.kind, validTo: l.validTo }));
    },
    org: {
      get: async (): Promise<OrgSettingsView> => { const s = (await w(sdk.org.settings.get())).data; return { escalationProfile: s.escalationProfile, callLanguage: s.callLanguage, hsModelUrl: s.hsModelUrl, demoClockOffsetMin: s.demoClockOffsetMin }; },
      patch: async (b: Partial<OrgSettingsView>): Promise<OrgSettingsView> => { const s = (await w(sdk.org.settings.patch(b))).data; return { escalationProfile: s.escalationProfile, callLanguage: s.callLanguage, hsModelUrl: s.hsModelUrl, demoClockOffsetMin: s.demoClockOffsetMin }; },
    },
    system: async (): Promise<SystemStatus> => { const s = (await w(sdk.system.get())).data; return { ...s, jobs: { ...s.jobs, recent: s.jobs.recent.map((j) => ({ id: j.id, kind: j.kind, status: j.status, at: j.at })) } }; },
    session: {
      get: async (): Promise<SessionInfo> => (await w(sdk.session.get())).data,
      passcode: async (passcode: string) => { await w(sdk.session.passcode(passcode)); },
    },
    demo: {
      send: async (step: string) => (await w(sdk.demo.send(step as never))).data,
      reset: async () => (await w(sdk.demo.reset())).data,
    },
    jobs: { run: async () => { await w(sdk.jobs.run()); } },
  };
}
export type Nq = ReturnType<typeof makeNq>;
