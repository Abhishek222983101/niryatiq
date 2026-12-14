import { beforeAll, describe, expect, it } from "vitest";
import { withTestDb, seedBasics } from "../helpers";
import { deadlines } from "@/lib/db/schema";
import { newId } from "@/lib/core/ids";
import { listDeadlines, syncDeadlines } from "@/lib/agents/dispatcher/deadlines";
import { verifyFact } from "@/lib/core/facts";

/** The canned fixture stores the SI cut-off as DLN-001 and the LC presentation as DLN-002. The radar must show each deadline once, with its real label, and never a DLN finding id. */
const ctx = withTestDb();
let orgId = "", shipmentId = "";
beforeAll(async () => {
  ({ orgId, shipmentId } = await seedBasics(ctx.db, "SHP-700"));
  await verifyFact(ctx.db, { orgId, shipmentId, key: "ship.si_cutoff", value: "2027-03-01T10:00:00+05:30", authority: "BKG", changedBy: "agent:test" });
  await verifyFact(ctx.db, { orgId, shipmentId, key: "ref.lc_latest_shipment", value: "2027-03-15", authority: "LC", changedBy: "agent:test" });
  await ctx.db.insert(deadlines).values([
    { id: newId("deadline"), shipmentId, code: "DLN-001", dueAt: new Date("2027-03-01T04:30:00Z"), source: "booking confirmation" },
    { id: newId("deadline"), shipmentId, code: "DLN-002", dueAt: new Date("2027-03-26T00:00:00Z"), source: "LC: present documents within 21 days" },
    { id: newId("deadline"), shipmentId, code: "DLN-009", dueAt: new Date("2027-04-01T00:00:00Z"), source: "unknown" },
  ]);
  await syncDeadlines(ctx.db, shipmentId);
});

describe("radar: legacy codes and foreign codes", () => {
  it("each deadline is listed once under its real code, with its real label", async () => {
    const d = (await listDeadlines(ctx.db, orgId, { shipmentRef: "SHP-700" })).map((x) => x.code);
    expect(new Set(d).size).toBe(d.length);
    expect(d).toContain("si_cutoff"); expect(d).toContain("lc_presentation"); expect(d).toContain("lc_latest_shipment");
    expect(d.filter((c) => c.startsWith("DLN-"))).toEqual([]);
    expect(d).not.toContain("DLN-009");
  });
  it("the synced row wins over the legacy row for the same deadline", async () => {
    const si = (await listDeadlines(ctx.db, orgId, { shipmentRef: "SHP-700" })).filter((x) => x.code === "si_cutoff");
    expect(si).toHaveLength(1); expect(si[0].label).toBe("SI cut-off"); expect(si[0].dueAt).toBe("2027-03-01T04:30:00.000Z");
  });
});
