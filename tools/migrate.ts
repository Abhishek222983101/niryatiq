// Applies ./drizzle to the database in DATABASE_URL_UNPOOLED (falls back to DATABASE_URL). Run: pnpm db:migrate
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";

if (typeof WebSocket !== "undefined") neonConfig.webSocketConstructor = WebSocket;
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL_UNPOOLED / DATABASE_URL not set"); process.exit(1); }

// tsx runs .ts as CommonJS here (no "type":"module"), so no top-level await: wrap in main().
async function main() {
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: "drizzle" });
    const { rows } = await pool.query("select count(*)::int as n from information_schema.tables where table_schema = 'public'");
    console.log(`db:migrate ok (${rows[0].n} tables in public)`);
  } finally {
    await pool.end();
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
