import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { apiKeys } from "@/lib/db/schema";
import { resolvePrincipal, requireScope, isOwner, signOwnerCookie, verifyOwnerCookie, passcodeMatches, resetOrgCache, isSameOriginish, OWNER_COOKIE, passcodeThrottle, passcodeFailed } from "@/lib/platform/auth";
import { newId } from "@/lib/core/ids";
import { sha256Hex } from "@/lib/core/hash";
import { NqError } from "@/lib/core/errors";
import { seedMasters } from "../../../tools/seed/masters";
import { withTestDb } from "../helpers";

const ctx = withTestDb();
let orgId = "";
const req = (headers: Record<string, string> = {}) => new Request("http://localhost:3000/api/v1/shipments", { headers });
const code = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return e instanceof NqError ? e.code : "other"; } };
const addKey = async (kind: "secret" | "publishable", scopes: string[], origins: string[] = [], revoked = false) => {
  const key = `${kind === "secret" ? "sk" : "pk"}_${newId("apiKey").slice(4)}`;
  await ctx.db.insert(apiKeys).values({ id: newId("apiKey"), orgId, name: "t", kind, prefix: key.slice(0, 8), hash: sha256Hex(key), scopes, allowedOrigins: origins, revokedAt: revoked ? new Date() : null });
  return key;
};
const setup = async () => { if (!orgId) { orgId = (await seedMasters(ctx.db)).orgId; resetOrgCache(); } };
afterEach(() => { resetOrgCache(); });

describe("keyless callers (the public demo)", () => {
  it("same-origin or non-browser callers become the clerk", async () => {
    await setup();
    const same: Array<Record<string, string>> = [{}, { "sec-fetch-site": "same-origin" }, { "sec-fetch-site": "none" }, { origin: "http://localhost:3000", host: "localhost:3000" }];
    for (const h of same) {
      const p = await resolvePrincipal(req(h), ctx.db);
      expect(p).toMatchObject({ kind: "session", role: "clerk", orgId }); expect(isOwner(p)).toBe(false);
      expect(p.scopes).toContain("findings:write"); expect(p.scopes).not.toContain("actions:approve");
    }
  });
  it("cross-origin browsers are refused", async () => {
    await setup();
    expect(await code(resolvePrincipal(req({ "sec-fetch-site": "cross-site" }), ctx.db))).toBe("E_AUTH");
    expect(await code(resolvePrincipal(req({ origin: "https://evil.example", host: "localhost:3000" }), ctx.db))).toBe("E_AUTH");
    expect(isSameOriginish(req({ origin: "not a url", host: "x" }))).toBe(false);
  });
});

