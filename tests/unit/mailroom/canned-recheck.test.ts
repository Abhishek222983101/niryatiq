import { describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { resetDemo } from "@/lib/demo/reset";
import { runCheck } from "@/lib/agents/examiner/check";
import { decideFinding } from "@/lib/agents/examiner/decision";
import { findings, shipments } from "@/lib/db/schema";
import { seedMasters } from "../../../tools/seed/masters";
import { withTestDb } from "../helpers";

const ctx = withTestDb();

// Owner, 13 Dec: on the live demo the five blockers "came back" after a fix. The canned seed wrote dedupe keys in another format,
// so the first re-check resolved all five and raised five new copies. A re-check of the canned state must change nothing.
describe("the canned hero is what the examiner would have written", () => {
  it("a re-check creates and resolves nothing; one accept leaves four blockers; undo brings back five", async () => {
    await seedMasters(ctx.db);
    await resetDemo(ctx.db, { state: "canned" });
    const [ship] = await ctx.db.select().from(shipments).where(eq(shipments.ref, "SHP-118"));
    const re = await runCheck(ctx.db, { orgId: ship.orgId, shipmentId: ship.id });
    expect({ created: re.created, resolved: re.resolved, blockers: re.blockers }).toEqual({ created: 0, resolved: 0, blockers: 5 });
    const [wgt] = await ctx.db.select().from(findings).where(and(eq(findings.shipmentId, ship.id), eq(findings.ruleId, "WGT-002"), eq(findings.status, "open")));
    const acc = await decideFinding(ctx.db, { orgId: ship.orgId, findingId: wgt.id, actorId: "owner", decision: "accept" });
    expect(acc.readiness.blockers).toHaveLength(4);
    const undo = await decideFinding(ctx.db, { orgId: ship.orgId, findingId: wgt.id, actorId: "owner", decision: "reopen" });
    expect(undo.finding.status).toBe("open");
    expect(undo.readiness.blockers).toHaveLength(5);
    const open = await ctx.db.select().from(findings).where(and(eq(findings.shipmentId, ship.id), eq(findings.status, "open")));
    expect(open.map((f) => f.ruleId).sort()).toEqual(["DOC-002", "HSC-001", "PRC-001", "QTY-001", "WGT-002"]);
  });
});
