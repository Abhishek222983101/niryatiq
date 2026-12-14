/**
 * Webhooks (API §3, P10.2).
 *   POST <your url>  { id: "evt_<seq>", type, created_at, data }
 *   NiryatIQ-Signature: t=<unix>,v1=<hex HMAC-SHA256(WEBHOOK_SIGNING_SECRET, "<t>.<raw body>")>   (reject if |now - t| > 300 s)
 * Retries: the first attempt, then 10 s, 1 min, 10 min, 1 h, 6 h later; a 2xx is ok; the sixth failure marks the delivery `dead`.
 * URLs must be public https (no private or link-local addresses, checked again at send time against the resolved addresses); redirects are not followed.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { auditEvents, webhookDeliveries, webhookEndpoints } from "@/lib/db/schema";
import { NqError } from "@/lib/core/errors";
import { newId } from "@/lib/core/ids";
import { now } from "@/lib/core/clock";
import { agent, appendEvent } from "@/lib/core/events";
import { enqueue } from "@/lib/core/jobs";

export const BACKOFF_MS = [10_000, 60_000, 600_000, 3_600_000, 21_600_000] as const;
export const MAX_ATTEMPTS = BACKOFF_MS.length + 1;
export const TOLERANCE_S = 300;
export const MAX_ENDPOINTS = 10;
export const EVENT_NAME = /^[a-z][a-z_]*(\.[a-z][a-z_]*)+$/;
export const KNOWN_EVENTS = ["document.received", "document.read", "finding.created", "finding.resolved", "shipment.no_go", "shipment.go", "pack.generated", "handoff.ready", "action.created", "action.approved", "action.executed", "webhook.test"] as const;

type Env = Record<string, string | undefined>;
type Lookup = (host: string) => Promise<Array<{ address: string }>>;
export type WebhookDeps = { env?: Env; fetchFn?: typeof fetch; lookup?: Lookup; nowMs?: () => number };

// ---------------------------------------------------------------- signature
export const sign = (secret: string, t: number, raw: string): string => createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
export const signatureHeader = (secret: string, raw: string, t = Math.floor(Date.now() / 1000)): string => `t=${t},v1=${sign(secret, t, raw)}`;
export function verifySignature(secret: string, header: string | null, raw: string, nowSec = Math.floor(Date.now() / 1000)): { ok: true } | { ok: false; reason: string } {
  if (!header) return { ok: false, reason: "missing signature" };
  const parts = Object.fromEntries(header.split(",").map((p) => { const i = p.indexOf("="); return [p.slice(0, i).trim(), p.slice(i + 1).trim()]; }));
  const t = Number(parts.t);
  if (!Number.isInteger(t) || !parts.v1) return { ok: false, reason: "malformed signature" };
  if (Math.abs(nowSec - t) > TOLERANCE_S) return { ok: false, reason: "timestamp outside the 5 minute window" };
  const want = Buffer.from(sign(secret, t, raw), "hex"), got = Buffer.from(parts.v1, "hex");
  return got.length === want.length && timingSafeEqual(got, want) ? { ok: true } : { ok: false, reason: "signature does not match" };
}

// ---------------------------------------------------------------- SSRF guard
export function isPrivateAddress(addr: string): boolean {
  const a = addr.toLowerCase().replace(/^\[|\]$/g, "");
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(a);
  if (mapped) return isPrivateAddress(mapped[1]);
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(a); // the form `new URL()` rewrites mapped addresses into
  if (hex) { const hi = parseInt(hex[1], 16), lo = parseInt(hex[2], 16); return isPrivateAddress(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`); }
  if (isIP(a) === 4) {
    const [p, q] = a.split(".").map(Number);
    return p === 0 || p === 10 || p === 127 || (p === 100 && q >= 64 && q <= 127) || (p === 169 && q === 254) || (p === 172 && q >= 16 && q <= 31) || (p === 192 && q === 168) || (p === 192 && q === 0) || (p === 198 && (q === 18 || q === 19)) || p >= 224;
  }
  if (isIP(a) === 6) return a === "::" || a === "::1" || /^f[cd]/.test(a) || /^fe[89ab]/.test(a) || a.startsWith("ff") || a.startsWith("64:ff9b") || a.startsWith("2001:db8");
  return false;
}
const BAD_HOST = /(^|\.)(localhost|local|internal|localdomain|home|lan|corp|intranet)$/i;

/** Syntax and literal-address check (when a customer registers). `allow` is the one URL we send to ourselves: the demo sink. */
export function checkWebhookUrl(raw: string, allow: string | null = null): URL {
  let u: URL;
  try { u = new URL(raw); } catch { throw new NqError("E_VALIDATION", "That does not look like a web address."); }
  if (allow && raw === allow) return u;
  if (u.protocol !== "https:") throw new NqError("E_VALIDATION", "Webhook addresses must start with https://");
  if (u.username || u.password) throw new NqError("E_VALIDATION", "Leave the user name and password out of the address.");
  if (u.port && u.port !== "443") throw new NqError("E_VALIDATION", "Use the standard https port (443).");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (!host.includes(".") && isIP(host) === 0) throw new NqError("E_VALIDATION", "Use a full public host name.");
  if (BAD_HOST.test(host) || isPrivateAddress(host)) throw new NqError("E_VALIDATION", "That address is private. Webhooks only go to public addresses.");
  return u;
}
/** At send time: every address the name resolves to must be public (stops DNS pointing a public name at a private address). */
export async function assertResolvesPublic(u: URL, lookup: Lookup = (h) => dnsLookup(h, { all: true })): Promise<void> {
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) { if (isPrivateAddress(host)) throw new NqError("E_VALIDATION", "private address"); return; }
  let found: Array<{ address: string }>;
  try { found = await lookup(host); } catch { throw new NqError("E_INTERNAL", "could not resolve the host"); }
  if (!found.length || found.some((f) => isPrivateAddress(f.address))) throw new NqError("E_VALIDATION", "host resolves to a private address");
}

