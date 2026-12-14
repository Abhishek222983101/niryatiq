/**
 * OpenAPI 3.1 document generated from the endpoint registry (API §1). One source of truth: the zod schemas the handlers already validate with.
 * Request bodies use the INPUT side of a schema, responses the OUTPUT side. Shared `$defs` are hoisted into `components.schemas` under a per-operation prefix.
 */
import { z } from "zod";
import { ENDPOINTS, pathParams, type EndpointDef } from "./endpoints";
import { ERROR_CODES } from "@/lib/core/errors";

type Json = Record<string, unknown>;
const STATUS_TEXT: Record<number, string> = { 200: "OK", 201: "Created", 202: "Accepted", 204: "No content" };

function toSchema(schema: z.ZodType, io: "input" | "output", prefix: string, components: Json): Json {
  const js = z.toJSONSchema(schema, { target: "draft-2020-12", io, unrepresentable: "any" }) as Json;
  delete js.$schema;
  const defs = (js.$defs ?? {}) as Json;
  delete js.$defs;
  if (Object.keys(defs).length) {
    const rename = (name: string) => `${prefix}_${name}`;
    for (const [name, def] of Object.entries(defs)) components[rename(name)] = def;
    const fix = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(fix);
      if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Json).map(([k, x]) => [k, k === "$ref" && typeof x === "string" && x.startsWith("#/$defs/") ? `#/components/schemas/${rename(x.slice(8))}` : fix(x)]));
      return v;
    };
    for (const k of Object.keys(components)) if (k.startsWith(prefix + "_")) components[k] = fix(components[k]);
    return fix(js) as Json;
  }
  return js;
}

const camel = (id: string): string => id.replace(/[^A-Za-z0-9]+(.)?/g, (_, c: string | undefined) => (c ? c.toUpperCase() : ""));

function operation(e: EndpointDef, components: Json): Json {
  const prefix = camel(e.id);
  const parameters: Json[] = pathParams(e.path).map((name) => ({ name, in: "path", required: true, schema: { type: "string" } }));
  if (e.query) {
    const q = toSchema(e.query, "input", prefix + "Query", components);
    const required = new Set((q.required as string[] | undefined) ?? []);
    for (const [name, schema] of Object.entries((q.properties ?? {}) as Json)) parameters.push({ name, in: "query", required: required.has(name), schema });
  }
  const op: Json = { operationId: e.id, summary: e.summary, tags: [e.path.split("/")[1] ?? "api"], parameters, responses: {} as Json };
  if (e.method === "POST") (op.parameters as Json[]).push({ name: "Idempotency-Key", in: "header", required: false, description: "Same key and same body within 24 hours returns the first response.", schema: { type: "string", maxLength: 80, pattern: "^[A-Za-z0-9_.:-]+$" } });
  if (e.body === "multipart") op.requestBody = { required: true, content: { "multipart/form-data": { schema: { type: "object", properties: { file: { type: "string", format: "binary" } } } } } };
  else if (e.body === "rfc822") op.requestBody = { required: true, content: { "message/rfc822": { schema: { type: "string", format: "binary" } } } };
  else if (e.body) op.requestBody = { required: true, content: { "application/json": { schema: toSchema(e.body as z.ZodType, "input", prefix + "Body", components) } } };

  const status = e.status ?? (e.response === "empty" ? 204 : 200);
  const responses = op.responses as Json;
  if (e.response === "empty") responses[String(status)] = { description: STATUS_TEXT[status] };
  else if (e.response === "binary") responses[String(status)] = { description: "A file", content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } } };
  else responses[String(status)] = { description: STATUS_TEXT[status] ?? "OK", content: { "application/json": { schema: toSchema(e.response, "output", prefix + "Response", components) } } };
  for (const code of ["400", "429"]) responses[code] = { $ref: code === "400" ? "#/components/responses/ValidationError" : "#/components/responses/RateLimited" };
  if (e.auth !== "public") { responses["401"] = { $ref: "#/components/responses/Unauthorized" }; responses["403"] = { $ref: "#/components/responses/Forbidden" }; }
  responses["404"] = { $ref: "#/components/responses/NotFound" };

  if (e.auth === "public") op.security = [];
  else {
    op.security = [{ bearerAuth: [] }];
    op["x-required-access"] = e.auth === "any" ? "any caller" : e.auth === "read" ? "scope shipments:read" : e.auth === "owner" ? "owner" : e.auth === "owner+passcode" ? "owner with the demo passcode" : `scope ${e.auth}`;
  }
  op["x-owner-phase"] = e.phase;
  return op;
}

