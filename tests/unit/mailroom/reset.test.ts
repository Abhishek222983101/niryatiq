import { heroClockOffsetMin, HERO_SI_CUTOFF, resetDemo } from "@/lib/demo/reset";
import { afterAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { buildEml } from "../../../tools/fixtures/eml";
import { seedMasters } from "../../../tools/seed/masters";
import { seedHistory } from "../../../tools/seed/history";
import { seedCanned } from "../../../tools/seed/canned";
import { createDocument, stageEmail } from "@/lib/agents/mailroom/intake";
import { runCheck } from "@/lib/agents/examiner/check";
import { decideFinding } from "@/lib/agents/examiner/decision";
import { getFindingRow } from "@/lib/db/repo/findings";
import { actions, approvals, auditEvents, callEvents, calls, documents, exchangePackages, findings, orgs, shipments, webhookDeliveries, webhookEndpoints } from "@/lib/db/schema";
import { newId } from "@/lib/core/ids";
import { agent } from "@/lib/core/events";
import { eq } from "drizzle-orm";
import { withTestDb } from "../helpers";

const ctx = withTestDb();
afterAll(() => undefined);
const rowsOf = async <T>(q: ReturnType<typeof sql>): Promise<T[]> => ((await ctx.db.execute(q)) as unknown as { rows: T[] }).rows;
const counts = async (): Promise<Record<string, number>> => {
  const t = await rowsOf<{ tablename: string }>(sql`select tablename from pg_tables where schemaname = 'public' order by 1`);
  const out: Record<string, number> = {};
  for (const { tablename } of t) { if (/^(jobs|llm_calls|idempotency_keys|__drizzle)/.test(tablename)) continue; out[tablename] = Number((await rowsOf<{ n: number }>(sql.raw(`select count(*)::int as n from "${tablename}"`)))[0].n); }
  return out;
};

describe("demo reset", () => {
  it("puts the demo back exactly as seeded, keeps masters / history / keys, and can run twice", async () => {
    const m = await seedMasters(ctx.db); await seedHistory(ctx.db, m); await seedCanned(ctx.db, m);
    const fresh = await counts();
    // mutate: an upload, an e-mail with an attachment, a check, a decision, a new shipment, a clock offset
    const actor = agent("test");
    await createDocument(ctx.db, { orgId: m.orgId, file: { fileName: "extra.csv", mime: "text/csv", bytes: Buffer.from("a,b\n1,2\n") }, channel: "upload", actor });
    await stageEmail(ctx.db, { orgId: m.orgId, raw: buildEml({ from: "A <a@x.example>", to: "d+niryatiq@y.example", subject: "hi", date: "Wed, 18 Nov 2026 10:12:00 +0000", messageId: "<r1@x>", text: "PO No.: X", attachments: [{ fileName: "02-ci.pdf", mime: "application/pdf", data: readFileSync("data/fixtures/shipments/SHP-118/02-ci.pdf") }] }), channel: "email", actor });
    await runCheck(ctx.db, { orgId: m.orgId, shipmentId: m.shipment["SHP-118"] });
    const [f] = await ctx.db.select().from(findings).where(eq(findings.shipmentId, m.shipment["SHP-118"])).limit(1);
    await decideFinding(ctx.db, { orgId: m.orgId, findingId: f.id, actorId: "u", decision: "dismiss", reason: "testing the reset" });
    await ctx.db.execute(sql`insert into shipments (id, org_id, ref, title, status, stage) values ('shp_extra', ${m.orgId}, 'SHP-777', 'extra', 'draft', '02')`);
    await ctx.db.update(orgs).set({ settings: { demoClockOffsetMin: 600 } as never }).where(eq(orgs.id, m.orgId));
    // what a full hero run leaves behind in T3's tables (these blocked the first version of the reset)
    const ship = m.shipment["SHP-118"], actId = newId("action"), callId = newId("call");
    await ctx.db.insert(actions).values({ id: actId, orgId: m.orgId, shipmentId: ship, type: "send_cha_corrections", summary: "Send the corrections to the CHA", expiresAt: new Date(Date.now() + 600_000), createdBy: "agent:examiner" } as never);
    await ctx.db.insert(approvals).values({ id: newId("approval"), orgId: m.orgId, actionId: actId, channel: "voice", decision: "approve" } as never);
    await ctx.db.insert(calls).values({ id: callId, actionId: actId, status: "completed", dryRun: true } as never);
    await ctx.db.insert(callEvents).values({ id: newId("callEvent"), callId, seq: 1, kind: "said" } as never);
    const [doc] = await ctx.db.select().from(documents).where(eq(documents.shipmentId, ship)).limit(1);
    await ctx.db.insert(exchangePackages).values({ id: newId("exchange"), shipmentId: ship, version: 1, manifest: {}, documentId: doc.id, factsHash: "x", sentActionId: actId } as never);
    const ep = newId("webhook");
    await ctx.db.insert(webhookEndpoints).values({ id: ep, orgId: m.orgId, url: "https://example.com/hook" } as never);
    const [ev] = await ctx.db.select().from(auditEvents).where(eq(auditEvents.shipmentId, ship)).limit(1);
    await ctx.db.insert(webhookDeliveries).values({ id: newId("delivery"), endpointId: ep, eventSeq: ev.seq } as never);
    expect(await counts()).not.toEqual(fresh);

    expect(await resetDemo(ctx.db)).toEqual({ shipments: 3, state: "canned" });
    const after = await counts();
    expect({ ...after, webhook_endpoints: fresh.webhook_endpoints }).toEqual(fresh); // the org's webhook endpoint is configuration and stays
    expect(after.webhook_endpoints).toBe(fresh.webhook_endpoints + 1);
    expect((await ctx.db.select().from(shipments).where(eq(shipments.ref, "SHP-777"))).length).toBe(0);
    const off = ((await ctx.db.select().from(orgs))[0].settings as { demoClockOffsetMin: number }).demoClockOffsetMin;
    expect(off).not.toBe(600);
    expect(Math.abs(off - heroClockOffsetMin())).toBeLessThanOrEqual(1); // the hero cut-off is 14 h ahead again (or 0 while it still is)
    expect((await getFindingRow(ctx.db, f.id))).toBeNull(); // the old finding is gone; the canned five are back

    await resetDemo(ctx.db); expect({ ...(await counts()), webhook_endpoints: fresh.webhook_endpoints }).toEqual(fresh);
  }, 120_000);

  it("state=empty leaves the three live shipments with no documents (the hero starts at the drop zone) and keeps the loose inbox document", async () => {
    expect(await resetDemo(ctx.db, { state: "empty" })).toEqual({ shipments: 3, state: "empty" });
    const live = await ctx.db.select().from(shipments).where(eq(shipments.isHistory, false));
    expect(live.map((x) => x.ref).sort()).toEqual(["SHP-118", "SHP-119", "SHP-120"]);
    const docs = await ctx.db.select().from(documents);
    expect(docs.map((d) => d.id)).toEqual(["doc_loose1"]);
    const liveIds = new Set(live.map((x) => x.id));
    expect((await ctx.db.select().from(findings)).filter((f) => liveIds.has(f.shipmentId))).toHaveLength(0); // history keeps its resolved findings
    await resetDemo(ctx.db); // back to canned for the rest of the file
  }, 120_000);

  it("guard: every table that points at shipments or documents WITHOUT cascade is handled by the reset (add new ones to src/lib/demo/reset.ts)", async () => {
    const rows = await rowsOf<{ tbl: string; ref: string }>(sql`
      select c.conrelid::regclass::text as tbl, c.confrelid::regclass::text as ref from pg_constraint c
      where c.contype = 'f' and c.confdeltype in ('a', 'r') and c.confrelid::regclass::text in ('shipments', 'documents', 'messages')`);
    const handled = new Set(["audit_events", "generated_documents", "exchange_packages", "lc_master", "messages", "documents", "observations", "shipments"]);
    const unhandled = rows.filter((r) => !handled.has(r.tbl)).map((r) => `${r.tbl} -> ${r.ref}`);
    expect(unhandled).toEqual([]);
  });
});

describe("the hero demo clock", () => {
  it("is real time while the SI cut-off is 14 h or more away, and moves back just enough after that", () => {
    const cut = Date.parse(HERO_SI_CUTOFF);
    expect(heroClockOffsetMin(cut - 20 * 3_600_000)).toBe(0);
    expect(heroClockOffsetMin(cut - 13 * 3_600_000)).toBe(-60);
    expect(heroClockOffsetMin(cut + 2 * 3_600_000)).toBe(-16 * 60);
    expect(heroClockOffsetMin(cut + 60 * 86_400_000)).toBe(-43_200);
  });
});