export const demoSinkUrl = (env: Env = process.env): string | null => (env.PUBLIC_BASE_URL ? `${env.PUBLIC_BASE_URL.replace(/\/+$/, "")}/api/v1/webhooks/demo-sink` : null);

// ---------------------------------------------------------------- the delivery itself
export type DeliveryOutcome = { delivery: "ok" | "failed" | "dead" | "skipped"; attempts: number; httpStatus: number | null; retryInMs: number | null; note?: string };

export async function eventBody(db: Db, seq: number): Promise<string | null> {
  const [e] = await db.select().from(auditEvents).where(eq(auditEvents.seq, seq)).limit(1);
  if (!e) return null;
  return JSON.stringify({ id: `evt_${e.seq}`, type: e.type, created_at: e.at.toISOString(), data: { ...e.data, ...(e.shipmentId ? { shipment_id: e.shipmentId } : {}) } });
}

export async function deliver(db: Db, deliveryId: string, deps: WebhookDeps = {}): Promise<DeliveryOutcome> {
  const env = deps.env ?? process.env;
  const [d] = await db.select().from(webhookDeliveries).where(eq(webhookDeliveries.id, deliveryId)).limit(1);
  if (!d || d.status === "ok" || d.status === "dead") return { delivery: "skipped", attempts: d?.attempts ?? 0, httpStatus: d?.lastStatus ?? null, retryInMs: null };
  const [ep] = await db.select().from(webhookEndpoints).where(eq(webhookEndpoints.id, d.endpointId)).limit(1);
  const raw = await eventBody(db, d.eventSeq);
  const secret = env.WEBHOOK_SIGNING_SECRET;
  const attempts = d.attempts + 1;
  const finish = async (status: number | null, ok: boolean, note?: string): Promise<DeliveryOutcome> => {
    const dead = !ok && attempts >= MAX_ATTEMPTS;
    const wait = ok || dead ? null : BACKOFF_MS[attempts - 1];
    await db.update(webhookDeliveries).set({ status: ok ? "ok" : dead ? "dead" : "failed", attempts, lastStatus: status, nextAttemptAt: wait == null ? null : new Date((deps.nowMs?.() ?? now().getTime()) + wait) }).where(eq(webhookDeliveries.id, deliveryId));
    return { delivery: ok ? "ok" : dead ? "dead" : "failed", attempts, httpStatus: status, retryInMs: wait, note };
  };
  if (!ep || !ep.active || raw === null) { // nothing to deliver to: stop here, do not retry
    await db.update(webhookDeliveries).set({ status: "dead", attempts, nextAttemptAt: null }).where(eq(webhookDeliveries.id, deliveryId));
    return { delivery: "dead", attempts, httpStatus: null, retryInMs: null, note: !ep ? "endpoint was removed" : !ep.active ? "endpoint is switched off" : "event is gone" };
  }
  if (!secret || secret.length < 16) return finish(null, false, "WEBHOOK_SIGNING_SECRET is not set");
  try {
    const u = checkWebhookUrl(ep.url, demoSinkUrl(env));
    if (ep.url !== demoSinkUrl(env)) await assertResolvesPublic(u, deps.lookup);
    const res = await (deps.fetchFn ?? fetch)(ep.url, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(10_000),
      headers: { "content-type": "application/json", "user-agent": "NiryatIQ-Webhooks/1", "NiryatIQ-Signature": signatureHeader(secret, raw, Math.floor((deps.nowMs?.() ?? Date.now()) / 1000)), "NiryatIQ-Delivery": deliveryId, "NiryatIQ-Event": (JSON.parse(raw) as { type: string }).type },
      body: raw,
    });
    return finish(res.status, res.status >= 200 && res.status < 300, res.status >= 300 && res.status < 400 ? "redirects are not followed" : undefined);
  } catch (e) {
    return finish(null, false, e instanceof NqError ? e.message : "could not reach the endpoint");
  }
}

