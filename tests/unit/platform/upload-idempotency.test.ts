import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb, type TestDb } from "@/lib/db/test-db";
import { __useTestDb } from "@/lib/db/client";
import { resetOrgCache, defaultOrgId } from "@/lib/platform/auth";
import { resetClockMemo } from "@/lib/core/org";
import { documents, idempotencyKeys } from "@/lib/db/schema";
import { seedBasics } from "../helpers";
import { POST as upload } from "@/app/api/v1/documents/route";

/** API §1: every POST accepts Idempotency-Key, including uploads (their body is a stream, so the bytes are hashed). */
let t: TestDb;
const PDF = (tag: string) => Buffer.from(`%PDF-1.4\n% ${tag}\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Count 0/Kids[]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF`);
beforeAll(async () => { t = await createTestDb(); __useTestDb(t.db); resetOrgCache(); resetClockMemo(); await seedBasics(t.db, "SHP-500"); await defaultOrgId(t.db); }, 60_000);
afterAll(async () => { __useTestDb(null); await t.close(); });

function form(bytes: Buffer, name = "invoice.pdf"): FormData {
  const fd = new FormData();
  fd.append("file", new File([new Uint8Array(bytes)], name, { type: "application/pdf" }));
  return fd;
}
const send = (fd: FormData, key?: string) => upload(new Request("http://localhost:3000/api/v1/documents", { method: "POST", headers: key ? { "idempotency-key": key } : {}, body: fd }), { params: Promise.resolve({}) });

describe("uploads with Idempotency-Key", () => {
  it("the same key and the same file replays the first answer without storing a second document", async () => {
    const a = PDF("alpha-1");
    const first = await send(form(a), "up-alpha");
    expect(first.status).toBe(201); expect(first.headers.get("Idempotent-Replay")).toBeNull();
    const firstBody = await first.json();
    expect(firstBody.data).toHaveLength(1);
    const again = await send(form(a), "up-alpha");
    expect(again.status).toBe(201); expect(again.headers.get("Idempotent-Replay")).toBe("true");
    expect(await again.json()).toEqual(firstBody);
    expect(await t.db.select().from(documents).where(eq(documents.fileName, "invoice.pdf"))).toHaveLength(1);
  });

  it("the same key with a different file is 409 E_IDEMPOTENCY_CONFLICT", async () => {
    const r = await send(form(PDF("beta-2"), "other.pdf"), "up-alpha");
    expect(r.status).toBe(409); expect((await r.json()).error.code).toBe("E_IDEMPOTENCY_CONFLICT");
  });

  it("the handler still receives the file intact after the bytes were read for hashing", async () => {
    const r = await send(form(PDF("gamma-3"), "gamma.pdf"), "up-gamma");
    expect(r.status).toBe(201);
    const [d] = await t.db.select().from(documents).where(eq(documents.fileName, "gamma.pdf"));
    expect(d).toBeDefined(); expect(d.bytes).toBeGreaterThan(20);
  });

  it("a failed upload releases the key, so the same key can be used again once the file is fixed", async () => {
    const bad = await send(form(Buffer.from("this is plain text, not a pdf"), "bad.pdf"), "up-fix");
    expect(bad.status).toBeGreaterThanOrEqual(400);
    expect(await t.db.select().from(idempotencyKeys)).not.toContainEqual(expect.objectContaining({ key: "up-fix", response: expect.objectContaining({ status: 0 }) }));
    const good = await send(form(PDF("delta-4"), "delta.pdf"), "up-fix");
    expect(good.status).toBe(201); expect(good.headers.get("Idempotent-Replay")).toBeNull();
  });

  it("an upload without a key behaves as before (no replay, no key row)", async () => {
    const before = (await t.db.select().from(idempotencyKeys)).length;
    const r = await send(form(PDF("eps-5"), "eps.pdf"));
    expect(r.status).toBe(201); expect(r.headers.get("Idempotent-Replay")).toBeNull();
    expect((await t.db.select().from(idempotencyKeys)).length).toBe(before);
  });
});
