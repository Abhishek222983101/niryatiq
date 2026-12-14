/**
 * Measured numbers, read from the report files only (FR-45, AC-13). A missing file or `status: "pending"` is shown as pending; no
 * page ever types a result by hand. Server-side: pages read these at render and pass plain values to client components.
 */
import fs from "node:fs";
import path from "node:path";

export type Pending = { status: "pending" };
export type ReportBase = { status: "final"; generatedAt?: string; command?: string; gitSha?: string };

export type Extraction = ReportBase & {
  overall: { fields: number; correct: number; accuracy: number; grounded: number; groundingRate: number };
  byFormat: Record<string, { fields: number; correct: number; accuracy: number }>;
  byGroup: Record<string, { fields: number; correct: number; accuracy: number }>;
};
export type Findings = ReportBase & {
  planted: { total: number; caught: number; recall: number };
  controls: { shipments: number; warnings: number; falsePositives: number };
  byRule: { ruleId: string; planted: number; caught: number; falsePositives: number }[];
  byShipment?: { ref: string; expected: string[]; found: string[] }[];
};
export type Coverage = ReportBase & {
  command: string; source: string;
  totals: { lines: number; proven: number; tested: number; failing: number; testsPassed: number; testsFailed: number; testFiles: number; suitePassed?: number; suiteFailed?: number; suiteFiles?: number };
  modules?: Record<string, { passed: number; failed: number; files: number }>;
  lines: { id: string; group: "outputs" | "problem"; ps: string; built: string; see: string; status: "proven" | "tested" | "failing"; passed: number; failed: number; tests: { file: string; passed: number; failed: number }[]; e2e: string[]; report: string | null; features: { id: string; desc: string; passes: boolean }[]; note: string | null }[];
};
export type Latency = ReportBase & { runs: { mode: "fixture" | "live"; n: number; p50Ms: number; p95Ms: number }[]; stage?: Record<string, { p50Ms: number }> };

type Ci = [number, number];
type Metric = { n: number; top1: number; top3: number; top5: number; ci95: { top1: Ci; top3: Ci; top5: Ci } };
export type HsSet = { hs2: Metric; hs4: Metric; hs6: Metric; macroF1Hs6?: number; frequentRare?: { frequent: { n: number; top1: number }; rare: { n: number; top1: number } }; india8Hit?: { top3: number; top3GivenHs6Correct: number; n: number } };
export type Hs = ReportBase & {
  wandbUrl?: string; model: string; version: string; trainedAt?: string;
  data: { sources: { file: string; rows: number; licence: string }[]; nTrain: number; nVal: number; nTest: number; nClassesHs6: number; hs6Coverage?: number; split?: string };
  results: { timeSplit: HsSet; timeSplitVal?: HsSet; hscodecomp?: HsSet; indiaHandset?: HsSet; selective?: { tau: number; coverage: number; precision: number; nSelected?: number; coverageCurve?: { columns: string[]; rows: number[][] } } };
  baselines: Record<string, { status: string; desc?: string; reason?: string; results?: { timeSplit?: HsSet } }>;
  confusions?: { true: string; pred: string; n: number; trueDesc?: string; predDesc?: string }[];
  timing?: { trainSeconds?: number; gpu?: string; inferMsP50?: number };
  verdict?: { m1Top1: number; b1Top1: number; m1Top3: number; b1Top3: number; m1AtLeastB1Top1?: boolean };
};

function read<T>(rel: string): T | Pending {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), rel), "utf8")) as { status?: string };
    return j.status === "final" ? (j as T) : { status: "pending" };
  } catch { return { status: "pending" }; }
}
export const isFinal = <T extends ReportBase>(r: T | Pending): r is T => r.status === "final";

export const loadReports = () => ({
  extraction: read<Extraction>("evals/reports/extraction.json"),
  findings: read<Findings>("evals/reports/findings.json"),
  latency: read<Latency>("evals/reports/latency.json"),
  hs: read<Hs>("ml/reports/hs-v1.json"),
  coverage: read<Coverage>("evals/reports/ps-coverage.json"),
});
export type Reports = ReturnType<typeof loadReports>;

export const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)} %`;

/** One headline number: what to print, plus the raw value and the report path the checker compares (tools/check-proof.mjs). */
export type ProofStat = { key: string; label: string; value: string | null; raw: string | null; unit?: string; how: string; command: string; ticker?: { n: number; decimals: number; suffix: string } };
export function proofStats(r: Reports): ProofStat[] {
  const live = isFinal(r.latency) ? (r.latency.runs.find((x) => x.mode === "live") ?? r.latency.runs[0]) : null;
  return [
    isFinal(r.findings)
      ? { key: "findings.planted.caught", label: "Planted errors caught", value: `${r.findings.planted.caught} of ${r.findings.planted.total}`, raw: String(r.findings.planted.caught), ticker: { n: r.findings.planted.caught, decimals: 0, suffix: ` of ${r.findings.planted.total}` }, how: `${r.findings.controls.falsePositives} false alarms on ${r.findings.controls.shipments} clean shipments`, command: "pnpm eval:findings" }
      : { key: "findings.planted.caught", label: "Planted errors caught", value: null, raw: null, how: "Measured on the planted hero, Germany and Japan shipments plus clean controls", command: "pnpm eval:findings" },
    isFinal(r.extraction)
      ? { key: "extraction.overall.accuracy", label: "Fields read correctly", value: pct(r.extraction.overall.accuracy), raw: String(r.extraction.overall.accuracy), ticker: { n: r.extraction.overall.accuracy * 100, decimals: 1, suffix: " %" }, how: `${r.extraction.overall.correct} of ${r.extraction.overall.fields} fields across PDF, Excel, photo and email`, command: "pnpm eval:extract" }
      : { key: "extraction.overall.accuracy", label: "Fields read correctly", value: null, raw: null, how: "Against labels the generator wrote with each document", command: "pnpm eval:extract" },
    isFinal(r.hs)
      ? { key: "hs.results.timeSplit.hs6.top3", label: "HS model, right code in its top 3", value: pct(r.hs.results.timeSplit.hs6.top3), raw: String(r.hs.results.timeSplit.hs6.top3), ticker: { n: r.hs.results.timeSplit.hs6.top3 * 100, decimals: 1, suffix: " %" }, unit: "at 6 digits", how: `${r.hs.results.timeSplit.hs6.n.toLocaleString("en-IN")} rulings the model never saw, dated after training`, command: "uv run --env-file ../.env scripts/05_eval.py" }
      : { key: "hs.results.timeSplit.hs6.top3", label: "HS model, right code in its top 3", value: null, raw: null, how: "On rulings dated after the training data", command: "uv run --env-file ../.env scripts/05_eval.py" },
    live
      ? { key: `latency.runs.${live.mode}.p95Ms`, label: "Re-check after a fix, p95", value: `${live.p95Ms} ms`, raw: String(live.p95Ms), ticker: { n: live.p95Ms, decimals: 0, suffix: " ms" }, how: `All rules on SHP-118, ${live.n} runs, budget 500 ms`, command: "pnpm eval:latency" }
      : { key: "latency.runs.fixture.p95Ms", label: "Re-check after a fix, p95", value: null, raw: null, how: "All rules re-run on the hero shipment after one change", command: "pnpm eval:latency" },
  ];
}
