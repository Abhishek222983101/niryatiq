/**
 * TEST ONLY. In-process Postgres (PGlite) with vector + pg_trgm, migrated from ./drizzle exactly like Neon.
 * Never import from app code (check:boundaries does not cover it; vitest does the only importing).
 */
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { vector } from "@electric-sql/pglite-pgvector";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import * as schema from "./schema";
import type { Db } from "./client";

export type TestDb = { db: Db; pg: PGlite; close: () => Promise<void> };

export async function createTestDb(): Promise<TestDb> {
  const pg = new PGlite({ extensions: { vector, pg_trgm } });
  const db = drizzle({ client: pg, schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: path.resolve(process.cwd(), "drizzle") });
  return { db, pg, close: () => pg.close() };
}
