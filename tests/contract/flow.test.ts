/**
 * The demo flow through the REAL route handlers (the same calls the UI makes), on PGlite, with recorded (oracle) model answers:
 *   demo.load → jobs (classify → file → read → check) → shipments.get → findings.list → findings.decide ×5 → Go.
 * This is the API half of I1: if this passes, the UI only has to call these endpoints.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import { __useTestDb } from "@/lib/db/client";
import { resetOrgCache } from "@/lib/platform/auth";
import { resetClockMemo } from "@/lib/core/org";
import { runJobs } from "@/lib/pipeline/orchestrator";
import { closeOcr } from "@/lib/agents/reader/scan";
import { nextRunAfter } from "@/lib/core/jobs";
import { buildRegistry } from "@/lib/pipeline/registry";
import { verifyFact } from "@/lib/core/facts";
import { seedMasters } from "../../tools/seed/masters";
import { invoke } from "./helpers";

let t: TestDb;
const reg = buildRegistry();
/**
 * Run jobs until nothing is due in the next 8 s, with the FULL registry (T1 + T3 engines, as in production).
 * The dispatcher schedules future steps on purpose (deadlines, the ladder at +2 min), so "the queue is empty" is not the goal.
 */
const drain = async () => {
  for (let i = 0; i < 60; i++) {
    const r = await runJobs(t.db, reg, { budgetMs: 120_000, max: 100 }); expect(r.dead).toBe(0);
    if (r.ran === 0) { const next = await nextRunAfter(t.db); if (!next || next.getTime() - Date.now() > 8_000) return; await new Promise((res) => setTimeout(res, 600)); }
  }
  throw new Error("jobs did not settle");
};
const json = async (res: Response) => { const body = await res.json(); return { status: res.status, body }; };

beforeAll(async () => { t = await createTestDb(); __useTestDb(t.db); resetOrgCache(); resetClockMemo(); await seedMasters(t.db); process.env.LLM_MODE = "fixture"; }, 120_000);
afterAll(async () => { __useTestDb(null); await closeOcr(); await t.close(); });

