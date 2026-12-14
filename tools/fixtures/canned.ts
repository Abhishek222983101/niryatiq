/**
 * Canned SHP-118 (D-F24): the hero shipment as it looks after documents 01-08 are read and checked, in the EXACT row shapes the real
 * pipeline writes. T2 builds the whole workspace against it before P3/P4 exist; at I1 the real pipeline replaces the data, not the code.
 * It is derived (not hand-typed) from the golden labels: truth by SPEC §3 authority order, verdicts by SPEC §6.2, grouping by §6.3.
 * Impact figures use ASSUMED constants and are labelled `verified:false`; where a rate is unknown no ₹ figure is shown (never invented).
 */
import { compareObservation, factDef, parseLineKey, requiredFacts } from "../../src/lib/canon/fields";
import { parseXlsx } from "../../src/lib/agents/reader/xlsx";
import { parseEmail } from "../../src/lib/agents/reader/email";
import type { DocText } from "../../src/lib/agents/reader/types";
import { add, dec, mul, toString } from "../../src/lib/core/decimal";
import type { DocType, Evidence, FactStatus } from "../../src/lib/core/types";
import type { Golden, Output } from "./generate";
import { EXPORTER, bySlug } from "./shipments";
import * as F from "./format";

const REF = "SHP-118";
const T0 = Date.parse("2026-12-12T09:05:00Z");
const at = (sec: number) => new Date(T0 + sec * 1000).toISOString();

export type CannedObs = { key: string; doc: string; factKey: string; lineNo: number | null; raw: string; value: unknown; confidence: number; grounded: boolean; evidence: Array<Omit<Evidence, "documentId"> & { doc: string }>; readers: string[]; alt?: { raw: string; value: unknown; reader: "ocr" | "vision" } };
export type Canned = {
  version: 1; shipment: string; generatedFrom: string;
  messages: Array<{ key: string; channel: "email" | "whatsapp"; direction: "in"; mailboxRole: "exporter" | "buyer" | null; from: string; to: string[]; subject: string | null; messageId: string; at: string; docs: string[] }>;
  documents: Array<{ key: string; docType: DocType; fileName: string; mime: string; bytes: number; sha256: string; pages: number | null; channel: "email" | "whatsapp"; confidence: number; signals: string[]; message: string; filingKey: string; createdAt: string }>;
  /** parsed text exactly as the real Reader stores it (src/lib/agents/reader/store.ts) */
  docTexts: Array<{ doc: string; text: DocText }>;
  observations: CannedObs[];
  facts: Array<{ factKey: string; value: unknown; status: FactStatus; authority: string; sourceObs: string | null; verifiedBy: string | null }>;
  verdicts: Array<{ factKey: string; doc: string; verdict: string; obs: string | null; refObs: string | null }>;
  lineGroups: Array<{ idx: number; members: Array<{ doc: string; lineNo: number }> }>;
  findings: Array<{
    key: string; ruleId: string; severity: "blocker" | "warning" | "info"; factKeys: string[]; obs: string[]; message: string;
    impact: { inr?: number; delayDays?: number; basis: string; verified: boolean }; source: { label: string; verified: boolean };
    related: Array<{ ruleId: string; message: string; obs: string[] }>;
    suggestion: { factKey: string; proposed: unknown; authority: { docType: string; doc?: string; reason: string }; alternatives: Array<{ value: unknown; when: string }>; effect: { regenerates: string[]; notifies: string[] } };
  }>;
  deadlines: Array<{ code: string; dueAt: string; source: string }>;
  events: Array<{ at: string; type: string; actor: { kind: "agent" | "user" | "system"; id: string }; data: Record<string, unknown> }>;
};

