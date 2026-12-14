// pnpm eval:latency → evals/reports/latency.json (SPEC NFR-01: a re-check answers in p95 < 500 ms)
// Runs ALONE (no other test competes for the CPU). Measures the examiner re-check on the canned hero shipment (SHP-118) in an
// in-memory Postgres (PGlite), which is the same engine the tests use. Remote Neon adds network round trips; that number is reported separately, not claimed here.
import { writeFileSync } from "node:fs";
import { createTestDb } from "../src/lib/db/test-db";
import { runCheck } from "../src/lib/agents/examiner/check";
import { shipments } from "../src/lib/db/schema";
import { eq } from "drizzle-orm";
import { seedMasters } from "../tools/seed/masters";
import { seedCanned } from "../tools/seed/canned";
import { gitSha } from "./lib";

const RUNS = 30, BUDGET_MS = 500;

async function main() {
  const t = await createTestDb();
  const m = await seedMasters(t.db);
  await seedCanned(t.db, m);
  const [ship] = await t.db.select().from(shipments).where(eq(shipments.ref, "SHP-118"));
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) { const t0 = performance.now(); await runCheck(t.db, { orgId: m.orgId, shipmentId: ship.id }); times.push(performance.now() - t0); }
  times.sort((a, b) => a - b);
  const pick = (q: number) => Math.round(times[Math.min(times.length - 1, Math.floor(times.length * q))]);
  const p95 = pick(0.95), pass = p95 < BUDGET_MS;
  const report = { status: pass ? "final" : "fail", pass, budgetMs: BUDGET_MS, n: RUNS, runs: [{ mode: "fixture", n: RUNS, p50Ms: pick(0.5), p95Ms: p95 }], engine: "pglite (in-memory)", scope: "examiner re-check, SHP-118 canned state, no network", p50: pick(0.5), p95, max: Math.round(times[times.length - 1]), generatedAt: new Date().toISOString(), gitSha: gitSha(), command: "pnpm eval:latency" };
  writeFileSync("evals/reports/latency.json", JSON.stringify(report, null, 2) + "\n");
  console.log(`eval:latency re-check p50 ${report.p50} ms, p95 ${p95} ms (budget ${BUDGET_MS} ms, ${RUNS} runs): ${pass ? "pass" : "fail"}`);
  await t.close();
  if (!pass) process.exitCode = 1;
}
main().catch((e) => { console.error(e); process.exit(1); });
