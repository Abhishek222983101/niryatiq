/**
 * Verdict per fact × document (SPEC §6.2) and the truth record's reference values.
 * The reference for a fact is a VERIFIED fact when there is one (it always wins). Otherwise the first authority in the fact's list that exists:
 *   a document type → the highest-confidence reading of that type;  COMPUTED → derived from the line references (Σ qty, qty × price);
 *   MASTER → a verified master fact (handled by the verified path above).
 * Every other document is compared with `compareObservation`: formatting-only differences are a match, wording differences are close.
 */
import { compareObservation, factDef, requiredFacts } from "@/lib/canon/fields";
import { add, dec, mul, round, toString, tryDec, type Dec } from "@/lib/core/decimal";
import { currencyExponent } from "@/lib/core/money";
import type { Doc, LineGroup, Obs, Reference, Snapshot, VerdictCell } from "./types";
import { groupKeyMap } from "./align";

/** Documents that are compared only with the truth record (by the CHA back-check), never in cross-document rules. */
export const COMPARED_WITH_RECORD_ONLY = new Set(["CHK"]);
export const isCrossDoc = (d: Doc): boolean => !COMPARED_WITH_RECORD_ONLY.has(d.docType);
export type Readings = Map<string, Map<string, Obs>>;

export function buildReadings(snap: Snapshot, groups: LineGroup[]): Readings {
  const keyOf = groupKeyMap(groups);
  const reading: Readings = new Map();
  for (const o of snap.obs) {
    if (o.value === null || o.value === undefined || o.value === "") continue;
    const k = keyOf(o.documentId, o.factKey);
    const perDoc = reading.get(k) ?? new Map<string, Obs>();
    const cur = perDoc.get(o.documentId);
    if (!cur || o.confidence > cur.confidence) perDoc.set(o.documentId, o);
    reading.set(k, perDoc);
  }
  return reading;
}

const verifiedFact = (key: string, snap: Snapshot): Reference | null => {
  const f = snap.facts[key];
  if (!f || (f.status !== "verified" && f.status !== "locked") || f.value === null || f.value === undefined) return null;
  return { factKey: key, value: f.value, raw: typeof f.value === "string" ? f.value : JSON.stringify(f.value), docType: f.authority, documentId: null, observationId: null, verified: true };
};

function computed(key: string, refs: Map<string, Reference>, groups: LineGroup[], reading: Readings, snap: Snapshot): Reference | null {
  const lineVals = (field: string): Array<Dec | null> => groups.map((g) => tryDec(refs.get(`lines[${g.idx}].${field}`)?.value as string | undefined));
  const mk = (value: string): Reference => ({ factKey: key, value, raw: value, docType: "COMPUTED", documentId: null, observationId: null, verified: false });
  const ccy = String(refs.get("totals.currency")?.value ?? [...(reading.get("totals.currency")?.values() ?? [])][0]?.value ?? "USD");
  const unit = dec(10 ** currencyExponent(ccy));
  if (key === "totals.qty") { const q = lineVals("qty"); return q.length && q.every(Boolean) ? mk(toString(q.reduce((a, b) => add(a!, b!), dec(0))!)) : null; }
  const m = /^lines\[(\d+)\]\.amount$/.exec(key);
  if (m) { const q = tryDec(refs.get(`lines[${m[1]}].qty`)?.value as string), p = tryDec(refs.get(`lines[${m[1]}].unit_price`)?.value as string); return q && p ? mk(toString(round(mul(mul(q, p), unit), 0))) : null; }
  if (key === "totals.amount") {
    const q = lineVals("qty"), p = lineVals("unit_price");
    if (!q.length || !q.every(Boolean) || !p.every(Boolean)) return null;
    return mk(toString(round(q.reduce<Dec>((a, x, i) => add(a, mul(mul(x as Dec, p[i] as Dec), unit)), dec(0)), 0)));
  }
  void snap;
  return null;
}

/** Order matters: line qty and price before the amounts and totals that are computed from them. */
const rank = (k: string): number => (/^lines\[\d+\]\.(qty|unit_price)$/.test(k) ? 0 : /^lines\[\d+\]\.amount$/.test(k) ? 1 : k === "totals.currency" ? 0 : 2);

