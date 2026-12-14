# P4 Examiner: design to review (written 13 Dec, before P4.3)
Read-only review. Spec: docs/03-SYSTEM/SPEC.md §6 (6.1–6.5), CANON §6; fixtures: tools/fixtures/shipments.ts (planted A1–A7, B1, B2, C1; 3 clean controls).

## Shape
- Pure engine, `src/lib/agents/examiner/`: `engine.ts` takes a `Snapshot` (docs, observations, truth-record facts, carton-row sums, masters, demo "now") and returns `{groups, verdicts, refs, drafts}`; no DB, no LLM. Files: `types.ts`, `align.ts` (SPEC 6.1), `cop.ts` (6.2: reference = verified fact else highest-authority document; CHK is excluded from cross-document checks and compared only by T3's CHA check), `impact.ts` (every constant `verified:false`), `rules/*` (6.3), `resolver.ts` (6.4).
- DB layer `check.ts` (`examiner.check` job): load snapshot → engine → write verdicts, line_groups, proposed facts (never over a verified one), then `reconcileFindings` (T3's writer in `src/lib/platform/findings-out.ts`, extended with `related`) with ONLY the Examiner's rule ids, so T3's producers (HSC-003, SCH-*, PRC-004, WGT-004, CHA-001, DLN-*) are never closed by it.
- `POST /findings/{id}/decision`: accept writes the proposed value to every factKey that disagrees as a verified fact (version+1) and resolves the finding; override needs a reason; dismiss needs a reason; third-party documents are never edited.

## Decisions I want challenged
1. Truth record vs resolver: reference for `totals.qty` is the PL (authority PL > CI) even when the PL is the wrong one (A1: PL total 4,800, its own carton rows 5,000, CI/PO 5,000). The finding is raised on the disagreement; the resolver (not cop) picks the proposed value: arithmetic self-consistency first, then digit transposition (A2: 1,480 vs 1,840), then partial shipment. Is it right that cop stays dumb and the resolver overrides authority?
2. Grouping rule: QTY-002/003, WGT-003, PRC-002 attach as `related` to the root QTY-001/WGT-002/PRC-001 when same document and same fact; else stand alone. Edge cases: root fires on a different document than the arithmetic failure; two roots on one fact.
3. Dedupe key = `rule:sortedFactKeys:sortedDocIds`; if the offending document set changes between runs the finding is closed and a new one opens. Acceptable? (A re-check after "accept" must not re-open a human-resolved finding: reconcile leaves accepted/overridden/dismissed alone, but a NEW dedupe key would open it again.)
4. Air shipments skip `ship.load` and `ship.vessel` (not required); `comp.lut_ref` only required for LUT; DOC-002 compares `ref.gst_invoice_no` with `ref.invoice_no` exactly (EXP/118 vs 118 is a mismatch even though `compareObservation` treats ref formatting loosely).
5. Verified fact beats authority, including for line facts keyed by GROUP index (`lines[g].f`); alignment is recomputed each check, so a verified `lines[1].qty` could attach to a different line if groups reorder. Risk and mitigation?
6. Readiness `no_go` ⇔ any open blocker; severity of DOC-001 is blocker only on CI.
7. p95 < 500 ms for the hero re-check, no LLM. The check recomputes everything (no dependency index) unless this is too slow on PGlite; is a dependency index needed?

Report: concrete defects or missing cases (file/line or section), ranked; say "no defect" for items that hold. Do not edit files.
