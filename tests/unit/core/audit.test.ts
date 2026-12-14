import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { auditEvents, jobs, webhookDeliveries, webhookEndpoints } from "@/lib/db/schema";
import { appendEvent, listEvents, lastSeq, agent, SYSTEM } from "@/lib/core/events";
import { newId } from "@/lib/core/ids";
import { seedBasics, withTestDb } from "../helpers";

const ctx = withTestDb();

describe("audit trail", () => {
  it("assigns increasing seq and the UI can poll ?after=<seq>", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-601");
    const e1 = await appendEvent(ctx.db, { orgId, shipmentId, type: "document.received", actor: agent("mailroom"), data: { fileName: "02-ci.pdf" } });
    const e2 = await appendEvent(ctx.db, { orgId, shipmentId, type: "document.classified", actor: agent("mailroom"), data: { docType: "CI" } });
    expect(e2.seq).toBeGreaterThan(e1.seq);
    expect((await listEvents(ctx.db, { orgId, shipmentId, after: 0 })).map((e) => e.type)).toEqual(["document.received", "document.classified"]);
    expect((await listEvents(ctx.db, { orgId, shipmentId, after: e1.seq })).map((e) => e.type)).toEqual(["document.classified"]);
    expect(await listEvents(ctx.db, { orgId, shipmentId, after: e2.seq })).toEqual([]);
    expect(await lastSeq(ctx.db, orgId, shipmentId)).toBe(e2.seq);
  });
  it("scopes by shipment and by org", async () => {
    const a = await seedBasics(ctx.db, "SHP-602"), b = await seedBasics(ctx.db, "SHP-603");
    await appendEvent(ctx.db, { orgId: a.orgId, shipmentId: a.shipmentId, type: "x", actor: SYSTEM });
    await appendEvent(ctx.db, { orgId: b.orgId, shipmentId: b.shipmentId, type: "y", actor: SYSTEM });
    expect((await listEvents(ctx.db, { orgId: a.orgId, after: 0 })).map((e) => e.type)).toEqual(["x"]);
    expect(await listEvents(ctx.db, { orgId: a.orgId, shipmentId: b.shipmentId, after: 0 })).toEqual([]);
  });
  it("is append-only at the database", async () => {
    const { orgId } = await seedBasics(ctx.db, "SHP-604");
    const e = await appendEvent(ctx.db, { orgId, type: "x", actor: SYSTEM });
    await expect(ctx.db.update(auditEvents).set({ type: "tampered" }).where(eq(auditEvents.id, e.id))).rejects.toThrow();
    await expect(ctx.db.delete(auditEvents).where(eq(auditEvents.id, e.id))).rejects.toThrow();
  });
  it("fans out to subscribed webhook endpoints only", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-605");
    const hit = newId("webhook"), miss = newId("webhook"), all = newId("webhook");
    await ctx.db.insert(webhookEndpoints).values([
      { id: hit, orgId, url: "https://example.test/a", events: ["finding.created"] },
      { id: miss, orgId, url: "https://example.test/b", events: ["pack.generated"] },
      { id: all, orgId, url: "https://example.test/c", events: ["*"] },
    ]);
    const ev = await appendEvent(ctx.db, { orgId, shipmentId, type: "finding.created", actor: agent("examiner"), data: { ruleId: "QTY-001" } });
    const deliveries = await ctx.db.select().from(webhookDeliveries).where(eq(webhookDeliveries.eventSeq, ev.seq));
    expect(deliveries.map((d) => d.endpointId).sort()).toEqual([hit, all].sort());
    const queued = (await ctx.db.select().from(jobs)).filter((j) => j.kind === "webhook.deliver");
    expect(queued.length).toBeGreaterThanOrEqual(2);
  });
});
