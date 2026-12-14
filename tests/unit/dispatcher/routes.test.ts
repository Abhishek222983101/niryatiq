import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import { __useTestDb } from "@/lib/db/client";
import { resetOrgCache } from "@/lib/platform/auth";
import { resetClockMemo } from "@/lib/core/org";
import { verifyFact, getFact } from "@/lib/core/facts";
import { createAction } from "@/lib/core/approvals";
import { sha256Hex } from "@/lib/core/hash";
import { newId } from "@/lib/core/ids";
import { apiKeys, findings, shipments } from "@/lib/db/schema";
import { placeCall } from "@/lib/channels/voice";
import { ActionDto } from "@/lib/platform/schemas";
import { invoke, seedContractData } from "../../contract/helpers";
import { OWNER } from "../../contract/examples.t1";

/** The P8 routes through the real wrapper: scopes, keys, organisation isolation, shapes, replay. */
let t: TestDb;
let m: Awaited<ReturnType<typeof seedContractData>>;
beforeAll(async () => {
  t = await createTestDb();
  __useTestDb(t.db); resetOrgCache(); resetClockMemo();
  m = await seedContractData(t.db);
  for (const [key, value] of Object.entries({ "ship.si_cutoff": "2027-03-01T10:00:00+05:30", "ref.lc_latest_shipment": "2027-03-15", "ship.etd": "2027-03-05", "terms.payment": "LC", "ref.lc_no": "LC1", "totals.qty": "5000" })) await verifyFact(t.db, { orgId: m.orgId, shipmentId: m.shipment["SHP-119"], key, value, authority: "BKG", changedBy: "agent:test" });
}, 120_000);
afterAll(async () => { __useTestDb(null); await t.close(); });
const json = async (r: Response) => JSON.parse(await r.text());
const ref = "SHP-119";
async function offer(over: Record<string, unknown> = {}) {
  const { action } = await createAction(t.db, { orgId: m.orgId, shipmentId: m.shipment[ref], type: "apply_suggestion", summary: "Set quantity to 5,000.", createdBy: "examiner", payload: { factKey: "totals.qty", value: "5000", authority: "PL" }, ...over } as never);
  return action;
}

describe("deadlines and radar", () => {
  it("GET /shipments/{ref}/deadlines: the cached codes with labels and states, soonest first; an unknown ref is 404", async () => {
    const r = await invoke("deadlines.get", { params: { ref } });
    expect(r.status).toBe(200);
    const d = (await json(r)).data as Array<{ code: string; label: string; state: string; shipmentRef: string; dueAt: string }>;
    expect(d.map((x) => x.code)).toEqual(["si_cutoff", "lc_latest_shipment", "lc_presentation", "realisation"].filter((c) => d.some((x) => x.code === c)));
    expect(d[0]).toMatchObject({ code: "si_cutoff", label: "SI cut-off", shipmentRef: ref, state: expect.stringMatching(/^(ok|soon|overdue)$/) });
    expect([...d].sort((a, b) => a.dueAt.localeCompare(b.dueAt))).toEqual(d);
    expect((await invoke("deadlines.get", { params: { ref: "SHP-999" } })).status).toBe(404);
  });
  it("GET /radar: every live shipment's deadlines, none from the seeded history", async () => {
    const d = (await json(await invoke("radar.get"))).data as Array<{ shipmentRef: string; code: string }>;
    expect(d.some((x) => x.shipmentRef === ref && x.code === "si_cutoff")).toBe(true);
    const hist = (await t.db.select().from(shipments).where(eq(shipments.isHistory, true))).map((s) => s.ref);
    expect(d.every((x) => !hist.includes(x.shipmentRef))).toBe(true);
  });
});

