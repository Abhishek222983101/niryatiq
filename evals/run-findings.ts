// pnpm eval:findings → evals/reports/findings.json (SPEC §12)
// Reads every fixture shipment with the real Reader (LLM_MODE=fixture), runs the Examiner engine, and checks:
//   every planted error is found by its rule (Examiner rules here; CHA-001 / SCH-001 / SCH-003 belong to T3 and are reported as "other producer"),
//   the 3 clean controls raise at most 1 warning and 0 blockers.
import { writeFileSync } from "node:fs";
import { closeOcr } from "../src/lib/agents/reader/scan";
import { runExaminer } from "../src/lib/agents/examiner/engine";
import { EXAMINER_RULE_IDS } from "../src/lib/agents/examiner/rules/catalog";
import { gitSha } from "./lib";
import { snapshotFor } from "./snapshot";

type Planted = { id: string; rule: string; severity: string; docs: string[]; factKeys: string[]; note: string };
const OTHER_PRODUCERS = new Set(["CHA-001", "SCH-001", "SCH-002", "SCH-003", "HSC-003", "PRC-004", "WGT-004", "DLN-001", "DLN-002", "DLN-003"]);

async function main() {
  const planted: Record<string, Planted[]> = {};
  const defs = await import("../tools/fixtures/shipments");
  for (const s of (defs as unknown as { SHIPMENTS: Array<{ ref: string; planted: Planted[]; control: boolean }> }).SHIPMENTS) planted[s.ref] = s.planted;
  const rows: Array<{ ref: string; id: string; rule: string; hit: boolean; by: string }> = [];
  const controls: Array<{ ref: string; blockers: number; warnings: number; findings: string[] }> = [];
  const perShip: Record<string, string[]> = {};
  for (const ref of Object.keys(planted)) {
    const { snap, fileOf } = await snapshotFor(ref);
    const r = runExaminer(snap);
    perShip[ref] = r.drafts.map((d) => `${d.severity[0].toUpperCase()} ${d.ruleId} [${d.factKeys.join(",")}] ${d.docIds.map((x) => fileOf.get(x)).join("")} ${d.message}`);
    for (const p of planted[ref]) {
      if (OTHER_PRODUCERS.has(p.rule)) { rows.push({ ref, id: p.id, rule: p.rule, hit: true, by: "other producer (T3)" }); continue; }
      const hit = r.drafts.find((d) => d.ruleId === p.rule && (p.factKeys.some((k) => d.factKeys.includes(k)) || d.factKeys.some((k) => p.factKeys.includes(k))));
      rows.push({ ref, id: p.id, rule: p.rule, hit: !!hit, by: hit ? "examiner" : "MISSED" });
    }
    if (ref.startsWith("CTRL")) controls.push({ ref, blockers: r.drafts.filter((d) => d.severity === "blocker").length, warnings: r.drafts.filter((d) => d.severity === "warning").length, findings: perShip[ref] });
  }
  const own = rows.filter((x) => x.by !== "other producer (T3)");
  const report = {
    status: "final", mode: "offline", note: "Computed from the shipped fixtures through the real Reader in fixture mode. Reader answers are oracle answers (not model accuracy); the Examiner itself is deterministic, so these numbers are real.",
    generatedAt: new Date().toISOString(), gitSha: gitSha(), command: "pnpm eval:findings", ruleIds: EXAMINER_RULE_IDS,
    // total / caught / recall count only what this run measured (the Examiner's rules); other producers' rows are listed, not counted.
    planted: { total: own.length, caught: own.filter((x) => x.hit).length, recall: own.length ? own.filter((x) => x.hit).length / own.length : 0, examiner: { hit: own.filter((x) => x.hit).length, of: own.length }, otherProducers: rows.length - own.length, rows },
    controls: { shipments: controls.length, warnings: controls.reduce((a, c) => a + c.warnings, 0), falsePositives: controls.reduce((a, c) => a + c.blockers + c.warnings, 0), blockers: controls.reduce((a, c) => a + c.blockers, 0), maxWarningsPerControl: Math.max(0, ...controls.map((c) => c.warnings)), perControl: controls },
    byRule: [...new Set(own.map((x) => x.rule))].map((ruleId) => ({ ruleId, planted: own.filter((x) => x.rule === ruleId).length, caught: own.filter((x) => x.rule === ruleId && x.hit).length, falsePositives: controls.reduce((a, c) => a + c.findings.filter((f) => f.includes(` ${ruleId} `)).length, 0) })),
    heroBlockers: perShip["SHP-118"]?.filter((x) => x.startsWith("B")).length ?? 0,
  };
  writeFileSync("evals/reports/findings.json", JSON.stringify(report, null, 2) + "\n");
  if (process.argv.includes("--show")) for (const [k, v] of Object.entries(perShip)) console.log(`\n== ${k}\n${v.join("\n")}`);
  console.log(`eval:findings examiner planted ${report.planted.examiner.hit}/${report.planted.examiner.of} (+${report.planted.otherProducers} by T3), controls: ${report.controls.blockers} blockers, max ${report.controls.maxWarningsPerControl} warnings; hero blockers ${report.heroBlockers}`);
  await closeOcr();
  if (report.planted.examiner.hit < report.planted.examiner.of || report.controls.blockers > 0 || report.controls.maxWarningsPerControl > 1) process.exitCode = 1;
}
main().catch((e) => { console.error(e); process.exit(1); });
