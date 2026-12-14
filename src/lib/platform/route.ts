/**
 * One wrapper for every /api/v1 handler: principal → scope → zod-parse params/query/body → handler → JSON.
 * Errors become `{ error: { code, message } }` with the SPEC §13 status; unknown errors never leak a stack.
 * Outside production the response is also validated against the endpoint's zod schema, so drift between a handler and the
 * contract fails the first request, not the demo (disable with NQ_VALIDATE_RESPONSES=0).
 */
import { createHash } from "node:crypto";
import { ZodError, type z } from "zod";
import { getDb, type Db } from "@/lib/db/client";
import { NqError, toNqError } from "@/lib/core/errors";
import type { Principal } from "@/lib/core/types";
import { endpoint, pathParams, type EndpointDef } from "./endpoints";
import { clientIdOf, isOwner, requireScope, resolvePrincipal } from "./auth";
import { KEY_LIMIT, SESSION_LIMIT, rateHeaders, takeToken, type RateInfo } from "./ratelimit";
import { claimIdempotency, idempotencyKeyOf, requestHash } from "./idempotency";
import { applyDemoClock } from "@/lib/core/org";

export type RouteContext<Q = Record<string, unknown>, B = unknown> = {
  req: Request; def: EndpointDef; db: Db; principal: Principal;
  params: Record<string, string>; query: Q; body: B;
  /** the request body exactly as received (JSON endpoints), for signature checks */
  raw: string | null;
};
export type RouteHandler<Q, B> = (ctx: RouteContext<Q, B>) => Promise<unknown>;
type NextCtx = { params: Promise<Record<string, string | string[]>> };

const MAX_JSON_BYTES = 1_000_000;
const validateResponses = (): boolean => process.env.NQ_VALIDATE_RESPONSES === "1" || (process.env.NODE_ENV !== "production" && process.env.NQ_VALIDATE_RESPONSES !== "0");

export function authorize(def: EndpointDef, p: Principal): void {
  switch (def.auth) {
    case "any": case "public": return;
    case "read": return requireScope(p, "shipments:read");
    case "owner": case "owner+passcode": if (!isOwner(p)) throw new NqError("E_FORBIDDEN"); return;
    default: return requireScope(p, def.auth);
  }
}

const issues = (e: ZodError) => e.issues.map((i) => ({ path: i.path.join("."), message: i.message }));

async function readText(req: Request): Promise<string> {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_JSON_BYTES) throw new NqError("E_VALIDATION", "Request body is too large.");
  const text = await req.text();
  if (text.length > MAX_JSON_BYTES) throw new NqError("E_VALIDATION", "Request body is too large.");
  return text;
}
/** Same upload, same key = same request, even when the client rebuilt its multipart body (a new boundary is not a new request). */
async function formDigest(req: Request, bytes: Buffer): Promise<string> {
  let form: FormData;
  try { form = await new Request(req.url, { method: req.method, headers: req.headers, body: new Uint8Array(bytes) }).formData(); }
  catch { throw new NqError("E_VALIDATION", "Could not read the upload."); }
  const parts: unknown[] = [];
  for (const [name, value] of form.entries()) {
    if (typeof value === "string") parts.push(["text", name, value]);
    else parts.push(["file", name, value.name, value.type, createHash("sha256").update(Buffer.from(await value.arrayBuffer())).digest("hex")]);
  }
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}
const isJsonType = (req: Request): boolean => { const ct = (req.headers.get("content-type") ?? "").toLowerCase(); return ct === "" || ct.startsWith("application/json"); };
/** The whole body as bytes. JSON is capped at 1 MB; uploads and raw email at 32 MB (the upload route checks the 10 MB file limit itself). */
async function readBytes(req: Request): Promise<Buffer> {
  const cap = isJsonType(req) ? MAX_JSON_BYTES : 32 * 1024 * 1024;
  if (Number(req.headers.get("content-length") ?? 0) > cap) throw new NqError("E_VALIDATION", "Request body is too large.");
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > cap) throw new NqError("E_VALIDATION", "Request body is too large.");
  return buf;
}
function parseJson(text: string): unknown {
  if (!text.trim()) return undefined;
  try { return JSON.parse(text); } catch { throw new NqError("E_VALIDATION", "Body is not valid JSON."); }
}

export function errorResponse(e: unknown, requestId?: string): Response {
  const err = e instanceof ZodError ? new NqError("E_VALIDATION", "Some fields are missing or wrong.", { issues: issues(e) }) : toNqError(e);
  if (err.code === "E_INTERNAL") console.error(`[api] ${requestId ?? ""} internal error:`, e instanceof Error ? e.stack : e);
  return Response.json(err.toBody(), { status: err.status, headers: { "Cache-Control": "no-store" } });
}

const CORS_ALLOW_HEADERS = "authorization, content-type, idempotency-key, x-request-id";
const CORS_EXPOSE = "RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset, Retry-After, X-Request-Id, Idempotent-Replay";
/** Browser callers with a publishable key: echo the origin when the key allows it (no list = any site), never with credentials. */
export function corsHeaders(req: Request, p: Principal | null): Record<string, string> {
  const origin = req.headers.get("origin");
  if (!origin || !p || p.kind !== "publishable") return {};
  return { "Access-Control-Allow-Origin": origin, Vary: "Origin", "Access-Control-Expose-Headers": CORS_EXPOSE };
}
export const preflightHeaders = (origin: string): Record<string, string> => ({
  "Access-Control-Allow-Origin": origin, Vary: "Origin", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": CORS_ALLOW_HEADERS, "Access-Control-Max-Age": "600",
});

