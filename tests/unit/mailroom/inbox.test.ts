import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildEml } from "../../../tools/fixtures/eml";
import { seedMasters } from "../../../tools/seed/masters";
import { __setMailSource, isForUs, type MailSource } from "@/lib/channels/email-in";
import { assertAllowed, buildDemoEmail, fixtureFiles, inboxAddress, sendDemoEmail, DEMO_STEPS } from "@/lib/channels/demo-mail";
import { registerHandlers } from "@/lib/agents/mailroom/register";
import { createRegistry, runJobs } from "@/lib/pipeline/orchestrator";
import { enqueue } from "@/lib/core/jobs";
import { messages } from "@/lib/db/schema";
import { withTestDb } from "../helpers";

const ctx = withTestDb();
const env = { ...process.env };
afterEach(() => { process.env = { ...env }; __setMailSource(null); });

describe("inbox polling (SPEC §9.4)", () => {
  it("takes only mail for our plus-addresses, reads it once, and tells the source how far back to look", async () => {
    const m = await seedMasters(ctx.db);
    const mk = (to: string, id: string) => buildEml({ from: "Hanami Trading <o@hanami.example>", to, subject: `Order ${id}`, date: "Wed, 18 Nov 2026 10:12:00 +0000", messageId: `<${id}@h>`, text: "PO No.: HT-1" });
    const asked: Date[] = [];
    const src: MailSource = { async fetchSince(since) { asked.push(since); return [
      { uid: 1, raw: mk("desk+niryatiq@ramesh.example", "a"), to: ["desk+niryatiq@ramesh.example"], date: null },
      { uid: 2, raw: mk("desk@ramesh.example", "b"), to: ["desk@ramesh.example"], date: null }, // ordinary mail in the same inbox: not ours
      { uid: 3, raw: mk("desk+cha@ramesh.example", "c"), to: ["desk+cha@ramesh.example"], date: null },
    ]; } };
    __setMailSource(src);
    const reg = createRegistry(); registerHandlers(reg);
    await enqueue(ctx.db, { kind: "mailroom.poll", payload: { orgId: m.orgId } });
    await runJobs(ctx.db, reg, { budgetMs: 30_000, kinds: ["mailroom.poll"] });
    expect((await ctx.db.select().from(messages)).map((x) => x.messageId).sort()).toEqual(["<a@h>", "<c@h>"]);
    await enqueue(ctx.db, { kind: "mailroom.poll", payload: { orgId: m.orgId } });
    await runJobs(ctx.db, reg, { budgetMs: 30_000, kinds: ["mailroom.poll"] });
    expect(await ctx.db.select().from(messages)).toHaveLength(2); // the same mail again changes nothing
    expect(asked).toHaveLength(2); expect(asked[1].toISOString().slice(0, 10)).toBe("2026-11-17"); // newest stored message minus one day of overlap
  });
  it("isForUs matches +niryatiq / +cha / +buyer only", () => {
    expect(isForUs(["a+niryatiq@x.com"])).toBe(true); expect(isForUs(["A+CHA@x.com"])).toBe(true); expect(isForUs(["a@x.com", "b+news@x.com"])).toBe(false);
  });
  it("the IMAP source can never change the mailbox: it opens the folder read-only and never marks mail seen", () => {
    const src = readFileSync("src/lib/channels/email-in.ts", "utf8");
    expect(src).toMatch(/getMailboxLock\([^)]*readOnly: true/); expect(src).not.toMatch(/messageFlagsAdd|messageDelete|messageMove|\\Seen/);
  });
});

describe("demo e-mail (pnpm demo:send)", () => {
  it("only mails addresses on the allow-list, compared without the +tag", () => {
    process.env.MAIL_ALLOWLIST = "owner@gmail.example, other@x.example";
    expect(() => assertAllowed(["owner+niryatiq@gmail.example"])).not.toThrow();
    expect(() => assertAllowed(["owner@gmail.example", "stranger@gmail.example"])).toThrow(/allow-list/);
    process.env.MAIL_ALLOWLIST = "";
    expect(() => assertAllowed(["owner@gmail.example"])).toThrow(/allow-list/); // empty list = nobody
  });
  it("every step builds a real message from the fixtures; the dry run sends nothing", async () => {
    process.env.IMAP_USER = "owner@gmail.example"; process.env.MAIL_ALLOWLIST = "owner@gmail.example";
    expect(inboxAddress()).toBe("owner+niryatiq@gmail.example");
    for (const step of DEMO_STEPS) {
      const b = await buildDemoEmail(step); expect(b.to).toBe("owner+niryatiq@gmail.example"); expect(b.headers["X-NQ-Party"]).toMatch(/:/); expect(b.subject.length).toBeGreaterThan(3);
      const r = await sendDemoEmail(step, { dryRun: true }); expect(r.sent).toBe(false);
    }
    expect((await buildDemoEmail("po")).text).toMatch(/TSA-PO-7781/);
    expect((await buildDemoEmail("docs")).attachments).toHaveLength(6);
  });
  it("a real send only goes to an allowed address; with no mail set up the message is still built for local delivery", async () => {
    process.env.IMAP_USER = "owner@gmail.example"; process.env.SMTP_HOST = "smtp.example"; process.env.IMAP_APP_PASSWORD = "x".repeat(16); process.env.MAIL_ALLOWLIST = "someone-else@x.example";
    await expect(sendDemoEmail("po", { dryRun: true })).rejects.toMatchObject({ code: "E_FORBIDDEN" });
    delete process.env.IMAP_USER; delete process.env.SMTP_HOST;
    const local = await sendDemoEmail("po", { dryRun: true });
    expect(local).toMatchObject({ sent: false, to: "demo+niryatiq@niryatiq.invalid" });
    expect(local.raw.toString("utf8")).toMatch(/Message-ID: <nq-demo-po-/i);
  });
  it("demo.load leaves out what arrives later in the story (the CHA checklist)", async () => {
    expect((await fixtureFiles("SHP-118")).map((f) => f.fileName)).not.toContain("09-chk.pdf");
  });
  it("demo.load only knows the three demo shipments (no path tricks)", async () => {
    expect((await fixtureFiles("SHP-119")).length).toBeGreaterThanOrEqual(5);
    for (const bad of ["../SHP-118", "SHP-999", "SHP-118/../..", "x"]) await expect(fixtureFiles(bad)).rejects.toMatchObject({ code: "E_NOT_FOUND" });
  });
});
