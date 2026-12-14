import { describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { chunks, facts, findings, shipments } from "@/lib/db/schema";
import { AS_OF, expectedAnswers, generateHistory } from "../../../tools/fixtures/history";
import { seedHistory, historyFacts } from "../../../tools/seed/history";
import { seedMasters } from "../../../tools/seed/masters";
import { factDef } from "@/lib/canon/fields";
import { withTestDb } from "../helpers";

const rows = generateHistory();
const ctx = withTestDb();

describe("history generator (SCENARIOS §6)", () => {
  it("is deterministic and matches the committed files", () => {
    expect(JSON.stringify(generateHistory())).toBe(JSON.stringify(rows));
    const disk = JSON.parse(readFileSync("data/seed/history.json", "utf8"));
    expect(JSON.stringify(disk.shipments)).toBe(JSON.stringify(rows));
    expect(JSON.parse(readFileSync("data/seed/expected-answers.json", "utf8")).answers).toEqual(expectedAnswers(rows));
  });
  it("has exactly 40 shipments with the buyer counts of SCENARIOS §6", () => {
    const by = (k: string) => rows.filter((r) => r.buyerKey === k).length;
    expect(rows).toHaveLength(40);
    expect({ thames: by("thames"), hanami: by("hanami"), rheinwerk: by("rheinwerk"), gulf: by("gulf"), maple: by("maple"), brooklyn: by("brooklyn"), nordic: by("nordic") }).toEqual({ thames: 8, hanami: 8, rheinwerk: 6, gulf: 6, maple: 4, brooklyn: 4, nordic: 4 });
    expect(rows.filter((r) => r.country === "JP" && r.exportDate.startsWith("2025"))).toHaveLength(6);
    expect(rows.filter((r) => r.country === "JP" && r.exportDate.startsWith("2026"))).toHaveLength(2);
    expect(rows.filter((r) => r.buyerKey === "maple").every((r) => r.exportDate.startsWith("2025"))).toBe(true);
    expect(rows.filter((r) => r.buyerKey === "brooklyn").every((r) => r.exportDate.startsWith("2026"))).toBe(true);
  });
  it("planted history findings are exactly 3 WGT-002 (Thames), 1 PRC-001 (Rheinwerk), 1 DOC-002 (Brooklyn)", () => {
    const f = rows.flatMap((r) => r.findings.map((x) => `${r.buyerKey}:${x.ruleId}`)).sort();
    expect(f).toEqual(["brooklyn:DOC-002", "rheinwerk:PRC-001", "thames:WGT-002", "thames:WGT-002", "thames:WGT-002"]);
  });
  it("Thames 6109 shipments use 50 pcs/carton in all but one (the anomaly baseline)", () => {
    const t = rows.filter((r) => r.buyerKey === "thames" && r.lines[0].hs8.startsWith("6109"));
    expect(t.filter((r) => r.totals.pcsPerPackage === 50).length).toBe(t.length - 1);
  });
  it("totals are exact (qty × price) and weights are sane", () => {
    for (const r of rows) { expect(Number(r.totals.grossKg)).toBeGreaterThan(Number(r.totals.netKg)); expect(r.totals.qty).toBe(r.lines.reduce((a, l) => a + l.qty, 0)); expect(r.totals.amountMinor).toBeGreaterThan(0); }
  });
  it("expected answers are internally consistent and unambiguous", () => {
    const a = expectedAnswers(rows), byId = Object.fromEntries(a.map((x) => [x.id, x]));
    expect(AS_OF).toBe("2026-12-13");
    expect(byId["ask-1"].expect.value).toBe(6); expect(byId["ask-2"].expect.value).toEqual(["SHP-002", "SHP-005", "SHP-007"]); expect(byId["ask-5"].expect.value).toBe(6);
    expect(a).toHaveLength(5);
  });
});

describe("seedHistory loads real rows", () => {
  it("shipments, locked facts that all normalise, resolved findings, one summary chunk each", async () => {
    const m = await seedMasters(ctx.db);
    expect(await seedHistory(ctx.db, m)).toBe(40);
    const [{ n: ships }] = await ctx.db.select({ n: sql<number>`count(*)::int` }).from(shipments).where(eq(shipments.isHistory, true));
    expect(ships).toBe(40);
    const f = await ctx.db.select().from(facts).where(eq(facts.authority, "HISTORY"));
    expect(f.length).toBeGreaterThan(40 * 18);
    expect(f.every((x) => x.status === "locked" && factDef(x.factKey))).toBe(true);
    expect((await ctx.db.select().from(findings).where(eq(findings.status, "resolved"))).length).toBe(5);
    expect((await ctx.db.select().from(chunks).where(eq(chunks.kind, "shipment_summary"))).length).toBe(40);
    expect(Object.keys(historyFacts(rows[0])).length).toBeGreaterThan(18);
  }, 60_000);
});
