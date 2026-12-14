/**
 * In-memory simulation of the pipeline for the dev source (NEXT_PUBLIC_NQ_SOURCE=canned). It only exists so every screen can be
 * built and looked at before T1's real endpoints and seed land (D-F24). Nothing here ships in a production build (the flag is
 * inlined at build time and the import tree-shakes). Every number comes from SCENARIOS §2; ₹ lines are `verified:false` estimates.
 */
import type { AuditEvent, Finding, Observation } from "@/lib/core/types";
import type { Action, Call, CallEvent, Deadline, DocSummary, DocText, ExchangePackage, GeneratedDocument, Matrix, MatrixCell, Message, Readiness, Shipment, ShipmentRow } from "../types";
import { NqError } from "../nq";
import { CHK_DOC, CHK_ROWS, HERO_DOCS, HIST_BUYERS, PL_CELLS, PL_GRID, PL_SHEET, PO_EMAIL_LINE, PO_LINES, ROWS, docId, type DocKey, type Row } from "./data";
import { buildPage, PAGE_W, PAGE_H, SCALE, svgUrl, type PageField, type PageLayout } from "./pages";
import { factLabel } from "../facts";

const OWN: DocKey[] = ["CI", "PL", "SI", "GSTINV"]; // our own documents regenerate; third-party ones keep their value (D-F36)
const iso = (t = Date.now()) => new Date(t).toISOString();
let SEQ = 1000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// pace of the staged reading: fast enough to demo, slow enough to see
const READ_MS = 700;

type SimDoc = DocSummary & { key: DocKey };
type Ship = {
  ref: string; id: string; title: string; mode: "SEA" | "AIR"; buyer: Shipment["buyer"]; destination: Shipment["destination"]; exportDate: string | null;
  docs: SimDoc[]; checked: boolean; checking: boolean; findings: Finding[];
  facts: Record<string, { value: unknown; status: "proposed" | "verified" | "locked"; version: number; versions: { version: number; value: unknown; status: "proposed" | "verified" | "locked"; changedBy: string | null; at: string }[] }>;
  afters: Record<string, NonNullable<MatrixCell["after"]>>;
  events: AuditEvent[]; actions: Action[]; calls: Record<string, { call: Call; events: CallEvent[] }>;
  pack: GeneratedDocument[] | null; packJob: boolean; exchange: ExchangePackage | null;
  status: Shipment["status"]; stage: Shipment["stage"]; created: string;
};

const pageCache = new Map<string, PageLayout>();

export function evPage(docKey: DocKey): PageLayout {
  const hit = pageCache.get(docKey);
  if (hit) return hit;
  const rows = [...ROWS, ...CHK_ROWS].filter((r) => r.cells[docKey] && r.cells[docKey]![1] !== "unavailable");
  const title = [...HERO_DOCS, CHK_DOC].find((d) => d.key === docKey)?.title ?? docKey;
  const fields: PageField[] = rows.map((r) => ({ key: r.key, label: factLabel(r.key), text: r.cells[docKey]![0] }));
  const lay = buildPage(title.toUpperCase(), `Exporter: Ramesh Exports · Tiruppur · ${docKey}`, fields, { photo: docKey === "SUPINV" });
  pageCache.set(docKey, lay);
  return lay;
}

function mkDoc(k: { key: DocKey; id: string; fileName: string; channel: DocSummary["channel"]; pages: number }, status: DocSummary["status"], ref: string): SimDoc {
  return {
    key: k.key, id: k.id, fileName: k.fileName, docType: (k.key === "PO" ? "PO" : k.key) as DocSummary["docType"], docTypeConfidence: 0.97, status,
    channel: k.channel, shipmentRef: ref, filing: { reason: k.key === "PO" ? "Filed by PO number TSA-PO-7781" : "Filed with the same invoice and LC numbers", matchedKey: k.key === "PO" ? "ref.po_no" : "ref.lc_no" },
    pages: k.pages, observationCount: 0, errorCode: null, createdAt: iso(),
  };
}

