/** Intake → classify → file → read, end to end on PGlite with the recorded (oracle) model answers. No network. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { buildEml } from "../../../tools/fixtures/eml";
import { seedMasters } from "../../../tools/seed/masters";
import { auditEvents as events, documents, messages, observations, shipments } from "@/lib/db/schema";
import { createDocument, ingestUploads, splitStaged, stageEmail } from "@/lib/agents/mailroom/intake";
import { fileTo, setDocType } from "@/lib/agents/mailroom/ops";
import { registerHandlers as mailroom } from "@/lib/agents/mailroom/register";
import { registerHandlers as reader } from "@/lib/agents/reader/register";
import { closeOcr } from "@/lib/agents/reader/scan";
import { __setMailSource } from "@/lib/channels/email-in";
import { createRegistry, runJobs } from "@/lib/pipeline/orchestrator";
import { agent, user } from "@/lib/core/events";
import { listMessages } from "@/lib/db/repo/messages";
import { listDocuments } from "@/lib/db/repo/documents";
import { withTestDb } from "../helpers";

const ctx = withTestDb();
let m: Awaited<ReturnType<typeof seedMasters>>;
const S = "data/fixtures/shipments/";
const reg = createRegistry(); mailroom(reg); reader(reg);
const drain = async () => { for (let i = 0; i < 6; i++) { const r = await runJobs(ctx.db, reg, { budgetMs: 60_000, max: 100, kinds: ["mailroom.poll", "mailroom.ingest_message", "mailroom.classify", "reader.parse", "reader.extract"] }); if (r.ran === 0) break; expect(r.dead).toBe(0); } };
beforeAll(async () => { m = await seedMasters(ctx.db); process.env.LLM_MODE = "fixture"; });
afterAll(async () => { __setMailSource(null); await closeOcr(); });
const actor = agent("test");

describe("one e-mail with three attachments becomes four documents (P3.4 Done-when)", () => {
  const raw = buildEml({
    from: "Thames Street Apparel <orders@thames.example>", to: "desk+niryatiq@ramesh.example", subject: "Order TSA-PO-7781 with documents", date: "Wed, 18 Nov 2026 10:12:00 +0000", messageId: "<three-att@thames.example>",
    text: "Please find our order and the documents.\nPO No.: TSA-PO-7781", headers: { "X-NQ-Party": "buyer:thames" },
    attachments: [
      { fileName: "02-ci.pdf", mime: "application/pdf", data: readFileSync(S + "SHP-118/02-ci.pdf") },
      { fileName: "03-pl.xlsx", mime: "application/octet-stream", data: readFileSync(S + "SHP-118/03-pl.xlsx") },
      { fileName: "04-si.pdf", mime: "application/pdf", data: readFileSync(S + "SHP-118/04-si.pdf") },
      { fileName: "logo.png", mime: "image/png", data: Buffer.alloc(900, 1), inline: true },
    ],
  });
  it("stages the message once, splits it, types, files and reads every document", async () => {
    const st = await stageEmail(ctx.db, { orgId: m.orgId, raw, channel: "email", actor });
    expect(st.duplicate).toBe(false); expect(st.message).toMatchObject({ mailboxRole: "exporter", direction: "in", partyId: m.party.thames });
    await drain();
    const docs = await ctx.db.select().from(documents).where(eq(documents.messageId, st.message.id));
    expect(docs.map((d) => d.fileName).sort()).toEqual(["02-ci.pdf", "03-pl.xlsx", "04-si.pdf", "Order TSA-PO-7781 with documents.eml"]); // the logo is skipped
    expect(docs.find((d) => d.fileName === "02-ci.pdf")!.docType).toBe("CI"); expect(docs.find((d) => d.fileName === "03-pl.xlsx")!.docType).toBe("PL"); expect(docs.find((d) => d.fileName === "04-si.pdf")!.docType).toBe("SI");
    for (const d of docs) { expect(d.shipmentId, d.fileName).toBe(m.shipment["SHP-118"]); expect(d.status, d.fileName).toBe("read"); }
    const obs = await ctx.db.select().from(observations).where(eq(observations.shipmentId, m.shipment["SHP-118"]));
    expect(obs.length).toBeGreaterThan(60); expect(obs.every((o) => o.shipmentId === m.shipment["SHP-118"])).toBe(true);
    expect(obs.find((o) => o.factKey === "totals.qty")).toBeTruthy();
    const [msg] = await ctx.db.select().from(messages).where(eq(messages.id, st.message.id)); expect(msg.shipmentId).toBe(m.shipment["SHP-118"]);
    const ev = await ctx.db.select().from(events).where(eq(events.orgId, m.orgId));
    for (const t of ["document.received", "document.classified", "document.filed", "document.read"]) expect(ev.some((e) => e.type === t), t).toBe(true);
    const skipped = await ctx.db.select().from(events).where(eq(events.type, "document.skipped")); expect(skipped).toHaveLength(1);
  }, 120_000);
  it("the same message again is not ingested twice (Message-ID), and the same file again is refused (sha-256)", async () => {
    const again = await stageEmail(ctx.db, { orgId: m.orgId, raw, channel: "email", actor });
    expect(again.duplicate).toBe(true); expect(again.ingestJobQueued).toBe(false);
    const pdf = readFileSync(S + "SHP-118/02-ci.pdf");
    const r = await createDocument(ctx.db, { orgId: m.orgId, file: { fileName: "copy.pdf", mime: "application/pdf", bytes: pdf }, channel: "upload", actor });
    expect(r.duplicate).toBe(true);
    const list = await listMessages(ctx.db, { orgId: m.orgId, limit: 10, offset: 0 });
    expect(list.rows).toHaveLength(1); expect(list.rows[0]).toMatchObject({ shipmentRef: "SHP-118", documentIds: expect.any(Array), body: expect.stringContaining("TSA-PO-7781") }); expect(list.rows[0].documentIds).toHaveLength(4);
  });
});

describe("limits and hostile input", () => {
  it("refuses empty files, big files and types we do not read", async () => {
    const f = (bytes: Buffer, fileName = "x.pdf") => createDocument(ctx.db, { orgId: m.orgId, file: { fileName, mime: "application/pdf", bytes }, channel: "upload", actor });
    await expect(f(Buffer.alloc(0))).rejects.toMatchObject({ code: "E_VALIDATION" });
    await expect(f(Buffer.alloc(11 * 1024 * 1024, 1))).rejects.toMatchObject({ code: "E_FILE_TOO_LARGE" });
    await expect(f(Buffer.from("MZ\x90\x00 not a document"), "run.exe")).rejects.toMatchObject({ code: "E_UNSUPPORTED_TYPE" });
    await expect(ingestUploads(ctx.db, { orgId: m.orgId, files: [], actor })).rejects.toMatchObject({ code: "E_VALIDATION" });
  });
  it("a hostile file name is neutralised", async () => {
    const { doc } = await createDocument(ctx.db, { orgId: m.orgId, file: { fileName: "../../etc/passwd\u0000.csv", mime: "text/csv", bytes: Buffer.from("a,b\n1,2\n") }, channel: "upload", actor });
    expect(doc.fileName).not.toMatch(/[\\/\u0000]/); expect(doc.fileName.startsWith(".")).toBe(false);
  });
  it("a +cha message is stored for the side pane but never read as a shipment document", async () => {
    const eml = buildEml({ from: "Customs Agent <cha@x.example>", to: "desk+cha@ramesh.example", subject: "Checklist please", date: "Wed, 18 Nov 2026 11:00:00 +0000", messageId: "<cha-1@x.example>", text: "Please send the documents." });
    const st = await stageEmail(ctx.db, { orgId: m.orgId, raw: eml, channel: "email", actor });
    expect(st.message).toMatchObject({ mailboxRole: "cha", direction: "out" }); expect(st.ingestJobQueued).toBe(false);
    const cha = await listMessages(ctx.db, { orgId: m.orgId, mailbox: "cha", limit: 10, offset: 0 }); expect(cha.rows).toHaveLength(1);
  });
});

describe("people decide: type and filing", () => {
  it("confirming a type re-reads the document as that type; filing to a new shipment moves it with its observations", async () => {
    const csv = Buffer.from("PO No.,Qty\nZZ-PO-1,10\n");
    const { doc } = await createDocument(ctx.db, { orgId: m.orgId, file: { fileName: "orders.csv", mime: "text/csv", bytes: csv }, channel: "upload", actor });
    await drain();
    const typed = await setDocType(ctx.db, { orgId: m.orgId, documentId: doc.id, docType: "PO", actor: user("u1") });
    expect(typed).toMatchObject({ docType: "PO", docTypeConfidence: 1 });
    const filed = await fileTo(ctx.db, { orgId: m.orgId, documentId: doc.id, choice: { newShipment: { title: "Gulf Souq test order", buyerPartyId: m.party.gulf } }, actor: user("u1") });
    expect(filed.shipmentRef).toMatch(/^SHP-1\d\d$/);
    const [row] = await ctx.db.select().from(shipments).where(eq(shipments.ref, filed.shipmentRef)); expect(row).toMatchObject({ status: "intake", buyerPartyId: m.party.gulf });
    expect((await ctx.db.select().from(documents).where(eq(documents.id, doc.id)))[0]).toMatchObject({ shipmentId: row.id, filing: { reason: "chosen by you" } });
    await expect(fileTo(ctx.db, { orgId: m.orgId, documentId: doc.id, choice: { shipment: "SHP-404" }, actor: user("u1") })).rejects.toMatchObject({ code: "E_NOT_FOUND" });
    await expect(setDocType(ctx.db, { orgId: m.orgId, documentId: "doc_missing", docType: "PO", actor: user("u1") })).rejects.toMatchObject({ code: "E_NOT_FOUND" });
  }, 60_000);
  it("the inbox list shows unfiled documents only when asked", async () => {
    const all = await listDocuments(ctx.db, { orgId: m.orgId, limit: 100, offset: 0 });
    const unfiled = await listDocuments(ctx.db, { orgId: m.orgId, unfiled: true, limit: 100, offset: 0 });
    expect(all.rows.length).toBeGreaterThan(unfiled.rows.length); expect(unfiled.rows.every((d) => d.shipmentRef === null)).toBe(true);
    void and; void splitStaged;
  });
});