describe("actions", () => {
  it("GET /actions: pending offers with their ladder and shipment, filterable by status and shipment", async () => {
    const a = await offer();
    const all = (await json(await invoke("actions.list", { query: { status: "pending", shipment: ref } }))).data;
    expect(all.map((x: { id: string }) => x.id)).toContain(a.id);
    expect(ActionDto.parse(all.find((x: { id: string }) => x.id === a.id))).toMatchObject({ type: "apply_suggestion", status: "pending", shipmentRef: ref, ladder: { step: "in_app", nextAt: null } });
    expect((await json(await invoke("actions.list", { query: { shipment: "SHP-120" } }))).data).toEqual([]);
    expect((await json(await invoke("actions.list", { query: { status: "executed" } }))).data.every((x: { status: string }) => x.status === "executed")).toBe(true);
  });

  it("approving needs the owner: a clerk is 403 E_FORBIDDEN, a browser panel key is 403, the owner is 200 and the action runs", async () => {
    const a = await offer();
    const clerk = await invoke("actions.approve", { params: { id: a.id }, body: { channel: "app" } });
    expect(clerk.status).toBe(403); expect((await json(clerk)).error.code).toBe("E_FORBIDDEN");
    const pk = "pk_" + "k".repeat(24);
    await t.db.insert(apiKeys).values({ id: newId("apiKey"), orgId: m.orgId, name: "panel", kind: "publishable", prefix: pk.slice(0, 8), hash: sha256Hex(pk), scopes: ["shipments:read", "findings:write", "actions:approve"], allowedOrigins: [] });
    const panel = await invoke("actions.approve", { params: { id: a.id }, body: { channel: "api" }, headers: { authorization: `Bearer ${pk}` } });
    expect(panel.status).toBe(403); // even a key that was given actions:approve by mistake is cut down to read + decisions on suggestions (D-F11)
    expect((await t.db.select().from(findings).where(eq(findings.id, "x"))).length).toBe(0);
    const ok = await invoke("actions.approve", { params: { id: a.id }, body: { channel: "app" }, headers: OWNER });
    expect(ok.status).toBe(200);
    const body = (await json(ok)).data;
    expect(body.executed).toBe(true); expect(body.action).toMatchObject({ id: a.id, status: "executed", decidedChannel: "app", shipmentRef: ref });
    expect((await getFact(t.db, m.shipment[ref], "totals.qty"))).toMatchObject({ value: "5000", status: "verified" });
  });

  it("a second approval of the same action is 409 E_ACTION_USED; an expired one is 410", async () => {
    const a = await offer();
    expect((await invoke("actions.approve", { params: { id: a.id }, body: { channel: "app" }, headers: OWNER })).status).toBe(200);
    const again = await invoke("actions.approve", { params: { id: a.id }, body: { channel: "app" }, headers: OWNER });
    expect(again.status).toBe(409); expect((await json(again)).error.code).toBe("E_ACTION_USED");
    const old = await offer();
    const { actions } = await import("@/lib/db/schema");
    await t.db.update(actions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(actions.id, old.id));
    const exp = await invoke("actions.approve", { params: { id: old.id }, body: { channel: "app" }, headers: OWNER });
    expect(exp.status).toBe(410); expect((await json(exp)).error.code).toBe("E_ACTION_EXPIRED");
  });

  it("reject: owner only, once, nothing runs", async () => {
    const a = await offer({ payload: { factKey: "totals.qty", value: "9999", authority: "PL" } });
    expect((await invoke("actions.reject", { params: { id: a.id }, body: {} })).status).toBe(403);
    const r = await invoke("actions.reject", { params: { id: a.id }, body: { reason: "wrong value" }, headers: OWNER });
    expect(r.status).toBe(200); expect((await json(r)).data.action).toMatchObject({ status: "rejected" });
    expect((await getFact(t.db, m.shipment[ref], "totals.qty"))!.value).not.toBe("9999");
    expect((await invoke("actions.reject", { params: { id: a.id }, body: {}, headers: OWNER })).status).toBe(409);
  });

  it("a made-up or malformed id is a plain 404 / 400, never a 500", async () => {
    expect((await invoke("actions.approve", { params: { id: "act_nope" }, body: { channel: "app" }, headers: OWNER })).status).toBe(404);
    expect((await invoke("actions.approve", { params: { id: "act_nope" }, body: { channel: "sms" }, headers: OWNER })).status).toBe(400);
    expect((await invoke("actions.approve", { params: { id: "act_nope" }, rawBody: "{not json", headers: { ...OWNER, "content-type": "application/json" } })).status).toBe(400);
  });
});

describe("the call routes", () => {
  const env = { CALLS_ENABLED: "1", CALL_DRY_RUN: "1", CALL_TO: "+919876540110", PUBLIC_BASE_URL: "https://niryatiqai.vercel.app", CALL_DAILY_CAP: "100", CALL_TOTAL_CAP: "100" };
  it("GET /actions/{id}/call: null before any call, then the captions in order, and only after ?after=", async () => {
    const a = await offer();
    expect((await json(await invoke("actions.call", { params: { id: a.id } }))).data).toEqual({ call: null, events: [] });
    await placeCall(t.db, a.id, { env });
    const first = (await json(await invoke("actions.call", { params: { id: a.id } }))).data;
    expect(first.call).toMatchObject({ status: "dry_run", dryRun: true, actionId: a.id }); expect(first.events.length).toBeGreaterThan(3); expect(first.events[0]).toMatchObject({ seq: 1, kind: "said" });
    const rest = (await json(await invoke("actions.call", { params: { id: a.id }, query: { after: "2" } }))).data;
    expect(rest.events[0].seq).toBe(3);
  });
  it("POST /calls/{id}/simulate: owner + passcode only; '1' approves through the same path and the action runs", async () => {
    const a = await offer();
    await placeCall(t.db, a.id, { env });
    expect((await invoke("calls.simulate", { params: { actionId: a.id }, body: { answer: "1" } })).status).toBe(403);
    const ok = await invoke("calls.simulate", { params: { actionId: a.id }, body: { answer: "1" }, headers: OWNER });
    expect(ok.status).toBe(200); expect((await json(ok)).data.action).toMatchObject({ id: a.id, status: "executed", decidedChannel: "voice" });
    const cap = (await json(await invoke("actions.call", { params: { id: a.id } }))).data;
    expect(cap.call.status).toBe("completed"); expect(cap.events.some((e: { kind: string }) => e.kind === "heard")).toBe(true);
    expect((await invoke("calls.simulate", { params: { actionId: a.id }, body: { answer: "1" }, headers: OWNER })).status).toBe(409);
    void and;
  });
});