function heroFindings(sid: string): Finding[] {
  const t = iso();
  const base = { shipmentId: sid, createdAt: t, resolvedAt: null, status: "open" as const, severity: "blocker" as const };
  const sug = (id: string, fid: string, factKey: string, proposed: unknown, docType: string, reason: string, alt: { value: unknown; when: string }[], regen: string[], notifies: string[] = []) => ({
    id, findingId: fid, factKey, proposed, authority: { docType, reason }, alternatives: alt, effect: { regenerates: regen, notifies }, status: "open" as const,
  });
  return [
    { ...base, id: "fnd_qty", ruleId: "QTY-001", factKeys: ["totals.qty"], observationIds: ["obs_PL_totals.qty", "obs_CI_totals.qty"],
      message: "The packing list says 4,800 pieces. The invoice, the order and the shipping instructions say 5,000.",
      impact: { inr: 6300, basis: "One LC discrepancy fee (illustrative; fee schedule not yet sourced)", verified: false }, source: { label: "UCP 600 Art. 18", url: "https://iccwbo.org/", verified: false },
      related: [
        { ruleId: "QTY-002", message: "The packing list's own carton rows add up to 5,000, not 4,800.", observationIds: ["obs_PL_lines[0].qty"] },
        { ruleId: "QTY-003", message: "100 cartons × 50 pieces = 5,000, not 4,800.", observationIds: ["obs_PL_totals.packages"] },
      ],
      suggestion: sug("sug_qty", "fnd_qty", "totals.qty", "5000", "PL", "The packing list's own carton rows add up to 5,000; the total line looks mistyped.",
        [{ value: "4800", when: "If you are shipping 4,800 (a partial shipment): the LC does not allow partial shipment (field 43P), so the bank would refuse it." }], ["PL_PDF", "PL_XLSX"]) },
    { ...base, id: "fnd_wgt", ruleId: "WGT-002", factKeys: ["totals.gross_kg"], observationIds: ["obs_CI_totals.gross_kg", "obs_PL_totals.gross_kg"],
      message: "The invoice says 1,480 kg gross. The packing list, shipping instructions and booking say 1,840 kg.",
      impact: { delayDays: 2, basis: "Customs hold while weights are re-checked (illustrative)", verified: false }, source: { label: "Customs Act s.46 (declaration must be accurate)", verified: false }, related: [],
      suggestion: sug("sug_wgt", "fnd_wgt", "totals.gross_kg", "1840", "PL", "The packing list is weighed and counted at the factory. Two digits look swapped (1,840 and 1,480).", [], ["CI"]) },
    { ...base, id: "fnd_hs", ruleId: "HSC-001", factKeys: ["lines[0].hs_code", "lines[1].hs_code"], observationIds: ["obs_PL_lines[0].hs_code", "obs_CI_lines[0].hs_code"],
      message: "The packing list prints HS 6109.90 on both lines. The invoice and your product master say 6109.10.00.",
      impact: { inr: 11000, basis: "A wrong chapter code can change the RoSCTL rate (illustrative)", verified: false }, source: { label: "ITC-HS 2022, chapter 61", verified: false }, related: [],
      suggestion: sug("sug_hs", "fnd_hs", "lines[0].hs_code", "61091000", "MASTER", "Your organisation master is verified. Our HS model's top choice agrees.", [], ["PL_PDF", "PL_XLSX"]) },
    { ...base, id: "fnd_prc", ruleId: "PRC-001", factKeys: ["lines[1].unit_price"], observationIds: ["obs_CI_lines[1].unit_price", "obs_LC_lines[1].unit_price"],
      message: "Invoice line 2 charges USD 3.20 a piece. The LC and the order say USD 3.40.",
      impact: { inr: 33600, basis: "USD 400 short against the LC at ₹84 a dollar (exchange rate not sourced)", verified: false }, source: { label: "UCP 600 Art. 18(c)", verified: false },
      related: [{ ruleId: "PRC-002", message: "Invoice total USD 16,600 does not equal 2,000 × 3.40 + 3,000 × 3.40.", observationIds: ["obs_CI_totals.amount"] }],
      suggestion: sug("sug_prc", "fnd_prc", "lines[1].unit_price", "3.4", "LC", "The LC governs: banks check documents against it (UCP 600).", [], ["CI"]) },
    { ...base, id: "fnd_gst", ruleId: "DOC-002", factKeys: ["ref.gst_invoice_no"], observationIds: ["obs_GSTINV_ref.gst_invoice_no"],
      message: "The GST invoice is numbered 118. The commercial invoice is EXP/118. Customs matches the IGST refund on this number.",
      impact: { inr: 71400, basis: "5 % IGST on ₹14,28,000 is refunded only when the numbers match (error SB005; illustrative)", verified: false }, source: { label: "CBIC refund error SB005", verified: false }, related: [],
      suggestion: sug("sug_gst", "fnd_gst", "ref.gst_invoice_no", "EXP/118", "CI", "Your commercial invoice number is the one on the shipping bill. Reissue the GST invoice with it and note it for the GST return.", [], ["GSTINV"]) },
  ];
}

function chaFindings(sid: string): Finding[] {
  const t = iso();
  const base = { shipmentId: sid, createdAt: t, resolvedAt: null, status: "open" as const, related: [] };
  return [
    { ...base, id: "fnd_cha1", ruleId: "CHA-001", severity: "blocker", factKeys: ["lines[0].uqc", "lines[1].uqc"], observationIds: ["obs_CHK_lines[0].uqc"],
      message: "The CHA checklist lists the unit as KGS on both items. The invoice says PCS.",
      impact: { delayDays: 1, basis: "Shipping bill amendment after filing (illustrative)", verified: false }, source: { label: "Shipping bill checklist", verified: false },
      suggestion: { id: "sug_cha1", findingId: "fnd_cha1", factKey: "lines[0].uqc", proposed: "PCS", authority: { docType: "CI", reason: "The invoice is what you declared." }, alternatives: [], effect: { regenerates: [], notifies: ["CHA"] }, status: "open" } },
    { ...base, id: "fnd_cha2", ruleId: "SCH-001", severity: "blocker", factKeys: ["comp.schemes"], observationIds: ["obs_CHK_comp.schemes"],
      message: "The checklist has no RoSCTL claim line. Chapter 61 garments claim RoSCTL, and it cannot be added after the export general manifest.",
      impact: { inr: 42800, basis: "RoSCTL at an unverified rate on the invoice value (illustrative)", verified: false }, source: { label: "RoSCTL scheme notification", verified: false },
      suggestion: { id: "sug_cha2", findingId: "fnd_cha2", factKey: "comp.schemes", proposed: ["ROSCTL", "DBK"], authority: { docType: "MASTER", reason: "Your scheme registrations are verified." }, alternatives: [], effect: { regenerates: [], notifies: ["CHA"] }, status: "open" } },
  ];
}

function ev(sh: Ship, type: string, actor: AuditEvent["actor"], data: Record<string, unknown> = {}): AuditEvent {
  const e: AuditEvent = { seq: ++SEQ, id: `evt_${SEQ}`, shipmentId: sh.id, type, actor, data, at: iso() };
  sh.events.push(e);
  return e;
}

