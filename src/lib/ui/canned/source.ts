/** `Nq` over the in-memory simulation (dev only). Small delays stand in for the network so loading states are real. */
import type { Nq } from "../sdk-adapter";
import { NqError } from "../nq";
import { Sim } from "./sim";
import { HIST_BUYERS } from "./data";
import type { Deadline, SearchHit } from "../types";

let sim: Sim | null = null;
const empty = typeof process !== "undefined" && process.env.NEXT_PUBLIC_NQ_SOURCE === "canned-empty";
const S = () => (sim ??= new Sim(empty));
const lag = <T,>(v: T | (() => T), ms = 90): Promise<T> => new Promise((res, rej) => setTimeout(() => { try { res(typeof v === "function" ? (v as () => T)() : v); } catch (e) { rej(e); } }, ms + Math.random() * 60));
const clone = <T,>(v: T): T => (typeof structuredClone === "function" ? structuredClone(v) : JSON.parse(JSON.stringify(v)));
const findDocShip = (id: string) => { const s = S(); for (const sh of Object.values(s.ships)) if (sh.docs.some((d) => d.id === id)) return sh; throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404); };
const findFindingShip = (id: string) => { const s = S(); for (const sh of Object.values(s.ships)) if (sh.findings.some((f) => f.id === id)) return sh; throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404); };
const findActionShip = (id: string) => { const s = S(); for (const sh of Object.values(s.ships)) if (sh.actions.some((a) => a.id === id)) return sh; throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404); };
const needOwner = () => { if (!S().owner) throw new NqError("E_PASSCODE", "Enter the demo passcode to do this.", 401); };

