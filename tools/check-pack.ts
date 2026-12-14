/**
 * `pnpm check:pack <REF> [--facts <file.json>]` (P6.2, AC-07): render every document of the pack from the truth record, re-read each file and assert
 * every fact it should print is there. Prints one line per document and `0 differences` when clean; exits 1 otherwise.
 *   --facts data/fixtures/shipments/SHP-118/facts.json   pre-P4 form: the verified facts of the fixture, no database
 *   (default)                                            reads the facts of REF from DATABASE_URL (after the hero suggestions were accepted)
 */
import { readFileSync } from "node:fs";
import { FactView } from "../src/lib/platform/factview";
import { renderPack } from "../src/lib/agents/clerk/render";

async function main() {
  const args = process.argv.slice(2);
  const ref = args.find((a) => /^SHP-\d+$/.test(a));
  const fi = args.indexOf("--facts");
  if (!ref) { console.error("usage: check:pack SHP-118 [--facts file.json]"); process.exit(2); }
  let view: FactView;
  if (fi >= 0) {
    const raw = JSON.parse(readFileSync(args[fi + 1], "utf8"));
    const facts = (raw.facts ?? raw) as Record<string, unknown>;
    view = new FactView(Object.entries(facts).map(([factKey, value]) => ({ factKey, value, status: "verified" as const, authority: "FILE", version: 1 })));
  } else {
    const { getDb } = await import("../src/lib/db/client");
    const { shipments } = await import("../src/lib/db/schema");
    const { getFacts } = await import("../src/lib/core/facts");
    const { eq } = await import("drizzle-orm");
    const db = getDb();
    const [s] = await db.select().from(shipments).where(eq(shipments.ref, ref)).limit(1);
    if (!s) { console.error(`${ref} not found`); process.exit(2); }
    view = new FactView(await getFacts(db, s.id));
  }
  const pack = await renderPack(ref, view);
  let total = 0, checked = 0;
  for (const p of pack) {
    total += p.check.differences; checked += p.check.checked;
    console.log(`${p.kind.padEnd(12)} ${String(p.file.length).padStart(7)} bytes  checked ${String(p.check.checked).padStart(3)}  differences ${p.check.differences}`);
    for (const d of p.check.details) console.log(`   ✗ ${d.key}: expected "${d.expected}" (${d.reason})`);
  }
  console.log(`${pack.length} documents, ${checked} values checked: ${total} differences`);
  process.exit(total === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(2); });
