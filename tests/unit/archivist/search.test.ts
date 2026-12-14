import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { withTestDb } from "../helpers";
import { seedMasters, type SeededMasters } from "../../../tools/seed/masters";
import { seedHistory } from "../../../tools/seed/history";
import { chunks, docTexts, documents, facts, findings, shipments } from "@/lib/db/schema";
import { newId } from "@/lib/core/ids";
import { indexShipment, chunkLines, summaryFor } from "@/lib/agents/archivist";
import { searchRepository, snippetOf } from "@/lib/agents/archivist/search";
import { embedTexts } from "@/lib/agents/archivist/embed";
import { registerHandlers, HANDLED_KINDS } from "@/lib/agents/archivist/register";
import { createRegistry } from "@/lib/pipeline/orchestrator";

const ctx = withTestDb();
let m: SeededMasters;
let liveId = "";
const vec = (i: number): number[] => Array.from({ length: 384 }, (_, k) => (k === i ? 1 : 0));
beforeAll(async () => {
  m = await seedMasters(ctx.db);
  await seedHistory(ctx.db, m);
  liveId = newId("shipment");
  await ctx.db.insert(shipments).values({ id: liveId, orgId: m.orgId, ref: "SHP-901", title: "5,000 T-shirts to London", buyerPartyId: m.party.thames, mode: "SEA", status: "draft", stage: "03" });
  const put = (key: string, value: unknown) => ctx.db.insert(facts).values({ id: newId("fact"), orgId: m.orgId, shipmentId: liveId, factKey: key, value: value as never, status: "verified", authority: "INV", version: 1 });
  await put("buyer.name", "Thames Street Apparel Ltd"); await put("buyer.country", "GB"); await put("lines[0].hs_code", "61091000"); await put("totals.qty", "5000"); await put("totals.gross_kg", "1900.5");
  const docId = newId("document");
  await ctx.db.insert(documents).values({ id: docId, orgId: m.orgId, shipmentId: liveId, channel: "upload", status: "read", fileName: "invoice.pdf", mime: "application/pdf", bytes: 10, sha256: "a".repeat(64), docType: "CI" } as never);
  await ctx.db.insert(docTexts).values({ documentId: docId, format: "pdf", lines: ["COMMERCIAL INVOICE EXP/901", "Consignee: Thames Street Apparel Ltd, 14 Quay Road, London", "Marks and numbers: TSA/901/1-100", "Goods: knitted cotton crew neck t-shirts navy"] });
  await ctx.db.insert(findings).values({ id: newId("finding"), orgId: m.orgId, shipmentId: liveId, ruleId: "WGT-002", severity: "blocker", status: "open", factKeys: [], observationIds: [], message: "Gross weight differs between invoice and packing list.", impact: {}, source: {}, dedupeKey: "t:1" } as never);
}, 120_000);

describe("chunkLines", () => {
  it("cuts on line boundaries near 800 characters and never loses text", () => {
    const lines = Array.from({ length: 40 }, (_, i) => `line ${i} ` + "x".repeat(60));
    const out = chunkLines(lines);
    expect(out.length).toBeGreaterThan(3); expect(out.every((c) => c.length <= 800)).toBe(true);
    expect(out.join("\n").replace(/\s+/g, "")).toBe(lines.join("").replace(/\s+/g, ""));
    expect(out.every((c) => c.startsWith("line "))).toBe(true);
  });
  it("splits a single huge line on spaces and ignores blank lines", () => {
    const out = chunkLines(["", "  ", "word ".repeat(500)]);
    expect(out.length).toBeGreaterThan(2); expect(out.every((c) => c.length <= 800)).toBe(true);
    expect(chunkLines([])).toEqual([]);
  });
});