export const canned: Nq = {
  shipments: {
    list: (o) => lag(() => {
      const s = S();
      let rows = o?.history ? s.history : Object.values(s.ships).map((x) => s.row(x));
      if (o?.stage) rows = rows.filter((r) => r.stage === o.stage);
      if (o?.q) rows = rows.filter((r) => `${r.ref} ${r.title} ${r.buyer?.name}`.toLowerCase().includes(o.q!.toLowerCase()));
      return clone(rows);
    }),
    get: (ref) => lag(() => { const s = S(); const sh = s.ship(ref); const r = s.row(sh); const { readiness, ...shipment } = r; return clone({ shipment, readiness }); }),
    create: (b) => lag(() => clone(S().createShipment(b.title, b.buyerPartyId))),
    matrix: (ref) => lag(() => clone(S().matrix(S().ship(ref)))),
    findings: (ref, status) => lag(() => clone(S().ship(ref).findings.filter((f) => !status || f.status === status))),
    events: (ref, after) => lag(() => ({ events: clone(S().ship(ref).events.filter((e) => e.seq > after)) }), 50),
    presence: () => lag(undefined as never, 10),
    deadlines: (ref) => lag(() => clone(S().deadlines(S().ship(ref)))),
    pack: (ref) => lag(() => clone(S().ship(ref).pack ?? [])),
    generatePack: (ref) => lag(() => S().generatePack(S().ship(ref))).then((p) => p),
    exchange: (ref) => lag(() => { const e = S().ship(ref).exchange; if (!e) throw new NqError("E_NOT_FOUND", "No package yet.", 404); return clone(e); }),
    buildExchange: (ref) => lag(() => S().buildExchange(S().ship(ref))).then((p) => p),
    factVersions: (ref, key) => lag(() => { const f = S().ship(ref).facts[key]; return clone((f?.versions ?? []).map((v) => ({ ...v, changedBy: v.changedBy ?? "read", approvalId: null as string | null })).reverse()); }),
    restoreFact: (ref, key, version) => lag(() => { S().restore(S().ship(ref), key, version); return { verdicts: [] }; }),
  },
  findings: { decide: (id, b) => lag(() => clone(S().decide(findFindingShip(id), id, b)), 160) },
  documents: {
    list: (o) => lag(() => {
      const s = S();
      const docs = Object.values(s.ships).flatMap((sh) => sh.docs.map(({ key: _k, ...d }) => d));
      const loose = s.loose.map(({ key: _k, ...d }) => d);
      if (o?.shipment) return clone(docs.filter((d) => d.shipmentRef === o.shipment));
      return clone(o?.unfiled ? loose : [...docs, ...loose]);
    }),
    get: (id) => lag(() => { const sh = findDocShip(id); const { key: _k, ...document } = sh.docs.find((d) => d.id === id)!; return clone({ document, observations: S().observations(sh, id) }); }),
    text: (id) => lag(() => clone(S().text(findDocShip(id), id))),
    pageUrl: (id, n) => { try { return S().pageUrl(findDocShip(id), id) + (n > 1 ? "" : ""); } catch { return ""; } },
    fileUrl: () => "#",
    upload: async (files, shipment) => {
      const names = files.map((f) => f.name);
      for (const f of files) {
        if (f.size > 10 * 1024 * 1024) throw new NqError("E_FILE_TOO_LARGE", "Files up to 10 MB, please.", 413);
        if (!/\.(pdf|xlsx?|csv|jpe?g|png|eml|webp)$/i.test(f.name)) throw new NqError("E_UNSUPPORTED_TYPE", "We read PDF, Excel, CSV, images and emails.", 415);
      }
      await lag(undefined, 220);
      const docs = await S().ingest(S().ship(shipment ?? "SHP-118"), names);
      return clone(docs.map(({ key: _k, ...d }) => d));
    },
    setType: (id, t) => lag(() => { const { key: _k, ...d } = S().setLooseType(id, t); return clone(d); }, 200),
    file: (id, to) => lag(() => { const { key: _k, ...d } = S().fileLoose(id, to); return clone(d); }, 260),
    demoLoad: async (shipment) => {
      await lag(undefined, 180);
      const names = ["01-po.eml", "02-ci.pdf", "03-pl.xlsx", "04-si.pdf", "05-gstinv.pdf", "06-lc.pdf", "07-bkg.pdf", "08-supinv.jpg"];
      const docs = await S().ingest(S().ship(shipment), names);
      return clone(docs.map(({ key: _k, ...d }) => d));
    },
  },
  messages: { list: (o) => lag(() => clone(S().messages.filter((m) => m.mailboxRole === o.mailbox).sort((a, b) => b.at.localeCompare(a.at)))) },
  actions: {
    list: (o) => lag(() => clone(Object.values(S().ships).flatMap((sh) => sh.actions).filter((a) => (!o?.status || a.status === o.status) && (!o?.shipment || a.shipmentRef === o.shipment)))),
    approve: (id) => lag(() => { const sh = findActionShip(id); const a = S().approve(sh, id, "app"); return clone({ action: a, executed: true }); }, 220),
    reject: (id, reason) => lag(() => { const sh = findActionShip(id); const a = sh.actions.find((x) => x.id === id)!; a.status = "rejected"; void reason; return clone({ action: a }); }),
    call: (id, after = 0) => lag(() => { const sh = findActionShip(id); const c = sh.calls[id]; return clone({ call: c ? { ...c.call, startedAt: c.call.startedAt ?? null, endedAt: c.call.endedAt ?? null, toLast4: c.call.toLast4 ?? null } : null, events: (c?.events ?? []).filter((e) => e.seq > after) }); }, 40),
    simulate: (id, answer) => lag(() => { S().simulate(findActionShip(id), id, answer); return {}; }, 260),
    ring: () => lag(() => ({ result: "dry run: the script is ready, use Simulate answer" }), 200),
  },
  radar: () => lag(() => clone(Object.values(S().ships).flatMap((sh) => S().deadlines(sh)).sort((a: Deadline, b: Deadline) => a.dueAt.localeCompare(b.dueAt)))),
  ask: (q) => lag(() => {
    const s = S(); const t = q.toLowerCase();
    if (t.length < 3) throw new NqError("E_VALIDATION", "Ask at least 3 characters.", 422);
    const hist = s.history;
    if (/japan/.test(t)) {
      const y = /last year|2025/.test(t) ? "2025" : null;
      const rows = hist.filter((h) => h.buyer?.country === "JP" && (!y || h.exportDate?.startsWith(y)));
      return { query: { metric: "list", filters: { country: "JP", ...(y ? { dateFrom: "2025-01-01", dateTo: "2025-12-31" } : {}) } }, rows: rows.map((r) => ({ ref: r.ref, buyer: r.buyer?.name, exportDate: r.exportDate, destination: r.destination?.portCode, mode: r.mode })), answer: `You shipped ${rows.length} consignments to Japan${y ? " in 2025" : ""}.`, sql: `select ref, buyer, export_date from shipments where country = 'JP'${y ? " and export_date between '2025-01-01' and '2025-12-31'" : ""} order by export_date;` };
    }
    if (/thames|weight/.test(t)) {
      const rows = hist.filter((h) => h.buyer?.name.startsWith("Thames")).slice(0, 3);
      return { query: { metric: "list", filters: { buyer: "Thames Street Apparel", ruleId: "WGT-002" } }, rows: rows.map((r) => ({ ref: r.ref, buyer: r.buyer?.name, exportDate: r.exportDate, rule: "WGT-002" })), answer: `${rows.length} shipments to Thames Street Apparel had a weight issue (WGT-002).`, sql: "select s.ref, s.export_date, f.rule_id from shipments s join findings f on f.shipment_id = s.id where s.buyer = 'Thames Street Apparel' and f.rule_id = 'WGT-002';" };
    }
    if (/pcs|piece|carton/.test(t)) return { query: { metric: "list", filters: { hsPrefix: "6109" } }, rows: [{ buyer: "Thames Street Apparel", hs4: "6109", pcs_per_carton: 50, shipments: 8 }], answer: "Thames Street Apparel packs 50 pieces per carton on 7 of 8 shipments of HS 6109.", sql: "select buyer, hs4, mode() within group (order by pcs_per_package) from facts_by_shipment where hs4 = '6109' group by buyer, hs4;" };
    if (/buyer|who/.test(t) && !/thames|hanami|rheinwerk/.test(t)) return { rows: [], answer: "", clarify: `Which buyer do you mean? ${HIST_BUYERS.map((b) => b.name).slice(0, 3).join(", ")}…` };
    return { query: { metric: "count", filters: {} }, rows: [], answer: "Sample data only knows the three example questions. The real app (the deployed site, or a server on the real API) answers any question.", sql: "-- sample data: no query was run" };
  }, 420),
  search: (o) => lag(() => {
    const t = o.q.toLowerCase();
    const hits: SearchHit[] = S().history.filter((h) => `${h.title} ${h.buyer?.name} ${h.exportDate}`.toLowerCase().includes(t)).slice(0, 12).map((h, i) => ({ kind: "shipment_summary", shipmentRef: h.ref, title: `${h.ref} · ${h.buyer?.name}`, snippet: `${h.title} · ${h.destination?.country} · ${h.mode?.toLowerCase()} · ${h.exportDate}`, score: 1 - i / 20 }));
    return hits;
  }),
  masters: (kind) => lag(() => {
    const m: Record<string, Record<string, unknown>[]> = {
      org: [{ field: "Name", value: "Ramesh Exports" }, { field: "IEC", value: "AABCR1234M" }, { field: "GSTIN", value: "33AABCR1234M1Z5" }, { field: "AD code", value: "05100041234567" }, { field: "Address", value: "14 Kumaran Road, Tiruppur 641601, Tamil Nadu" }],
      parties: [
        { kind: "buyer", name: "Thames Street Apparel Ltd", country: "GB", gstin: "", iec: "" }, { kind: "buyer", name: "Rheinwerk Systeme GmbH", country: "DE", gstin: "", iec: "" }, { kind: "buyer", name: "Hanami Trading KK", country: "JP", gstin: "", iec: "" },
        { kind: "supplier", name: "Sri Murugan Knitting Mills", country: "IN", gstin: "33AAFFS5678K1Z2", iec: "" }, { kind: "cha", name: "Kumar Clearing", country: "IN", gstin: "", iec: "" }, { kind: "forwarder", name: "Coromandel Freight", country: "IN", gstin: "", iec: "" },
      ],
      products: [{ style: "TS-180-WHT", description: "Men's 100% cotton knitted crew-neck T-shirt, white, 180 GSM", hs8: "61091000", verified: true, uqc: "PCS", pcsPerPackage: 50 }, { style: "TS-180-NVY", description: "Men's 100% cotton knitted crew-neck T-shirt, navy, 180 GSM", hs8: "61091000", verified: true, uqc: "PCS", pcsPerPackage: 50 }],
      lc: [{ lcNo: "ALB/LC/26/0912", bank: "Albion Bank plc", amount: "USD 17,000.00", expiry: "2027-01-15", latestShipment: "2026-12-31", partial: "Not allowed", tolerance: "0 %" }],
      licences: [],
    };
    return clone(m[kind] ?? []);
  }),
  org: { get: () => lag(() => clone(S().org)), patch: (b) => lag(() => { needOwner(); Object.assign(S().org, b); return clone(S().org); }) },
  system: () => lag(() => ({ jobs: { queued: 0, running: 0, dead: 0, recent: [] }, llm: { today: 0, byModel: {} }, sidecar: { mode: "off", configured: false, healthy: null }, calls: { enabled: false, dryRun: true, usedToday: 0, cap: 6 } })),
  session: {
    get: () => lag(() => ({ role: S().owner ? "owner" as const : "clerk" as const, owner: S().owner, demo: { clockOffsetMin: S().org.demoClockOffsetMin, callsDryRun: true } })),
    passcode: (p) => lag(() => { if (p !== "demo") throw new NqError("E_PASSCODE", "That passcode didn't work.", 401); S().owner = true; return undefined as never; }),
  },
  demo: {
    send: (step) => lag(() => {
      needOwner();
      const sh = S().ship("SHP-118");
      const files: Record<string, string[]> = { po: ["01-po.eml"], docs: ["02-ci.pdf", "03-pl.xlsx", "04-si.pdf", "05-gstinv.pdf", "06-lc.pdf", "07-bkg.pdf"], photo: ["08-supinv.jpg"], cha_back: ["09-chk.pdf"] };
      if (!files[step]) throw new NqError("E_NOT_BUILT", "Not connected yet.", 501);
      void S().ingest(sh, files[step]);
      return { messageId: `msg_${Date.now()}` };
    }),
    reset: () => lag(() => { needOwner(); S().reset(); return { ok: true }; }),
  },
  jobs: { run: () => lag(undefined, 20) },
};
