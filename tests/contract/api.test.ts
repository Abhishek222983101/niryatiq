import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import { __useTestDb } from "@/lib/db/client";
import { resetOrgCache } from "@/lib/platform/auth";
import { resetClockMemo } from "@/lib/core/org";
import { ENDPOINTS, type EndpointDef } from "@/lib/platform/endpoints";
import type { z } from "zod";
import { invoke, pendingEndpoints, seedContractData, type Example } from "./helpers";
import { EXAMPLES_T1 } from "./examples.t1";
import { EXAMPLES_T3 } from "./examples.t3";

const EXAMPLES: Record<string, Example> = { ...EXAMPLES_T1, ...EXAMPLES_T3 };
const pending = new Set(pendingEndpoints().map((d) => d.id));
let t: TestDb;

beforeAll(async () => {
  t = await createTestDb();
  __useTestDb(t.db); resetOrgCache(); resetClockMemo();
  await seedContractData(t.db);
}, 60_000);
afterAll(async () => { __useTestDb(null); await t.close(); });

const built = ENDPOINTS.filter((d) => !pending.has(d.id));
const stubs = ENDPOINTS.filter((d) => pending.has(d.id));

describe.each(built.map((d) => [d.id, d] as const))("built endpoint %s", (id, def: EndpointDef) => {
  const ex = EXAMPLES[id];
  it("has a contract example", () => { expect(ex, `add an example for ${id} in tests/contract/examples.t1.ts or examples.t3.ts`).toBeDefined(); });
  it(`returns ${EXAMPLES[id]?.expectStatus ?? def.status ?? 200} and a body that matches its zod schema (or the error shape)`, async () => {
    const res = await invoke(id, ex);
    const text = await res.text();
    expect(res.status, text.slice(0, 300)).toBe(ex?.expectStatus ?? def.status ?? 200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    if (ex?.expectStatus && ex.expectStatus >= 400) { // a documented error path (e.g. 409 E_BLOCKERS_OPEN): the standard error body
      const body = JSON.parse(text) as { error: { code: string; message: string } };
      expect(body.error.code).toMatch(/^E_[A-Z_]+$/); expect(body.error.message.length).toBeGreaterThan(3);
      return;
    }
    if (def.response !== "binary" && def.response !== "empty") { expect(() => (def.response as z.ZodType).parse(JSON.parse(text))).not.toThrow(); }
    if (def.response === "empty") expect(text).toBe("");
  });
  if (def.auth !== "public" && def.auth !== "any") {
    it("refuses a cross-origin caller without a key (E_AUTH)", async () => {
      const res = await invoke(id, { ...ex, headers: { ...ex?.headers, origin: "https://evil.example", "sec-fetch-site": "cross-site" } });
      expect(res.status).toBe(401);
      expect((await res.json()).error.code).toBe("E_AUTH");
    });
  }
  if (def.auth === "owner" || def.auth === "owner+passcode") {
    it("refuses a plain clerk (E_FORBIDDEN)", async () => {
      const { "X-Demo-Passcode": _p, ...noPass } = ex?.headers ?? {}; void _p;
      const res = await invoke(id, { ...ex, headers: noPass });
      expect(res.status).toBe(403);
    });
  }
});

describe.each(stubs.map((d) => [d.id, d] as const))("pending endpoint %s", (id, def: EndpointDef) => {
  it(`answers 501 E_NOT_BUILT (owner ${def.owner}, ${def.phase})`, async () => {
    const res = await invoke(id, EXAMPLES[id]);
    expect(res.status).toBe(501);
    const body = await res.json();
    expect(body.error.code).toBe("E_NOT_BUILT");
    expect(body.error.message).toContain(def.owner);
  });
});

describe("pending summary", () => {
  it("prints what is still unbuilt, per owner (informational)", () => {
    const by = (o: string) => stubs.filter((d) => d.owner === o).map((d) => `${d.id}[${d.phase}]`);
    console.info(`contract: ${built.length} built, ${stubs.length} pending\n  t1 pending (${by("t1").length}): ${by("t1").join(" ")}\n  t3 pending (${by("t3").length}): ${by("t3").join(" ")}`);
    expect(built.length + stubs.length).toBe(ENDPOINTS.length);
  });
});
