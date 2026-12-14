/**
 * MCP server (API §5, P10.4): four READ-ONLY tools over the same data as the REST API. Approvals never go through an agent channel (D-F12), so there is no write tool.
 * Auth: a secret key (`sk_…`) with scope `shipments:read` as a bearer token. A browser key (`pk_…`), a session, a revoked or unknown key all get 401.
 */
import { z } from "zod";
import type { Db } from "@/lib/db/client";
import { getDb } from "@/lib/db/client";
import { NqError } from "@/lib/core/errors";
import { resolvePrincipal } from "./auth";
import { KEY_LIMIT, takeToken } from "./ratelimit";
import { computeReadiness, getShipmentByRef } from "@/lib/db/repo/shipments";
import { listFindings } from "@/lib/db/repo/findings";
import { searchRepository } from "@/lib/agents/archivist/search";
import { ask, askRateLimit } from "@/lib/agents/archivist/ask";

export const MCP_TOOLS = ["get_shipment_status", "list_findings", "search_repository", "ask_history"] as const;
export type AuthResult = { token: string; clientId: string; scopes: string[]; extra: { orgId: string; keyId: string } } | undefined;

/** Bearer token -> who is calling. Anything but a valid secret key with shipments:read is "not authenticated" (the wrapper answers 401). */
export async function verifyMcpToken(req: Request, bearer?: string, db: Db = getDb()): Promise<AuthResult> {
  if (!bearer || !/^sk_[A-Za-z0-9_-]{16,}$/.test(bearer)) return undefined;
  try {
    const p = await resolvePrincipal(req, db);
    if (p.kind !== "secret" || !p.keyId || !p.scopes.includes("shipments:read")) return undefined;
    takeToken(p.keyId, KEY_LIMIT);
    return { token: bearer, clientId: p.keyId, scopes: p.scopes, extra: { orgId: p.orgId, keyId: p.keyId } };
  } catch (e) { if (e instanceof NqError && e.code === "E_RATE_LIMIT") throw e; return undefined; }
}

const text = (v: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(v, null, 2) }] });
const failure = (e: unknown) => ({ isError: true, content: [{ type: "text" as const, text: e instanceof NqError ? e.message : "Something went wrong." }] });
const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;
const Ref = z.string().regex(/^SHP-\d{1,6}$/, "A shipment reference looks like SHP-118").describe("Shipment reference, e.g. SHP-118");

type Ctx = { http?: { authInfo?: { extra?: Record<string, unknown> } } } | undefined;
const orgOf = (ctx: Ctx): { orgId: string; keyId: string } => {
  const x = ctx?.http?.authInfo?.extra;
  if (!x || typeof x.orgId !== "string" || typeof x.keyId !== "string") throw new NqError("E_AUTH");
  return { orgId: x.orgId, keyId: x.keyId };
};
const guard = <A,>(run: (a: A, who: { orgId: string; keyId: string }) => Promise<unknown>) => async (args: A, ctx: Ctx) => { try { return text(await run(args, orgOf(ctx))); } catch (e) { return failure(e); } };

/** Registers the tools. `server` is the SDK's McpServer (typed by mcp-handler). */
export function registerTools(server: { registerTool: (name: string, config: Record<string, unknown>, cb: (args: never, ctx: never) => unknown) => unknown }, db: Db = getDb()): void {
  const reg = <A,>(name: string, config: Record<string, unknown>, cb: (args: A, ctx: Ctx) => Promise<unknown>) => server.registerTool(name, { ...config, annotations: RO }, cb as never);
  reg("get_shipment_status", { title: "Shipment status", description: "Is this shipment ready to go? Returns Go / No-Go, the blockers, the number of warnings, the money at risk (an estimate unless marked verified) and the next deadline.", inputSchema: z.object({ ref: Ref }) },
    guard(async ({ ref }: { ref: string }, who) => {
      const s = await getShipmentByRef(db, who.orgId, ref);
      const readiness = await computeReadiness(db, s);
      const top = (await listFindings(db, s.id, "open")).slice(0, 5).map((f) => ({ id: f.id, ruleId: f.ruleId, severity: f.severity, message: f.message }));
      return { ref: s.ref, title: s.title, status: s.status, readiness, topFindings: top };
    }));
  reg("list_findings", { title: "List findings", description: "The checks that found something on a shipment, with plain messages and what is at stake. status: open (default), resolved, accepted, dismissed or overridden.", inputSchema: z.object({ ref: Ref, status: z.enum(["open", "accepted", "overridden", "dismissed", "resolved"]).optional() }) },
    guard(async ({ ref, status }: { ref: string; status?: string }, who) => {
      const s = await getShipmentByRef(db, who.orgId, ref);
      return (await listFindings(db, s.id, status ?? "open")).map((f) => ({ id: f.id, ruleId: f.ruleId, severity: f.severity, status: f.status, message: f.message, impact: f.impact, factKeys: f.factKeys, suggestion: f.suggestion ? { factKey: f.suggestion.factKey, proposed: f.suggestion.proposed, reason: f.suggestion.authority.reason } : null }));
    }));
  reg("search_repository", { title: "Search the repository", description: "Search documents, findings and past shipments by words, with optional exact filters (buyer, country, HS prefix, dates, rule id).",
    inputSchema: z.object({ q: z.string().max(64).optional(), filters: z.object({ buyer: z.string().max(80).optional(), country: z.string().length(2).optional(), hs: z.string().max(8).optional(), from: z.string().optional(), to: z.string().optional(), rule: z.string().max(12).optional() }).optional(), limit: z.number().int().min(1).max(25).optional() }) },
    guard(async ({ q, filters, limit }: { q?: string; filters?: Record<string, string>; limit?: number }, who) => searchRepository(db, { orgId: who.orgId, q, filters, limit })));
  reg("ask_history", { title: "Ask about past shipments", description: "Ask a plain question about shipments already sent, e.g. 'How many shipments did we send to Japan last year?'. Answers come from the database, with the query shown.", inputSchema: z.object({ question: z.string().min(3).max(300) }) },
    guard(async ({ question }: { question: string }, who) => { askRateLimit(`mcp:${who.keyId}`); return ask(db, { orgId: who.orgId, question }); }));
}
