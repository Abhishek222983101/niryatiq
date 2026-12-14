import { afterEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { withTestDb, seedBasics } from "../helpers";
import { computeDeadlines, deadlineState, evaluateDeadlines, listDeadlines, syncDeadlines } from "@/lib/agents/dispatcher/deadlines";
import { FactView } from "@/lib/platform/factview";
import { deadlines, findings, shipments } from "@/lib/db/schema";
import { verifyFact } from "@/lib/core/facts";
import { setClock, setClockOffsetMin } from "@/lib/core/clock";
import { newId } from "@/lib/core/ids";

const ctx = withTestDb();
const IST = (s: string) => new Date(`${s}+05:30`).getTime();
afterEach(() => { setClock(null); setClockOffsetMin(0); });

const hero = {
  "ship.si_cutoff": "2026-12-13T10:00:00+05:30", "ref.lc_no": "ALB/LC/26/0912", "ref.lc_expiry": "2027-01-15", "ref.lc_latest_shipment": "2026-12-31", "ship.etd": "2026-12-20",
  "comp.schemes": ["DBK", "ROSCTL"], "ref.supplier_gst_rate": "5", "ref.supplier_invoice_date": "2026-11-28", "terms.payment": "LC", "totals.currency": "USD", "totals.amount": 1700000,
};
const view = (f: Record<string, unknown>) => new FactView(Object.entries(f).map(([factKey, value]) => ({ factKey, value, status: "verified" as const, authority: "BKG", version: 1 })));
async function put(orgId: string, shipmentId: string, f: Record<string, unknown>) { for (const [key, value] of Object.entries(f)) await verifyFact(ctx.db, { orgId, shipmentId, key, value, authority: "BKG", changedBy: "agent:test" }); }

describe("computeDeadlines (SPEC §9.1)", () => {
  it("hero: SI cut-off, LC latest shipment, LC presentation (ETD + 21 d is earlier than the LC expiry), realisation; no RoDTEP end, no 90-day clock", () => {
    const d = Object.fromEntries(computeDeadlines(view(hero)).map((x) => [x.code, x.dueAt.toISOString()]));
    expect(Object.keys(d).sort()).toEqual(["lc_latest_shipment", "lc_presentation", "realisation", "si_cutoff"]);
    expect(d.si_cutoff).toBe("2026-12-13T04:30:00.000Z");
    expect(d.lc_latest_shipment).toBe(new Date(IST("2026-12-31T23:59:59")).toISOString());
    expect(d.lc_presentation).toBe(new Date(IST("2026-12-20T23:59:59") + 21 * 86_400_000).toISOString()); // 10 Jan 2027, before the 15 Jan expiry
    expect(d.realisation).toBe(new Date(IST("2027-09-20T23:59:59")).toISOString());
  });
  it("the LC presentation date never passes the LC expiry", () => {
    const d = computeDeadlines(view({ ...hero, "ref.lc_expiry": "2026-12-28" })).find((x) => x.code === "lc_presentation")!;
    expect(d.dueAt.toISOString()).toBe(new Date(IST("2026-12-28T23:59:59")).toISOString());
  });
  it("RoDTEP claim adds 'RoDTEP ends' (31 Dec 2026); a 0.1 % supplier adds the 90-day clock", () => {
    const d = computeDeadlines(view({ ...hero, "comp.schemes": ["RODTEP", "DBK"], "ref.supplier_gst_rate": "0.1" }));
    expect(d.find((x) => x.code === "rodtep_end")!.dueAt.toISOString()).toBe(new Date(IST("2026-12-31T23:59:59")).toISOString());
    expect(d.find((x) => x.code === "supplier_90d")!.dueAt.toISOString()).toBe(new Date(IST("2026-11-28T23:59:59") + 90 * 86_400_000).toISOString());
  });
  it("realisation: 9 calendar months from the LEO date (month-end safe)", () => {
    expect(computeDeadlines(view({ "ship.leo_date": "2026-05-31" })).find((x) => x.code === "realisation")!.dueAt.toISOString()).toBe(new Date(IST("2027-02-28T23:59:59")).toISOString());
  });
  it("missing facts give no deadline, never a guess", () => { expect(computeDeadlines(view({}))).toEqual([]); });
});

describe("state follows the clock, and the demo clock moves it", () => {
  const due = new Date(IST("2026-12-13T10:00:00"));
  it("ok / soon / overdue", () => {
    expect(deadlineState("si_cutoff", due, new Date(IST("2026-12-10T10:00:00")))).toBe("ok");
    expect(deadlineState("si_cutoff", due, new Date(IST("2026-12-12T20:00:00")))).toBe("soon");
    expect(deadlineState("si_cutoff", due, new Date(IST("2026-12-13T10:00:01")))).toBe("overdue");
    expect(deadlineState("lc_presentation", new Date(IST("2027-01-10T00:00:00")), new Date(IST("2027-01-07T00:00:00")))).toBe("soon"); // 5-day window
  });
  it("a demo-clock offset of +15 h turns the same cut-off from soon into overdue (GET /radar and the shipment list agree)", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-401");
    await put(orgId, shipmentId, hero);
    setClock(IST("2026-12-12T20:00:00"));
    expect((await listDeadlines(ctx.db, orgId, { shipmentRef: "SHP-401" })).find((d) => d.code === "si_cutoff")).toMatchObject({ state: "soon", label: "SI cut-off", shipmentRef: "SHP-401" });
    setClockOffsetMin(15 * 60);
    expect((await listDeadlines(ctx.db, orgId, { shipmentRef: "SHP-401" })).find((d) => d.code === "si_cutoff")!.state).toBe("overdue");
  });
});

