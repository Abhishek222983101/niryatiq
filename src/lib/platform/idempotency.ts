/**
 * Idempotency (API §1). A POST with `Idempotency-Key` runs once per (caller, key):
 *   same key + same request  -> the stored response again (header `Idempotent-Replay: true`), for 24 hours
 *   same key + other request -> 409 E_IDEMPOTENCY_CONFLICT
 *   same key still running   -> 409 E_IDEMPOTENCY_CONFLICT ("in progress")
 * The row is reserved BEFORE the handler runs so two parallel requests cannot both execute. Only 2xx responses are kept; a failure releases the key so the
 * caller can fix the request and retry with the same key.
 */
import { and, eq, lt, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { idempotencyKeys } from "@/lib/db/schema";
import { NqError } from "@/lib/core/errors";
import { sha256Hex } from "@/lib/core/hash";

export const IDEMPOTENCY_TTL_MS = 24 * 3600_000;
export const KEY_OK = /^[A-Za-z0-9_.:-]{1,80}$/;
type Stored = { status: number; body: unknown };

export function idempotencyKeyOf(req: Request): string | null {
  const k = req.headers.get("idempotency-key");
  if (k == null) return null;
  if (!KEY_OK.test(k)) throw new NqError("E_VALIDATION", "Idempotency-Key must be 1 to 80 letters, digits or _ . : -");
  return k;
}
export const requestHash = (method: string, path: string, rawBody: string): string => sha256Hex(`${method} ${path}\n${rawBody}`);

export type Claim = { replay: Stored } | { release: () => Promise<void>; save: (s: Stored) => Promise<void> };

export async function claimIdempotency(db: Db, o: { callerId: string; key: string; hash: string; at?: Date }): Promise<Claim> {
  const at = o.at ?? new Date();
  await db.delete(idempotencyKeys).where(lt(idempotencyKeys.createdAt, new Date(at.getTime() - IDEMPOTENCY_TTL_MS)));
  const mine = and(eq(idempotencyKeys.apiKeyId, o.callerId), eq(idempotencyKeys.key, o.key));
  const ins = await db.insert(idempotencyKeys).values({ apiKeyId: o.callerId, key: o.key, requestHash: o.hash, response: { status: 0, body: null }, createdAt: at }).onConflictDoNothing().returning({ k: idempotencyKeys.key });
  if (ins.length) return {
    save: async (s) => { await db.update(idempotencyKeys).set({ response: s }).where(mine); },
    release: async () => { await db.delete(idempotencyKeys).where(and(mine, sql`(response ->> 'status')::int = 0`)); },
  };
  const [row] = await db.select().from(idempotencyKeys).where(mine).limit(1);
  if (!row) return claimIdempotency(db, o); // expired between the insert and the read
  if (row.requestHash !== o.hash) throw new NqError("E_IDEMPOTENCY_CONFLICT");
  if (row.response.status === 0) throw new NqError("E_IDEMPOTENCY_CONFLICT", "The first request with this key is still running.");
  return { replay: row.response };
}
