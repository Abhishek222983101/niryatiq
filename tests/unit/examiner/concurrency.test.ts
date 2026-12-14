/** Regression: two checks (or two deadline syncs) on one shipment at the same time must both succeed and leave the same state as one run. */
import { describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { findings, lineGroups, shipments, verdicts, deadlines } from "@/lib/db/schema";
import { runCheck } from "@/lib/agents/examiner/check";
import { syncDeadlines } from "@/lib/agents/dispatcher/deadlines";
import { resetAll, seedMasters } from "../../../tools/seed/masters";
import { seedCanned } from "../../../tools/seed/canned";
import { withTestDb } from "../helpers";

const ctx = withTestDb();

describe("concurrent work on one shipment", () => {
  it("three checks at once all succeed and leave exactly the state one check leaves", async () => {
    await resetAll(ctx.db); const m = await seedMasters(ctx.db); await seedCanned(ctx.db, m);
    const [s] = await ctx.db.select().from(shipments).where(eq(shipments.ref, "SHP-118"));
    await runCheck(ctx.db, { orgId: m.orgId, shipmentId: s.id });
    const snapshot = async () => ({
      open: (await ctx.db.select().from(findings).where(and(eq(findings.shipmentId, s.id), eq(findings.status, "open")))).map((f) => f.dedupeKey).sort(),
      groups: (await ctx.db.select().from(lineGroups).where(eq(lineGroups.shipmentId, s.id))).length,
      verdicts: (await ctx.db.select().from(verdicts).where(eq(verdicts.shipmentId, s.id))).length,
    });
    const single = await snapshot();
    const results = await Promise.allSettled([1, 2, 3].map(() => runCheck(ctx.db, { orgId: m.orgId, shipmentId: s.id })));
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "fulfilled", "fulfilled"]);
    expect(await snapshot()).toEqual(single);
  }, 120_000);

  it("two deadline syncs at once both succeed and leave one row per code", async () => {
    await resetAll(ctx.db); const m = await seedMasters(ctx.db); await seedCanned(ctx.db, m);
    const [s] = await ctx.db.select().from(shipments).where(eq(shipments.ref, "SHP-118"));
    const results = await Promise.allSettled([1, 2].map(() => syncDeadlines(ctx.db, s.id)));
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "fulfilled"]);
    const rows = await ctx.db.select({ code: deadlines.code }).from(deadlines).where(eq(deadlines.shipmentId, s.id));
    expect(new Set(rows.map((r) => r.code)).size).toBe(rows.length);
  }, 120_000);
});
