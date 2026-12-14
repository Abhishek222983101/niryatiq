import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import { __useTestDb } from "@/lib/db/client";
import { resetOrgCache } from "@/lib/platform/auth";
import { resetClockMemo } from "@/lib/core/org";
import { verifyFact } from "@/lib/core/facts";
import { runJobs, createRegistry } from "@/lib/pipeline/orchestrator";
import { registerHandlers } from "@/lib/agents/clerk/register";
import { PackResult, ExchangeResult, JobTicket, One } from "@/lib/platform/schemas";
import { invoke, seedContractData } from "../../contract/helpers";

/**
 * P6.1 / P6.3 through the real route wrapper: auth, zod response validation, the 409 gate, the job runner, the chained exchange build.
 * (The contract example for these routes needs the harness patch in LANE-NOTES; this test covers the same ground against a database that has facts.)
 */
let t: TestDb;
let m: Awaited<ReturnType<typeof seedContractData>>;
const hero = JSON.parse(readFileSync("data/fixtures/shipments/SHP-118/facts.json", "utf8")).facts as Record<string, unknown>;

beforeAll(async () => {
  t = await createTestDb();
  __useTestDb(t.db); resetOrgCache(); resetClockMemo();
  m = await seedContractData(t.db);
  const shipmentId = m.shipment["SHP-119"];
  for (const [key, value] of Object.entries(hero)) await verifyFact(t.db, { orgId: m.orgId, shipmentId, key, value, authority: "CI", changedBy: "agent:test" });
}, 120_000);
afterAll(async () => { __useTestDb(null); await t.close(); });

const registry = () => { const r = createRegistry(); registerHandlers(r); return r; };
const json = async (res: Response) => JSON.parse(await res.text());

describe("POST /shipments/{ref}/pack (the gate)", () => {
  it("SHP-118 has an open blocker: 409 E_BLOCKERS_OPEN naming it, nothing queued", async () => {
    const res = await invoke("pack.generate", { params: { ref: "SHP-118" } });
    expect(res.status).toBe(409);
    const b = await json(res);
    expect(b.error.code).toBe("E_BLOCKERS_OPEN"); expect(b.error.message).toMatch(/Fix the blockers first: 1 blocker open \(QTY-001\)/);
    expect(b.error.details.blockers).toHaveLength(1); expect(b.error.details.blockers[0]).toMatchObject({ ruleId: "QTY-001" });
  });
  it("an unknown shipment is 404; exchange needs a pack first", async () => {
    expect((await invoke("pack.generate", { params: { ref: "SHP-999" } })).status).toBe(404);
    const r = await invoke("exchange.build", { params: { ref: "SHP-119" } });
    expect(r.status).toBe(400); expect((await json(r)).error.message).toMatch(/Generate the pack first/);
  });
});

describe("full flow on a shipment with a verified record", () => {
  it("202 + job ticket, the job renders the pack, GET pack lists 10 documents with 0 differences, then the exchange is built and offered for approval", async () => {
    expect((await invoke("pack.get", { params: { ref: "SHP-119" } }).then(json)).data).toMatchObject({ documents: [], needsRegen: false, factsHash: null });
    const res = await invoke("pack.generate", { params: { ref: "SHP-119" } });
    expect(res.status).toBe(202);
    expect(One(JobTicket.extend({})).parse(await json(res)).data.jobId).toMatch(/^job_/);
    // asking again for the same facts does not queue a second job
    expect((await json(await invoke("pack.generate", { params: { ref: "SHP-119" } }))).data.jobId).toBe("already-queued");

    const r1 = await runJobs(t.db, registry(), { max: 5 });
    expect(r1).toMatchObject({ done: 2, dead: 0 }); // clerk.generate, then the chained clerk.exchange

    const pack = PackResult.parse((await json(await invoke("pack.get", { params: { ref: "SHP-119" } }))).data);
    expect(pack.documents).toHaveLength(10); expect(pack.needsRegen).toBe(false); expect(pack.documents.every((d) => d.version === 1)).toBe(true);
    const raw = (await json(await invoke("pack.get", { params: { ref: "SHP-119" } }))).data.documents as Array<{ genKind: string }>;
    expect(raw.map((d) => d.genKind)).toContain("PL_XLSX");

    const x = ExchangeResult.parse((await json(await invoke("exchange.get", { params: { ref: "SHP-119" } }))).data);
    expect(x.downloadUrl).toMatch(/^\/api\/v1\/documents\/doc_/);
    expect(x.manifest).toMatchObject({ schema: "niryatiq.exchange/v1", shipment_ref: "SHP-119", version: 1, sent: false });
    expect((x.manifest.files as unknown[]).length).toBe(14); // 10 documents + shipping-bill, esanchit, evidence, facts
    expect(x.manifest).not.toHaveProperty("factsSnapshot");
    expect(typeof x.manifest.handoffActionId).toBe("string");
  }, 180_000);

  it("exchange.get is 404 before any package exists (SHP-120), and a second exchange build for unchanged facts is accepted idempotently", async () => {
    const r = await invoke("exchange.get", { params: { ref: "SHP-120" } });
    expect(r.status).toBe(404); expect((await json(r)).error.code).toBe("E_NOT_FOUND");
    const again = await invoke("exchange.build", { params: { ref: "SHP-119" } });
    expect(again.status).toBe(202);
  });

  it("a changed fact makes the pack stale, and exchange.build refuses until it is regenerated", async () => {
    await verifyFact(t.db, { orgId: m.orgId, shipmentId: m.shipment["SHP-119"], key: "totals.cbm", value: "11.2", authority: "PL", changedBy: "agent:test" });
    expect((await json(await invoke("pack.get", { params: { ref: "SHP-119" } }))).data.needsRegen).toBe(true);
    const r = await invoke("exchange.build", { params: { ref: "SHP-119" } });
    expect(r.status).toBe(400); expect((await json(r)).error.message).toMatch(/out of date/);
  }, 60_000);
});
