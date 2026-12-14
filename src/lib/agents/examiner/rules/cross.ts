/**
 * Cross-document rules (SPEC §6.3): a fact on one document disagrees with its reference.
 * One finding per (rule, set of facts that share the same offending documents and the same reference value).
 * Their dedupe key is rule + fact keys only (no document ids): when the owner overrides a value, the documents that now differ
 * must not open a second finding against that decision (Opus review, decision 3).
 */
import { cmp, dec, relDiff } from "@/lib/core/decimal";
import type { Ctx, Draft, Reference, VerdictCell } from "../types";
import { docLabel, fieldLabel } from "./catalog";
import { D, docWord, draft, nice, str } from "./helpers";

type Opts = { ruleId: string; test: (key: string) => boolean; vars: (key: string, first: VerdictCell, ref: Reference, ctx: Ctx, n: number) => Record<string, string | number>; filter?: (c: VerdictCell, ref: Reference, ctx: Ctx) => boolean; mismatchOnly?: boolean };

const styleOf = (ctx: Ctx, key: string): string => {
  const m = /^lines\[(\d+)\]\./.exec(key);
  if (!m) return "";
  const s = [...(ctx.reading.get(`lines[${m[1]}].style_no`)?.values() ?? [])][0]?.raw ?? [...(ctx.reading.get(`lines[${m[1]}].description`)?.values() ?? [])][0]?.raw;
  return s ? ` for ${s.length > 40 ? s.slice(0, 40) + "…" : s}` : ` for line ${Number(m[1]) + 1}`;
};

export function crossDoc(ctx: Ctx, o: Opts): Draft[] {
  const byKey = new Map<string, VerdictCell[]>();
  for (const c of ctx.verdicts) {
    if (!o.test(c.factKey)) continue;
    if (c.verdict !== "mismatch") continue;
    const ref = ctx.refs.get(c.factKey);
    if (!ref || (o.filter && !o.filter(c, ref, ctx))) continue;
    byKey.set(c.factKey, [...(byKey.get(c.factKey) ?? []), c]);
  }
  // merge keys that share offenders and reference value
  const merged = new Map<string, { keys: string[]; cells: VerdictCell[] }>();
  for (const [key, cells] of byKey) {
    const sig = `${cells.map((c) => c.documentId).sort().join(",")}|${str(ctx.refs.get(key)!.value)}`;
    const g = merged.get(sig) ?? { keys: [], cells: [] };
    g.keys.push(key); g.cells.push(...cells); merged.set(sig, g);
  }
  const out: Draft[] = [];
  for (const g of merged.values()) {
    const key = g.keys.sort()[0], ref = ctx.refs.get(key)!, first = g.cells.find((c) => c.factKey === key)!;
    const offenders = [...new Set(g.cells.filter((c) => c.factKey === key).map((c) => c.documentId))];
    const more = offenders.length - 1;
    const d = draft(ctx, o.ruleId, {
      factKeys: g.keys, docIds: [], observationIds: [...g.cells.map((c) => c.observationId), ...g.cells.map((c) => c.refObservationId)].filter((x): x is string => !!x),
      vars: { ...o.vars(key, first, ref, ctx, more), },
    });
    if (more > 0) d.message = d.message.replace(/\.$/, "") + ` (and ${more} more document${more > 1 ? "s" : ""}).`;
    d.meta = { kind: "cross", offenders: g.cells, refs: g.keys.map((k) => ctx.refs.get(k)!) };
    out.push(d);
  }
  return out;
}

import { currencyExponent } from "@/lib/core/money";
const fmtMinor = (v: unknown, ccy: string): string => { const n = Number(str(v)); return Number.isFinite(n) ? (n / 10 ** currencyExponent(ccy)).toLocaleString("en-US", { minimumFractionDigits: currencyExponent(ccy), maximumFractionDigits: currencyExponent(ccy) }) : str(v); };
const refWord = (ctx: Ctx, r: Reference): string => (r.docType === "COMPUTED" ? "the order" : docWord(ctx, r.documentId));
const rawOf = (ctx: Ctx, id: string | null): string => (id ? ctx.obsById.get(id)?.raw ?? "" : "");
const base = (ctx: Ctx, key: string, first: VerdictCell, ref: Reference) => ({ docA: refWord(ctx, ref), a: ref.docType === "COMPUTED" ? nice(D(ref.value), ref.raw) : ref.raw, docB: docLabel(ctx.docById.get(first.documentId)?.docType ?? ""), b: rawOf(ctx, first.observationId), for: styleOf(ctx, key) });
const isLineKey = (f: string) => (k: string) => new RegExp(`^lines\\[\\d+\\]\\.${f}$`).test(k);

/** digits of both numbers are the same multiset but the numbers differ: "1,840" vs "1,480" */
export const looksSwapped = (a: string, b: string): boolean => { const x = a.replace(/\D/g, ""), y = b.replace(/\D/g, ""); return x.length > 1 && x !== y && x.length === y.length && [...x].sort().join("") === [...y].sort().join(""); };

