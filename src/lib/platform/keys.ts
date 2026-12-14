/** API keys (SPEC §13, DATA-MODEL §4). `sk_` for servers, `pk_` for browsers. Only the SHA-256 is stored; the key is shown once. */
import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { apiKeys } from "@/lib/db/schema";
import { sha256Hex } from "@/lib/core/hash";
import { newId } from "@/lib/core/ids";
import { NqError } from "@/lib/core/errors";
import { SCOPES, type Scope } from "@/lib/core/types";

export type KeyKind = "secret" | "publishable";
export const KEY_PATTERN = /^(?:sk|pk)_[A-Za-z0-9_-]{16,}$/;
export const newKeyText = (kind: KeyKind): string => (kind === "secret" ? "sk_" : "pk_") + randomBytes(24).toString("base64url");
export const keyPrefix = (key: string): string => key.slice(0, 8);

export type CreatedKey = { id: string; key: string; prefix: string; kind: KeyKind; scopes: string[]; allowedOrigins: string[] };

export async function createKey(db: Db, o: { orgId: string; name: string; kind: KeyKind; scopes?: Scope[]; allowedOrigins?: string[]; key?: string }): Promise<CreatedKey> {
  const key = o.key ?? newKeyText(o.kind);
  if (!KEY_PATTERN.test(key) || !key.startsWith(o.kind === "secret" ? "sk_" : "pk_")) throw new NqError("E_VALIDATION", "A key looks like sk_… or pk_… with at least 16 characters after the prefix.");
  const scopes = o.scopes ?? (o.kind === "secret" ? ["shipments:read"] : ["shipments:read", "findings:write"]);
  for (const s of scopes) if (!(SCOPES as readonly string[]).includes(s)) throw new NqError("E_VALIDATION", `Unknown scope ${s}.`);
  for (const origin of o.allowedOrigins ?? []) if (!/^https?:\/\/[^/\s]+$/.test(origin)) throw new NqError("E_VALIDATION", `An origin looks like https://example.com (got ${origin}).`);
  const id = newId("apiKey");
  await db.insert(apiKeys).values({ id, orgId: o.orgId, name: o.name.slice(0, 80), kind: o.kind, prefix: keyPrefix(key), hash: sha256Hex(key), scopes, allowedOrigins: o.allowedOrigins ?? [] });
  return { id, key, prefix: keyPrefix(key), kind: o.kind, scopes, allowedOrigins: o.allowedOrigins ?? [] };
}

export async function revokeKey(db: Db, o: { orgId: string; id: string }): Promise<boolean> {
  const r = await db.update(apiKeys).set({ revokedAt: new Date() }).where(and(eq(apiKeys.id, o.id), eq(apiKeys.orgId, o.orgId), isNull(apiKeys.revokedAt))).returning({ id: apiKeys.id });
  return r.length > 0;
}
