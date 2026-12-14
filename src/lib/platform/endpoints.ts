/**
 * THE endpoint registry: every public route of API.md §2 + §2.1 in one table. T1 owns it.
 * It drives (1) the typed SDK, (2) the route stubs (`tools/scaffold-routes.ts`), (3) tests/contract, (4) OpenAPI (T3, P10.1).
 * `owner` + `phase` say who builds the handler. A route stays `501 E_NOT_BUILT` and listed in tests/contract/pending.json until then.
 */
import { z } from "zod";
import { Finding } from "@/lib/core/types";
import {
  ActionDto, AskQuery as _AskQuery, AskResult, ApproveBody, ApproveResult, CallCaptions, DeadlineDto, DemoLoadBody, DemoResetBody, DemoSendBody, DocSummary, DocTextDto,
  DocumentDto, EventsResult, ExchangeResult, FactDto, FactVersionDto, FilingBody, FindingDecisionBody, FindingDecisionResult, HsSuggestBody, HsSuggestResult,
  JobTicket, List, MasterRows, Matrix, MessageDto, NewShipmentBody, ObservationDto, One, OrgDto, OrgSettingsPatch, PackResult, Page, PasscodeBody, RejectBody,
  RestoreBody, RestoreResult, SearchHit, SessionDto, Shipment, ShipmentWithReadiness, SimulateBody, SystemPulse, SystemStatus, TypeBody, WebhookCreateBody,
  WebhookDeliveryDto, WebhookEndpointDto,
} from "./schemas";
import { OrgSettings } from "@/lib/core/types";

void _AskQuery;
export type Owner = "t1" | "t3";
export type Auth = "any" | "read" | "documents:write" | "findings:write" | "pack:write" | "actions:approve" | "webhooks:write" | "owner" | "owner+passcode" | "public";
export type BodyKind = z.ZodType | "multipart" | "rfc822" | undefined;

export type EndpointDef = {
  id: string;
  method: "GET" | "POST" | "PATCH";
  /** relative to /api/v1, with `{param}` segments */
  path: string;
  auth: Auth;
  owner: Owner;
  phase: string;
  summary: string;
  query?: z.ZodType;
  body?: BodyKind;
  /** zod for JSON responses, or 'binary' (file/PNG) */
  response: z.ZodType | "binary" | "empty";
  status?: 200 | 201 | 202 | 204;
  /** an endpoint in API.md that is not in the OpenAPI list */
  hidden?: boolean;
};

const qBool = z.enum(["0", "1"]).optional();
const qPage = { limit: z.coerce.number().int().min(1).max(100).optional(), cursor: z.string().optional() };

const ep = <const T extends EndpointDef>(d: T): T => d;

