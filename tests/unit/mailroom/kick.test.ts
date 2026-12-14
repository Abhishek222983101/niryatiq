/** W1.1: a short-lived runner waits out short delays (the debounced examiner check) but not long ones. */
import { describe, expect, it } from "vitest";
import { enqueue } from "@/lib/core/jobs";
import { jobs } from "@/lib/db/schema";
import { runSoon } from "@/lib/pipeline/kick";
import { eq } from "drizzle-orm";
import { withTestDb } from "../helpers";

const ctx = withTestDb();

describe("runSoon", () => {
  it("runs a job that becomes due 1.5 s after the request, and leaves one due in 2 minutes for the next kick", async () => {
    await enqueue(ctx.db, { kind: "mailroom.poll", payload: { orgId: "org_none" }, delayMs: 1_500, dedupeKey: "soon" });
    await enqueue(ctx.db, { kind: "mailroom.poll", payload: { orgId: "org_none" }, delayMs: 120_000, dedupeKey: "later" });
    const t0 = Date.now();
    const ran = await runSoon(ctx.db, 10_000);
    expect(ran).toBe(1);
    expect(Date.now() - t0).toBeLessThan(6_000);
    const [later] = await ctx.db.select().from(jobs).where(eq(jobs.dedupeKey, "later"));
    expect(later.status).toBe("queued");
  }, 20_000);
});
