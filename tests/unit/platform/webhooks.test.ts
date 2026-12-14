import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import { __useTestDb } from "@/lib/db/client";
import { resetOrgCache } from "@/lib/platform/auth";
import { resetClockMemo } from "@/lib/core/org";
import { appendEvent, agent } from "@/lib/core/events";
import { auditEvents, jobs, webhookDeliveries, webhookEndpoints } from "@/lib/db/schema";
import { createRegistry, runJobs } from "@/lib/pipeline/orchestrator";
import { registerHandlers, HANDLED_KINDS } from "@/lib/platform/register";
import { BACKOFF_MS, MAX_ATTEMPTS, assertResolvesPublic, checkWebhookUrl, createEndpoint, deliver, isPrivateAddress, runDeliveryJob, sign, signatureHeader, verifySignature, MAX_ENDPOINTS } from "@/lib/platform/webhooks";
import { POST as demoSink } from "@/app/api/v1/webhooks/demo-sink/route";
import { __resetRateLimit } from "@/lib/platform/ratelimit";
import { invoke, seedContractData } from "../../contract/helpers";

let t: TestDb;
let m: Awaited<ReturnType<typeof seedContractData>>;
const SECRET = "whsec_test_0123456789abcdef";
const env = { WEBHOOK_SIGNING_SECRET: SECRET, PUBLIC_BASE_URL: "https://niryatiqai.vercel.app" };
const owner = { "X-Demo-Passcode": "test-pass" };
const json = async (r: Response) => JSON.parse(await r.text());
const pub = async () => [{ address: "93.184.216.34" }];
beforeAll(async () => { t = await createTestDb(); __useTestDb(t.db); resetOrgCache(); resetClockMemo(); m = await seedContractData(t.db); process.env.WEBHOOK_SIGNING_SECRET = SECRET; process.env.PUBLIC_BASE_URL = env.PUBLIC_BASE_URL; }, 120_000);
afterAll(async () => { __useTestDb(null); await t.close(); delete process.env.WEBHOOK_SIGNING_SECRET; delete process.env.PUBLIC_BASE_URL; });
beforeEach(() => __resetRateLimit());
afterEach(() => vi.unstubAllGlobals());

async function pending(url = "https://hooks.example.com/niryatiq", events = ["*"]) {
  const ep = await createEndpoint(t.db, { orgId: m.orgId, url, events }, env);
  const ev = await appendEvent(t.db, { orgId: m.orgId, type: "finding.created", actor: agent("test"), data: { ruleId: "WGT-002" } });
  const [d] = (await t.db.select().from(webhookDeliveries).where(eq(webhookDeliveries.eventSeq, ev.seq))).filter((x) => x.endpointId === ep.id);
  return { ep, ev, d };
}
const respond = (status: number) => vi.fn(async () => new Response("x", { status }));

describe("signature (API §3)", () => {
  it("t=<unix>,v1=<hmac of 't.body'>; verifies; any change fails", () => {
    const raw = '{"id":"evt_1"}', t0 = 1_800_000_000, h = signatureHeader(SECRET, raw, t0);
    expect(h).toBe(`t=${t0},v1=${sign(SECRET, t0, raw)}`); expect(h).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
    expect(verifySignature(SECRET, h, raw, t0 + 10)).toEqual({ ok: true });
    expect(verifySignature(SECRET, h, raw + " ", t0)).toMatchObject({ ok: false, reason: "signature does not match" });
    expect(verifySignature("another-secret-value", h, raw, t0)).toMatchObject({ ok: false });
    expect(verifySignature(SECRET, h, raw, t0 + 301)).toMatchObject({ ok: false, reason: expect.stringContaining("5 minute") });
    expect(verifySignature(SECRET, h, raw, t0 - 301)).toMatchObject({ ok: false });
    for (const bad of [null, "", "garbage", "t=abc,v1=00", "t=1", `t=${t0}`, `t=${t0},v1=zz`]) expect(verifySignature(SECRET, bad, raw, t0).ok, String(bad)).toBe(false);
  });
});