describe("owner unlock", () => {
  it("the right passcode header makes an owner; a wrong one is rejected, not ignored", async () => {
    await setup();
    const p = await resolvePrincipal(req({ "x-demo-passcode": "test-pass", "x-forwarded-for": "10.0.0.1" }), ctx.db);
    expect(isOwner(p)).toBe(true); expect(p.scopes).toEqual(expect.arrayContaining(["actions:approve", "owner"]));
    expect(await code(resolvePrincipal(req({ "x-demo-passcode": "nope", "x-forwarded-for": "10.0.0.2" }), ctx.db))).toBe("E_PASSCODE");
  });
  it("brute force is throttled after 5 wrong tries, even on ordinary endpoints", async () => {
    await setup();
    const h = (pass: string) => req({ "x-demo-passcode": pass, "x-forwarded-for": "10.9.9.9" });
    for (let i = 0; i < 5; i++) expect(await code(resolvePrincipal(h("bad" + i), ctx.db))).toBe("E_PASSCODE");
    expect(await code(resolvePrincipal(h("bad6"), ctx.db))).toBe("E_RATE_LIMIT");
    expect(await code(resolvePrincipal(h("test-pass"), ctx.db))).toBe("E_RATE_LIMIT"); // even the right one waits
  });
  it("throttle window expires", () => {
    const id = "client-window"; const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) passcodeFailed(id, t0 + i);
    expect(() => passcodeThrottle(id, t0 + 1000)).toThrow(NqError);
    expect(() => passcodeThrottle(id, t0 + 601_000)).not.toThrow();
  });
  it("the signed cookie verifies, and tampering, expiry or a missing value do not", async () => {
    await setup();
    const c = signOwnerCookie();
    expect(verifyOwnerCookie(c)).toBe(true); expect(verifyOwnerCookie(undefined)).toBe(false); expect(verifyOwnerCookie("")).toBe(false); expect(verifyOwnerCookie("garbage")).toBe(false);
    const [exp, mac] = c.split(".");
    expect(verifyOwnerCookie(`${Number(exp) + 1}.${mac}`)).toBe(false);
    expect(verifyOwnerCookie(`${exp}.${mac.slice(0, -2)}xx`)).toBe(false);
    expect(verifyOwnerCookie(c, Date.now() + 9 * 3600_000)).toBe(false);
    const p = await resolvePrincipal(req({ cookie: `${OWNER_COOKIE}=${encodeURIComponent(c)}` }), ctx.db);
    expect(isOwner(p)).toBe(true);
    expect(isOwner(await resolvePrincipal(req({ cookie: `${OWNER_COOKIE}=${exp}.AAAA` }), ctx.db))).toBe(false);
  });
  it("passcodeMatches is constant-time safe on odd input", () => { expect(passcodeMatches(undefined)).toBe(false); expect(passcodeMatches("")).toBe(false); expect(passcodeMatches("test-pass")).toBe(true); expect(passcodeMatches("test-pass ")).toBe(false); });
});

describe("API keys", () => {
  it("a secret key carries its scopes", async () => {
    await setup();
    const key = await addKey("secret", ["shipments:read", "pack:write", "bogus"]);
    const p = await resolvePrincipal(req({ authorization: `Bearer ${key}`, origin: "https://anything.example" }), ctx.db);
    expect(p).toMatchObject({ kind: "secret", orgId, role: "clerk" }); expect(p.scopes).toEqual(["shipments:read", "pack:write"]);
    expect(() => requireScope(p, "pack:write")).not.toThrow(); expect(() => requireScope(p, "actions:approve")).toThrow(NqError);
  });
  it("a publishable key can read and decide suggestions but never approve actions (D-F11)", async () => {
    await setup();
    const key = await addKey("publishable", ["shipments:read", "findings:write", "actions:approve", "owner"], ["https://partner.example"]);
    const p = await resolvePrincipal(req({ authorization: `Bearer ${key}`, origin: "https://partner.example" }), ctx.db);
    expect(p.kind).toBe("publishable"); expect(p.scopes).toEqual(["shipments:read", "findings:write"]); expect(isOwner(p)).toBe(false);
    expect(await code(resolvePrincipal(req({ authorization: `Bearer ${key}`, origin: "https://evil.example" }), ctx.db))).toBe("E_AUTH");
  });
  it("revoked, unknown and malformed bearers are E_AUTH; an owner-scoped secret key is an owner", async () => {
    await setup();
    const revoked = await addKey("secret", ["shipments:read"], [], true);
    expect(await code(resolvePrincipal(req({ authorization: `Bearer ${revoked}` }), ctx.db))).toBe("E_AUTH");
    expect(await code(resolvePrincipal(req({ authorization: "Bearer sk_doesnotexist_doesnotexist" }), ctx.db))).toBe("E_AUTH");
    for (const bad of ["Bearer", "Basic abc", "Bearer xx", "Bearer sk_short", "sk_abcdefghijklmnopqrstuv"]) expect(await code(resolvePrincipal(req({ authorization: bad }), ctx.db)), bad).toBe("E_AUTH");
    const owner = await addKey("secret", ["owner", "shipments:read"]);
    expect(isOwner(await resolvePrincipal(req({ authorization: `Bearer ${owner}` }), ctx.db))).toBe(true);
    await ctx.db.update(apiKeys).set({ revokedAt: new Date() }).where(eq(apiKeys.hash, sha256Hex(owner)));
    expect(await code(resolvePrincipal(req({ authorization: `Bearer ${owner}` }), ctx.db))).toBe("E_AUTH");
  });
});