describe("hero SHP-118 through the API", () => {
  it("demo.load puts the eight demo files into the pipeline (the CHA checklist comes back later)", async () => {
    const r = await json(await invoke("demo.load", { body: { shipment: "SHP-118" } }));
    expect(r.status).toBe(201); expect(r.body.data.length).toBe(8);
    await drain();
  }, 300_000);
  it("every document is typed, filed to SHP-118 and read", async () => {
    const r = await json(await invoke("documents.list", { query: { shipment: "SHP-118", limit: "100" } }));
    const docs = r.body.data as Array<{ fileName: string; docType: string | null; status: string; shipmentRef: string | null }>;
    expect(docs.length).toBeGreaterThanOrEqual(8);
    for (const d of docs) { expect(d.shipmentRef, d.fileName).toBe("SHP-118"); expect(["checked", "read"], `${d.fileName} ${d.status}`).toContain(d.status); expect(d.docType, d.fileName).not.toBeNull(); }
    expect(await json(await invoke("documents.list", { query: { unfiled: "1" } }))).toMatchObject({ body: { data: [] } });
  });
  it("evidence endpoints work for a read document: text, page picture, observations", async () => {
    const ci = ((await (await invoke("documents.list", { query: { shipment: "SHP-118" } })).json()).data as Array<{ id: string; docType: string }>).find((d) => d.docType === "CI")!;
    const text = await json(await invoke("documents.text", { params: { id: ci.id } })); expect(text.body.data.tokens.length).toBeGreaterThan(50);
    const page = await invoke("documents.page", { params: { id: ci.id, n: "1.png" } }); expect(page.status).toBe(200); expect(page.headers.get("content-type")).toBe("image/png");
    const got = await json(await invoke("documents.get", { params: { id: ci.id } })); expect(got.body.data.observations.length).toBeGreaterThan(15);
    expect(got.body.data.observations.every((o: { grounded: boolean; evidence: unknown[] }) => o.grounded && o.evidence.length > 0)).toBe(true);
  }, 120_000);
  it("the register shows No-Go with the five planted blockers, each with a proposal and a ₹ / delay basis", async () => {
    const s = await json(await invoke("shipments.get", { params: { ref: "SHP-118" } }));
    expect(s.body.readiness.verdict).toBe("no_go");
    const examinerBlockers = (s.body.readiness.blockers as Array<{ ruleId: string }>).filter((b) => !b.ruleId.startsWith("DLN-"));
    expect(examinerBlockers.map((b) => b.ruleId).sort()).toEqual(["DOC-002", "HSC-001", "PRC-001", "QTY-001", "WGT-002"]); // a DLN-001 may join when the SI cut-off is < 6 h away (real clock)
    const f = await json(await invoke("findings.list", { params: { ref: "SHP-118" }, query: { status: "open" } }));
    const blockers = (f.body.data as Array<{ ruleId: string; severity: string; suggestion?: { proposed: unknown }; impact: { basis: string } }>).filter((x) => x.severity === "blocker" && !x.ruleId.startsWith("DLN-"));
    expect(blockers.map((x) => x.ruleId).sort()).toEqual(["DOC-002", "HSC-001", "PRC-001", "QTY-001", "WGT-002"]);
    for (const b of blockers) { expect(b.suggestion?.proposed, b.ruleId).toBeDefined(); expect(b.impact.basis.length).toBeGreaterThan(5); }
    const m = await json(await invoke("matrix.get", { params: { ref: "SHP-118" } })); expect(m.status).toBe(200);
  });
  it("accept all five → Go, each answer carries the new readiness and the changed facts", async () => {
    const open = ((await (await invoke("findings.list", { params: { ref: "SHP-118" }, query: { status: "open" } })).json()).data as Array<{ id: string; ruleId: string; severity: string }>).filter((x) => x.severity === "blocker" && !x.ruleId.startsWith("DLN-"));
    let left = 5;
    for (const f of open) {
      const r = await json(await invoke("findings.decide", { params: { id: f.id }, body: { decision: "accept" } }));
      expect(r.status, f.ruleId).toBe(200); left--;
      expect((r.body.data.readiness.blockers as Array<{ ruleId: string }>).filter((b) => !b.ruleId.startsWith("DLN-")), f.ruleId).toHaveLength(left);
      expect(r.body.data.changedFacts.length).toBeGreaterThan(0);
    }
    const s = await json(await invoke("shipments.get", { params: { ref: "SHP-118" } }));
    expect(s.body.readiness.blockers.filter((b: { ruleId: string }) => !b.ruleId.startsWith("DLN-"))).toHaveLength(0);
    const facts = await json(await invoke("facts.list", { params: { ref: "SHP-118" } }));
    expect((facts.body.data as Array<{ key: string; status: string }>).find((x) => x.key === "totals.qty")).toMatchObject({ status: "verified" });
    const ev = await json(await invoke("events.list", { params: { ref: "SHP-118" }, query: { after: "0" } }));
    expect((ev.body.data as Array<{ type: string }>).filter((e) => e.type === "finding.decided")).toHaveLength(5);
  }, 120_000);
});

describe("fact history and restore", () => {
  it("lists every version newest first, and restoring writes the old value as a NEW verified version", async () => {
    const org = (await json(await invoke("org.get"))).body.data.id as string;
    const ship = (await json(await invoke("shipments.get", { params: { ref: "SHP-118" } }))).body.shipment.id as string;
    await verifyFact(t.db, { orgId: org, shipmentId: ship, key: "totals.gross_kg", value: "1850", authority: "USER", changedBy: "u1" });
    const v = await json(await invoke("facts.versions", { params: { ref: "SHP-118", key: "totals.gross_kg" } }));
    const versions = v.body.data as Array<{ version: number; value: unknown; status: string }>;
    expect(versions.map((x) => x.version)).toEqual([...versions.map((x) => x.version)].sort((a, b) => b - a)); expect(versions[0]).toMatchObject({ value: "1850", status: "verified" });
    const oldest = versions[versions.length - 1];
    const r = await json(await invoke("facts.restore", { params: { ref: "SHP-118", key: "totals.gross_kg" }, body: { version: oldest.version } }));
    expect(r.status).toBe(200); expect(r.body.data.fact).toMatchObject({ key: "totals.gross_kg", value: oldest.value, status: "verified", version: versions[0].version + 1 });
    expect(Array.isArray(r.body.data.verdicts)).toBe(true);
    expect((await json(await invoke("facts.versions", { params: { ref: "SHP-118", key: "totals.gross_kg" } }))).body.data).toHaveLength(versions.length + 1); // history grew, nothing rewritten
  });
});

