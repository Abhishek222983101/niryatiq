/**
 * Database access. One typed `Db` for the whole app.
 *  - production / dev:  Neon serverless Pool (WebSocket) over the POOLED url — supports transactions and single statements.
 *  - unit tests:        PGlite in-process (see ./test-db.ts); never imported from app code.
 * The Pool is cached on globalThis so Next dev hot-reload and warm serverless invocations reuse it.
 */
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Schema = typeof schema;
export type Db = PgDatabase<PgQueryResultHKT, Schema>;
/** A transaction handle has the same query API as `Db`. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type DbOrTx = Db | Tx;

type Cache = { pool?: Pool; db?: Db };
const g = globalThis as unknown as { __nq_db?: Cache };
const cache: Cache = (g.__nq_db ??= {});

if (typeof WebSocket !== "undefined") neonConfig.webSocketConstructor = WebSocket; // Node 22+ has a global WebSocket

let testOverride: Db | null = null;
/** TEST ONLY: route handlers call getDb(); contract tests point it at PGlite. Refuses to run outside NODE_ENV=test. */
export function __useTestDb(db: Db | null): void {
  if (process.env.NODE_ENV !== "test") throw new Error("__useTestDb is for tests only");
  testOverride = db;
}

export function getDb(): Db {
  if (testOverride) return testOverride;
  if (cache.db) return cache.db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (see .env.example)");
  cache.pool = new Pool({ connectionString: url, max: 5 });
  cache.db = drizzle({ client: cache.pool, schema }) as unknown as Db;
  return cache.db;
}

/** Scripts and tests that must exit cleanly. */
export async function closeDb(): Promise<void> {
  await cache.pool?.end();
  cache.pool = undefined;
  cache.db = undefined;
}

export { schema };
