import { describe, expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import { eq } from "drizzle-orm";
import { withTestDb, seedBasics } from "../helpers";
import { allowList, assertAllowedRecipients, roleOfRecipients, sendMail, smtpConfigured } from "@/lib/channels/email-out";
import { chaCorrections, ownerEscalation, shipAdvice, handoff, esc } from "@/lib/channels/email-templates";
import { auditEvents, messages } from "@/lib/db/schema";

const ctx = withTestDb();
const env = { MAIL_ALLOWLIST: "Abhi+cha@Example.com, abhi+buyer@example.com ,abhi+niryatiq@example.com", IMAP_USER: "abhi@example.com" };
const json = () => nodemailer.createTransport({ jsonTransport: true });
const spy = () => { const t = json(); const send = vi.spyOn(t, "sendMail"); return { t, send }; };

describe("allow-list (TH-05)", () => {
  it("is exact and case-insensitive; a plus-address is a different address", () => {
    expect([...allowList(env)].sort()).toEqual(["abhi+buyer@example.com", "abhi+cha@example.com", "abhi+niryatiq@example.com"]);
    expect(assertAllowedRecipients(["ABHI+CHA@example.com"], env)).toEqual(["ABHI+CHA@example.com"]);
    expect(() => assertAllowedRecipients(["abhi@example.com"], env)).toThrowError(expect.objectContaining({ code: "E_NOT_ALLOWED_RECIPIENT" }));
    expect(() => assertAllowedRecipients(["abhi+cha@example.com.evil.io"], env)).toThrow();
  });
  it("an empty or missing list allows nothing", () => {
    expect(() => assertAllowedRecipients(["a@b.co"], {})).toThrowError(expect.objectContaining({ code: "E_NOT_ALLOWED_RECIPIENT" }));
    expect(() => assertAllowedRecipients([], env)).toThrowError(expect.objectContaining({ code: "E_VALIDATION" }));
  });
  it("one refused recipient refuses the whole message and the error lists the refused ones", () => {
    try { assertAllowedRecipients(["abhi+cha@example.com", "stranger@evil.io"], env); expect.unreachable(); } catch (e) { expect(e).toMatchObject({ code: "E_NOT_ALLOWED_RECIPIENT", status: 422, details: { rejected: ["stranger@evil.io"] } }); }
  });
  it("rejects malformed addresses and header injection; caps recipients at 5", () => {
    for (const bad of ["not-an-address", "a@b", "x@y.co\nBcc: evil@evil.io", "<x@y.co>", "a b@c.co"]) expect(() => assertAllowedRecipients([bad], env), bad).toThrowError(expect.objectContaining({ code: "E_VALIDATION" }));
    expect(() => assertAllowedRecipients(Array(6).fill("abhi+cha@example.com"), env)).toThrowError(expect.objectContaining({ code: "E_VALIDATION" }));
  });
  it("role comes from the plus tag", () => { expect(roleOfRecipients(["a+cha@x.co"])).toBe("cha"); expect(roleOfRecipients(["a+buyer@x.co"])).toBe("buyer"); expect(roleOfRecipients(["a@x.co"])).toBe("exporter"); });
});

describe("sendMail", () => {
  it("sends to an allow-listed address, stores the message (direction out, role cha) and writes an audit event", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-501");
    const { t, send } = spy();
    const r = await sendMail(ctx.db, { orgId, shipmentId, to: ["abhi+cha@example.com"], subject: "SHP-501: corrections", text: "hello", html: "<p>hello</p>", templateId: "cha-corrections" }, { transport: t, env });
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0]).toMatchObject({ to: ["abhi+cha@example.com"], subject: "SHP-501: corrections", from: "NiryatIQ <abhi@example.com>" });
    expect(r.role).toBe("cha");
    const [m] = await ctx.db.select().from(messages).where(eq(messages.shipmentId, shipmentId));
    expect(m).toMatchObject({ direction: "out", channel: "email", mailboxRole: "cha", from: "abhi@example.com", to: ["abhi+cha@example.com"], subject: "SHP-501: corrections" });
    expect((await ctx.db.select().from(auditEvents).where(eq(auditEvents.shipmentId, shipmentId))).map((e) => e.type)).toContain("message.sent");
  });
  it("a refused recipient sends nothing and stores nothing", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-502");
    const { t, send } = spy();
    await expect(sendMail(ctx.db, { orgId, shipmentId, to: ["someone@else.io"], subject: "x", text: "y", templateId: "t" }, { transport: t, env })).rejects.toMatchObject({ code: "E_NOT_ALLOWED_RECIPIENT" });
    expect(send).not.toHaveBeenCalled();
    expect(await ctx.db.select().from(messages).where(eq(messages.shipmentId, shipmentId))).toHaveLength(0);
  });
  it("line breaks in the subject cannot add headers; an empty subject is refused", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-503");
    const { t, send } = spy();
    await sendMail(ctx.db, { orgId, shipmentId, to: ["abhi+buyer@example.com"], subject: "Hi\r\nBcc: evil@evil.io", text: "y", templateId: "t" }, { transport: t, env });
    expect(send.mock.calls[0][0].subject).toBe("Hi Bcc: evil@evil.io");
    await expect(sendMail(ctx.db, { orgId, shipmentId, to: ["abhi+buyer@example.com"], subject: " \r\n ", text: "y", templateId: "t" }, { transport: t, env })).rejects.toMatchObject({ code: "E_VALIDATION" });
  });
  it("without SMTP settings and without an injected transport the failure is plain, not a crash", async () => {
    const { orgId, shipmentId } = await seedBasics(ctx.db, "SHP-504");
    expect(smtpConfigured({})).toBe(false);
    await expect(sendMail(ctx.db, { orgId, shipmentId, to: ["abhi+cha@example.com"], subject: "x", text: "y", templateId: "t" }, { env })).rejects.toThrowError(/Email is not set up/);
  });
});

describe("templates", () => {
  it("corrections: a table row per field, with the right sentence, and HTML is escaped", () => {
    const r = chaCorrections({ shipmentRef: "SHP-118", invoiceNo: "EXP/118", chaName: "Kumar Clearing", exporterName: "Ramesh Exports", rows: [{ field: "Unit (UQC)", chaValue: "KGS", correctValue: "PCS", evidence: "03-pl.xlsx H14" }, { field: "Note", chaValue: "<script>alert(1)</script>", correctValue: "x" }] });
    expect(r.subject).toBe("SHP-118 (invoice EXP/118): 2 corrections to the shipping bill checklist");
    expect(r.text).toContain('1. Unit (UQC): checklist says "KGS", should be "PCS" (source: 03-pl.xlsx H14)');
    expect(r.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;"); expect(r.html).not.toContain("<script>");
  });
  it("owner escalation names the deadline; ship advice skips empty rows; handoff carries the link", () => {
    expect(ownerEscalation({ shipmentRef: "SHP-118", summary: "Send 2 corrections.", deadlineLabel: "SI cut-off", hoursLeft: 5.2 }).text).toContain("SI cut-off in 5 h.");
    const a = shipAdvice({ shipmentRef: "SHP-118", buyerName: "Thames", etd: "2026-12-20", vessel: null });
    expect(a.text).toContain("Expected sailing (ETD): 2026-12-20"); expect(a.text).not.toContain("Vessel"); expect(a.text).toContain("Bill of lading no.: To follow");
    expect(handoff({ shipmentRef: "SHP-118", version: 2, summary: "s", link: "https://x/y" }).text).toContain("Download: https://x/y");
    expect(esc(`a&b<c>"d'`)).toBe("a&amp;b&lt;c&gt;&quot;d&#39;");
  });
});