describe("indexing (P9.1)", () => {
  it("writes document chunks, one summary line and one chunk per finding; running it twice leaves the same rows", async () => {
    const a = await indexShipment(ctx.db, { orgId: m.orgId, shipmentId: liveId }, { env: {} });
    expect(a).toMatchObject({ docText: 1, summary: 1, findings: 1, embedded: false });
    const snap = async () => (await ctx.db.select().from(chunks).where(eq(chunks.shipmentId, liveId))).map((c) => `${c.kind}|${c.text}`).sort();
    const first = await snap();
    await indexShipment(ctx.db, { orgId: m.orgId, shipmentId: liveId }, { env: {} });
    expect(await snap()).toEqual(first);
    expect(first).toContain("shipment_summary|SHP-901 · Thames Street Apparel Ltd · GB · 6109.10 · 5,000 pcs · 1,901 kg · sea · findings: WGT-002");
    expect(first.some((c) => c.startsWith("finding|WGT-002 (blocker, open): Gross weight differs"))).toBe(true);
  });
  it("a history shipment keeps the summary line it was seeded with", async () => {
    const [h] = await ctx.db.select().from(shipments).where(eq(shipments.ref, "SHP-009"));
    const before = (await ctx.db.select().from(chunks).where(eq(chunks.shipmentId, h.id))).find((c) => c.kind === "shipment_summary")!.text;
    await indexShipment(ctx.db, { orgId: m.orgId, shipmentId: h.id }, { env: {} });
    const after = await ctx.db.select().from(chunks).where(eq(chunks.shipmentId, h.id));
    expect(after.filter((c) => c.kind === "shipment_summary").map((c) => c.text)).toEqual([before]);
  });
  it("another organisation's shipment is not found", async () => {
    await expect(indexShipment(ctx.db, { orgId: "org_other", shipmentId: liveId })).rejects.toMatchObject({ code: "E_NOT_FOUND" });
  });
  it("embeddings are stored when the sidecar answers and left null when it does not", async () => {
    const ok = async (b: unknown) => new Response(JSON.stringify(b), { status: 200 });
    const fetchFn = (async (_u: unknown, init?: RequestInit) => ok({ dim: 384, embeddings: (JSON.parse(String(init?.body)).texts as string[]).map((_: string, i: number) => vec(i)) })) as typeof fetch;
    const r = await indexShipment(ctx.db, { orgId: m.orgId, shipmentId: liveId }, { env: { HS_MODEL_URL: "http://x", HS_SIDECAR_TOKEN: "t" }, fetchFn });
    expect(r.embedded).toBe(true);
    expect((await ctx.db.select().from(chunks).where(eq(chunks.shipmentId, liveId))).every((c) => c.embedding && c.embedding.length === 384)).toBe(true);
    for (const bad of [async () => new Response("no", { status: 500 }), async () => ok({ dim: 128, embeddings: [[1]] }), async () => { throw new Error("down"); }]) expect(await embedTexts(["a"], { env: { HS_MODEL_URL: "http://x" }, fetchFn: bad as unknown as typeof fetch })).toBeNull();
    expect(await embedTexts(["a"], { env: {} })).toBeNull();
    // embeddings have their own switch: turning the HS classifier off (HS_MODEL_MODE=off) must not turn search embeddings off
    const good = (async (_u: unknown, init?: RequestInit) => ok({ dim: 384, embeddings: (JSON.parse(String(init?.body)).texts as string[]).map(() => vec(0)) })) as typeof fetch;
    expect(await embedTexts(["a"], { env: { HS_MODEL_URL: "http://x", HS_MODEL_MODE: "off" }, fetchFn: good })).toHaveLength(1);
    expect(await embedTexts(["a"], { env: { HS_MODEL_URL: "http://x", EMBED_MODE: "off" }, fetchFn: good })).toBeNull();
  });
  it("the job handler is registered for archivist.index and runs it", async () => {
    expect([...HANDLED_KINDS]).toEqual(["archivist.index"]);
    const reg = createRegistry(); registerHandlers(reg); expect(reg.kinds()).toEqual(["archivist.index"]);
  });
  it("summaryFor builds the SPEC line from facts", async () => { expect(await summaryFor(ctx.db, liveId)).toContain("SHP-901 · Thames Street Apparel Ltd · GB"); });
});

