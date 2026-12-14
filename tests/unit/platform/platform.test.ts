import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import { __useTestDb } from "@/lib/db/client";
import { resetOrgCache } from "@/lib/platform/auth";
import { resetClockMemo } from "@/lib/core/org";
import { createAction } from "@/lib/core/approvals";
import { actions, apiKeys, idempotencyKeys } from "@/lib/db/schema";
import { sha256Hex } from "@/lib/core/hash";
import { SCOPES } from "@/lib/core/types";
import { createKey, newKeyText, revokeKey } from "@/lib/platform/keys";
import { __resetRateLimit, KEY_LIMIT, takeToken } from "@/lib/platform/ratelimit";
import { claimIdempotency, IDEMPOTENCY_TTL_MS, idempotencyKeyOf, requestHash } from "@/lib/platform/idempotency";
import { preflightHeaders } from "@/lib/platform/route";
import { proxy } from "@/proxy";
import { NextRequest } from "next/server";
import { invoke, seedContractData } from "../../contract/helpers";

let t: TestDb;
let m: Awaited<ReturnType<typeof seedContractData>>;
beforeAll(async () => { t = await createTestDb(); __useTestDb(t.db); resetOrgCache(); resetClockMemo(); m = await seedContractData(t.db); }, 120_000);
afterAll(async () => { __useTestDb(null); await t.close(); });
beforeEach(() => __resetRateLimit());
const bearer = (k: string, extra: Record<string, string> = {}) => ({ authorization: `Bearer ${k}`, ...extra });
const json = async (r: Response) => JSON.parse(await r.text());

describe("keys", () => {
  it("a key is shown once; only its hash is stored; the prefix identifies it", async () => {
    const k = await createKey(t.db, { orgId: m.orgId, name: "ERP", kind: "secret" });
    expect(k.key).toMatch(/^sk_[A-Za-z0-9_-]{32}$/); expect(k.prefix).toBe(k.key.slice(0, 8));
    const [row] = await t.db.select().from(apiKeys).where(eq(apiKeys.id, k.id));
    expect(row.hash).toBe(sha256Hex(k.key)); expect(JSON.stringify(row)).not.toContain(k.key); expect(row.scopes).toEqual(["shipments:read"]);
    expect(newKeyText("publishable")).toMatch(/^pk_/);
  });
  it("refuses a malformed key, a wrong prefix, an unknown scope and a bad origin", async () => {
    for (const o of [{ key: "sk_short" }, { key: "pk_" + "a".repeat(20) }, { scopes: ["nope" as never] }, { kind: "publishable" as const, allowedOrigins: ["example.com"] }, { kind: "publishable" as const, allowedOrigins: ["https://a.com/path"] }])
      await expect(createKey(t.db, { orgId: m.orgId, name: "x", kind: "secret", ...o })).rejects.toMatchObject({ code: "E_VALIDATION" });
  });
  it("a read key reads; the same key cannot approve (403); a revoked key is 401", async () => {
    const k = await createKey(t.db, { orgId: m.orgId, name: "reader", kind: "secret" });
    expect((await invoke("radar.get", { headers: bearer(k.key) })).status).toBe(200);
    const a = await createAction(t.db, { orgId: m.orgId, shipmentId: m.shipment["SHP-118"], type: "apply_suggestion", summary: "x", createdBy: "t", payload: {} } as never);
    const no = await invoke("actions.approve", { params: { id: a.action.id }, body: { channel: "api" }, headers: bearer(k.key) });
    expect(no.status).toBe(403);
    expect(await revokeKey(t.db, { orgId: m.orgId, id: k.id })).toBe(true); expect(await revokeKey(t.db, { orgId: m.orgId, id: k.id })).toBe(false);
    expect((await invoke("radar.get", { headers: bearer(k.key) })).status).toBe(401);
    expect((await invoke("radar.get", { headers: bearer("sk_" + "z".repeat(30)) })).status).toBe(401);
    expect((await invoke("radar.get", { headers: { authorization: "Bearer nonsense" } })).status).toBe(401);
  });
  it("a key from another organisation sees nothing of ours", async () => {
    const { orgs } = await import("@/lib/db/schema");
    await t.db.insert(orgs).values({ id: "org_other", name: "Other Co" });
    const k = await createKey(t.db, { orgId: "org_other", name: "other", kind: "secret" });
    expect((await json(await invoke("radar.get", { headers: bearer(k.key) }))).data).toEqual([]);
    expect((await invoke("deadlines.get", { params: { ref: "SHP-118" }, headers: bearer(k.key) })).status).toBe(404);
  });
});

