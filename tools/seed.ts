// pnpm db:seed [--reset] [--canned]
//   (default)  seed masters + 3 live shipments (SHP-118/119/120) + 40 history shipments when data/seed/history.json exists; refuses if already seeded
//   --reset    wipe everything first
//   --canned   also load data/seed/canned/SHP-118.json: the hero shipment already read and checked, for UI work before P4 (D-F24)
import { existsSync } from "node:fs";
import { count } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db/client";
import { orgs } from "../src/lib/db/schema";
import { resetAll, seedMasters } from "./seed/masters";

async function main() {
  const args = new Set(process.argv.slice(2));
  const db = getDb();
  if (args.has("--reset")) { await resetAll(db); console.log("reset: all tables emptied"); }
  const [{ n }] = await db.select({ n: count() }).from(orgs);
  if (n > 0) { console.log("already seeded (use --reset to start over)"); return; }
  const m = await seedMasters(db);
  console.log(`seeded masters: org, 2 users, ${Object.keys(m.party).length} parties, ${Object.keys(m.product).length} products, 1 LC, 3 shipments`);
  if (existsSync("data/seed/history.json")) { const { seedHistory } = await import("./seed/history"); console.log(`seeded history: ${await seedHistory(db, m)} shipments`); }
  if (args.has("--canned")) {
    if (!existsSync("data/seed/canned/SHP-118.json")) throw new Error("--canned needs data/seed/canned/SHP-118.json (run pnpm fixtures:make first, P2.5)");
    const { seedCanned } = await import("./seed/canned"); console.log(`seeded canned state: ${await seedCanned(db, m)}`);
  }
}
main().then(() => closeDb(), (e) => { console.error(e instanceof Error ? e.message : e); closeDb().finally(() => process.exit(1)); });
