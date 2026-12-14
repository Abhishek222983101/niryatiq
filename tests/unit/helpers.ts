import { afterAll, beforeAll } from "vitest";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import type { Db } from "@/lib/db/client";
import { newId } from "@/lib/core/ids";
import { orgs, users, shipments } from "@/lib/db/schema";

/** One PGlite per test file. `ctx.db` is valid inside tests. */
export function withTestDb() {
  const ctx = {} as { db: Db; t: TestDb };
  beforeAll(async () => { ctx.t = await createTestDb(); ctx.db = ctx.t.db; }, 60_000);
  afterAll(async () => { await ctx.t.close(); });
  return ctx;
}

export async function seedBasics(db: Db, ref = "SHP-118") {
  const orgId = newId("org"), userId = newId("user"), shipmentId = newId("shipment");
  await db.insert(orgs).values({ id: orgId, name: "Ramesh Exports" });
  await db.insert(users).values({ id: userId, orgId, name: "Ramesh", role: "owner" });
  await db.insert(shipments).values({ id: shipmentId, orgId, ref, title: "5,000 T-shirts to London" });
  return { orgId, userId, shipmentId };
}