describe("addresses (SSRF guard)", () => {
  it("only public https; private, link-local, metadata, credentials, odd ports and internal names are refused", () => {
    expect(checkWebhookUrl("https://hooks.example.com/a?b=1").hostname).toBe("hooks.example.com");
    for (const bad of ["http://hooks.example.com/a", "https://localhost/a", "https://127.0.0.1/a", "https://10.0.0.5/a", "https://192.168.1.1/a", "https://172.20.0.1/a", "https://169.254.169.254/latest/meta-data", "https://[::1]/a", "https://[fd00::1]/a", "https://[::ffff:127.0.0.1]/a",
      "https://user:pw@hooks.example.com/a", "https://hooks.example.com:8443/a", "https://intranet/a", "https://db.internal/a", "https://printer.local/a", "ftp://hooks.example.com", "not a url", "https://0.0.0.0/a", "https://100.64.0.1/a"])
      expect(() => checkWebhookUrl(bad), bad).toThrowError();
    expect(() => checkWebhookUrl("http://localhost:3000/api/v1/webhooks/demo-sink", "http://localhost:3000/api/v1/webhooks/demo-sink")).not.toThrow();
    expect(() => checkWebhookUrl("http://localhost:3000/other", "http://localhost:3000/api/v1/webhooks/demo-sink")).toThrowError();
    expect(isPrivateAddress("8.8.8.8")).toBe(false); expect(isPrivateAddress("2606:4700::1111")).toBe(false); expect(isPrivateAddress("172.32.0.1")).toBe(false); expect(isPrivateAddress("172.31.255.255")).toBe(true);
  });
  it("at send time a public name that resolves to a private address is refused", async () => {
    await expect(assertResolvesPublic(new URL("https://evil.example.com/x"), async () => [{ address: "93.184.216.34" }, { address: "10.0.0.7" }])).rejects.toThrowError(/private/);
    await expect(assertResolvesPublic(new URL("https://ok.example.com/x"), pub)).resolves.toBeUndefined();
    await expect(assertResolvesPublic(new URL("https://nx.example.com/x"), async () => { throw new Error("ENOTFOUND"); })).rejects.toThrowError();
  });
});

describe("registering endpoints", () => {
  it("validates event names, de-duplicates by URL, caps the number", async () => {
    await expect(createEndpoint(t.db, { orgId: m.orgId, url: "https://a.example.com/h", events: ["Finding Created"] }, env)).rejects.toMatchObject({ code: "E_VALIDATION" });
    const a = await createEndpoint(t.db, { orgId: m.orgId, url: "https://dup.example.com/h", events: ["finding.created"] }, env);
    const b = await createEndpoint(t.db, { orgId: m.orgId, url: "https://dup.example.com/h", events: ["finding.created", "action.created"] }, env);
    expect(b.id).toBe(a.id); expect(b.events).toEqual(["finding.created", "action.created"]);
    const have = (await t.db.select().from(webhookEndpoints).where(eq(webhookEndpoints.orgId, m.orgId))).length;
    for (let i = have; i < MAX_ENDPOINTS; i++) await createEndpoint(t.db, { orgId: m.orgId, url: `https://fill${i}.example.com/h`, events: ["*"] }, env);
    await expect(createEndpoint(t.db, { orgId: m.orgId, url: "https://one-too-many.example.com/h", events: ["*"] }, env)).rejects.toMatchObject({ code: "E_VALIDATION" });
    for (const e of await t.db.select().from(webhookEndpoints)) if (e.url.includes("fill") || e.url.includes("dup.") || e.url.includes("hooks.example") || e.url.includes("sink")) await t.db.delete(webhookEndpoints).where(eq(webhookEndpoints.id, e.id));
  });
});

