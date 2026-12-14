import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import { SCHEMA } from "@/lib/db/schema";
import { newId } from "@/lib/core/ids";

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); }, 60_000);
afterAll(async () => { await t.close(); });

const orgId = newId("org");
const q = async <T = Record<string, unknown>>(text: string) => (await t.pg.query<T>(text)).rows;

describe("schema migrates on PGlite exactly like Neon", () => {
  it("creates every table in the schema object", async () => {
    const rows = await q<{ table_name: string }>("select table_name from information_schema.tables where table_schema='public'");
    const have = new Set(rows.map((r) => r.table_name));
    const want = Object.values(SCHEMA).map((tbl) => (tbl as unknown as Record<symbol, string>)[Object.getOwnPropertySymbols(tbl).find((s) => s.toString() === "Symbol(drizzle:Name)")!]);
    expect(want.length).toBe(35);
    expect(want.filter((n) => !have.has(n))).toEqual([]);
  });

  it("has the extensions and the key indexes", async () => {
    const ext = (await q<{ extname: string }>("select extname from pg_extension")).map((r) => r.extname);
    expect(ext).toEqual(expect.arrayContaining(["vector", "pg_trgm"]));
    const idx = (await q<{ indexname: string }>("select indexname from pg_indexes where schemaname='public'")).map((r) => r.indexname);
    for (const i of ["chunks_embedding_idx", "chunks_tsv_idx", "parties_name_trgm_idx", "jobs_dedupe_active_uq", "findings_dedupe_uq", "documents_org_sha_uq", "facts_shipment_key_uq"]) expect(idx, i).toContain(i);
  });
});

describe("append-only tables", () => {
  const seedOrg = async () => { await t.pg.query("insert into orgs (id, name) values ($1, 'Ramesh Exports') on conflict do nothing", [orgId]); };

  it("audit_events: insert ok, update and delete raise", async () => {
    await seedOrg();
    await t.pg.query("insert into audit_events (id, org_id, type, actor) values ($1, $2, 'document.received', '{\"kind\":\"system\",\"id\":\"t\"}')", [newId("event"), orgId]);
    await expect(t.pg.query("update audit_events set type = 'x'")).rejects.toThrow(/append-only/);
    await expect(t.pg.query("delete from audit_events")).rejects.toThrow(/append-only/);
    await expect(t.pg.query("truncate audit_events")).rejects.toThrow(/append-only|cannot truncate/);
  });

  it("the reset flag lifts the guard for one transaction only", async () => {
    await t.pg.transaction(async (tx) => { await tx.query("set local nq.allow_reset = 'on'"); await tx.query("delete from audit_events"); });
    const [{ n }] = await q<{ n: number }>("select count(*)::int as n from audit_events");
    expect(n).toBe(0);
    await t.pg.query("insert into audit_events (id, org_id, type, actor) values ($1, $2, 'x', '{\"kind\":\"system\",\"id\":\"t\"}')", [newId("event"), orgId]);
    await expect(t.pg.query("delete from audit_events")).rejects.toThrow(/append-only/);
  });
});

describe("constraints", () => {
  it("rejects bad enum values and oversize files", async () => {
    await expect(t.pg.query("insert into users (id, org_id, name, role) values ('usr_x', $1, 'a', 'admin')", [orgId])).rejects.toThrow(/users_role_chk/);
    await expect(t.pg.query("insert into shipments (id, org_id, ref, title, status) values ('shp_x', $1, 'SHP-1', 't', 'weird')", [orgId])).rejects.toThrow(/shipments_status_chk/);
    await expect(t.pg.query("insert into documents (id, org_id, channel, status, file_name, mime, bytes, sha256) values ('doc_x', $1, 'upload', 'received', 'a.pdf', 'application/pdf', 20000000, repeat('a',64))", [orgId])).rejects.toThrow(/documents_bytes_chk/);
  });

  it("dedupes document bytes per org but not generated documents", async () => {
    const sha = "b".repeat(64);
    const ins = (id: string, channel: string) => t.pg.query("insert into documents (id, org_id, channel, status, file_name, mime, bytes, sha256) values ($1, $2, $3, 'received', 'a.pdf', 'application/pdf', 10, $4)", [id, orgId, channel, sha]);
    await ins(newId("document"), "upload");
    await expect(ins(newId("document"), "email")).rejects.toThrow(/documents_org_sha_uq/);
    await ins(newId("document"), "generated");
    await ins(newId("document"), "generated");
  });

  it("job dedupe key is unique only while active", async () => {
    const ins = (status: string) => t.pg.query("insert into jobs (id, kind, status, dedupe_key) values ($1, 'reader.parse', $2, 'reader.parse:doc_1:v1')", [newId("job"), status]);
    await ins("queued");
    await expect(ins("running")).rejects.toThrow(/jobs_dedupe_active_uq/);
    await t.pg.query("update jobs set status = 'done' where dedupe_key = 'reader.parse:doc_1:v1'");
    await ins("queued");
  });

  it("stores embeddings and answers nearest-neighbour + trigram + full-text queries", async () => {
    const vec = (n: number) => `[${Array.from({ length: 384 }, (_, i) => (i === 0 ? n : 0)).join(",")}]`;
    await t.pg.query("insert into chunks (id, org_id, kind, text, embedding) values ($1, $2, 'shipment_summary', '5000 cotton t-shirts to London', $3), ($4, $2, 'doc_text', 'bolts to Japan', $5)", [newId("chunk"), orgId, vec(1), newId("chunk"), vec(-1)]);
    const knn = await q<{ text: string }>(`select text from chunks order by embedding <=> '${vec(0.9)}' limit 1`);
    expect(knn[0].text).toContain("t-shirts");
    const fts = await q<{ text: string }>("select text from chunks where tsv @@ plainto_tsquery('english', 'shirts')");
    expect(fts.length).toBe(1);
    const tri = await q<{ s: number }>("select similarity(text, '5000 cotton tshirt London') as s from chunks where kind = 'shipment_summary'");
    expect(tri[0].s).toBeGreaterThan(0.3);
  });
});

it("drizzle can query through the typed client", async () => {
  const res = (await t.db.execute(sql`select 1 as ok`)) as unknown as { rows: Array<{ ok: number }> };
  expect(res.rows[0]).toEqual({ ok: 1 });
});
