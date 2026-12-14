/**
 * Intra-document arithmetic: QTY-002, QTY-003, WGT-003, PRC-002 (SPEC §6.3). They run BEFORE the cross-document checks:
 * a document that fails its own sums cannot be the reference for the fact it gets wrong (A1: the packing list total 4,800 vs its own carton rows 5,000).
 */
import { add, abs, cmp, dec, mul, relDiff, sum, sub, toString } from "@/lib/core/decimal";
import type { Ctx, Draft } from "../types";
import { D, draft, exponentOf, firstOf, nice, obsOn, str } from "./helpers";
import { docLabel } from "./catalog";

export type Suspect = { docId: string; factKey: string; ruleId: string; detail: { sum?: string; total?: string; kind: string } };
const LINE_QTY = /^lines\[(\d+)\]\.qty$/;
const linesOf = (ctx: Pick<Ctx, "snap">, docId: string, field: string) => ctx.snap.obs.filter((o) => o.documentId === docId && new RegExp(`^lines\\[\\d+\\]\\.${field}$`).test(o.factKey) && o.value != null);

export function arithmetic(ctx: Pick<Ctx, "snap" | "refs" | "reading" | "docById">): { drafts: Draft[]; suspects: Suspect[] } {
  const drafts: Draft[] = [], suspects: Suspect[] = [];
  const mark = (s: Suspect) => suspects.push(s);
  for (const doc of ctx.snap.docs) {
    const label = docLabel(doc.docType);
    const total = obsOn(ctx.snap, doc.id, "totals.qty");
    const lines = linesOf(ctx, doc.id, "qty");
    // QTY-002: the lines must add up to the total
    if (total && D(total.value) && lines.length) {
      const s = sum(lines.map((o) => D(o.value)!).filter(Boolean));
      if (cmp(s, D(total.value)!) !== 0) {
        drafts.push(draft(ctx, "QTY-002", { factKeys: ["totals.qty"], docIds: [doc.id], observationIds: [total.id, ...lines.map((o) => o.id)], vars: { sum: nice(s), total: nice(D(total.value)), doc: label } }));
        mark({ docId: doc.id, factKey: "totals.qty", ruleId: "QTY-002", detail: { kind: "lines", sum: toString(s), total: toString(D(total.value)!) } });
      }
    }
    // QTY-003: cartons × pieces per carton must equal the total
    const pk = obsOn(ctx.snap, doc.id, "totals.packages"), ppp = obsOn(ctx.snap, doc.id, "totals.pcs_per_package");
    if (doc.docType === "PL" && total && pk && ppp && D(total.value) && D(pk.value) && D(ppp.value)) {
      const calc = mul(D(pk.value)!, D(ppp.value)!);
      if (cmp(calc, D(total.value)!) !== 0) {
        drafts.push(draft(ctx, "QTY-003", { factKeys: ["totals.qty"], docIds: [doc.id], observationIds: [total.id, pk.id, ppp.id], vars: { pk: nice(D(pk.value)), ppp: nice(D(ppp.value)), calc: nice(calc), qty: nice(D(total.value)) } }));
        mark({ docId: doc.id, factKey: "totals.qty", ruleId: "QTY-003", detail: { kind: "cartons", sum: toString(calc), total: toString(D(total.value)!) } });
      }
    }
    // WGT-003: the carton rows must add up to the weight totals (packing list)
    const cs = ctx.snap.cartons?.[doc.id];
    if (doc.docType === "PL" && cs) {
      for (const [key, what, sumStr] of [["totals.gross_kg", "gross weight", cs.gross], ["totals.net_kg", "net weight", cs.net]] as const) {
        const o = obsOn(ctx.snap, doc.id, key), s = D(sumStr);
        if (!o || !D(o.value) || !s) continue;
        if (relDiff(s, D(o.value)!) > 0.005) {
          drafts.push(draft(ctx, "WGT-003", { factKeys: [key], docIds: [doc.id], observationIds: [o.id], vars: { sum: nice(s), what, total: nice(D(o.value)), doc: label } }));
          mark({ docId: doc.id, factKey: key, ruleId: "WGT-003", detail: { kind: "cartons", sum: toString(s), total: toString(D(o.value)!) } });
        }
      }
    }
    // PRC-002: qty × price = amount per line, and the amounts add up to the total (invoice)
    if (doc.docType === "CI") {
      const ccy = str(obsOn(ctx.snap, doc.id, "totals.currency")?.value) || str(firstOf(ctx, "totals.currency", "CI", "LC", "PO")?.value) || "USD";
      const exp = exponentOf(ccy), unit = 10 ** exp;
      const amounts: ReturnType<typeof D>[] = [];
      for (const q of linesOf(ctx, doc.id, "qty")) {
        const n = Number(LINE_QTY.exec(q.factKey)![1]);
        const price = obsOn(ctx.snap, doc.id, `lines[${n}].unit_price`), amt = obsOn(ctx.snap, doc.id, `lines[${n}].amount`);
        if (!price || !amt || !D(q.value) || !D(price.value) || !D(amt.value)) continue;
        amounts.push(D(amt.value));
        const calcMinor = mul(mul(D(q.value)!, D(price.value)!), dec(unit)), amtMinor = D(amt.value)!;
        if (cmp(abs(sub(calcMinor, amtMinor)), dec(1)) > 0) {
          const calc = (Number(calcMinor.n) / 10 ** calcMinor.s / unit).toLocaleString("en-US", { minimumFractionDigits: exp, maximumFractionDigits: exp }), shown = (Number(amtMinor.n) / 10 ** amtMinor.s / unit).toLocaleString("en-US", { minimumFractionDigits: exp, maximumFractionDigits: exp });
          drafts.push(draft(ctx, "PRC-002", { factKeys: [`lines[${n}].amount`], docIds: [doc.id], observationIds: [q.id, price.id, amt.id], vars: { qty: nice(D(q.value)), price: nice(D(price.value)), calc, amount: shown, doc: label } }));
          mark({ docId: doc.id, factKey: `lines[${n}].amount`, ruleId: "PRC-002", detail: { kind: "line", sum: calc, total: shown } });
        }
      }
      const tot = obsOn(ctx.snap, doc.id, "totals.amount");
      if (tot && D(tot.value) && amounts.length && amounts.every(Boolean)) {
        const s = amounts.reduce((a, b) => add(a!, b!), dec(0))!;
        if (cmp(abs(sub(s, D(tot.value)!)), dec(1)) > 0) {
          const f = (d: ReturnType<typeof D>) => (Number(d!.n) / 10 ** d!.s / unit).toLocaleString("en-US", { minimumFractionDigits: exp, maximumFractionDigits: exp });
          drafts.push(draft(ctx, "PRC-002", { factKeys: ["totals.amount"], docIds: [doc.id], observationIds: [tot.id], vars: {}, message: `The line amounts add up to ${f(s)} but the total says ${f(D(tot.value))} on the ${label}.` }));
          mark({ docId: doc.id, factKey: "totals.amount", ruleId: "PRC-002", detail: { kind: "lines", sum: f(s), total: f(D(tot.value)) } });
        }
      }
    }
  }
  return { drafts, suspects };
}
