/**
 * Who is calling? (API.md §1, D-F39, THREAT-MODEL TH-09/TH-10.) Signature is frozen:
 *   resolvePrincipal(req) · requireScope(p, scope) · isOwner(p)
 * T1 wrote this in P1.4; T3 owns the file after P1.6 and extends it in P10.1 (rate limits, key management) without changing the signature.
 *
 * Principals:
 *   - Bearer `sk_…` / `pk_…`  → looked up by SHA-256 in api_keys (publishable keys: origin-checked, never `actions:approve`)
 *   - no key, same-origin     → `session` clerk (the public demo); `owner` with the signed cookie or `X-Demo-Passcode`
 *   - no key, cross-origin    → E_AUTH (a hostile page cannot ride the demo session)
 */
import { createHmac } from "node:crypto";
import { and, asc, eq, isNull } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { getDb } from "@/lib/db/client";
import { apiKeys, orgs } from "@/lib/db/schema";
import { NqError } from "@/lib/core/errors";
import { safeEqual, sha256Hex } from "@/lib/core/hash";
import { SCOPES, type Principal, type Role, type Scope } from "@/lib/core/types";

export const OWNER_COOKIE = "nq_owner";
const OWNER_COOKIE_TTL_S = 8 * 3600;

const SCOPES_BY_ROLE: Record<Role, Scope[]> = {
  viewer: ["shipments:read"],
  clerk: ["shipments:read", "documents:write", "findings:write", "pack:write"],
  owner: [...SCOPES],
};
/** a browser panel key can read and accept/dismiss suggestions; it can never approve outbound actions (D-F11) */
const PUBLISHABLE_SCOPES: Scope[] = ["shipments:read", "findings:write"];

let orgCache: string | null = null;
/** The single demo organisation (the first one). Multi-tenant later without schema change. */
export async function defaultOrgId(db: Db = getDb()): Promise<string> {
  if (orgCache) return orgCache;
  const [o] = await db.select({ id: orgs.id }).from(orgs).orderBy(asc(orgs.createdAt)).limit(1);
  if (!o) throw new NqError("E_NOT_FOUND", "No organisation yet. Run `pnpm db:seed`.");
  return (orgCache = o.id);
}
export const resetOrgCache = (): void => { orgCache = null; };

const secret = (): string => {
  const s = process.env.INTERNAL_SECRET;
  if (!s || s.length < 16) throw new NqError("E_INTERNAL", "INTERNAL_SECRET is not configured");
  return s;
};

// ---------- owner cookie / passcode ----------
export function signOwnerCookie(nowMs = Date.now()): string {
  const exp = Math.floor(nowMs / 1000) + OWNER_COOKIE_TTL_S;
  const mac = createHmac("sha256", secret()).update(`owner.${exp}`).digest("base64url");
  return `${exp}.${mac}`;
}
export function verifyOwnerCookie(value: string | undefined, nowMs = Date.now()): boolean {
  if (!value) return false;
  const [exp, mac] = value.split(".");
  if (!exp || !mac || !/^\d+$/.test(exp) || Number(exp) * 1000 < nowMs) return false;
  const want = createHmac("sha256", secret()).update(`owner.${exp}`).digest("base64url");
  return safeEqual(mac, want);
}
export function ownerSetCookieHeader(): string {
  return `${OWNER_COOKIE}=${signOwnerCookie()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${OWNER_COOKIE_TTL_S}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}
export function passcodeMatches(candidate: string | null | undefined): boolean {
  const want = process.env.DEMO_LIVE_PASSCODE;
  return !!want && want.length >= 4 && !!candidate && safeEqual(candidate, want);
}

/** 5 wrong passcodes per 10 minutes per client (in memory: per serverless instance, fine for a demo; T3 may move it to Postgres). */
const attempts = new Map<string, number[]>();
export function passcodeThrottle(clientId: string, nowMs = Date.now()): void {
  const recent = (attempts.get(clientId) ?? []).filter((t) => nowMs - t < 600_000);
  if (recent.length >= 5) throw new NqError("E_RATE_LIMIT", "Too many passcode tries. Wait ten minutes.");
  attempts.set(clientId, recent);
}
export function passcodeFailed(clientId: string, nowMs = Date.now()): void { attempts.set(clientId, [...(attempts.get(clientId) ?? []), nowMs]); }
export const clientIdOf = (req: Request): string => (req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local").slice(0, 64);

function cookieOf(req: Request, name: string): string | undefined {
  const raw = req.headers.get("cookie");
  if (!raw) return undefined;
  for (const part of raw.split(";")) { const [k, ...v] = part.trim().split("="); if (k === name) return decodeURIComponent(v.join("=")); }
  return undefined;
}

/** Same-origin check for keyless callers. Non-browser callers (curl, server code) send no Origin and no Sec-Fetch-Site and are allowed. */
export function isSameOriginish(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return !!host && new URL(origin).host === host;
  } catch { return false; }
}

export async function resolvePrincipal(req: Request, db: Db = getDb()): Promise<Principal> {
  const authz = req.headers.get("authorization");
  if (authz) {
    const m = authz.match(/^Bearer\s+((?:sk|pk)_[A-Za-z0-9_-]{16,})$/);
    if (!m) throw new NqError("E_AUTH");
    const [key] = await db.select().from(apiKeys).where(and(eq(apiKeys.hash, sha256Hex(m[1])), isNull(apiKeys.revokedAt))).limit(1);
    if (!key) throw new NqError("E_AUTH");
    if (key.kind === "publishable") {
      const origin = req.headers.get("origin");
      if (origin && key.allowedOrigins.length && !key.allowedOrigins.includes(origin)) throw new NqError("E_AUTH", "That key isn't allowed from this site.");
      const scopes = key.scopes.filter((s): s is Scope => (PUBLISHABLE_SCOPES as string[]).includes(s));
      return { kind: "publishable", orgId: key.orgId, role: "viewer", scopes, keyId: key.id };
    }
    const scopes = key.scopes.filter((s): s is Scope => (SCOPES as readonly string[]).includes(s));
    void db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, key.id)).catch(() => undefined);
    return { kind: "secret", orgId: key.orgId, role: scopes.includes("owner") ? "owner" : "clerk", scopes, keyId: key.id };
  }
  if (!isSameOriginish(req)) throw new NqError("E_AUTH");
  const orgId = await defaultOrgId(db);
  // A passcode sent on ANY endpoint counts as an attempt: wrong ones are throttled (5 / 10 min) and rejected, never silently ignored.
  const sent = req.headers.get("x-demo-passcode");
  let owner = false;
  if (sent !== null) {
    const who = clientIdOf(req);
    passcodeThrottle(who);
    if (!passcodeMatches(sent)) { passcodeFailed(who); throw new NqError("E_PASSCODE"); }
    owner = true;
  } else if (process.env.INTERNAL_SECRET) owner = verifyOwnerCookie(cookieOf(req, OWNER_COOKIE));
  const role: Role = owner ? "owner" : "clerk";
  return { kind: "session", orgId, role, scopes: SCOPES_BY_ROLE[role] };
}

export function requireScope(p: Principal, scope: Scope): void {
  if (!p.scopes.includes(scope)) throw new NqError("E_FORBIDDEN");
}
export const isOwner = (p: Principal): boolean => p.role === "owner" && p.scopes.includes("owner");