export function referenceFor(key: string, reading: Readings, docs: Doc[], snap: Snapshot, refs: Map<string, Reference>, groups: LineGroup[]): Reference | null {
  const def = factDef(key);
  if (!def) return null;
  const v = verifiedFact(key, snap);
  if (v) return v;
  const per = reading.get(key);
  for (const a of def.authority) {
    if (a === "COMPUTED") { const c = computed(key, refs, groups, reading, snap); if (c) return c; continue; }
    if (a === "MASTER" || a === "CUSTOMS" || a === "HISTORY") continue; // only as verified facts
    const hits = docs.filter((d) => d.docType === a && isCrossDoc(d) && per?.has(d.id)).map((d) => per!.get(d.id)!).sort((x, y) => y.confidence - x.confidence);
    if (hits[0]) return { factKey: key, value: hits[0].value, raw: hits[0].raw, docType: a, documentId: hits[0].documentId, observationId: hits[0].id, verified: false };
  }
  return null;
}

export function computeVerdicts(snap: Snapshot, groups: LineGroup[], reading: Readings): { verdicts: VerdictCell[]; refs: Map<string, Reference> } {
  const verdicts: VerdictCell[] = [], refs = new Map<string, Reference>();
  const docs = snap.docs.filter(isCrossDoc);
  const keys = [...reading.keys()].sort((a, b) => rank(a) - rank(b));
  for (const key of keys) {
    const def = factDef(key);
    if (!def || def.compare === "none") continue;
    const ref = referenceFor(key, reading, snap.docs, snap, refs, groups);
    if (!ref) continue;
    refs.set(key, ref);
    for (const d of docs) {
      const o = reading.get(key)?.get(d.id);
      if (!o) continue;
      const v = o.id === ref.observationId ? "match" : compareObservation(key, { raw: o.raw, value: o.value }, { raw: ref.raw, value: ref.value });
      verdicts.push({ factKey: key, documentId: d.id, verdict: v, observationId: o.id, refObservationId: ref.observationId });
    }
  }
  // required but absent → unavailable (only documents that were read and take part in cross-document checking)
  const byIdx = new Map(groups.map((g) => [g.idx, g]));
  const hasMode = (m: string) => snap.mode === m;
  const lut = String(snap.facts["comp.igst_mode"]?.value ?? "") === "LUT";
  for (const d of docs) {
    if (!snap.obs.some((o) => o.documentId === d.id)) continue;
    for (const def of requiredFacts(d.docType)) {
      if (hasMode("AIR") && (def.key === "ship.load" || def.key === "ship.vessel" || def.key === "ship.voyage")) continue; // air carries no load type or vessel
      if (def.key === "comp.lut_ref" && !lut) continue; // a LUT reference is only needed under LUT
      const isLine = def.key.startsWith("lines[i].");
      const ks = isLine ? groups.filter((g) => g.members.some((m) => m.documentId === d.id)).map((g) => `lines[${g.idx}].${def.key.slice(9)}`) : [def.key]; // a line that is not on this document at all is QTY-001's business
      for (const key of ks) {
        if (reading.get(key)?.has(d.id)) continue;
        if (docs.some((x) => x.docType === d.docType && reading.get(key)?.has(x.id))) continue; // an e-mail and its attachment are one purchase order
        if (!refs.has(key) && !snap.facts[key]) continue; // nobody has it: a gap, not a discrepancy
        verdicts.push({ factKey: key, documentId: d.id, verdict: "unavailable", observationId: null, refObservationId: refs.get(key)?.observationId ?? null });
      }
    }
  }
  void byIdx;
  return { verdicts, refs };
}

/** Facts to write to the truth record as `proposed` (putFact never overwrites a verified one). */
export function proposals(refs: Map<string, Reference>): Array<{ key: string; value: unknown; authority: string; observationId: string | null }> {
  return [...refs.values()].filter((r) => !r.verified).map((r) => ({ key: r.factKey, value: r.value, authority: r.docType, observationId: r.observationId }));
}
