// Local job worker: `pnpm worker`. Polls the queue every second; Ctrl-C to stop. The deployed app uses after() + /api/internal/jobs/run instead.
import { closeDb, getDb } from "../src/lib/db/client";
import { runJobs } from "../src/lib/pipeline/orchestrator";
import { buildRegistry } from "../src/lib/pipeline/registry";

async function main() {
  const db = getDb();
  const reg = buildRegistry();
  console.log(`worker up. handlers: ${reg.kinds().join(", ") || "(none registered yet)"}`);
  let stop = false;
  process.on("SIGINT", () => { stop = true; });
  while (!stop) {
    const r = await runJobs(db, reg, { budgetMs: 10_000, max: 10 });
    if (r.ran) console.log(`ran ${r.ran} (done ${r.done}, retried ${r.retried}, dead ${r.dead}) in ${r.elapsedMs} ms`);
    await new Promise((res) => setTimeout(res, r.ran ? 100 : 1000));
  }
  await closeDb();
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