function withHeaders(res: Response, h: Record<string, string>): Response {
  for (const [k, v] of Object.entries(h)) res.headers.set(k, v);
  return res;
}

type Save = ((s: { status: number; body: unknown }) => Promise<void>) | null;

export function route<Q = Record<string, unknown>, B = unknown>(id: string, handler: RouteHandler<Q, B>) {
  const def = endpoint(id);
  const names = pathParams(def.path);
  const hasBody = !!(def.body && typeof def.body === "object" && "parse" in def.body);
  return async function handle(req: Request, ctx?: NextCtx): Promise<Response> {
    const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
    let extra: Record<string, string> = { "X-Request-Id": requestId };
    let release: (() => Promise<void>) | null = null;
    try {
      const principal = await resolvePrincipal(req);
      extra = { ...extra, ...corsHeaders(req, principal) };
      const who = principal.keyId ?? `ip:${clientIdOf(req)}`;
      try {
        extra = { ...extra, ...rateHeaders(takeToken(who, principal.keyId ? KEY_LIMIT : SESSION_LIMIT)) };
      } catch (e) {
        const rate = (e as NqError).details?.rate as RateInfo | undefined;
        if (!rate) throw e;
        return withHeaders(errorResponse(new NqError("E_RATE_LIMIT"), requestId), { ...extra, ...rateHeaders(rate, { "Retry-After": String(rate.reset) }) });
      }
      authorize(def, principal);
      const db = getDb();
      await applyDemoClock(db, principal.orgId);
      const raw = ctx ? await ctx.params : {};
      const params: Record<string, string> = {};
      for (const n of names) {
        const v = raw[n];
        try { params[n] = decodeURIComponent(Array.isArray(v) ? v[0] : (v ?? "")); } catch { throw new NqError("E_VALIDATION", `Bad value for ${n}.`); }
        if (params[n].length > 200) throw new NqError("E_VALIDATION", `Bad value for ${n}.`);
      }
      const query = (def.query ? def.query.parse(Object.fromEntries(new URL(req.url).searchParams)) : {}) as Q;

      const run = async (text: string | null, save: Save, reqForHandler: Request = req): Promise<Response> => {
        const body = (hasBody ? (def.body as z.ZodType).parse(parseJson(text ?? "")) : undefined) as B;
        const out = await handler({ req: reqForHandler, def, db, principal, params, query, body, raw: text });
        if (out instanceof Response) { if (release) await release(); return withHeaders(out, extra); }
        if (def.response === "empty") { if (save) await save({ status: def.status ?? 204, body: null }); return withHeaders(new Response(null, { status: def.status ?? 204, headers: { "Cache-Control": "no-store" } }), extra); }
        const data = def.response !== "binary" && validateResponses() ? (def.response as z.ZodType).parse(out) : out;
        if (save) await save({ status: def.status ?? 200, body: data });
        return withHeaders(Response.json(data, { status: def.status ?? 200, headers: { "Cache-Control": "no-store" } }), extra);
      };

      const idemKey = req.method === "POST" ? idempotencyKeyOf(req) : null;
      if (!idemKey) return await run(hasBody ? await readText(req) : null, null);
      // With an Idempotency-Key the exact bytes are needed: they are hashed for the claim and given to the handler unchanged
      // (uploads and raw email are streams, so the handler gets a fresh request built from the same bytes).
      const bytes = await readBytes(req);
      const text = hasBody || isJsonType(req) ? new TextDecoder().decode(bytes) : null;
      const u = new URL(req.url);
      const multipart = (req.headers.get("content-type") ?? "").toLowerCase().startsWith("multipart/");
      const digest = multipart ? await formDigest(req, bytes) : createHash("sha256").update(bytes).digest("hex");
      const claim = await claimIdempotency(db, { callerId: principal.keyId ?? "session", key: idemKey, hash: requestHash(req.method, u.pathname + u.search, digest) });
      if ("replay" in claim) return withHeaders(Response.json(claim.replay.body, { status: claim.replay.status, headers: { "Cache-Control": "no-store" } }), { ...extra, "Idempotent-Replay": "true" });
      release = claim.release;
      const forHandler = new Request(req.url, { method: req.method, headers: req.headers, body: new Uint8Array(bytes) });
      return await run(text, claim.save, forHandler);
    } catch (e) {
      if (release) await release().catch(() => undefined);
      return withHeaders(errorResponse(e, requestId), extra);
    }
  };
}

/** A route whose phase has not been built yet. Reads the request so Next never prerenders it. */
export function notBuilt(id: string) {
  const def = endpoint(id);
  return async function handle(req: Request): Promise<Response> {
    void req.headers;
    return errorResponse(new NqError("E_NOT_BUILT", `${def.method} /api/v1${def.path} is not connected yet (owner ${def.owner}, ${def.phase}).`));
  };
}

/** Next requires a route file to export each HTTP method as a plain function; this keeps the typing honest. */
export type RouteExports = Partial<Record<"GET" | "POST" | "PATCH" | "DELETE", (req: Request, ctx: NextCtx) => Promise<Response>>>;