describe("the CHA checklist comes back (hero part 3, P8.3 wired)", () => {
  it("pack → Exchange → approve the handoff (the owner confirms every value; the record is locked)", async () => {
    const OWNER = { "X-Demo-Passcode": "test-pass" };
    const dln = (await json(await invoke("shipments.get", { params: { ref: "SHP-118" } }))).body.readiness.blockers as Array<{ ruleId: string; findingId: string }>;
    for (const b of dln) await invoke("findings.decide", { params: { id: b.findingId }, body: { decision: "dismiss", reason: "SI cut-off moved by the forwarder (test)" } }); // a real-clock DLN-001 would block the pack
    const pg = await invoke("pack.generate", { params: { ref: "SHP-118" } }); const pgText = await pg.text(); expect(pg.status, pgText.slice(0, 900)).toBe(202); await drain();
    const pack = await json(await invoke("pack.get", { params: { ref: "SHP-118" } }));
    expect(pack.body.data.documents.length).toBeGreaterThanOrEqual(8);
    expect((await invoke("exchange.build", { params: { ref: "SHP-118" } })).status).toBe(202); await drain();
    const acts = (await json(await invoke("actions.list", { query: { shipment: "SHP-118", status: "pending" } }))).body.data as Array<{ id: string; type: string }>;
    const handoff = acts.find((a) => a.type === "handoff_exchange")!;
    const ap = await json(await invoke("actions.approve", { params: { id: handoff.id }, body: { channel: "app" }, headers: OWNER }));
    expect(ap.status).toBe(200); await drain();
    const facts = (await json(await invoke("facts.list", { params: { ref: "SHP-118" } }))).body.data as Array<{ key: string; status: string }>;
    expect(facts.filter((f) => f.status === "proposed")).toHaveLength(0);
    expect(facts.find((f) => f.key === "lines[0].uqc")?.status).toBe("locked");
  }, 300_000);
  it("demo.send cha_back → CHA-001 + SCH-001 against the locked record, and one pending corrections offer for the call", async () => {
    const r = await json(await invoke("demo.send", { body: { step: "cha_back" }, headers: { "X-Demo-Passcode": "test-pass" } }));
    expect(r.status).toBe(200);
    await drain();
    const f = await json(await invoke("findings.list", { params: { ref: "SHP-118" }, query: { status: "open" } }));
    const ids = (f.body.data as Array<{ ruleId: string }>).map((x) => x.ruleId);
    expect(ids).toEqual(expect.arrayContaining(["CHA-001", "SCH-001"]));
    const a = await json(await invoke("actions.list", { query: { shipment: "SHP-118" } }));
    expect((a.body.data as Array<{ type: string; status: string }>).filter((x) => x.type === "send_cha_corrections" && x.status === "pending")).toHaveLength(1);
  }, 300_000);
});

describe("second and third shipments", () => {
  it("SHP-119 (Germany): the missing LUT endorsement is the one blocker", async () => {
    expect((await json(await invoke("demo.load", { body: { shipment: "SHP-119" } }))).status).toBe(201); await drain();
    const f = await json(await invoke("findings.list", { params: { ref: "SHP-119" }, query: { status: "open" } }));
    expect((f.body.data as Array<{ ruleId: string; severity: string }>).filter((x) => x.severity === "blocker" && !x.ruleId.startsWith("DLN-")).map((x) => x.ruleId)).toEqual(["DOC-003"]);
  }, 300_000);
  it("SHP-120 (Japan, air): gross weight below net weight on the packing list", async () => {
    expect((await json(await invoke("demo.load", { body: { shipment: "SHP-120" } }))).status).toBe(201); await drain();
    const f = await json(await invoke("findings.list", { params: { ref: "SHP-120" }, query: { status: "open" } }));
    expect((f.body.data as Array<{ ruleId: string; severity: string }>).filter((x) => x.severity === "blocker" && !x.ruleId.startsWith("DLN-")).map((x) => x.ruleId)).toEqual(["WGT-001"]);
  }, 300_000);
  it("loading the same demo documents again changes nothing (duplicates are linked, not copied)", async () => {
    const before = (await json(await invoke("documents.list", { query: { limit: "100" } }))).body.data.length;
    await invoke("demo.load", { body: { shipment: "SHP-119" } }); await drain();
    expect((await json(await invoke("documents.list", { query: { limit: "100" } }))).body.data.length).toBe(before);
  }, 300_000);
});