export function newShip(ref: string, title: string, mode: "SEA" | "AIR", buyer: Shipment["buyer"], dest: Shipment["destination"], exportDate: string | null): Ship {
  return {
    ref, id: `shp_${ref}`, title, mode, buyer, destination: dest, exportDate, docs: [], checked: false, checking: false, findings: [], facts: {}, afters: {}, events: [], actions: [], calls: {},
    pack: null, packJob: false, exchange: null, status: "draft", stage: "03", created: iso(),
  };
}

function loadTruth(sh: Ship, rows: Row[]) {
  for (const r of rows) {
    if (sh.facts[r.key]) continue;
    sh.facts[r.key] = { value: r.truth, status: r.verified ? "verified" : "proposed", version: 1, versions: [{ version: 1, value: r.truth, status: r.verified ? "verified" : "proposed", changedBy: r.verified ? "rule:MASTER" : null, at: iso() }] };
  }
}

export class Sim {
  ships: Record<string, Ship> = {};
  history: ShipmentRow[] = [];
  messages: Message[] = [];
  org = { escalationProfile: "demo" as "demo" | "prod", callLanguage: "hinglish" as "hinglish" | "en" | "hi", hsModelUrl: null as string | null, demoClockOffsetMin: 0 };
  owner = false;
  empty: boolean;
  radarBase = Date.now();
  loose: SimDoc[] = [];
  nextRef = 121;

  constructor(empty = false) { this.empty = empty; this.seed(); }

  seed() {
    const buyer = (name: string, c: string) => ({ id: `par_${name.slice(0, 4)}`, name, country: c });
    this.ships = {
      "SHP-118": newShip("SHP-118", "T-shirts to Thames Street Apparel", "SEA", buyer("Thames Street Apparel Ltd", "GB"), { portCode: "GBFXT", country: "GB" }, "2026-12-20"),
      "SHP-119": newShip("SHP-119", "Fanless mini PCs to Rheinwerk Systeme", "SEA", buyer("Rheinwerk Systeme GmbH", "DE"), { portCode: "DEHAM", country: "DE" }, "2027-01-04"),
      "SHP-120": newShip("SHP-120", "Hex bolts to Hanami Trading", "AIR", buyer("Hanami Trading KK", "JP"), { portCode: "JPNRT", country: "JP" }, "2026-12-28"),
    };
    this.messages = [];
    this.loose = [{ ...mkDoc({ key: "PL", id: "doc_loose1", fileName: "IMG_2041.jpg", channel: "whatsapp", pages: 1 }, "classified", ""), shipmentRef: null, docTypeConfidence: 0.52, observationCount: 0,
      filing: { reason: "No PO, invoice or LC number found. The buyer name looks like Thames Street Apparel.", matchedKey: null } }];
    if (!this.empty) this.fillChecked(this.ships["SHP-118"]);
    this.history = this.makeHistory();
    for (const s of Object.values(this.ships)) { s.stage = s.ref === "SHP-118" ? "03" : "02"; }
  }

  private fillChecked(sh: Ship) {
    sh.docs = HERO_DOCS.map((d) => ({ ...mkDoc(d, "checked", sh.ref), observationCount: ROWS.filter((r) => r.cells[d.key]).length }));
    loadTruth(sh, ROWS);
    this.inboundMail(sh, sh.docs);
    sh.checked = true;
    sh.findings = heroFindings(sh.id);
    sh.status = "no_go"; sh.stage = "03";
    for (const d of sh.docs) {
      ev(sh, "document.received", { kind: "agent", id: "mailroom" }, { file: d.fileName, via: d.channel });
      ev(sh, "document.classified", { kind: "agent", id: "mailroom" }, { file: d.fileName, docType: d.docType, confidence: d.docTypeConfidence });
      ev(sh, "document.read", { kind: "agent", id: "reader" }, { file: d.fileName, facts: d.observationCount, docType: d.docType });
    }
    ev(sh, "check.completed", { kind: "agent", id: "examiner" }, { blockers: 5, warnings: 0 });
    for (const f of sh.findings) ev(sh, "finding.created", { kind: "agent", id: "examiner" }, { findingId: f.id, ruleId: f.ruleId, severity: f.severity, message: f.message });
  }

  reset() { SEQ += 100; this.seed(); }