export const EP = {
  // ---------- shipments + truth record ----------
  "shipments.list": ep({ id: "shipments.list", method: "GET", path: "/shipments", auth: "read", owner: "t1", phase: "P1.5", summary: "Register", query: z.object({ status: z.string().optional(), q: z.string().max(64).optional(), stage: z.string().optional(), history: qBool, ...qPage }), response: Page(Shipment) }),
  "shipments.create": ep({ id: "shipments.create", method: "POST", path: "/shipments", auth: "documents:write", owner: "t1", phase: "P3.4", summary: "New shipment", body: NewShipmentBody, response: One(Shipment), status: 201 }),
  "shipments.get": ep({ id: "shipments.get", method: "GET", path: "/shipments/{ref}", auth: "read", owner: "t1", phase: "P1.5", summary: "One shipment + readiness", response: ShipmentWithReadiness }),
  "facts.list": ep({ id: "facts.list", method: "GET", path: "/shipments/{ref}/facts", auth: "read", owner: "t1", phase: "P1.5", summary: "Truth record", response: List(FactDto) }),
  "facts.versions": ep({ id: "facts.versions", method: "GET", path: "/shipments/{ref}/facts/{key}/versions", auth: "read", owner: "t1", phase: "P4.5", summary: "Fact history", response: List(FactVersionDto) }),
  "facts.restore": ep({ id: "facts.restore", method: "POST", path: "/shipments/{ref}/facts/{key}/restore", auth: "findings:write", owner: "t1", phase: "P4.5", summary: "Restore an earlier version", body: RestoreBody, response: One(RestoreResult) }),
  "matrix.get": ep({ id: "matrix.get", method: "GET", path: "/shipments/{ref}/matrix", auth: "read", owner: "t1", phase: "P1.5", summary: "Truth matrix", response: Matrix }),
  "findings.list": ep({ id: "findings.list", method: "GET", path: "/shipments/{ref}/findings", auth: "read", owner: "t1", phase: "P1.5", summary: "Findings + suggestions", query: z.object({ status: z.string().optional() }), response: List(Finding) }),
  "findings.decide": ep({ id: "findings.decide", method: "POST", path: "/findings/{id}/decision", auth: "findings:write", owner: "t1", phase: "P4.5", summary: "Accept / override / dismiss", body: FindingDecisionBody, response: One(FindingDecisionResult) }),
  "events.list": ep({ id: "events.list", method: "GET", path: "/shipments/{ref}/events", auth: "read", owner: "t1", phase: "P1.5", summary: "Timeline / live updates", query: z.object({ after: z.coerce.number().int().min(0).optional(), limit: z.coerce.number().int().min(1).max(500).optional() }), response: EventsResult }),
  "presence.beat": ep({ id: "presence.beat", method: "POST", path: "/shipments/{ref}/presence", auth: "read", owner: "t1", phase: "P1.5", summary: "Heartbeat from an open workspace", response: "empty", status: 204 }),

  // ---------- documents ----------
  "documents.list": ep({ id: "documents.list", method: "GET", path: "/documents", auth: "read", owner: "t1", phase: "P3.4", summary: "Inbox list", query: z.object({ unfiled: qBool, shipment: z.string().optional(), status: z.string().optional(), ...qPage }), response: Page(DocSummary) }),
  "documents.upload": ep({ id: "documents.upload", method: "POST", path: "/documents", auth: "documents:write", owner: "t1", phase: "P3.4", summary: "Upload", body: "multipart", response: List(DocumentDto), status: 201 }),
  "documents.email": ep({ id: "documents.email", method: "POST", path: "/documents/email", auth: "documents:write", owner: "t1", phase: "P3.4", summary: "Ingest a raw email", body: "rfc822", response: List(DocumentDto), status: 201 }),
  "documents.get": ep({ id: "documents.get", method: "GET", path: "/documents/{id}", auth: "read", owner: "t1", phase: "P3.4", summary: "Meta, status, observations", response: One(z.object({ document: DocumentDto, observations: z.array(ObservationDto) })) }),
  "documents.file": ep({ id: "documents.file", method: "GET", path: "/documents/{id}/file", auth: "read", owner: "t1", phase: "P3.4", summary: "Original bytes", response: "binary" }),
  "documents.page": ep({ id: "documents.page", method: "GET", path: "/documents/{id}/pages/{n}", auth: "read", owner: "t1", phase: "P3.1", summary: "Page image (n = `1.png`)", response: "binary" }),
  "documents.text": ep({ id: "documents.text", method: "GET", path: "/documents/{id}/text", auth: "read", owner: "t1", phase: "P3.1", summary: "Evidence viewer source", response: One(DocTextDto) }),
  "documents.setType": ep({ id: "documents.setType", method: "POST", path: "/documents/{id}/type", auth: "documents:write", owner: "t1", phase: "P3.4", summary: "Confirm the document type", body: TypeBody, response: One(DocumentDto) }),
  "documents.file_to": ep({ id: "documents.file_to", method: "POST", path: "/documents/{id}/filing", auth: "documents:write", owner: "t1", phase: "P3.4", summary: "File to a shipment", body: FilingBody, response: One(DocumentDto) }),
  "messages.list": ep({ id: "messages.list", method: "GET", path: "/messages", auth: "read", owner: "t1", phase: "P3.4", summary: "Inbox panes", query: z.object({ mailbox: z.enum(["exporter", "cha", "buyer"]).optional(), shipment: z.string().optional(), ...qPage }), response: Page(MessageDto) }),

  // ---------- clerk (T3) ----------
  "pack.generate": ep({ id: "pack.generate", method: "POST", path: "/shipments/{ref}/pack", auth: "pack:write", owner: "t3", phase: "P6.1", summary: "Generate the pack", response: One(JobTicket), status: 202 }),
  "pack.get": ep({ id: "pack.get", method: "GET", path: "/shipments/{ref}/pack", auth: "read", owner: "t3", phase: "P6.1", summary: "Generated documents", response: One(PackResult) }),
  "exchange.build": ep({ id: "exchange.build", method: "POST", path: "/shipments/{ref}/exchange", auth: "pack:write", owner: "t3", phase: "P6.3", summary: "Build the Exchange package", response: One(JobTicket), status: 202 }),
  "exchange.get": ep({ id: "exchange.get", method: "GET", path: "/shipments/{ref}/exchange", auth: "read", owner: "t3", phase: "P6.3", summary: "Latest package", response: One(ExchangeResult) }),

  // ---------- dispatcher (T3) ----------
  "actions.list": ep({ id: "actions.list", method: "GET", path: "/actions", auth: "read", owner: "t3", phase: "P8.2", summary: "Pending approvals", query: z.object({ status: z.string().optional(), shipment: z.string().optional() }), response: List(ActionDto) }),
  "actions.approve": ep({ id: "actions.approve", method: "POST", path: "/actions/{id}/approve", auth: "actions:approve", owner: "t3", phase: "P8.2", summary: "Approve one action", body: ApproveBody, response: One(ApproveResult) }),
  "actions.reject": ep({ id: "actions.reject", method: "POST", path: "/actions/{id}/reject", auth: "actions:approve", owner: "t3", phase: "P8.2", summary: "Reject", body: RejectBody, response: One(z.object({ action: ActionDto })) }),
  "actions.call": ep({ id: "actions.call", method: "GET", path: "/actions/{id}/call", auth: "read", owner: "t3", phase: "P8.5", summary: "Phone mirror captions", query: z.object({ after: z.coerce.number().int().min(0).optional() }), response: One(CallCaptions) }),
  "calls.simulate": ep({ id: "calls.simulate", method: "POST", path: "/calls/{actionId}/simulate", auth: "owner+passcode", owner: "t3", phase: "P8.5", summary: "Stand-in answer for a dry-run call", body: SimulateBody, response: One(z.object({ action: ActionDto })) }),
  "calls.ring": ep({ id: "calls.ring", method: "POST", path: "/calls/{actionId}/ring", auth: "owner+passcode", owner: "t1", phase: "P12", summary: "Call the owner about this action now (same guards as the ladder)", response: One(z.object({ result: z.string() })) }),
  "deadlines.get": ep({ id: "deadlines.get", method: "GET", path: "/shipments/{ref}/deadlines", auth: "read", owner: "t3", phase: "P8.1", summary: "Deadlines of one shipment", response: List(DeadlineDto) }),
  "radar.get": ep({ id: "radar.get", method: "GET", path: "/radar", auth: "read", owner: "t3", phase: "P8.1", summary: "Deadline radar, all shipments", response: List(DeadlineDto) }),

  // ---------- archivist + customs (T3) ----------
  "search.get": ep({ id: "search.get", method: "GET", path: "/search", auth: "read", owner: "t3", phase: "P9.1", summary: "Repository search", query: z.object({ q: z.string().max(64).optional(), buyer: z.string().max(80).optional(), country: z.string().length(2).optional(), hs: z.string().max(8).optional(), from: z.string().optional(), to: z.string().optional(), rule: z.string().max(12).optional(), limit: z.coerce.number().int().min(1).max(50).optional() }), response: List(SearchHit) }),
  "ask.post": ep({ id: "ask.post", method: "POST", path: "/ask", auth: "read", owner: "t3", phase: "P9.2", summary: "History question", body: z.object({ question: z.string().min(3).max(300) }), response: One(AskResult) }),
  "hs.suggest": ep({ id: "hs.suggest", method: "POST", path: "/hs/suggest", auth: "read", owner: "t3", phase: "P5.6", summary: "HS suggestion", body: HsSuggestBody, response: One(HsSuggestResult) }),

  // ---------- platform (T3) ----------
  "webhooks.list": ep({ id: "webhooks.list", method: "GET", path: "/webhooks", auth: "owner", owner: "t3", phase: "P10.2", summary: "Webhook endpoints", response: List(WebhookEndpointDto) }),
  "webhooks.create": ep({ id: "webhooks.create", method: "POST", path: "/webhooks", auth: "owner", owner: "t3", phase: "P10.2", summary: "Register an endpoint", body: WebhookCreateBody, response: One(WebhookEndpointDto), status: 201 }),
  "webhooks.test": ep({ id: "webhooks.test", method: "POST", path: "/webhooks/{id}/test", auth: "owner", owner: "t3", phase: "P10.2", summary: "Send a test event", response: One(z.object({ deliveryId: z.string() })), status: 202 }),
  "webhooks.deliveries": ep({ id: "webhooks.deliveries", method: "GET", path: "/webhooks/deliveries", auth: "read", owner: "t3", phase: "P10.2", summary: "Recent deliveries (demo log)", query: z.object({ limit: z.coerce.number().int().min(1).max(50).optional() }), response: List(WebhookDeliveryDto) }),
  "webhooks.demoSink": ep({ id: "webhooks.demoSink", method: "POST", path: "/webhooks/demo-sink", auth: "public", owner: "t3", phase: "P10.2", summary: "Demo receiver that verifies the signature", body: z.unknown(), response: One(z.object({ verified: z.boolean() })), hidden: true }),

  // ---------- demo, masters, org, session (T1) ----------
  "demo.send": ep({ id: "demo.send", method: "POST", path: "/demo/send", auth: "owner+passcode", owner: "t1", phase: "P3.4", summary: "Send a fixture email to the inbox", body: DemoSendBody, response: One(z.object({ messageId: z.string() })) }),
  "demo.load": ep({ id: "demo.load", method: "POST", path: "/demo/load", auth: "documents:write", owner: "t1", phase: "P3.4", summary: "Use the demo documents", body: DemoLoadBody, response: List(DocumentDto), status: 201 }),
  "demo.reset": ep({ id: "demo.reset", method: "POST", path: "/demo/reset", auth: "owner+passcode", owner: "t1", phase: "P12.4", summary: "Restore seed state (state: canned = hero read and checked; empty = no documents)", body: DemoResetBody, response: One(z.object({ ok: z.literal(true) })) }),
  "masters.get": ep({ id: "masters.get", method: "GET", path: "/masters/{kind}", auth: "read", owner: "t1", phase: "P1.5", summary: "Masters (read-only)", response: One(MasterRows) }),
  "org.settings.get": ep({ id: "org.settings.get", method: "GET", path: "/org/settings", auth: "read", owner: "t1", phase: "P1.5", summary: "Settings", response: One(OrgSettings) }),
  "org.settings.patch": ep({ id: "org.settings.patch", method: "PATCH", path: "/org/settings", auth: "owner+passcode", owner: "t1", phase: "P1.5", summary: "Change settings", body: OrgSettingsPatch, response: One(OrgSettings) }),
  "org.get": ep({ id: "org.get", method: "GET", path: "/org", auth: "read", owner: "t1", phase: "P1.5", summary: "Organisation", response: One(OrgDto) }),
  "system.get": ep({ id: "system.get", method: "GET", path: "/system", auth: "owner", owner: "t1", phase: "I1", summary: "System status", response: One(SystemStatus) }),
  "system.pulse": ep({ id: "system.pulse", method: "GET", path: "/system/pulse", auth: "read", owner: "t1", phase: "P12", summary: "Live architecture: recent agent runs and events", query: z.object({ after: z.coerce.number().int().min(0).optional() }), response: One(SystemPulse) }),
  "session.get": ep({ id: "session.get", method: "GET", path: "/session", auth: "any", owner: "t1", phase: "P1.4", summary: "Who am I", response: One(SessionDto) }),
  "session.passcode": ep({ id: "session.passcode", method: "POST", path: "/session/passcode", auth: "any", owner: "t1", phase: "P1.4", summary: "Unlock owner actions", body: PasscodeBody, response: "empty", status: 204 }),
} as const satisfies Record<string, EndpointDef>;

