/** The canned SHP-118 (D-F24) served through the REAL routes: T2 builds against exactly this, so its shapes are part of the contract. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import { __useTestDb } from "@/lib/db/client";
import { resetOrgCache } from "@/lib/platform/auth";
import { resetClockMemo } from "@/lib/core/org";
import { ENDPOINT_BY_ID } from "@/lib/platform/endpoints";
import type { z } from "zod";
import { seedMasters } from "../../tools/seed/masters";
import { seedCanned } from "../../tools/seed/canned";
import { invoke } from "./helpers";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb(); __useTestDb(t.db); resetOrgCache(); resetClockMemo();
  await seedCanned(t.db, await seedMasters(t.db));
}, 90_000);
afterAll(async () => { __useTestDb(null); await t.close(); });

const get = async (id: string, params: Record<string, string> = { ref: "SHP-118" }, query: Record<string, string> = {}) => {
  const res = await invoke(id, { params, query });
  const body = await res.json();
  expect(res.status, JSON.stringify(body).slice(0, 300)).toBe(200);
  expect(() => (ENDPOINT_BY_ID.get(id)!.response as z.ZodType).parse(body), id).not.toThrow();
  return body;
};

describe("canned SHP-118 through the API", () => {
  it("readiness: No-Go with exactly the five hero blockers and a ₹ figure that is flagged unverified", async () => {
    const { shipment, readiness } = await get("shipments.get");
    expect(shipment).toMatchObject({ ref: "SHP-118", status: "no_go", stage: "03", mode: "SEA", documentCount: 8, openFindings: 5, buyer: { name: "Thames Street Apparel Ltd", country: "GB" } });
    expect(readiness.verdict).toBe("no_go");
    expect(readiness.blockers.map((b: { ruleId: string }) => b.ruleId).sort()).toEqual(["DOC-002", "HSC-001", "PRC-001", "QTY-001", "WGT-002"]);
    expect(readiness.warnings).toBe(0); expect(readiness.inrAtRisk).toBeGreaterThan(50_000); expect(readiness.inrVerified).toBe(false);
    expect(readiness.nextDeadline?.code).toBeTruthy();
  });
  it("findings: blockers first, each with a suggestion; A1 carries its two related checks", async () => {
    const { data } = await get("findings.list", { ref: "SHP-118" }, { status: "open" });
    expect(data).toHaveLength(5);
    expect(data.every((f: { severity: string; suggestion?: unknown }) => f.severity === "blocker" && f.suggestion)).toBe(true);
    const a1 = data.find((f: { ruleId: string }) => f.ruleId === "QTY-001");
    expect(a1.related.map((r: { ruleId: string }) => r.ruleId).sort()).toEqual(["QTY-002", "QTY-003"]);
    expect(a1.suggestion).toMatchObject({ factKey: "totals.qty", proposed: "5000" }); expect(a1.suggestion.alternatives[0].value).toBe("4800");
    const a3 = data.find((f: { ruleId: string }) => f.ruleId === "HSC-001");
    expect(a3.impact.inr).toBeUndefined(); expect(a3.impact.basis).toMatch(/not verified/i); // no invented rupee figure when a rate is unknown
    expect(data.find((f: { ruleId: string }) => f.ruleId === "DOC-002").suggestion.proposed).toBe("EXP/118");
    expect(data.find((f: { ruleId: string }) => f.ruleId === "WGT-002").message).toContain("swapped digits");
  });
  it("matrix: 8 documents, the planted cells are No match, the PL gross cell points at H14", async () => {
    const m = await get("matrix.get");
    expect(m.documents).toHaveLength(8);
    const doc = (type: string) => m.documents.find((d: { docType: string }) => d.docType === type).id;
    expect(m.cells["totals.qty"][doc("PL")].verdict).toBe("mismatch"); expect(m.cells["totals.qty"][doc("CI")].verdict).toBe("match");
    expect(m.cells["totals.gross_kg"][doc("CI")]).toMatchObject({ verdict: "mismatch", raw: "1,480.000 KGS", value: "1480" });
    expect(m.cells["totals.gross_kg"][doc("PL")].verdict).toBe("match");
    expect(m.cells["lines[1].unit_price"][doc("CI")].verdict).toBe("mismatch"); expect(m.cells["lines[0].hs_code"][doc("PL")].verdict).toBe("mismatch");
    expect(m.cells["ref.gst_invoice_no"][doc("GSTINV")].verdict).toBe("mismatch");
    expect(m.cells["consignee.name"][doc("SI")].verdict).toBe("close"); // THAMES STREET APPAREL LIMITED vs Ltd
    expect(m.truth["totals.gross_kg"]).toEqual({ value: "1840", status: "proposed" }); expect(m.truth["lines[0].hs_code"]).toEqual({ value: "61091000", status: "verified" });
    const mism = Object.values(m.cells).flatMap((row) => Object.values(row as Record<string, { verdict: string }>)).filter((c) => c.verdict === "mismatch");
    expect(mism).toHaveLength(8);
  });
  it("facts carry evidence: the PL gross points at sheet cell H14", async () => {
    const { data } = await get("facts.list");
    const gross = data.find((f: { key: string }) => f.key === "totals.gross_kg");
    expect(gross).toMatchObject({ value: "1840", status: "proposed", authority: "PL" });
    expect(gross.evidence[0]).toMatchObject({ kind: "cell", sheet: "Packing List", ref: "H14" });
    expect(data.some((f: { key: string; status: string }) => f.key === "exporter.iec" && f.status === "verified")).toBe(true);
  });
  it("timeline: the story in order, then polling after the last seq returns nothing", async () => {
    const e = await get("events.list", { ref: "SHP-118" }, { after: "0" });
    const types = e.data.map((x: { type: string }) => x.type);
    expect(types[0]).toBe("document.received"); expect(types.filter((x: string) => x === "finding.created")).toHaveLength(5); expect(types.at(-1)).toBe("finding.created");
    expect(types.indexOf("check.completed")).toBeLessThan(types.indexOf("finding.created"));
    const again = await get("events.list", { ref: "SHP-118" }, { after: String(e.last_seq) });
    expect(again.data).toEqual([]);
  });
  it("the other two live shipments stay empty and the register shows three", async () => {
    const { data } = await get("shipments.list", {}, {});
    expect(data.map((s: { ref: string }) => s.ref).sort()).toEqual(["SHP-118", "SHP-119", "SHP-120"]);
    expect(data.find((s: { ref: string }) => s.ref === "SHP-119").readiness.verdict).toBe("checking");
  });
});