const MIME: Record<string, string> = { pdf: "application/pdf", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", jpg: "image/jpeg", eml: "message/rfc822" };
const SIGNALS: Record<string, string[]> = {
  PO: ["email from buyer", "PURCHASE ORDER number in body"], CI: ["title: COMMERCIAL INVOICE", "Exporter + IEC block"], PL: ["title: PACKING LIST", "carton ranges"], SI: ["title: SHIPPING INSTRUCTIONS", "SI cut-off"],
  GSTINV: ["title: TAX INVOICE", "GSTIN + IGST"], LC: ["MT700 tags :20: :31D: :45A:"], BKG: ["title: BOOKING CONFIRMATION"], SUPINV: ["title: TAX INVOICE", "supplier GSTIN differs from exporter"],
};

export async function buildCanned(outputs: Output[]): Promise<Canned> {
  const ship = bySlug(REF);
  const goldens = new Map<string, Golden>(outputs.filter((o) => o.ref === REF).flatMap((o) => o.golden).map((g) => [g.file, g]));
  const bytesOf = (file: string): Buffer => { const o = outputs.find((x) => x.ref === REF && x.file === file); if (!o) throw new Error(`canned: ${file} not generated`); return o.bytes; };
  const docDefs = ship.docs.filter((d) => d.via !== "cha_back"); // documents 01-08; the CHA checklist arrives later (cha_back step)
  const docType = new Map(docDefs.map((d) => [d.file, d.docType]));

  // ---- messages + documents
  const messages: Canned["messages"] = [
    { key: "m-po", channel: "email", direction: "in", mailboxRole: "buyer", from: "Thames Street Apparel <procurement@thames-street-apparel-ltd.example>", to: ["desk+niryatiq@example.test"], subject: "Purchase order TSA-PO-7781", messageId: `<${REF}.po@fixtures.example>`, at: at(0), docs: ["01-po.eml"] },
    { key: "m-docs", channel: "email", direction: "in", mailboxRole: "exporter", from: "Priya <priya@ramesh-exports.example>", to: ["desk+niryatiq@example.test"], subject: "Documents for SHP-118", messageId: `<${REF}.docs@fixtures.example>`, at: at(95), docs: ["02-ci.pdf", "03-pl.xlsx", "04-si.pdf", "05-gstinv.pdf", "06-lc.pdf", "07-bkg.pdf"] },
    { key: "m-wa", channel: "whatsapp", direction: "in", mailboxRole: null, from: "WhatsApp: Priya", to: ["WhatsApp sandbox"], subject: null, messageId: "SM-fixture-0001", at: at(210), docs: ["08-supinv.jpg"] },
  ];
  const documents: Canned["documents"] = docDefs.map((d, i) => {
    const bytes = bytesOf(d.file);
    const msg = messages.find((m) => m.docs.includes(d.file))!;
    return {
      key: d.file, docType: d.docType, fileName: d.file, mime: MIME[d.file.split(".").pop()!], bytes: bytes.length, sha256: goldens.get(d.file)!.sha256, pages: d.file.endsWith(".xlsx") || d.file.endsWith(".eml") ? null : 1,
      channel: msg.channel, confidence: d.template === "supinv_photo" ? 0.88 : 0.97, signals: SIGNALS[d.docType] ?? [], message: msg.key, filingKey: "ref.po_no = TSA-PO-7781", createdAt: at(msg.docs.length && msg.at ? (Date.parse(msg.at) - T0) / 1000 + i : i),
    };
  });

  // ---- observations (one per printed fact; PL cells carry real cell evidence, other formats stay empty until P3.1)
  const observations: CannedObs[] = [];
  for (const d of docDefs) {
    for (const [factKey, f] of Object.entries(goldens.get(d.file)!.facts)) {
      const lk = parseLineKey(factKey);
      const photo = d.template === "supinv_photo";
      observations.push({
        key: `${d.file}:${factKey}`, doc: d.file, factKey, lineNo: lk ? lk.index : null, raw: f.raw, value: f.value, confidence: photo ? 0.86 : 0.97, grounded: true,
        evidence: f.where ? [{ kind: "cell", doc: d.file, sheet: f.where.sheet, ref: f.where.ref } as never] : [], readers: photo ? ["ocr", "vision", "llm"] : ["text", "llm"],
        ...(photo && factKey === "ref.supplier_invoice_no" ? { alt: { raw: "SMK/2026/O457", value: "SMK/2026/O457", reader: "ocr" as const } } : {}),
      });
    }
  }
  const obsBy = new Map<string, CannedObs>(observations.map((o) => [o.key, o]));
  const obsFor = (type: DocType, factKey: string): CannedObs | undefined => { for (const [file, t] of docType) if (t === type && obsBy.has(`${file}:${factKey}`)) return obsBy.get(`${file}:${factKey}`); return undefined; };

  // ---- truth record by SPEC §3 authority order
  const allKeys = [...new Set(observations.map((o) => o.factKey))];
  const master: Record<string, unknown> = { "exporter.name": EXPORTER.name, "exporter.address": EXPORTER.address, "exporter.iec": EXPORTER.iec, "exporter.gstin": EXPORTER.gstin, "exporter.ad_code": EXPORTER.adCode, "comp.igst_mode": ship.facts["comp.igst_mode"] };
  for (let i = 0; ship.facts[`lines[${i}].hs_code`] !== undefined; i++) master[`lines[${i}].hs_code`] = ship.facts[`lines[${i}].hs_code`];
  type Truth = { value: unknown; raw?: string; authority: string; obsKey: string | null; status: FactStatus; by: string | null };
  const truth = new Map<string, Truth>();
  const nLines = Object.keys(master).filter((k) => /^lines\[\d+\]\.hs_code$/.test(k)).length;
  const resolve = (key: string): Truth | undefined => {
    if (truth.has(key)) return truth.get(key);
    const def = factDef(key);
    if (!def) return undefined;
    for (const a of def.authority) {
      if (a === "MASTER" && key in master) return { value: master[key], authority: "MASTER", obsKey: null, status: "verified", by: "master:org" };
      if (a === "COMPUTED") {
        if (key === "totals.qty") { let sum = dec(0); for (let i = 0; i < nLines; i++) sum = add(sum, dec(String(resolve(`lines[${i}].qty`)!.value))); return { value: toString(sum), authority: "COMPUTED", obsKey: null, status: "proposed", by: null }; }
        const m = key.match(/^lines\[(\d+)\]\.amount$/);
        if (m) { const q = resolve(`lines[${m[1]}].qty`)!, p = resolve(`lines[${m[1]}].unit_price`)!; return { value: Number(toString(mul(mul(dec(String(q.value)), dec(String(p.value))), dec(100)))), authority: "COMPUTED", obsKey: null, status: "proposed", by: null }; }
        if (key === "totals.amount") { let s = 0; for (let i = 0; i < nLines; i++) s += Number(resolve(`lines[${i}].amount`)!.value); return { value: s, authority: "COMPUTED", obsKey: null, status: "proposed", by: null }; }
        continue;
      }
      const o = obsFor(a as DocType, key);
      if (o) return { value: o.value, raw: o.raw, authority: a, obsKey: o.key, status: "proposed", by: null };
    }
    const any = observations.find((o) => o.factKey === key); // required nowhere in the authority list: first document that has it
    return any ? { value: any.value, raw: any.raw, authority: docType.get(any.doc)!, obsKey: any.key, status: "proposed", by: null } : undefined;
  };
  for (const k of [...allKeys, ...Object.keys(master)]) { const t = resolve(k); if (t) truth.set(k, t); }
  // the GST invoice must carry the commercial invoice number: its reference is ref.invoice_no (SPEC §3, DOC-002)
  const inv = truth.get("ref.invoice_no")!;
  truth.set("ref.gst_invoice_no", { value: inv.value, raw: inv.raw, authority: "CI", obsKey: inv.obsKey, status: "proposed", by: null });

  const facts: Canned["facts"] = [...truth.entries()].filter(([k]) => factDef(k)).map(([factKey, t]) => ({ factKey, value: t.value, status: t.status, authority: t.authority, sourceObs: t.obsKey, verifiedBy: t.by }));

  // ---- verdicts (SPEC §6.2): every observation vs its reference, plus required-but-absent as `unavailable`
  const verdicts: Canned["verdicts"] = [];
  const have = new Set<string>();
  for (const o of observations) {
    const t = truth.get(o.factKey);
    if (!t) continue;
    const isRef = t.obsKey === o.key;
    verdicts.push({ factKey: o.factKey, doc: o.doc, verdict: isRef ? "match" : compareObservation(o.factKey, { raw: o.raw, value: o.value }, { raw: t.raw, value: t.value }), obs: o.key, refObs: isRef ? null : t.obsKey });
    have.add(`${o.doc}|${o.factKey}`);
  }
  for (const d of docDefs) {
    for (const def of requiredFacts(d.docType)) {
      const keys = def.key.includes("[i]") ? Array.from({ length: nLines }, (_, i) => def.key.replace("[i]", `[${i}]`)) : [def.key];
      for (const k of keys) if (truth.has(k) && !have.has(`${d.file}|${k}`) && ship.facts[k] !== undefined) verdicts.push({ factKey: k, doc: d.file, verdict: "unavailable", obs: null, refObs: truth.get(k)!.obsKey });
    }
  }

  // ---- line groups: same line index across documents that print lines
  const lineGroups: Canned["lineGroups"] = Array.from({ length: nLines }, (_, idx) => ({
    idx, members: docDefs.filter((d) => observations.some((o) => o.doc === d.file && o.lineNo === idx)).map((d) => ({ doc: d.file, lineNo: idx })),
  }));

  // ---- findings: the five hero blockers with their suggestions and related checks (SCENARIOS §2)
  const o = (file: string, key: string): string => { const k = `${file}:${key}`; if (!obsBy.has(k)) throw new Error(`canned: no observation ${k}`); return k; };
  const FX = 84, fob = 17000 * FX, delay = (days: number) => Math.round((days * fob * 0.1) / 365), feeInr = 60 * FX;
  const lcDisc = feeInr + delay(7);
  const ASSUMED = "ASSUMED constants, not verified";
  const findings: Canned["findings"] = [
    {
      key: "A1", ruleId: "QTY-001", severity: "blocker", factKeys: ["totals.qty"], obs: [o("03-pl.xlsx", "totals.qty"), o("02-ci.pdf", "totals.qty")],
      message: "Quantity: packing list says 4,800, invoice says 5,000. The packing list's own carton rows add up to 5,000.",
      impact: { inr: lcDisc, delayDays: 7, basis: `Illustrative: USD 60 bank discrepancy fee + 7 days' financing on INR ${F.num(fob, 0, true)} at 10% (${ASSUMED})`, verified: false }, source: { label: "UCP 600 Art 14(d), 30", verified: false },
      related: [
        { ruleId: "QTY-002", message: "Lines add up to 5,000 but the total says 4,800 on the packing list.", obs: [o("03-pl.xlsx", "lines[0].qty"), o("03-pl.xlsx", "lines[1].qty"), o("03-pl.xlsx", "totals.qty")] },
        { ruleId: "QTY-003", message: "100 cartons × 50 = 5,000, not 4,800.", obs: [o("03-pl.xlsx", "totals.packages"), o("03-pl.xlsx", "totals.pcs_per_package"), o("03-pl.xlsx", "totals.qty")] },
      ],
      suggestion: { factKey: "totals.qty", proposed: "5000", authority: { docType: "PL", doc: "03-pl.xlsx", reason: "The packing list's own carton rows add up to 5,000 (3,000 + 2,000), and the invoice and the order agree." }, alternatives: [{ value: "4800", when: "If you really are shipping 4,800 (a partial shipment; this LC does not allow partial shipments)" }], effect: { regenerates: ["PL_PDF", "PL_XLSX"], notifies: [] } },
    },
    {
      key: "A2", ruleId: "WGT-002", severity: "blocker", factKeys: ["totals.gross_kg"], obs: [o("03-pl.xlsx", "totals.gross_kg"), o("02-ci.pdf", "totals.gross_kg"), o("04-si.pdf", "totals.gross_kg"), o("07-bkg.pdf", "totals.gross_kg")],
      message: "Gross weight: packing list 1,840 kg, invoice 1,480 kg. Looks like swapped digits.",
      impact: { inr: 4500 + lcDisc, delayDays: 7, basis: `Illustrative: INR 4,500 customs query + USD 60 bank fee + 7 days' financing (${ASSUMED})`, verified: false }, source: { label: "Consistency across documents", verified: true }, related: [],
      suggestion: { factKey: "totals.gross_kg", proposed: "1840", authority: { docType: "PL", doc: "03-pl.xlsx", reason: "The packing list is weighed at the factory; the shipping instructions and the booking agree; 1,480 looks like 1,840 with two digits swapped." }, alternatives: [{ value: "1480", when: "If the cargo really weighs 1,480 kg" }], effect: { regenerates: ["CI"], notifies: [] } },
    },
    {
      key: "A3", ruleId: "HSC-001", severity: "blocker", factKeys: ["lines[0].hs_code", "lines[1].hs_code"], obs: [o("03-pl.xlsx", "lines[0].hs_code"), o("03-pl.xlsx", "lines[1].hs_code"), o("02-ci.pdf", "lines[0].hs_code")],
      message: "HS code: packing list 6109.90.00, invoice 6109.10.00. Customs, the GST invoice and incentives all key on it.",
      impact: { delayDays: 3, basis: "Incentive and refund rates for this HS code are not verified yet (Q-F03), so no rupee figure is shown.", verified: false }, source: { label: "Consistency across documents", verified: true }, related: [],
      suggestion: { factKey: "lines[0].hs_code", proposed: "61091000", authority: { docType: "MASTER", reason: "Your product master says 6109.10.00 for both styles (verified), and our classifier agrees." }, alternatives: [{ value: "61099000", when: "If these are not cotton T-shirts (6109.90 covers other textile materials)" }], effect: { regenerates: ["PL_PDF", "PL_XLSX"], notifies: [] } },
    },
    {
      key: "A4", ruleId: "PRC-001", severity: "blocker", factKeys: ["lines[1].unit_price"], obs: [o("02-ci.pdf", "lines[1].unit_price"), o("06-lc.pdf", "lines[1].unit_price"), o("01-po.eml", "lines[1].unit_price")],
      message: "Unit price for TS-180-NVY: order and LC say USD 3.40, invoice says USD 3.20.",
      impact: { inr: lcDisc + 6000, delayDays: 7, basis: `Illustrative: USD 60 bank fee + 7 days' financing + INR 6,000 valuation query (${ASSUMED})`, verified: false }, source: { label: "UCP 600 Art 18", verified: false }, related: [],
      suggestion: { factKey: "lines[1].unit_price", proposed: "3.4", authority: { docType: "LC", doc: "06-lc.pdf", reason: "The LC and your buyer's order both say USD 3.40; a bank pays on the LC price." }, alternatives: [{ value: "3.2", when: "If you agreed a lower price with the buyer (then the LC needs an amendment first)" }], effect: { regenerates: ["CI"], notifies: [] } },
    },
    {
      key: "A5", ruleId: "DOC-002", severity: "blocker", factKeys: ["ref.gst_invoice_no", "ref.invoice_no"] /* as the examiner raises it: both facts (13 Dec) */, obs: [o("05-gstinv.pdf", "ref.gst_invoice_no"), o("02-ci.pdf", "ref.invoice_no")],
      message: "Invoice no. on the GST invoice (118) differs from the commercial invoice (EXP/118). The IGST refund fails with SB005 when they differ.",
      impact: { inr: Math.round(fob * 0.05), delayDays: 0, basis: `IGST paid at 5% on INR ${F.num(fob, 0, true)} can be refused (the 5% rate is read from your GST invoice; not independently verified)`, verified: false }, source: { label: "ICEGATE IGST refund error SB005", verified: true }, related: [],
      suggestion: { factKey: "ref.gst_invoice_no", proposed: "EXP/118", authority: { docType: "CI", doc: "02-ci.pdf", reason: "The GST invoice must carry the commercial invoice number; it is your own document, so it can be regenerated." }, alternatives: [], effect: { regenerates: ["GST_ENDORSE"], notifies: [] } },
    },
  ];

  // ---- deadlines + the story on the timeline
  const etd = String(ship.facts["ship.etd"]);
  const deadlines = [
    { code: "si_cutoff", dueAt: String(ship.facts["ship.si_cutoff"]), source: "booking confirmation" },
    { code: "lc_presentation", dueAt: new Date(Date.parse(`${etd}T00:00:00Z`) + 21 * 86400_000).toISOString(), source: "LC: present documents within 21 days of shipment (assumed ETD)" },
  ];
  const events: Canned["events"] = [];
  let s = 0;
  const ev = (type: string, actorId: string, data: Record<string, unknown>, step = 2) => { events.push({ at: at((s += step)), type, actor: { kind: "agent", id: actorId }, data }); };
  for (const m of messages) for (const file of m.docs) {
    const d = documents.find((x) => x.key === file)!;
    ev("document.received", "mailroom", { file, via: m.channel }, 3);
    ev("document.classified", "mailroom", { file, docType: d.docType, confidence: d.confidence }, 1);
    ev("document.filed", "mailroom", { file, shipment: REF, reason: "PO number TSA-PO-7781" }, 1);
    ev("document.read", "reader", { file, facts: observations.filter((x) => x.doc === file).length }, 4);
  }
  ev("check.completed", "examiner", { blockers: findings.length, warnings: 0 }, 6);
  for (const f of findings) ev("finding.created", "examiner", { ruleId: f.ruleId, message: f.message }, 1);

  return { version: 1, shipment: REF, generatedFrom: "tools/fixtures/canned.ts", messages, documents, docTexts: await docTexts(docDefs.map((d) => d.file), bytesOf), observations, facts, verdicts, lineGroups, findings, deadlines, events };
}

async function docTexts(files: string[], bytesOf: (f: string) => Buffer): Promise<Canned["docTexts"]> {
  const out: Canned["docTexts"] = [];
  if (files.includes("03-pl.xlsx")) out.push({ doc: "03-pl.xlsx", text: await parseXlsx(bytesOf("03-pl.xlsx")) });
  if (files.includes("01-po.eml")) out.push({ doc: "01-po.eml", text: (await parseEmail(bytesOf("01-po.eml"))).text });
  return out;
}
