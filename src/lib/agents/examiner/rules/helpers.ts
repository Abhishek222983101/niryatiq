import { currencyExponent } from "@/lib/core/money";
import { tryDec, type Dec } from "@/lib/core/decimal";
import type { Impact } from "@/lib/core/types";
import { impactOf, type ImpactInput } from "../impact";
import type { Ctx, Doc, Draft, Obs, Snapshot } from "../types";
import { formulasFor, ruleMeta, fill, docLabel } from "./catalog";

export const hasLc = (snap: Snapshot): boolean => snap.docs.some((d) => d.docType === "LC");
export const docsOf = (snap: Snapshot, t: string): Doc[] => snap.docs.filter((d) => d.docType === t);
/** every observation of one fact on one document, by line number */
export const obsOn = (snap: Snapshot, docId: string, key: string): Obs | undefined => snap.obs.filter((o) => o.documentId === docId && o.factKey === key).sort((a, b) => b.confidence - a.confidence)[0];
export const firstOf = (ctx: Pick<Ctx, "snap">, key: string, ...types: string[]): Obs | undefined => { for (const t of types) for (const d of docsOf(ctx.snap, t)) { const o = obsOn(ctx.snap, d.id, key); if (o && o.value != null) return o; } return undefined; };
export const D = (v: unknown): Dec | null => (v === null || v === undefined ? null : tryDec(typeof v === "number" ? v : String(v)));
export const str = (v: unknown): string => (v === null || v === undefined ? "" : String(v));

/** Money needed by the impact formulas: the truth record's total and currency, else the first document that has them. */
export function impactInput(ctx: Pick<Ctx, "snap" | "refs" | "reading">): ImpactInput {
  const f = (k: string): unknown => ctx.snap.facts[k]?.value ?? ctx.refs.get(k)?.value ?? firstOf(ctx, k, "CI", "LC", "PO")?.value;
  const amount = D(f("totals.amount")), hs = str(f("lines[0].hs_code")).replace(/\D/g, "");
  return { amountMinor: amount ? Number(amount.n) / 10 ** amount.s : null, currency: str(f("totals.currency")) || null, hs8: hs.length === 8 ? hs : null };
}

export function draft(ctx: Pick<Ctx, "snap" | "refs" | "reading">, ruleId: string, p: { factKeys: string[]; docIds: string[]; observationIds?: string[]; vars: Record<string, string | number>; message?: string; severity?: Draft["severity"]; formulas?: string[] }): Draft {
  const meta = ruleMeta(ruleId);
  const impact: Impact = impactOf((p.formulas as never) ?? formulasFor(ruleId, hasLc(ctx.snap)), impactInput(ctx));
  return { ruleId, severity: p.severity ?? meta.severity, factKeys: [...new Set(p.factKeys)].sort(), observationIds: [...new Set(p.observationIds ?? [])], docIds: [...new Set(p.docIds)].sort(), message: p.message ?? fill(meta.message, p.vars), impact, source: meta.source };
}

export const exponentOf = (ccy: string | null | undefined): number => currencyExponent(ccy ?? "USD");
export const nice = (d: Dec | null, fallback = ""): string => (d ? Number(d.n) / 10 ** d.s === Math.trunc(Number(d.n) / 10 ** d.s) ? Math.trunc(Number(d.n) / 10 ** d.s).toLocaleString("en-US") : (Number(d.n) / 10 ** d.s).toLocaleString("en-US", { maximumFractionDigits: 6 }) : fallback);
export const docWord = (ctx: Pick<Ctx, "docById">, id: string | null | undefined): string => (id && ctx.docById.get(id) ? docLabel(ctx.docById.get(id)!.docType) : "your verified record");