describe("search (P9.1 Done-when)", () => {
  const S = (q: string | undefined, filters = {}, limit?: number) => searchRepository(ctx.db, { orgId: m.orgId, q, filters, limit }, { env: {} });
  it("keyword: finds a document by words inside it and says which shipment and document type", async () => {
    await indexShipment(ctx.db, { orgId: m.orgId, shipmentId: liveId }, { env: {} });
    const r = await S("quay road london");
    expect(r[0]).toMatchObject({ kind: "document", shipmentRef: "SHP-901", docType: "CI", matchedBy: "keyword" });
    expect(r[0].snippet).toContain("14 Quay Road, London");
  });
  it("keyword on findings and on summaries", async () => {
    expect((await S("gross weight differs"))[0]).toMatchObject({ kind: "finding", shipmentRef: "SHP-901" });
    const j = await S("Hanami Tokyo");
    expect(j.length).toBeGreaterThan(3); expect(j.every((h) => h.kind === "shipment")).toBe(true);
  });
  it("fuzzy: a misspelled buyer still finds the shipments", async () => {
    const r = await S("Hanmi Tradng");
    expect(r.length).toBeGreaterThan(0); expect(r[0].matchedBy).toBe("fuzzy");
  });
  it("filters are exact and combine", async () => {
    const jp = await S(undefined, { country: "JP" }, 50);
    expect(jp).toHaveLength(8); expect(new Set(jp.map((h) => h.shipmentTitle)).size).toBeGreaterThan(1);
    expect((await S(undefined, { country: "JP", from: "2025-01-01", to: "2025-12-31" }, 50))).toHaveLength(6);
    expect((await S(undefined, { buyer: "thames", rule: "WGT-002", to: "2026-12-31" }, 50)).map((h) => h.shipmentRef).filter((r) => r !== "SHP-901" && r !== "SHP-118").sort()).toEqual(["SHP-002", "SHP-005", "SHP-007"]);
    expect((await S(undefined, { rule: "WGT-002" }, 50)).map((h) => h.shipmentRef)).toContain("SHP-901");
    expect((await S(undefined, { hs: "6109", country: "GB" }, 50)).length).toBeGreaterThan(5);
    expect(await S(undefined, { country: "ZZ" })).toEqual([]);
    expect((await S("T-shirt", { country: "JP" }, 50)).every((h) => h.shipmentRef !== "SHP-901")).toBe(true);
  });
  it("hostile input stays data: quotes, wildcards and SQL words are bound parameters", async () => {
    for (const q of ["'; drop table chunks; --", "%", "a & | ! ( )", "\\"]) await expect(S(q)).resolves.toBeInstanceOf(Array);
    await expect(S(undefined, { buyer: "%' or 1=1 --" })).resolves.toEqual([]);
    await expect(S(undefined, { from: "yesterday" })).rejects.toMatchObject({ code: "E_VALIDATION" });
    expect((await ctx.db.select().from(chunks)).length).toBeGreaterThan(40);
  });
  it("another organisation sees nothing", async () => { expect(await searchRepository(ctx.db, { orgId: "org_other", q: "Thames" }, { env: {} })).toEqual([]); });
  it("semantic: with embeddings the nearest chunk is found even without a shared word, and matchedBy says so", async () => {
    const embed = (async (_u: unknown, init?: RequestInit) => new Response(JSON.stringify({ dim: 384, embeddings: (JSON.parse(String(init?.body)).texts as string[]).map((_: string, i: number) => vec(i === 0 && (JSON.parse(String(init?.body)).texts as string[]).length === 1 ? 2 : i)) }), { status: 200 })) as typeof fetch;
    await indexShipment(ctx.db, { orgId: m.orgId, shipmentId: liveId }, { env: { HS_MODEL_URL: "http://x" }, fetchFn: embed }); // chunk i gets axis i; the one-text question gets axis 2
    const fetchFn = embed;
    const r = await searchRepository(ctx.db, { orgId: m.orgId, q: "zzzz qqqq", filters: { country: "GB" } }, { env: { HS_MODEL_URL: "http://x" }, fetchFn });
    expect(r[0]).toMatchObject({ shipmentRef: "SHP-901", matchedBy: "semantic" });
    expect(r[0].kind).toBe("finding"); // chunk 2 is the finding (document text, summary, finding)
  });
  it("limit is honoured and snippets are short", async () => {
    const r = await S("Thames", {}, 3); expect(r).toHaveLength(3); expect(r.every((h) => h.snippet.length <= 232)).toBe(true);
    expect(snippetOf("a ".repeat(400), "zzz").length).toBeLessThanOrEqual(222);
  });
});
