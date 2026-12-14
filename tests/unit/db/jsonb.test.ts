import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { observations, facts, orgs, shipments, documents } from "@/lib/db/schema";
import { newId } from "@/lib/core/ids";
import { seedBasics, withTestDb } from "../helpers";

/** Regression for the drizzle jsonb double-parse (D-F49): top-level strings must survive a round trip. */
const ctx = withTestDb();

describe("jsonb round trip keeps types", () => {
  it.each([
    ["decimal string", "1840"], ["bool-looking string", "true"], ["null-looking string", "null"], ["number", 1840], ["boolean", true], ["array", ["DBK", "ROSCTL"]],
    ["object", { a: "5", b: [1, "2"] }], ["empty string", ""], ["leading-zero string", "007"], ["json-looking string", '{"x":1}'], ["date string", "2026-12-10"], ["unicode", "₹1,84,000"],
  ])("%s", async (_n, value) => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, `SHP-${Math.floor(Math.random() * 1e6)}`);
    const id = newId("fact");
    await ctx.db.insert(facts).values({ id, orgId, shipmentId, factKey: "totals.qty", value, authority: "PL" });
    const [row] = await ctx.db.select().from(facts).where(eq(facts.id, id));
    expect(row.value).toStrictEqual(value);
  });
  it("SQL NULL stays null, and observations keep evidence arrays intact", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-9001");
    const docId = newId("document");
    await ctx.db.insert(documents).values({ id: docId, orgId, shipmentId, channel: "upload", fileName: "a.pdf", mime: "application/pdf", bytes: 1, sha256: "c".repeat(64) });
    const evidence = [{ kind: "cell" as const, documentId: docId, sheet: "PL", ref: "H14" }];
    const id = newId("observation");
    await ctx.db.insert(observations).values({ id, orgId, shipmentId, documentId: docId, factKey: "totals.gross_kg", raw: "1,840", value: null, confidence: 0.9, evidence });
    const [row] = await ctx.db.select().from(observations).where(eq(observations.id, id));
    expect(row.value).toBeNull(); expect(row.evidence).toStrictEqual(evidence);
    void orgs; void shipments;
  });
});