describe("delivery and retries", () => {
  it("a 2xx is ok: signed body with id, type, created_at, data; headers name the delivery and event", async () => {
    const { d, ev } = await pending();
    const f = respond(200);
    const out = await deliver(t.db, d.id, { env, fetchFn: f as never, lookup: pub });
    expect(out).toMatchObject({ delivery: "ok", attempts: 1, httpStatus: 200, retryInMs: null });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit & { headers: Record<string, string> }];
    expect(url).toBe("https://hooks.example.com/niryatiq"); expect(init.redirect).toBe("manual");
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ id: `evt_${ev.seq}`, type: "finding.created", data: { ruleId: "WGT-002" } }); expect(new Date(body.created_at).toString()).not.toBe("Invalid Date");
    expect(verifySignature(SECRET, init.headers["NiryatIQ-Signature"], init.body as string)).toEqual({ ok: true });
    expect(init.headers["NiryatIQ-Delivery"]).toBe(d.id); expect(init.headers["NiryatIQ-Event"]).toBe("finding.created");
    expect((await deliver(t.db, d.id, { env, fetchFn: f as never, lookup: pub })).delivery).toBe("skipped"); expect(f).toHaveBeenCalledOnce(); // never twice
  });
  it("failures back off 10 s, 1 min, 10 min, 1 h, 6 h and the sixth failure is dead", async () => {
    const { d } = await pending("https://flaky.example.com/h");
    const f = respond(500);
    const seen: Array<[string, number | null]> = [];
    for (let i = 0; i < MAX_ATTEMPTS; i++) { const o = await deliver(t.db, d.id, { env, fetchFn: f as never, lookup: pub, nowMs: () => 1_800_000_000_000 }); seen.push([o.delivery, o.retryInMs]); }
    expect(seen).toEqual([["failed", 10_000], ["failed", 60_000], ["failed", 600_000], ["failed", 3_600_000], ["failed", 21_600_000], ["dead", null]]);
    expect([...BACKOFF_MS]).toEqual([10_000, 60_000, 600_000, 3_600_000, 21_600_000]);
    const [row] = await t.db.select().from(webhookDeliveries).where(eq(webhookDeliveries.id, d.id));
    expect(row).toMatchObject({ status: "dead", attempts: 6, lastStatus: 500, nextAttemptAt: null });
    expect((await deliver(t.db, d.id, { env, fetchFn: f as never, lookup: pub })).delivery).toBe("skipped");
  });
  it("redirects are not followed, a network error counts as a failure, a private address is never contacted", async () => {
    const a = await pending("https://redir.example.com/h"); const f3 = respond(302);
    expect(await deliver(t.db, a.d.id, { env, fetchFn: f3 as never, lookup: pub })).toMatchObject({ delivery: "failed", httpStatus: 302, note: "redirects are not followed" });
    const b = await pending("https://down.example.com/h");
    expect(await deliver(t.db, b.d.id, { env, fetchFn: (async () => { throw new Error("ECONNREFUSED"); }) as never, lookup: pub })).toMatchObject({ delivery: "failed", httpStatus: null });
    const c = await pending("https://rebind.example.com/h"); const f = respond(200);
    expect(await deliver(t.db, c.d.id, { env, fetchFn: f as never, lookup: async () => [{ address: "169.254.169.254" }] })).toMatchObject({ delivery: "failed" });
    expect(f).not.toHaveBeenCalled();
  });
  it("no signing secret: nothing is sent; a removed or switched-off endpoint ends the delivery (dead) without retrying", async () => {
    const a = await pending("https://nosecret.example.com/h"); const f = respond(200);
    expect(await deliver(t.db, a.d.id, { env: { PUBLIC_BASE_URL: env.PUBLIC_BASE_URL }, fetchFn: f as never, lookup: pub })).toMatchObject({ delivery: "failed", note: "WEBHOOK_SIGNING_SECRET is not set" }); expect(f).not.toHaveBeenCalled();
    const b = await pending("https://off.example.com/h");
    await t.db.update(webhookEndpoints).set({ active: false }).where(eq(webhookEndpoints.id, b.ep.id));
    expect(await deliver(t.db, b.d.id, { env, fetchFn: f as never, lookup: pub })).toMatchObject({ delivery: "dead", note: "endpoint is switched off" });
  });
  it("the job books the next attempt itself, with the right delay and a key that makes booking idempotent", async () => {
    const { d } = await pending("https://job.example.com/h");
    const out = await runDeliveryJob(t.db, d.id, { env, fetchFn: respond(503) as never, lookup: pub });
    expect(out).toMatchObject({ delivery: "failed", retryInMs: 10_000 });
    const booked = (await t.db.select().from(jobs)).filter((j) => j.kind === "webhook.deliver" && (j.payload as { deliveryId: string }).deliveryId === d.id && j.dedupeKey === `webhook.deliver:${d.id}:1`);
    expect(booked).toHaveLength(1); expect(booked[0].runAfter.getTime() - Date.now()).toBeGreaterThan(5_000); expect(booked[0].runAfter.getTime() - Date.now()).toBeLessThan(15_000);
  });
  it("registered for webhook.deliver", () => { expect([...HANDLED_KINDS]).toEqual(["webhook.deliver"]); const r = createRegistry(); registerHandlers(r); expect(r.kinds()).toEqual(["webhook.deliver"]); });
});