describe("rate limit", () => {
  it("60 a minute per key with RateLimit headers; the 61st is 429 with Retry-After; another key and the window are independent", async () => {
    const [a, b] = [await createKey(t.db, { orgId: m.orgId, name: "a", kind: "secret" }), await createKey(t.db, { orgId: m.orgId, name: "b", kind: "secret" })];
    const first = await invoke("radar.get", { headers: bearer(a.key) });
    expect(first.headers.get("RateLimit-Limit")).toBe("60"); expect(first.headers.get("RateLimit-Remaining")).toBe("59"); expect(Number(first.headers.get("RateLimit-Reset"))).toBeGreaterThan(0);
    for (let i = 1; i < KEY_LIMIT; i++) expect((await invoke("radar.get", { headers: bearer(a.key) })).status).toBe(200);
    const over = await invoke("radar.get", { headers: bearer(a.key) });
    expect(over.status).toBe(429); expect((await json(over)).error.code).toBe("E_RATE_LIMIT"); expect(over.headers.get("Retry-After")).toMatch(/^\d+$/); expect(over.headers.get("RateLimit-Remaining")).toBe("0");
    expect((await invoke("radar.get", { headers: bearer(b.key) })).status).toBe(200);
  });
  it("the window slides: after a minute the key works again", () => {
    for (let i = 0; i < 3; i++) takeToken("w", 3, 1000);
    expect(() => takeToken("w", 3, 1500)).toThrowError();
    expect(takeToken("w", 3, 61_100).remaining).toBe(2);
  });
});