export function crossRules(ctx: Ctx): Draft[] {
  const out: Draft[] = [];
  const lcTol = D(ctx.snap.facts["ref.lc_tolerance_pct"]?.value ?? [...(ctx.reading.get("ref.lc_tolerance_pct")?.values() ?? [])][0]?.value);
  const qtyKey = (k: string) => k === "totals.qty" || isLineKey("qty")(k);
  out.push(...crossDoc(ctx, {
    ruleId: "QTY-001", test: qtyKey,
    // ordered vs shipped inside the LC's tolerance is not a discrepancy (UCP 600 Art. 30)
    filter: (c, ref, cx) => {
      // a total that disagrees with the sum of ITS OWN lines is QTY-002's business, not a cross-document difference
      if (ref.docType === "COMPUTED" && c.factKey === "totals.qty") { const srcs = new Set(cx.groups.map((g) => cx.refs.get(`lines[${g.idx}].qty`)?.documentId)); if (srcs.size === 1 && srcs.has(c.documentId)) return false; }
      const t = lcTol && cmp(lcTol, dec(0)) > 0 ? Number(lcTol.n) / 10 ** lcTol.s / 100 : 0; const a = D(cx.obsById.get(c.observationId ?? "")?.value), b = D(ref.value); return !(t > 0 && a && b && relDiff(a, b) <= t); },
    vars: (k, f, r, cx) => base(cx, k, f, r),
  }));
  out.push(...crossDoc(ctx, {
    ruleId: "WGT-002", test: (k) => k === "totals.gross_kg" || k === "totals.net_kg",
    vars: (k, f, r, cx) => { const b = base(cx, k, f, r); return { ...b, what: k === "totals.gross_kg" ? "Gross weight" : "Net weight", a: nice(D(r.value)), b: nice(D(cx.obsById.get(f.observationId ?? "")?.value), b.b), hint: looksSwapped(r.raw, b.b) ? " It looks like two digits were swapped." : "" }; },
  }));
  out.push(...crossDoc(ctx, { ruleId: "PRC-001", test: isLineKey("unit_price"), vars: (k, f, r, cx) => base(cx, k, f, r) }));
  // amounts that disagree with what the agreed price gives: a related check of PRC-001 when the price differs, otherwise their own finding
  for (const d of crossDoc(ctx, { ruleId: "PRC-002", test: (k) => isLineKey("amount")(k) || k === "totals.amount", vars: (k, f, r, cx) => { const ccy = str(cx.refs.get("totals.currency")?.value) || "USD"; const b = base(cx, k, f, r); return { ...b, qty: "", price: "", calc: fmtMinor(r.value, ccy), amount: b.b, doc: b.docB }; } })) {
    const ccy = str(ctx.refs.get("totals.currency")?.value) || "USD";
    const k = d.factKeys[0], ref = ctx.refs.get(k)!, off = d.meta?.offenders?.[0];
    d.message = `The ${off ? docLabel(ctx.docById.get(off.documentId)?.docType ?? "") : "document"}'s ${k === "totals.amount" ? "total amount" : fieldLabel(k)} is ${off ? ctx.obsById.get(off.observationId ?? "")?.raw ?? "" : ""}, but the agreed quantity and price give ${fmtMinor(ref.value, ccy)}.`;
    out.push(d);
  }
  out.push(...crossDoc(ctx, { ruleId: "PRC-003", test: (k) => k === "totals.currency", vars: (k, f, r, cx) => base(cx, k, f, r) }));
  out.push(...crossDoc(ctx, { ruleId: "HSC-001", test: isLineKey("hs_code"), vars: (k, f, r, cx) => base(cx, k, f, r) }));
  out.push(...crossDoc(ctx, { ruleId: "PTY-001", test: (k) => k === "buyer.name" || k === "consignee.name", vars: (k, f, r, cx) => ({ ...base(cx, k, f, r), what: k === "buyer.name" ? "Buyer" : "Consignee" }) }));
  out.push(...crossDoc(ctx, { ruleId: "SHP-001", test: (k) => k === "ship.port_loading" || k === "ship.port_discharge", vars: (k, f, r, cx) => ({ ...base(cx, k, f, r), what: fieldLabel(k).replace(/^./, (c) => c.toUpperCase()) }) }));
  out.push(...crossDoc(ctx, { ruleId: "SHP-002", test: (k) => k === "terms.incoterm", vars: (k, f, r, cx) => base(cx, k, f, r) }));
  return out;
}

/** A product that appears on some documents of the order but not on others ("line only on the PO"). */
export function lineOnly(ctx: Ctx): Draft[] {
  const withLines = ctx.snap.docs.filter((d) => ["PO", "CI", "PL"].includes(d.docType) && ctx.groups.some((g) => g.members.some((m) => m.documentId === d.id)));
  if (withLines.length < 2) return [];
  const out: Draft[] = [];
  for (const g of ctx.groups) {
    const has = withLines.filter((d) => g.members.some((m) => m.documentId === d.id)), lacks = withLines.filter((d) => !has.includes(d));
    if (!has.length || !lacks.length) continue;
    const key = `lines[${g.idx}].qty`;
    const what = styleOf(ctx, key).replace(/^ for /, "") || `line ${g.idx + 1}`;
    const d = draft(ctx, "QTY-001", { factKeys: [key], docIds: [], observationIds: has.flatMap((x) => [...(ctx.reading.get(key)?.values() ?? [])].filter((o) => o.documentId === x.id).map((o) => o.id)), vars: {}, message: `${what} is on the ${has.map((x) => docLabel(x.docType)).join(" and ")} but not on the ${lacks.map((x) => docLabel(x.docType)).join(" or ")}.` });
    d.meta = { kind: "other" };
    out.push(d);
  }
  return out;
}