describe("the routes (P10.2 Done-when)", () => {
  it("owner only: a clerk is 403; the owner lists, creates (201), and a bad address is 400", async () => {
    expect((await invoke("webhooks.list")).status).toBe(403);
    expect((await invoke("webhooks.create", { body: { url: "https://r.example.com/h", events: ["finding.created"] } })).status).toBe(403);
    const c = await invoke("webhooks.create", { body: { url: "https://r.example.com/h", events: ["finding.created"] }, headers: owner });
    expect(c.status).toBe(201); const made = (await json(c)).data; expect(made).toMatchObject({ url: "https://r.example.com/h", events: ["finding.created"], active: true });
    expect((await json(await invoke("webhooks.list", { headers: owner }))).data.map((x: { id: string }) => x.id)).toContain(made.id);
    for (const body of [{ url: "http://r.example.com/h", events: ["*"] }, { url: "https://10.1.1.1/h", events: ["*"] }, { url: "https://r.example.com/h", events: [] }, { url: "nope", events: ["*"] }]) expect((await invoke("webhooks.create", { body, headers: owner })).status, JSON.stringify(body)).toBe(400);
    await t.db.delete(webhookEndpoints).where(eq(webhookEndpoints.id, made.id));
  });
  it("POST /webhooks/{id}/test is 202 with a delivery id; another organisation's id is 404", async () => {
    const ep = await createEndpoint(t.db, { orgId: m.orgId, url: "https://t.example.com/h", events: ["finding.created"] }, env);
    const r = await invoke("webhooks.test", { params: { id: ep.id }, headers: owner });
    expect(r.status).toBe(202); const { deliveryId } = (await json(r)).data;
    const [d] = await t.db.select().from(webhookDeliveries).where(eq(webhookDeliveries.id, deliveryId)); expect(d).toMatchObject({ endpointId: ep.id, status: "pending" });
    const [ev] = await t.db.select().from(auditEvents).where(eq(auditEvents.seq, d.eventSeq)); expect(ev.type).toBe("webhook.test");
    expect((await invoke("webhooks.test", { params: { id: "whk_missing" }, headers: owner })).status).toBe(404);
    expect((await invoke("webhooks.test", { params: { id: ep.id } })).status).toBe(403);
  });
  it("demo sink: a correctly signed body is verified; a wrong or missing signature is 400 (a failure shows in the log)", async () => {
    const raw = JSON.stringify({ id: "evt_1", type: "finding.created", created_at: new Date().toISOString(), data: {} });
    const call = (headers: Record<string, string>, body = raw) => demoSink(new Request("http://localhost:3000/api/v1/webhooks/demo-sink", { method: "POST", headers: { "content-type": "application/json", ...headers }, body }), { params: Promise.resolve({}) });
    const ok = await call({ "NiryatIQ-Signature": signatureHeader(SECRET, raw) });
    expect(ok.status).toBe(200); expect(await json(ok)).toEqual({ data: { verified: true } });
    expect((await call({ "NiryatIQ-Signature": signatureHeader(SECRET, raw) }, raw.replace("evt_1", "evt_2"))).status).toBe(400);
    expect((await call({})).status).toBe(400);
    expect((await call({ "NiryatIQ-Signature": signatureHeader("some-other-secret-here", raw) })).status).toBe(400);
  });
  it("end to end: an event is delivered to the demo sink through the job runner, verified, and shows in the log as ok; the log registers the sink only once", async () => {
    const log = async () => (await json(await invoke("webhooks.deliveries", { query: { limit: "50" } }))).data as Array<{ eventType: string; status: string; attempts: number; lastStatus: number | null; endpointId: string }>;
    await log(); await log();
    const sink = `${env.PUBLIC_BASE_URL}/api/v1/webhooks/demo-sink`;
    expect((await t.db.select().from(webhookEndpoints).where(eq(webhookEndpoints.url, sink)))).toHaveLength(1);
    vi.stubGlobal("fetch", (async (url: string, init: RequestInit) => demoSink(new Request(url, init), { params: Promise.resolve({}) })) as never);
    await appendEvent(t.db, { orgId: m.orgId, type: "document.read", actor: agent("test"), data: { file: "invoice.pdf" } });
    const reg = createRegistry(); registerHandlers(reg);
    await runJobs(t.db, reg, { kinds: ["webhook.deliver"], max: 1000, budgetMs: 60_000 });
    const rows = await log();
    const [sinkRow] = await t.db.select().from(webhookEndpoints).where(eq(webhookEndpoints.url, sink));
    const mine = (rows as Array<{ eventType: string; endpointId: string }>).find((r) => r.eventType === "document.read" && r.endpointId === sinkRow.id)!;
    expect(mine, JSON.stringify(mine)).toMatchObject({ status: "ok", attempts: 1, lastStatus: 200 });
  });
});