  /* ---------- reads ---------- */
  ship(ref: string): Ship { const s = this.ships[ref]; if (!s) throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404); return s; }

  readiness(sh: Ship): Readiness {
    const open = sh.findings.filter((f) => f.status === "open");
    const blockers = open.filter((f) => f.severity === "blocker").map((f) => ({ findingId: f.id, ruleId: f.ruleId, message: f.message }));
    const dl = this.deadlines(sh).filter((d) => new Date(d.dueAt).getTime() > Date.now()).sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
    const inrs = open.filter((f) => f.impact.inr);
    return {
      verdict: sh.checking || (!sh.checked && sh.docs.length > 0) ? "checking" : !sh.checked ? "checking" : blockers.length ? "no_go" : "go",
      blockers, warnings: open.filter((f) => f.severity === "warning").length,
      inrAtRisk: inrs.reduce((a, f) => a + (f.impact.inr ?? 0), 0), inrVerified: inrs.length > 0 && inrs.every((f) => f.impact.verified),
      nextDeadline: dl ? { code: dl.code, dueAt: dl.dueAt } : null,
    };
  }
  row(sh: Ship): ShipmentRow {
    return { id: sh.id, ref: sh.ref, title: sh.title, status: sh.status, stage: sh.stage, mode: sh.mode, buyer: sh.buyer, destination: sh.destination, isHistory: false, exportDate: sh.exportDate, createdAt: sh.created, updatedAt: iso(), readiness: this.readiness(sh) };
  }

  deadlines(sh: Ship): Deadline[] {
    if (sh.ref !== "SHP-118" || !sh.docs.length) return sh.ref === "SHP-119" ? [{ code: "rodtep_end", label: "RoDTEP ends", dueAt: "2026-12-31T23:59:00+05:30", source: "CBIC Circ. 55/2026", shipmentRef: sh.ref }] : [];
    const hasBkg = sh.docs.some((d) => d.key === "BKG");
    const out: Deadline[] = [];
    if (hasBkg) out.push({ code: "si_cutoff", label: "SI cut-off", dueAt: iso(this.radarBase + 14 * 3_600_000), source: "Booking confirmation", shipmentRef: sh.ref, touchesBlocker: true });
    out.push({ code: "lc_latest_shipment", label: "LC latest shipment", dueAt: "2026-12-31T23:59:00+05:30", source: "LC field 44C", shipmentRef: sh.ref, touchesBlocker: sh.findings.some((f) => f.status === "open" && f.ruleId === "QTY-001") });
    out.push({ code: "lc_presentation", label: "LC presentation (21 days after shipment)", dueAt: "2027-01-10T17:00:00+05:30", source: "UCP 600 Art. 14(c)", shipmentRef: sh.ref });
    out.push({ code: "realisation", label: "Export proceeds realisation", dueAt: "2027-09-20T23:59:00+05:30", source: "FEMA 23(R)/2026-RB (9 months)", shipmentRef: sh.ref });
    return out;
  }

  matrix(sh: Ship): Matrix {
    const read = sh.docs.filter((d) => d.status === "read" || d.status === "checked");
    const keys = new Set(read.map((d) => d.key));
    const all = [...ROWS, ...(keys.has("CHK") ? CHK_ROWS : [])];
    const rows = all.filter((r) => (Object.keys(r.cells) as DocKey[]).some((k) => keys.has(k)));
    const cells: Matrix["cells"] = {};
    const truth: Matrix["truth"] = {};
    for (const r of rows) {
      const f = sh.facts[r.key] ?? { value: r.truth, status: "proposed" };
      truth[r.key] = { value: f.value, status: f.status };
      cells[r.key] = {};
      for (const k of Object.keys(r.cells) as DocKey[]) {
        if (!keys.has(k)) continue;
        const [raw, verdict, value] = r.cells[k]!;
        const cell: MatrixCell = { verdict, raw, value: value ?? raw, observationId: verdict === "unavailable" ? null : `obs_${k}_${r.key}` };
        const a = sh.afters[`${r.key}|${k}`];
        if (a) cell.after = a;
        cells[r.key][docId(k)] = cell;
      }
    }
    // after a CHA checklist decision the CHK document is third-party: its value stays; sources differ
    return { facts: rows.map((r) => r.key), truth, documents: read.map(({ key: _k, ...d }) => d), cells };
  }

  observations(sh: Ship, id: string): Observation[] {
    const d = sh.docs.find((x) => x.id === id);
    if (!d) throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404);
    const rows = [...ROWS, ...CHK_ROWS].filter((r) => r.cells[d.key] && r.cells[d.key]![1] !== "unavailable");
    const lay = d.key === "PL" || d.key === "PO" ? null : evPage(d.key);
    return rows.map((r) => {
      const [raw, , value] = r.cells[d.key]!;
      let evidence: Observation["evidence"];
      if (d.key === "PL") evidence = PL_CELLS[r.key] ? [{ kind: "cell", documentId: id, sheet: PL_SHEET, ref: PL_CELLS[r.key] }] : [];
      else if (d.key === "PO") evidence = PO_EMAIL_LINE[r.key] !== undefined ? [{ kind: "email", documentId: id, line: PO_EMAIL_LINE[r.key], charStart: 0, charEnd: PO_LINES[PO_EMAIL_LINE[r.key]].length }] : [];
      else {
        const b = lay!.boxes[r.key];
        evidence = b && raw ? [d.key === "SUPINV"
          ? { kind: "image", documentId: id, page: 1, bbox: [b[0] * SCALE, b[1] * SCALE, b[2] * SCALE, b[3] * SCALE], tokenIds: [] }
          : { kind: "pdf", documentId: id, page: 1, bbox: b, tokenIds: [] }] : [];
      }
      return { id: `obs_${d.key}_${r.key}`, documentId: id, shipmentId: sh.id, factKey: r.key, lineNo: null, raw, value, confidence: d.key === "SUPINV" ? 0.82 : 0.99, grounded: raw !== "", evidence, readers: d.key === "SUPINV" ? ["ocr", "vision"] : ["text"] } as Observation;
    });
  }

  text(sh: Ship, id: string): DocText {
    const d = sh.docs.find((x) => x.id === id);
    if (!d) throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404);
    if (d.key === "PL") {
      const cells: DocText["cells"] = { [PL_SHEET]: {} };
      for (const [a1, v] of Object.entries(PL_GRID)) cells[PL_SHEET][a1] = { v };
      return { format: "xlsx", pages: [{ n: 1 }], cells };
    }
    if (d.key === "PO") return { format: "email", pages: [{ n: 1 }], lines: PO_LINES };
    if (d.key === "SUPINV") return { format: "image", pages: [{ n: 1, widthPx: PAGE_W * SCALE, heightPx: PAGE_H * SCALE }] };
    return { format: "pdf", pages: [{ n: 1, widthPt: PAGE_W, heightPt: PAGE_H }] };
  }
  pageUrl(sh: Ship, id: string): string {
    const d = sh.docs.find((x) => x.id === id);
    return d ? svgUrl(evPage(d.key).svg) : "";
  }

  makeHistory(): ShipmentRow[] {
    const rows: ShipmentRow[] = [];
    let n = 1;
    for (const b of HIST_BUYERS) {
      for (let i = 0; i < b.n; i++) {
        const year = b.years[i % b.years.length];
        const mo = ((i * 5 + n) % 12) + 1;
        const ref = `SHP-${String(n).padStart(3, "0")}`;
        rows.push({
          id: `shp_${ref}`, ref, title: `${b.hs} to ${b.name}`, status: "closed", stage: "07", mode: b.hs === "7318" || b.hs === "8471" ? "AIR" : "SEA",
          buyer: { id: `par_${b.name.slice(0, 4)}`, name: b.name, country: b.country }, destination: { portCode: b.port, country: b.country }, isHistory: true,
          exportDate: `${year}-${String(mo).padStart(2, "0")}-${String(8 + ((i * 3) % 18)).padStart(2, "0")}`, createdAt: iso(), updatedAt: iso(),
          readiness: { verdict: "go", blockers: [], warnings: 0, inrAtRisk: 0, inrVerified: true, nextDeadline: null },
        });
        n++;
      }
    }
    return rows;
  }

  /* ---------- the staged pipeline (what the desk shows) ---------- */
  async ingest(sh: Ship, names: string[]): Promise<SimDoc[]> {
    const out: SimDoc[] = [];
    for (const raw of names) {
      const lower = raw.toLowerCase();
      const hero = [...HERO_DOCS, CHK_DOC].find((d) => d.fileName === lower) ?? [...HERO_DOCS, CHK_DOC].find((d) => /^\d\d-/.test(lower) && d.fileName.slice(0, 3) === lower.slice(0, 3));
      if (sh.docs.some((d) => d.fileName === (hero?.fileName ?? raw))) continue;
      const doc: SimDoc = hero ? mkDoc(hero, "received", sh.ref) : { ...mkDoc({ key: "PO" as DocKey, id: `doc_x${Date.now()}${out.length}`, fileName: raw, channel: "upload", pages: 1 }, "received", sh.ref), docType: "OTHER", docTypeConfidence: 0.41 };
      doc.channel = hero?.channel ?? "upload";
      sh.docs.push(doc);
      ev(sh, "document.received", { kind: "agent", id: "mailroom" }, { file: doc.fileName, via: doc.channel });
      out.push(doc);
    }
    this.inboundMail(sh, out);
    if (sh.status === "draft") { sh.status = "intake"; sh.stage = "03"; }
    sh.checking = true; sh.checked = false;
    void this.runPipeline(sh, out);
    return out;
  }

  /** the emails these documents arrived in (SPEC §9.4: `+niryatiq` is ingested) */
  inboundMail(sh: Ship, docs: SimDoc[]) {
    const groups: { subject: string; from: string; keys: DocKey[]; body: string }[] = [
      { subject: "PO TSA-PO-7781 - 5,000 crew-neck T-shirts", from: "Thames Street Apparel <orders@thamesstreet.example>", keys: ["PO"], body: PO_LINES.slice(4).join("\n") },
      { subject: "SHP-118 documents: invoice, packing list, SI, GST invoice, LC, booking", from: "Priya <priya@ramesh-exports.example>", keys: ["CI", "PL", "SI", "GSTINV", "LC", "BKG"], body: "Hi, the documents for the Thames Street shipment are attached.\nPriya" },
      { subject: "Draft shipping bill checklist SHP-118", from: "Kumar Clearing <kumar@cha.example>", keys: ["CHK"], body: "Please find the checklist for your review before we file.\nKumar Clearing" },
    ];
    for (const g of groups) {
      const mine = docs.filter((d) => g.keys.includes(d.key));
      if (!mine.length) continue;
      const id = `msg_in_${g.keys[0]}`;
      if (this.messages.some((m) => m.id === id)) continue;
      mine.forEach((d) => (d.messageId = id));
      this.messages.push({ id, direction: "in", mailboxRole: "exporter", from: g.from, to: ["niryatiq@example.org"], subject: g.subject, at: iso(), documentIds: mine.map((d) => d.id), shipmentRef: sh.ref, body: g.body });
    }
  }

  createShipment(title: string, buyerId?: string): ShipmentRow {
    const ref = `SHP-${this.nextRef++}`;
    const sh = newShip(ref, title, "SEA", buyerId ? { id: buyerId, name: "Thames Street Apparel Ltd", country: "GB" } : null, null, null);
    sh.stage = "02";
    this.ships[ref] = sh;
    return this.row(sh);
  }

  setLooseType(id: string, docType: string) {
    const d = this.loose.find((x) => x.id === id) ?? Object.values(this.ships).flatMap((x) => x.docs).find((x) => x.id === id);
    if (!d) throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404);
    d.docType = docType as SimDoc["docType"]; d.docTypeConfidence = 1; d.status = "classified";
    return d;
  }
  fileLoose(id: string, to: { shipment: string } | { newShipment: { title: string; buyerPartyId?: string } }) {
    const i = this.loose.findIndex((x) => x.id === id);
    if (i < 0) throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404);
    const sh = "shipment" in to ? this.ship(to.shipment) : this.ships[this.createShipment(to.newShipment.title, to.newShipment.buyerPartyId).ref];
    const [d] = this.loose.splice(i, 1);
    d.shipmentRef = sh.ref; d.status = "read"; d.filing = { reason: "Filed by you", matchedKey: null };
    sh.docs.push(d);
    ev(sh, "document.filed", { kind: "user", id: "ramesh" }, { file: d.fileName });
    return d;
  }

  private async runPipeline(sh: Ship, docs: SimDoc[]) {
    for (const d of docs) {
      await wait(READ_MS * 0.6);
      d.status = "classified";
      ev(sh, "document.classified", { kind: "agent", id: "mailroom" }, { file: d.fileName, docType: d.docType, confidence: d.docTypeConfidence });
    }
    for (const d of docs) {
      await wait(READ_MS);
      if (d.docType === "OTHER") { d.status = "checked"; ev(sh, "document.read", { kind: "agent", id: "reader" }, { file: d.fileName, facts: 0, docType: "OTHER" }); continue; }
      d.status = "read";
      d.observationCount = [...ROWS, ...CHK_ROWS].filter((r) => r.cells[d.key]).length;
      loadTruth(sh, d.key === "CHK" ? CHK_ROWS : ROWS);
      ev(sh, "document.read", { kind: "agent", id: "reader" }, { file: d.fileName, facts: d.observationCount, docType: d.docType });
    }
    await wait(READ_MS * 1.4);
    const isChk = docs.some((d) => d.key === "CHK");
    if (isChk) {
      const fresh = chaFindings(sh.id);
      sh.findings.push(...fresh);
      sh.status = "cha_back";
      docs.forEach((d) => (d.status = "checked"));
      for (const f of fresh) ev(sh, "finding.created", { kind: "agent", id: "examiner" }, { findingId: f.id, ruleId: f.ruleId, severity: f.severity, message: f.message });
      this.createChaAction(sh);
    } else if (sh.docs.filter((d) => d.status === "read" || d.status === "checked").length >= 8 || sh.docs.length >= 6) {
      if (!sh.findings.length) { sh.findings = heroFindings(sh.id); }
      sh.docs.forEach((d) => { if (d.status === "read") d.status = "checked"; });
      sh.status = "no_go"; sh.stage = "03";
      ev(sh, "check.completed", { kind: "agent", id: "examiner" }, { blockers: sh.findings.filter((f) => f.severity === "blocker" && f.status === "open").length, warnings: 0 });
      for (const f of sh.findings) ev(sh, "finding.created", { kind: "agent", id: "examiner" }, { findingId: f.id, ruleId: f.ruleId, severity: f.severity, message: f.message });
    }
    sh.checked = true; sh.checking = false;
  }

  /* ---------- decisions ---------- */
  decide(sh: Ship, fid: string, body: { decision: "accept" | "override" | "dismiss" | "reopen"; value?: unknown; reason?: string }) {
    const f = sh.findings.find((x) => x.id === fid);
    if (!f) throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404);
    if (body.decision === "reopen") { // same contract as the real API (W1.4): facts back one version, finding open again
      if (f.status === "open") throw new NqError("E_VALIDATION", "That finding is already open.", 400);
      if (!(f.ruleId.startsWith("CHA") || f.ruleId === "SCH-001")) for (const key of f.factKeys) {
        const fact = sh.facts[key];
        if (fact && fact.versions.length > 1) this.restore(sh, key, fact.versions[fact.versions.length - 2].version);
        for (const a of Object.keys(sh.afters)) if (a.startsWith(`${key}|`)) delete sh.afters[a];
      }
      f.status = "open"; f.resolvedAt = null;
      if (f.severity === "blocker" && sh.status === "go") sh.status = "no_go";
      ev(sh, "finding.decided", { kind: "user", id: "ramesh" }, { findingId: f.id, ruleId: f.ruleId, decision: "reopen" });
      return { finding: f, changedFacts: [...f.factKeys], verdicts: [] as Array<{ factKey: string; documentId: string; verdict: "match" }>, readiness: this.readiness(sh) };
    }
    if (f.status !== "open") throw new NqError("E_ACTION_USED", "Already decided.", 409);
    const changed: string[] = [];
    if (body.decision === "dismiss") { f.status = "dismissed"; if (!body.reason?.trim()) throw new NqError("E_VALIDATION", "A reason is required to dismiss.", 422); }
    else {
      const value = body.decision === "accept" ? f.suggestion?.proposed : body.value;
      if (body.decision === "override" && (!body.reason || body.reason.trim().length < 5)) throw new NqError("E_VALIDATION", "Give a reason of at least 5 characters.", 422);
      f.status = body.decision === "accept" ? "accepted" : "overridden";
      if (f.ruleId.startsWith("CHA") || f.ruleId === "SCH-001") { /* third-party document: nothing in the truth record changes */ }
      else for (const key of f.factKeys) {
        const fact = sh.facts[key];
        const v = key.endsWith("hs_code") ? (value as string) : value;
        fact.version += 1; fact.value = v; fact.status = "verified";
        fact.versions.push({ version: fact.version, value: v, status: "verified", changedBy: "user:ramesh", at: iso() });
        changed.push(key);
        const row = [...ROWS, ...CHK_ROWS].find((r) => r.key === key);
        for (const k of Object.keys(row?.cells ?? {}) as DocKey[]) {
          const cell = row!.cells[k]!;
          if (cell[1] === "match" || !sh.docs.some((d) => d.key === k)) continue;
          sh.afters[`${key}|${k}`] = { value: v, verdict: "match", reason: OWN.includes(k) ? "regenerates" : "source_differs" };
        }
      }
    }
    f.resolvedAt = iso();
    ev(sh, "finding.decided", { kind: "user", id: "ramesh" }, { findingId: f.id, ruleId: f.ruleId, decision: body.decision });
    for (const k of changed) ev(sh, "fact.verified", { kind: "user", id: "ramesh" }, { factKey: k, version: sh.facts[k].version });
    if (!sh.findings.some((x) => x.status === "open" && x.severity === "blocker")) { sh.status = sh.status === "cha_back" ? "cha_back" : "go"; ev(sh, "shipment.status", { kind: "system", id: "examiner" }, { status: "go" }); }
    const verdicts: Record<string, Record<string, "match">> = {};
    for (const k of changed) verdicts[k] = Object.fromEntries(Object.entries(sh.afters).filter(([a]) => a.startsWith(`${k}|`)).map(([a]) => [docId(a.split("|")[1] as DocKey), "match" as const]));
    return { finding: f, changedFacts: changed, verdicts: Object.entries(verdicts).flatMap(([factKey, byDoc]) => Object.entries(byDoc).map(([documentId, verdict]) => ({ factKey, documentId, verdict }))), readiness: this.readiness(sh) };
  }

  restore(sh: Ship, key: string, version: number) {
    const fact = sh.facts[key];
    const v = fact?.versions.find((x) => x.version === version);
    if (!fact || !v) throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404);
    fact.version += 1; fact.value = v.value; fact.status = v.status;
    fact.versions.push({ version: fact.version, value: v.value, status: v.status, changedBy: "user:ramesh", at: iso() });
    for (const k of Object.keys(sh.afters).filter((a) => a.startsWith(`${key}|`))) delete sh.afters[k];
    for (const f of sh.findings.filter((x) => x.factKeys.includes(key) && x.status !== "open")) { f.status = "open"; f.resolvedAt = null; }
    ev(sh, "fact.restored", { kind: "user", id: "ramesh" }, { factKey: key, version: fact.version, from: version });
    sh.status = "no_go";
  }

  /* ---------- pack + handoff ---------- */
  async generatePack(sh: Ship) {
    const blockers = sh.findings.filter((f) => f.status === "open" && f.severity === "blocker");
    if (blockers.length) throw new NqError("E_BLOCKERS_OPEN", "Fix the blockers first.", 409, { blockers: blockers.map((b) => ({ findingId: b.id, ruleId: b.ruleId, message: b.message })) });
    if (sh.packJob) return { jobId: "job_pack" };
    sh.packJob = true; sh.pack = [];
    const kinds = ["CI", "PL_PDF", "PL_XLSX", "SI", "CHA_SHEET", "GST_ENDORSE", "SCHEME_DECL", "COO_DATA", "SHIP_ADVICE", "BOE_DRAFT"] as const; // BOE_DRAFT only for LC shipments, as T3 writes it (all three canned shipments carry an LC)
    void (async () => {
      for (const k of kinds) {
        await wait(380);
        sh.pack!.push({ id: `gen_${k}`, genKind: k, version: 1, factsHash: "9f2c41ab", documentId: `doc_gen_${k}`, fileName: `${k.toLowerCase()}-${sh.ref}-v1.${k === "PL_XLSX" ? "xlsx" : "pdf"}`, createdAt: iso(), needsRegen: false, valueCheck: { checked: 14 + kinds.indexOf(k) * 3, differences: 0 } });
      }
      sh.status = "pack_ready"; sh.stage = "04";
      ev(sh, "pack.generated", { kind: "agent", id: "clerk" }, { documents: kinds.length, differences: 0 });
      sh.packJob = false;
    })();
    return { jobId: "job_pack" };
  }

  async buildExchange(sh: Ship) {
    await wait(500);
    const files = (sh.pack ?? []).map((g, i) => ({ name: g.fileName, sha256: hash(g.fileName + i), bytes: 18_000 + i * 3_400 }));
    files.push({ name: "exchange.json", sha256: hash("exchange.json"), bytes: 6_240 });
    sh.exchange = { version: 1, factsHash: "9f2c41ab", downloadUrl: "#", manifest: { files, schema: "exchange.v1", sbFields: 48, sbFieldsWithEvidence: 48 } };
    const a: Action = { id: "act_handoff", shipmentId: sh.id, shipmentRef: sh.ref, type: "handoff_exchange", summary: "Send the Exchange package for SHP-118 to Kumar Clearing: 9 documents, 5,000 pieces, USD 17,000.00, gross 1,840 kg, HS 6109.10.00, schemes RoSCTL and drawback.", status: "pending", expiresAt: iso(Date.now() + 24 * 3_600_000), createdBy: "clerk" };
    sh.actions = sh.actions.filter((x) => x.id !== a.id); sh.actions.push(a);
    ev(sh, "exchange.built", { kind: "agent", id: "clerk" }, { files: files.length });
    ev(sh, "action.created", { kind: "agent", id: "clerk" }, { actionId: a.id, type: a.type });
    return { jobId: "job_exchange" };
  }

  /* ---------- actions, ladder, call ---------- */
  createChaAction(sh: Ship) {
    const a: Action = {
      id: "act_cha", shipmentId: sh.id, shipmentRef: sh.ref, type: "send_cha_corrections", status: "pending", createdBy: "examiner",
      summary: "Email Kumar Clearing two corrections for SHP-118: unit of quantity PCS (not KGS) on both items, and add the RoSCTL claim line.",
      expiresAt: iso(Date.now() + 24 * 3_600_000), ladder: { step: "in_app", nextAt: iso(Date.now() + 9000) },
    };
    sh.actions.push(a);
    ev(sh, "action.created", { kind: "agent", id: "examiner" }, { actionId: a.id, type: a.type });
    void this.ladder(sh, a);
  }

  private async ladder(sh: Ship, a: Action) {
    await wait(9000);
    if (a.status !== "pending") return;
    a.ladder = { step: "email", nextAt: iso(Date.now() + 9000) };
    this.messages.push({ id: `msg_${SEQ}`, direction: "out", mailboxRole: "exporter", from: "NiryatIQ", to: ["ramesh@example.org"], subject: "SHP-118: two corrections need your OK", at: iso(), documentIds: [], shipmentRef: sh.ref, body: a.summary });
    ev(sh, "dispatcher.email.sent", { kind: "agent", id: "dispatcher" }, { actionId: a.id, to: "owner" });
    await wait(9000);
    if (a.status !== "pending") return;
    a.ladder = { step: "voice", nextAt: null };
    const call: Call = { id: "call_1", actionId: a.id, status: "dry_run", dryRun: true, toLast4: "0000", startedAt: iso() };
    const events: CallEvent[] = [];
    sh.calls[a.id] = { call, events };
    const say = (textHi: string, textEn: string) => events.push({ seq: events.length + 1, kind: "said", textHi, textEn, at: iso() });
    say("Namaste Ramesh ji, main NiryatIQ se bol raha hoon.", "Hello Ramesh, this is NiryatIQ.");
    say("SHP-118 ke liye Kumar Clearing ko do correction bhejne hain: unit PCS karna hai, aur RoSCTL line jodni hai.", "Two corrections to send Kumar Clearing for SHP-118: set the unit to PCS and add the RoSCTL line.");
    say("Bhej doon? Haan bolein ya ek dabayein.", "Shall I send them? Say yes or press 1.");
    ev(sh, "call.started", { kind: "agent", id: "dispatcher" }, { actionId: a.id, dryRun: true });
  }

  simulate(sh: Ship, actionId: string, answer: string) {
    const a = sh.actions.find((x) => x.id === actionId);
    const c = sh.calls[actionId];
    if (!a || !c) throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404);
    if (a.status !== "pending") throw new NqError(a.status === "expired" ? "E_ACTION_EXPIRED" : "E_ACTION_USED", "Already decided.", 409);
    const yes = /^(1|haan|haa|ha|ji|yes|bhej|send|ok|theek)/i.test(answer.trim()) || /bhej|haan/i.test(answer);
    c.events.push({ seq: c.events.length + 1, kind: "heard", textHi: answer, textEn: yes ? "Yes, send it." : "No.", confidence: 0.93, at: iso() });
    c.call.status = "in_progress";
    if (!yes) { c.events.push({ seq: c.events.length + 1, kind: "said", textHi: "Theek hai, screen pe reminder chhod diya hai.", textEn: "Okay, I left a reminder on screen.", at: iso() }); c.call.status = "completed"; return; }
    c.events.push({ seq: c.events.length + 1, kind: "said", textHi: "Theek hai, bhej diya. Dhanyavaad.", textEn: "Done, sent. Thank you.", at: iso() });
    c.call.status = "completed"; c.call.endedAt = iso();
    this.approve(sh, actionId, "voice");
  }

  approve(sh: Ship, id: string, channel: "app" | "api" | "voice" = "app") {
    const a = sh.actions.find((x) => x.id === id);
    if (!a) throw new NqError("E_NOT_FOUND", "We couldn't find that.", 404);
    if (a.status !== "pending") throw new NqError("E_ACTION_USED", "Already decided.", 409);
    if (Date.parse(a.expiresAt) < Date.now()) { a.status = "expired"; throw new NqError("E_ACTION_EXPIRED", "That approval expired. Ask again from the screen.", 410); }
    a.status = "executed"; a.decidedChannel = channel; a.decidedAt = iso(); a.executedAt = iso(); if (a.ladder) a.ladder = { step: "stopped" };
    ev(sh, "action.approved", { kind: "user", id: "ramesh" }, { actionId: a.id, channel, type: a.type });
    ev(sh, "action.executed", { kind: "agent", id: "dispatcher" }, { actionId: a.id, type: a.type });
    if (a.type === "send_cha_corrections") {
      for (const f of sh.findings.filter((x) => x.ruleId.startsWith("CHA") || x.ruleId === "SCH-001")) { f.status = "resolved"; f.resolvedAt = iso(); ev(sh, "finding.resolved", { kind: "system", id: "dispatcher" }, { findingId: f.id }); }
      this.messages.push({ id: `msg_${++SEQ}`, direction: "out", mailboxRole: "cha", from: "NiryatIQ", to: ["kumar@cha.example"], subject: "SHP-118: corrections to the draft shipping bill", at: iso(), documentIds: [], shipmentRef: sh.ref, body: "Unit of quantity: PCS (not KGS) on items 1 and 2.\nAdd RoSCTL claim line (chapter 61).\nEvidence links attached." });
    } else if (a.type === "handoff_exchange") {
      for (const f of Object.values(sh.facts)) f.status = "locked";
      sh.status = "handed_off"; sh.stage = "04";
      this.messages.push({ id: `msg_${++SEQ}`, direction: "out", mailboxRole: "cha", from: "NiryatIQ", to: ["kumar@cha.example"], subject: "SHP-118: Exchange package v1", at: iso(), documentIds: [], shipmentRef: sh.ref, body: "Exchange package v1 attached: 9 documents, manifest with SHA-256 hashes." });
    }
    return a;
  }
}

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, "0").repeat(8); };