export const ENDPOINTS: EndpointDef[] = Object.values(EP);

export type EpId = keyof typeof EP;
type Def<K extends EpId> = (typeof EP)[K];
/** Parsed JSON response of an endpoint */
export type Res<K extends EpId> = Def<K>["response"] extends z.ZodType ? z.output<Def<K>["response"]> : undefined;
/** Query string object accepted by an endpoint (input side: strings are fine) */
export type Qry<K extends EpId> = Def<K> extends { query: infer Q extends z.ZodType } ? z.input<Q> : never;
/** JSON body accepted by an endpoint */
export type Bdy<K extends EpId> = Def<K> extends { body: infer B extends z.ZodType } ? z.input<B> : never;

export const ENDPOINT_BY_ID = new Map(ENDPOINTS.map((e) => [e.id, e]));
export const endpoint = (id: string): EndpointDef => { const e = ENDPOINT_BY_ID.get(id); if (!e) throw new Error(`unknown endpoint ${id}`); return e; };

/** `/shipments/{ref}/facts/{key}` → ['ref','key'] */
export const pathParams = (path: string): string[] => [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

/** Fill `{param}` segments (values are URL-encoded). */
export function buildPath(path: string, params: Record<string, string | number> = {}): string {
  return path.replace(/\{(\w+)\}/g, (_, k: string) => {
    if (params[k] === undefined) throw new Error(`missing path param ${k} for ${path}`);
    return encodeURIComponent(String(params[k]));
  });
}

/** Next.js route file for an endpoint: `/shipments/{ref}/facts/{key}/restore` → `src/app/api/v1/shipments/[ref]/facts/[key]/restore/route.ts` */
export const routeFileFor = (path: string): string => `src/app/api/v1${path.replace(/\{(\w+)\}/g, "[$1]")}/route.ts`;

/** Which exported HTTP methods a route file needs (several endpoints can share one path). */
export function endpointsByRouteFile(): Map<string, EndpointDef[]> {
  const m = new Map<string, EndpointDef[]>();
  for (const e of ENDPOINTS) { const f = routeFileFor(e.path); m.set(f, [...(m.get(f) ?? []), e]); }
  return m;
}
