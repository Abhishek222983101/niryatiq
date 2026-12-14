/* eslint-disable @typescript-eslint/no-explicit-any -- the test walks an untyped OpenAPI document */
import { describe, expect, it } from "vitest";
import { buildOpenApi, validateOpenApi } from "@/lib/platform/openapi";
import { ENDPOINTS } from "@/lib/platform/endpoints";
import { GET } from "@/app/openapi.json/route";

const doc = buildOpenApi("https://niryatiqai.vercel.app") as Record<string, any>;

describe("OpenAPI 3.1 (P10.1)", () => {
  it("passes the structural validator with zero problems", () => { expect(validateOpenApi(doc)).toEqual([]); });
  it("lists every non-hidden endpoint exactly once, with its operationId", () => {
    const want = ENDPOINTS.filter((e) => !e.hidden).map((e) => `${e.method} ${e.path}`).sort();
    const got = Object.entries(doc.paths).flatMap(([p, item]) => Object.keys(item as object).map((m) => `${m.toUpperCase()} ${p}`)).sort();
    expect(got).toEqual(want);
    expect(doc.paths["/shipments/{ref}/findings"].get.operationId).toBe("findings.list");
    expect(doc.paths["/webhooks/demo-sink"]).toBeUndefined(); // hidden
  });
  it("the server URL, security and public endpoints are right", () => {
    expect(doc.openapi).toBe("3.1.0"); expect(doc.servers[0].url).toBe("https://niryatiqai.vercel.app/api/v1");
    expect(doc.components.securitySchemes.bearerAuth).toMatchObject({ type: "http", scheme: "bearer" });
    expect(doc.paths["/session"].get.security).toEqual([{ bearerAuth: [] }]);
    expect(doc.paths["/actions/{id}/approve"].post["x-required-access"]).toBe("scope actions:approve");
  });
  it("request and response shapes come from the same zod the handlers use", () => {
    const approve = doc.paths["/actions/{id}/approve"].post;
    const body = approve.requestBody.content["application/json"].schema;
    expect(body.properties.channel.enum).toEqual(["app", "api"]); expect(body.required).toContain("channel");
    expect(approve.parameters.find((p: any) => p.name === "id")).toMatchObject({ in: "path", required: true });
    expect(approve.parameters.some((p: any) => p.name === "Idempotency-Key" && p.in === "header")).toBe(true);
    const q = doc.paths["/search"].get.parameters.map((p: any) => p.name);
    expect(q).toEqual(expect.arrayContaining(["q", "buyer", "country", "hs", "from", "to", "rule", "limit"]));
    expect(doc.paths["/shipments/{ref}/deadlines"].get.responses["200"].content["application/json"].schema.properties.data).toBeDefined();
    expect(doc.paths["/webhooks"].post.responses["201"]).toBeDefined(); expect(doc.paths["/shipments/{ref}/presence"].post.responses["204"]).toBeDefined();
  });
  it("every error code is documented and every $ref resolves", () => {
    expect(doc.components.schemas.Error.properties.error.properties.code.enum).toEqual(expect.arrayContaining(["E_RATE_LIMIT", "E_IDEMPOTENCY_CONFLICT", "E_NOT_ALLOWED_RECIPIENT"]));
    expect(JSON.stringify(doc)).not.toContain("#/$defs");
  });
  it("GET /openapi.json serves it, public and cacheable", async () => {
    const r = await GET();
    expect(r.status).toBe(200); expect(r.headers.get("Access-Control-Allow-Origin")).toBe("*"); expect(validateOpenApi(await r.json())).toEqual([]);
  });
  it("the validator really catches mistakes (it is not a rubber stamp)", () => {
    const clone = () => JSON.parse(JSON.stringify(doc));
    const cases: Array<[string, (d: any) => void, RegExp]> = [
      ["wrong version", (d) => { d.openapi = "3.0.3"; }, /3\.1/],
      ["duplicate operationId", (d) => { d.paths["/radar"].get.operationId = d.paths["/org"].get.operationId; }, /used twice/],
      ["undeclared path param", (d) => { d.paths["/shipments/{ref}/deadlines"].get.parameters = []; }, /not declared/],
      ["dangling $ref", (d) => { d.paths["/radar"].get.responses["404"] = { $ref: "#/components/responses/Nope" }; }, /does not resolve/],
      ["no 2xx", (d) => { d.paths["/radar"].get.responses = { "404": { description: "x" } }; }, /no 2xx/],
      ["unknown security scheme", (d) => { d.paths["/radar"].get.security = [{ nope: [] }]; }, /unknown security scheme/],
      ["bad status code", (d) => { d.paths["/radar"].get.responses["20"] = { description: "x" }; }, /bad response code/],
      ["stray $schema", (d) => { d.components.schemas.Error.$schema = "x"; }, /\$schema/],
      ["body on GET", (d) => { d.paths["/radar"].get.requestBody = { content: {} }; }, /GET with a request body/],
    ];
    for (const [name, mutate, re] of cases) { const d = clone(); mutate(d); expect(validateOpenApi(d).join("\n"), name).toMatch(re); }
  });
});
