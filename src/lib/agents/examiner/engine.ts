/** The Examiner as a pure function: Snapshot in, groups + verdicts + truth proposals + findings out. No database, no model, deterministic. */
import { alignLines } from "./align";
import { buildReadings, computeVerdicts, proposals } from "./cop";
import { suggest } from "./resolver";
import { arithmetic } from "./rules/arithmetic";
import { crossRules, lineOnly } from "./rules/cross";
import { singleRules } from "./rules/single";
import type { Ctx, Draft, LineGroup, Snapshot } from "./types";

export type ExaminerResult = { groups: LineGroup[]; verdicts: Ctx["verdicts"]; refs: Ctx["refs"]; proposals: ReturnType<typeof proposals>; drafts: Draft[]; ruleIds: string[] };

/** which root finding an arithmetic finding belongs to, by the fact it is about */
const ROOT_OF: Record<string, { root: string; fits: (key: string) => boolean }> = {
  "QTY-002": { root: "QTY-001", fits: (k) => k === "totals.qty" || /^lines\[\d+\]\.qty$/.test(k) },
  "QTY-003": { root: "QTY-001", fits: (k) => k === "totals.qty" || /^lines\[\d+\]\.qty$/.test(k) },
  "WGT-003": { root: "WGT-002", fits: (k) => k === "totals.gross_kg" || k === "totals.net_kg" },
  "PRC-002": { root: "PRC-001", fits: (k) => k === "totals.amount" || /^lines\[\d+\]\.(amount|unit_price)$/.test(k) },
  "HSC-002": { root: "HSC-001", fits: (k) => /^lines\[\d+\]\.hs_code$/.test(k) },
};

/** SPEC §6.3 grouping rule: an arithmetic failure on the same fact as a cross-document root becomes a "related check" inside the root's card. */
export function groupRelated(drafts: Draft[], docOf: (d: Draft) => string[]): Draft[] {
  const standalone: Draft[] = [];
  for (const d of drafts) {
    const m = ROOT_OF[d.ruleId];
    if (!m) { standalone.push(d); continue; }
    const docs = new Set(docOf(d));
    const roots = drafts.filter((r) => r.ruleId === m.root && r.factKeys.some((k) => d.factKeys.some((x) => x === k || m.fits(k))) && (r.meta?.offenders ?? []).some((c) => docs.has(c.documentId) || (d.meta?.offenders ?? []).some((o) => o.documentId === c.documentId) || (r.meta?.refs ?? []).some((rf) => rf.documentId && docs.has(rf.documentId))));
    const root = roots.sort((a, b) => Number(b.factKeys.some((k) => d.factKeys.includes(k))) - Number(a.factKeys.some((k) => d.factKeys.includes(k))) || a.ruleId.localeCompare(b.ruleId))[0];
    if (root) root.related = [...(root.related ?? []), { ruleId: d.ruleId, message: d.message, observationIds: d.observationIds }];
    else standalone.push(d);
  }
  return standalone;
}

export function runExaminer(snap: Snapshot, previousGroups: LineGroup[] = []): ExaminerResult {
  const docs = snap.docs.filter((d) => snap.obs.some((o) => o.documentId === d.id));
  const groups = alignLines(docs, snap.obs, previousGroups);
  const reading = buildReadings(snap, groups);
  const { verdicts, refs } = computeVerdicts(snap, groups, reading);
  const ctx: Ctx = { snap, groups, verdicts, refs, reading, docById: new Map(snap.docs.map((d) => [d.id, d])), obsById: new Map(snap.obs.map((o) => [o.id, o])) };
  const arith = arithmetic(ctx);
  const raw = [...arith.drafts, ...crossRules(ctx), ...lineOnly(ctx), ...singleRules(ctx)];
  const drafts = groupRelated(raw, (d) => d.docIds);
  for (const d of drafts) suggest(ctx, d, arith.suspects);
  return { groups, verdicts, refs, proposals: proposals(refs), drafts, ruleIds: [...new Set(drafts.map((d) => d.ruleId))] };
}