describe("publishable keys and CORS", () => {
  it("reads and answers a browser from an allowed origin; refuses another; echoes the origin only for pk keys", async () => {
    const pk = await createKey(t.db, { orgId: m.orgId, name: "panel", kind: "publishable", allowedOrigins: ["https://erp.example.com"] });
    const ok = await invoke("radar.get", { headers: bearer(pk.key, { origin: "https://erp.example.com" }) });
    expect(ok.status).toBe(200); expect(ok.headers.get("Access-Control-Allow-Origin")).toBe("https://erp.example.com"); expect(ok.headers.get("Vary")).toBe("Origin");
    expect(ok.headers.get("Access-Control-Allow-Credentials")).toBeNull();
    const bad = await invoke("radar.get", { headers: bearer(pk.key, { origin: "https://evil.example" }) });
    expect(bad.status).toBe(401); expect(bad.headers.get("Access-Control-Allow-Origin")).toBeNull();
    const sk = await createKey(t.db, { orgId: m.orgId, name: "srv", kind: "secret" });
    expect((await invoke("radar.get", { headers: bearer(sk.key, { origin: "https://erp.example.com" }) })).headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
  it("a panel key can never approve an action, whatever scopes were typed in", async () => {
    const pk = await createKey(t.db, { orgId: m.orgId, name: "p2", kind: "publishable", scopes: [...SCOPES] });
    const a = await createAction(t.db, { orgId: m.orgId, shipmentId: m.shipment["SHP-118"], type: "apply_suggestion", summary: "x", createdBy: "t", payload: {} } as never);
    expect((await invoke("actions.approve", { params: { id: a.action.id }, body: { channel: "api" }, headers: bearer(pk.key) })).status).toBe(403);
    expect((await t.db.select().from(actions).where(eq(actions.id, a.action.id)))[0].status).toBe("pending");
  });
  it("the preflight is answered by proxy.ts for /api/v1 only, and only for a browser (it has an Origin)", async () => {
    const pre = proxy(new NextRequest("http://localhost:3000/api/v1/radar", { method: "OPTIONS", headers: { origin: "https://erp.example.com", "access-control-request-method": "GET" } }));
    expect(pre.status).toBe(204); expect(pre.headers.get("Access-Control-Allow-Origin")).toBe("https://erp.example.com"); expect(pre.headers.get("Access-Control-Allow-Headers")).toContain("idempotency-key");
    expect(proxy(new NextRequest("http://localhost:3000/api/v1/radar", { method: "GET", headers: { origin: "https://x.com" } })).headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(preflightHeaders("https://a.b")["Access-Control-Max-Age"]).toBe("600");
  });
});

describe("idempotency", () => {
  const owner = { "X-Demo-Passcode": "test-pass" };
  const fresh = () => createAction(t.db, { orgId: m.orgId, shipmentId: m.shipment["SHP-118"], type: "apply_suggestion", summary: "x", createdBy: "t", payload: {} } as never).then((r) => r.action.id);
  it("same key + same request replays the first answer (no second run); without a key the second call is a conflict", async () => {
    const id = await fresh();
    const call = (k?: string) => invoke("actions.reject", { params: { id }, body: { reason: "no" }, headers: { ...owner, ...(k ? { "Idempotency-Key": k } : {}) } });
    const r1 = await call("rej-1"); expect(r1.status).toBe(200); expect(r1.headers.get("Idempotent-Replay")).toBeNull();
    const r2 = await call("rej-1"); expect(r2.status).toBe(200); expect(r2.headers.get("Idempotent-Replay")).toBe("true"); expect(await json(r2)).toEqual(await json(r1)); // same answer (JSON key order may differ after a round trip through the database)
    expect((await call()).status).toBe(409);
  });
  it("same key + a different request is 409 E_IDEMPOTENCY_CONFLICT", async () => {
    const [a, b] = [await fresh(), await fresh()];
    expect((await invoke("actions.reject", { params: { id: a }, body: {}, headers: { ...owner, "Idempotency-Key": "k-conf" } })).status).toBe(200);
    const r = await invoke("actions.reject", { params: { id: b }, body: {}, headers: { ...owner, "Idempotency-Key": "k-conf" } });
    expect(r.status).toBe(409); expect((await json(r)).error.code).toBe("E_IDEMPOTENCY_CONFLICT");
  });
  it("a failed request releases the key so the caller can fix it and retry with the same key", async () => {
    const id = await fresh();
    const bad = await invoke("actions.approve", { params: { id }, body: { channel: "sms" }, headers: { ...owner, "Idempotency-Key": "k-fix" } });
    expect(bad.status).toBe(400);
    const good = await invoke("actions.approve", { params: { id }, body: { channel: "app" }, headers: { ...owner, "Idempotency-Key": "k-fix" } });
    expect(good.status).toBe(200); expect(good.headers.get("Idempotent-Replay")).toBeNull();
  });
  it("keys are per caller: the same key from two callers does not collide", async () => {
    const [k1, k2] = [await createKey(t.db, { orgId: m.orgId, name: "1", kind: "secret", scopes: [...SCOPES] }), await createKey(t.db, { orgId: m.orgId, name: "2", kind: "secret", scopes: [...SCOPES] })];
    const [a, b] = [await fresh(), await fresh()];
    expect((await invoke("actions.reject", { params: { id: a }, body: {}, headers: bearer(k1.key, { "Idempotency-Key": "same" }) })).status).toBe(200);
    expect((await invoke("actions.reject", { params: { id: b }, body: {}, headers: bearer(k2.key, { "Idempotency-Key": "same" }) })).status).toBe(200);
  });
  it("a malformed key is 400; an expired one is forgotten after 24 hours; an unfinished one blocks the twin", async () => {
    expect((await invoke("actions.reject", { params: { id: "x" }, body: {}, headers: { ...owner, "Idempotency-Key": "bad key!" } })).status).toBe(400);
    expect(() => idempotencyKeyOf(new Request("http://x", { method: "POST", headers: { "idempotency-key": "a".repeat(81) } }))).toThrowError();
    const h = requestHash("POST", "/x", "{}");
    const at = new Date("2026-12-10T10:00:00Z");
    await claimIdempotency(t.db, { callerId: "c", key: "old", hash: h, at }).then(async (c) => { if ("save" in c) await c.save({ status: 200, body: { a: 1 } }); });
    const later = new Date(at.getTime() + IDEMPOTENCY_TTL_MS + 1000);
    const h2 = requestHash("POST", "/x", '{"b":2}');
    const fresh2 = await claimIdempotency(t.db, { callerId: "c", key: "old", hash: h2, at: later });
    expect("save" in fresh2).toBe(true); // the old row was purged, so a different body is fine now
    await expect(claimIdempotency(t.db, { callerId: "c", key: "old", hash: h2, at: later })).rejects.toMatchObject({ message: expect.stringContaining("still running") });
    expect((await t.db.select().from(idempotencyKeys)).length).toBeGreaterThan(0);
  });
});