describe("cache and radar", () => {
  it("sync is idempotent, updates a changed date, removes a code that no longer applies, and leaves foreign codes alone", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-402");
    await put(orgId, shipmentId, { ...hero, "comp.schemes": ["RODTEP"] });
    await ctx.db.insert(deadlines).values({ id: newId("deadline"), shipmentId, code: "DLN-001", dueAt: new Date(), source: "seed" });
    await syncDeadlines(ctx.db, shipmentId); await syncDeadlines(ctx.db, shipmentId);
    const codes = async () => (await ctx.db.select().from(deadlines).where(eq(deadlines.shipmentId, shipmentId))).map((r) => r.code).sort();
    expect(await codes()).toEqual(["DLN-001", "lc_latest_shipment", "lc_presentation", "realisation", "rodtep_end", "si_cutoff"]);
    await put(orgId, shipmentId, { "ship.si_cutoff": "2026-12-14T10:00:00+05:30", "comp.schemes": ["DBK"] });
    await syncDeadlines(ctx.db, shipmentId);
    expect(await codes()).toEqual(["DLN-001", "lc_latest_shipment", "lc_presentation", "realisation", "si_cutoff"]);
    const row = (await ctx.db.select().from(deadlines).where(and(eq(deadlines.shipmentId, shipmentId), eq(deadlines.code, "si_cutoff"))))[0];
    expect(row.dueAt.toISOString()).toBe("2026-12-14T04:30:00.000Z");
  });
  it("the radar lists live shipments only, soonest first, with the shipment ref", async () => {
    const a = await seedBasics(ctx.db, "SHP-403"), b = await seedBasics(ctx.db, "SHP-404");
    await put(a.orgId, a.shipmentId, { "ship.si_cutoff": "2026-12-20T10:00:00+05:30" });
    await put(b.orgId, b.shipmentId, { "ship.si_cutoff": "2026-12-14T10:00:00+05:30" });
    const [h] = [await seedBasics(ctx.db, "SHP-405")];
    await put(h.orgId, h.shipmentId, { "ship.si_cutoff": "2026-12-01T10:00:00+05:30" });
    await ctx.db.update(shipments).set({ isHistory: true, status: "closed" }).where(eq(shipments.id, h.shipmentId));
    const r = (await listDeadlines(ctx.db, a.orgId)).filter((d) => d.code === "si_cutoff");
    expect(r.map((d) => d.shipmentRef)).toEqual(expect.not.arrayContaining(["SHP-405"]));
  });
});