export function buildOpenApi(baseUrl?: string): Json {
  const components: Json = {};
  const paths: Json = {};
  for (const e of ENDPOINTS.filter((x) => !x.hidden)) {
    const item = (paths[e.path.replace(/\{(\w+)\}/g, "{$1}")] ??= {}) as Json;
    item[e.method.toLowerCase()] = operation(e, components);
  }
  const err = (description: string): Json => ({ description, content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } });
  return {
    openapi: "3.1.0",
    info: { title: "NiryatIQ API", version: "1.0.0", description: "Document understanding for exporters: read shipping documents, check them against each other and against the rules, and tell the exporter in plain words what to fix before the shipment moves. Errors are `{ error: { code, message } }`. Requests with an `Idempotency-Key` are safe to retry. 60 requests a minute per key." },
    servers: [{ url: `${(baseUrl ?? "").replace(/\/+$/, "")}/api/v1` }],
    security: [{ bearerAuth: [] }],
    tags: [...new Set(paths && Object.keys(paths).map((p) => p.split("/")[1]))].sort().map((name) => ({ name })),
    paths,
    components: {
      securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", description: "`sk_…` for servers (scopes per key), `pk_…` for the browser panel (read and accept or dismiss suggestions only)." } },
      schemas: { ...components, Error: { type: "object", required: ["error"], properties: { error: { type: "object", required: ["code", "message"], properties: { code: { type: "string", enum: ERROR_CODES }, message: { type: "string" }, details: { type: "object", additionalProperties: true } } } } } },
      responses: {
        ValidationError: err("Some fields are missing or wrong (E_VALIDATION)."), RateLimited: { ...err("Too many requests (E_RATE_LIMIT)."), headers: { "Retry-After": { schema: { type: "integer" } }, "RateLimit-Limit": { schema: { type: "integer" } }, "RateLimit-Remaining": { schema: { type: "integer" } }, "RateLimit-Reset": { schema: { type: "integer" } } } },
        Unauthorized: err("Missing or wrong key (E_AUTH)."), Forbidden: err("The key does not have the access this needs (E_FORBIDDEN)."), NotFound: err("No such thing in your organisation (E_NOT_FOUND)."),
      },
    },
  };
}

// ---------------------------------------------------------------- structural validator
const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
const refs = (v: unknown, out: string[] = []): string[] => { if (Array.isArray(v)) v.forEach((x) => refs(x, out)); else if (v && typeof v === "object") for (const [k, x] of Object.entries(v as Json)) { if (k === "$ref" && typeof x === "string") out.push(x); else refs(x, out); } return out; };
const hasKey = (v: unknown, key: string): boolean => Array.isArray(v) ? v.some((x) => hasKey(x, key)) : !!v && typeof v === "object" && (key in (v as Json) || Object.values(v as Json).some((x) => hasKey(x, key)));

/** There is no OpenAPI validator installed (LANE-NOTES: ask T1 for @seriousme/openapi-schema-validator). This checks the rules a client generator trips over. */
export function validateOpenApi(doc: Json): string[] {
  const bad: string[] = [];
  const at = (p: string, m: string) => bad.push(`${p}: ${m}`);
  if (typeof doc.openapi !== "string" || !/^3\.1\.\d+$/.test(doc.openapi)) at("openapi", "must be 3.1.x");
  const info = doc.info as Json | undefined;
  if (!info || typeof info.title !== "string" || typeof info.version !== "string") at("info", "needs title and version");
  const paths = (doc.paths ?? {}) as Json;
  if (!Object.keys(paths).length) at("paths", "is empty");
  const comps = (doc.components ?? {}) as Json;
  const schemes = (comps.securitySchemes ?? {}) as Json;
  const ids = new Set<string>();
  for (const [p, item] of Object.entries(paths)) {
    if (!p.startsWith("/")) at(`paths.${p}`, "must start with /");
    const tmpl = [...p.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    for (const [m, opRaw] of Object.entries(item as Json)) {
      const where = `${m.toUpperCase()} ${p}`, op = opRaw as Json;
      if (!METHODS.includes(m)) { at(where, "not an HTTP method"); continue; }
      if (typeof op.operationId !== "string") at(where, "operationId missing"); else if (ids.has(op.operationId)) at(where, `operationId ${op.operationId} is used twice`); else ids.add(op.operationId);
      const responses = (op.responses ?? {}) as Json;
      if (!Object.keys(responses).length) at(where, "no responses");
      for (const code of Object.keys(responses)) if (!/^([1-5]\d\d|default)$/.test(code)) at(where, `bad response code ${code}`);
      if (!Object.keys(responses).some((c) => c.startsWith("2"))) at(where, "no 2xx response");
      const params = ((op.parameters ?? []) as Json[]);
      const path = params.filter((x) => x.in === "path");
      for (const n of tmpl) if (!path.some((x) => x.name === n)) at(where, `path parameter {${n}} is not declared`);
      for (const x of path) { if (x.required !== true) at(where, `path parameter ${String(x.name)} must be required`); if (!tmpl.includes(String(x.name))) at(where, `path parameter ${String(x.name)} is not in the path`); }
      const seen = new Set<string>();
      for (const x of params) { const k = `${String(x.in)}:${String(x.name)}`; if (seen.has(k)) at(where, `parameter ${k} twice`); seen.add(k); if (!x.schema) at(where, `parameter ${String(x.name)} has no schema`); }
      if (op.requestBody && (m === "get" || m === "head")) at(where, "GET with a request body");
      for (const sec of ((op.security ?? []) as Json[])) for (const name of Object.keys(sec)) if (!schemes[name]) at(where, `unknown security scheme ${name}`);
    }
  }
  const all = JSON.stringify(doc);
  for (const r of new Set(refs(doc))) {
    const parts = r.replace(/^#\//, "").split("/");
    let cur: unknown = doc;
    for (const part of parts) cur = cur && typeof cur === "object" ? (cur as Json)[decodeURIComponent(part)] : undefined;
    if (cur === undefined) at("$ref", `${r} does not resolve`);
  }
  if (hasKey(doc, "$schema")) at("document", "contains $schema (not allowed inside OpenAPI schemas)");
  if (hasKey(doc, "$defs")) at("document", "contains an unhoisted $defs");
  if (all.length < 1000) at("document", "is suspiciously small");
  return bad;
}