/** A delivery job: do the attempt, and book the next one ourselves (a failed job would be retried by the runner on its own schedule, not ours). */
export async function runDeliveryJob(db: Db, deliveryId: string, deps: WebhookDeps = {}): Promise<DeliveryOutcome> {
  const out = await deliver(db, deliveryId, deps);
  if (out.delivery === "failed" && out.retryInMs != null) await enqueue(db, { kind: "webhook.deliver", payload: { deliveryId }, delayMs: out.retryInMs, dedupeKey: `webhook.deliver:${deliveryId}:${out.attempts}` });
  return out;
}

// ---------------------------------------------------------------- management
export type EndpointRow = typeof webhookEndpoints.$inferSelect;
export const toEndpointDto = (r: EndpointRow) => ({ id: r.id, url: r.url, events: r.events, active: r.active, createdAt: r.createdAt.toISOString() });

export async function createEndpoint(db: Db, o: { orgId: string; url: string; events: string[] }, env: Env = process.env): Promise<EndpointRow> {
  checkWebhookUrl(o.url, demoSinkUrl(env));
  const events = [...new Set(o.events)];
  for (const e of events) if (e !== "*" && !EVENT_NAME.test(e)) throw new NqError("E_VALIDATION", `"${e}" is not an event name. Use names like finding.created, or *.`);
  const mine = await db.select().from(webhookEndpoints).where(eq(webhookEndpoints.orgId, o.orgId));
  if (mine.length >= MAX_ENDPOINTS) throw new NqError("E_VALIDATION", `Up to ${MAX_ENDPOINTS} endpoints.`);
  const dup = mine.find((m) => m.url === o.url);
  if (dup) { const [r] = await db.update(webhookEndpoints).set({ events, active: true }).where(eq(webhookEndpoints.id, dup.id)).returning(); return r; }
  const [row] = await db.insert(webhookEndpoints).values({ id: newId("webhook"), orgId: o.orgId, url: o.url, events }).returning();
  return row;
}

/** Sends one `webhook.test` event to exactly one endpoint, signed like any other. */
export async function sendTest(db: Db, o: { orgId: string; endpointId: string }): Promise<{ deliveryId: string }> {
  const [ep] = await db.select().from(webhookEndpoints).where(and(eq(webhookEndpoints.id, o.endpointId), eq(webhookEndpoints.orgId, o.orgId))).limit(1);
  if (!ep) throw new NqError("E_NOT_FOUND", "No such endpoint.");
  const ev = await appendEvent(db, { orgId: o.orgId, type: "webhook.test", actor: agent("platform"), data: { message: "Test event from NiryatIQ", endpoint_id: ep.id } });
  const [have] = await db.select().from(webhookDeliveries).where(and(eq(webhookDeliveries.endpointId, ep.id), eq(webhookDeliveries.eventSeq, ev.seq))).limit(1);
  let deliveryId = have?.id;
  if (!deliveryId) {
    deliveryId = newId("delivery");
    await db.insert(webhookDeliveries).values({ id: deliveryId, endpointId: ep.id, eventSeq: ev.seq, status: "pending", nextAttemptAt: new Date() });
    await enqueue(db, { kind: "webhook.deliver", payload: { deliveryId }, dedupeKey: `webhook.deliver:${deliveryId}` });
  }
  return { deliveryId };
}

/** The visible log for `/embed`: also makes sure the demo sink is registered (once; the same URL never makes a second row). */
export async function recentDeliveries(db: Db, o: { orgId: string; limit?: number }, env: Env = process.env) {
  const sink = demoSinkUrl(env);
  if (sink) {
    const [have] = await db.select({ id: webhookEndpoints.id }).from(webhookEndpoints).where(and(eq(webhookEndpoints.orgId, o.orgId), eq(webhookEndpoints.url, sink))).limit(1);
    if (!have) await db.insert(webhookEndpoints).values({ id: newId("webhook"), orgId: o.orgId, url: sink, events: ["*"] });
  }
  const eps = await db.select({ id: webhookEndpoints.id }).from(webhookEndpoints).where(eq(webhookEndpoints.orgId, o.orgId));
  if (!eps.length) return [];
  const rows = await db.select({ d: webhookDeliveries, type: auditEvents.type, at: auditEvents.at }).from(webhookDeliveries).innerJoin(auditEvents, eq(auditEvents.seq, webhookDeliveries.eventSeq))
    .where(inArray(webhookDeliveries.endpointId, eps.map((e) => e.id))).orderBy(desc(webhookDeliveries.eventSeq)).limit(Math.min(o.limit ?? 20, 50));
  return rows.map((r) => ({ id: r.d.id, endpointId: r.d.endpointId, eventType: r.type, status: r.d.status as "pending" | "ok" | "failed" | "dead", attempts: r.d.attempts, lastStatus: r.d.lastStatus, at: r.at.toISOString() }));
}

export async function listEndpoints(db: Db, orgId: string) {
  return (await db.select().from(webhookEndpoints).where(eq(webhookEndpoints.orgId, orgId)).orderBy(desc(webhookEndpoints.createdAt))).map(toEndpointDto);
}