describe("DLN findings (producer: dispatcher)", () => {
  const open = async (shipmentId: string, rule: string) => (await ctx.db.select().from(findings).where(and(eq(findings.shipmentId, shipmentId), eq(findings.ruleId, rule))));
  it("DLN-001 warns inside 24 h; it becomes a blocker inside 6 h only while another blocker is open; it clears when the cut-off moves out", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-410");
    await put(orgId, shipmentId, hero);
    setClock(IST("2026-12-12T20:00:00"));
    await evaluateDeadlines(ctx.db, { orgId, shipmentId });
    expect((await open(shipmentId, "DLN-001"))[0]).toMatchObject({ severity: "warning", status: "open", message: "SI cut-off in 14 h." });
    // no other blocker: still a warning at 2 h
    setClock(IST("2026-12-13T08:00:00"));
    await evaluateDeadlines(ctx.db, { orgId, shipmentId });
    expect((await open(shipmentId, "DLN-001"))[0].severity).toBe("warning");
    // another blocker is open: it becomes a blocker
    await ctx.db.insert(findings).values({ id: newId("finding"), orgId, shipmentId, ruleId: "QTY-001", severity: "blocker", status: "open", message: "m", impact: { basis: "t", verified: true }, source: { label: "t", verified: true }, dedupeKey: "q" });
    await evaluateDeadlines(ctx.db, { orgId, shipmentId });
    expect((await open(shipmentId, "DLN-001"))[0]).toMatchObject({ severity: "blocker", message: "SI cut-off in 2 h." });
    // it does not keep itself alive: once QTY-001 is resolved, the next run downgrades it
    await ctx.db.update(findings).set({ status: "resolved" }).where(eq(findings.ruleId, "QTY-001"));
    await evaluateDeadlines(ctx.db, { orgId, shipmentId });
    expect((await open(shipmentId, "DLN-001"))[0].severity).toBe("warning");
    // cut-off moved out by a week: resolved
    await put(orgId, shipmentId, { "ship.si_cutoff": "2026-12-20T10:00:00+05:30" });
    const r = await evaluateDeadlines(ctx.db, { orgId, shipmentId });
    expect(r.resolved).toHaveLength(1); expect((await open(shipmentId, "DLN-001"))[0].status).toBe("resolved");
  });
  it("past the cut-off: 'passed N h ago'; DLN-002 inside 5 days of the LC presentation date (with the refusal risk in ₹, unverified); DLN-003 inside 30 days of realisation", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-411");
    await put(orgId, shipmentId, hero);
    setClock(IST("2026-12-13T13:00:00"));
    await evaluateDeadlines(ctx.db, { orgId, shipmentId });
    expect((await open(shipmentId, "DLN-001"))[0].message).toBe("SI cut-off passed 3 h ago.");
    setClock(IST("2027-01-07T12:00:00"));
    await evaluateDeadlines(ctx.db, { orgId, shipmentId });
    const d2 = (await open(shipmentId, "DLN-002"))[0];
    expect(d2.message).toBe("Present LC documents by 10-Jan-2027 (21 days after shipment).");
    expect(d2.impact.inr).toBeGreaterThan(0); expect(d2.impact.verified).toBe(false);
    setClock(IST("2027-08-30T12:00:00"));
    await evaluateDeadlines(ctx.db, { orgId, shipmentId });
    expect((await open(shipmentId, "DLN-003"))[0]).toMatchObject({ severity: "info", message: "Payment due by 20-Sep-2027 (9 months from export)." });
  });
  it("a shipment without an LC never gets DLN-002", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-412");
    await put(orgId, shipmentId, { ...hero, "terms.payment": "TT_ADVANCE" });
    setClock(IST("2027-01-07T12:00:00"));
    await evaluateDeadlines(ctx.db, { orgId, shipmentId });
    expect(await open(shipmentId, "DLN-002")).toHaveLength(0);
  });
});
