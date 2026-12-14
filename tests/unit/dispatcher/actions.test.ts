import { describe, expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import { and, eq } from "drizzle-orm";
import { withTestDb, seedBasics } from "../helpers";
import { heroShipment } from "../clerk/hero";
import { actions, findings, jobs, messages, parties, suggestions } from "@/lib/db/schema";
import { createAction } from "@/lib/core/approvals";
import { getFact, verifyFact } from "@/lib/core/facts";
import { newId } from "@/lib/core/ids";
import { approveAction, executeAction, listActions, rejectAction, runStrandedActions, toActionDto } from "@/lib/agents/dispatcher/actions";
import { generatePack } from "@/lib/agents/clerk/generate";
import { buildExchange } from "@/lib/agents/clerk/exchange";

const ctx = withTestDb();
const env = { MAIL_ALLOWLIST: "abhi+cha@example.com,abhi+buyer@example.com", IMAP_USER: "abhi@example.com" };
const mail = () => { const transport = nodemailer.createTransport({ jsonTransport: true }); const send = vi.spyOn(transport, "sendMail"); return { deps: { mail: { transport, env }, baseUrl: "https://niryatiqai.vercel.app/" }, send }; };

async function party(orgId: string, kind: "cha" | "buyer", name: string, emails: string[]) {
  const id = newId("party");
  await ctx.db.insert(parties).values({ id, orgId, kind, name, nameNorm: name.toLowerCase(), emails });
  return id;
}
async function finding(orgId: string, shipmentId: string, ruleId: string) {
  const id = newId("finding");
  await ctx.db.insert(findings).values({ id, orgId, shipmentId, ruleId, severity: "blocker", status: "open", message: ruleId, impact: { basis: "t", verified: true }, source: { label: "t", verified: true }, dedupeKey: `${ruleId}:x` });
  return id;
}
const corrections = [{ field: "Unit (UQC)", chaValue: "KGS", correctValue: "PCS", evidence: "03-pl.xlsx H14" }];

describe("approve then run (SPEC §9.3)", () => {
  it("send_cha_corrections: approval emails the CHA from the master, moves its findings to accepted, marks the action executed", async () => {
    const s = await heroShipment(ctx, "SHP-601");
    await party(s.orgId, "cha", "Kumar Clearing", ["abhi+cha@example.com"]);
    const f1 = await finding(s.orgId, s.shipmentId, "CHA-001"), f2 = await finding(s.orgId, s.shipmentId, "SCH-001");
    const { action } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_cha_corrections", summary: "Send 2 corrections to Kumar Clearing.", createdBy: "dispatcher", payload: { shipmentRef: "SHP-601", corrections, findingIds: [f1, f2] } });
    const { deps, send } = mail();
    const r = await approveAction(ctx.db, { actionId: action.id, orgId: s.orgId, channel: "app", userId: s.userId }, deps);
    expect(r.executed).toBe(true); expect(r.action.status).toBe("executed");
    expect(send).toHaveBeenCalledOnce();
    const sent = send.mock.calls[0][0] as { to: string[]; subject: string; text: string };
    expect(sent.to).toEqual(["abhi+cha@example.com"]); expect(sent.subject).toMatch(/SHP-601 \(invoice EXP\/118\): 1 correction/); expect(sent.text).toContain('checklist says "KGS", should be "PCS"');
    expect(sent.text).toContain("https://niryatiqai.vercel.app/app/s/SHP-601");
    expect((await ctx.db.select().from(findings).where(eq(findings.shipmentId, s.shipmentId))).map((f) => f.status)).toEqual(["accepted", "accepted"]);
    expect(await ctx.db.select().from(messages).where(eq(messages.shipmentId, s.shipmentId))).toHaveLength(1);
  });

  it("nothing runs before a human yes: executeAction on a pending action refuses; a second approval is E_ACTION_USED; an expired offer is E_ACTION_EXPIRED", async () => {
    const s = await heroShipment(ctx, "SHP-602");
    await party(s.orgId, "cha", "Kumar Clearing", ["abhi+cha@example.com"]);
    const { action } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_cha_corrections", summary: "x", createdBy: "dispatcher", payload: { shipmentRef: "SHP-602", corrections } });
    const { deps, send } = mail();
    await expect(executeAction(ctx.db, action.id, deps)).rejects.toMatchObject({ code: "E_ACTION_USED" });
    await approveAction(ctx.db, { actionId: action.id, orgId: s.orgId, channel: "app", userId: s.userId }, deps);
    await expect(approveAction(ctx.db, { actionId: action.id, orgId: s.orgId, channel: "app", userId: s.userId }, deps)).rejects.toMatchObject({ code: "E_ACTION_USED" });
    expect(send).toHaveBeenCalledOnce(); // the replay did not send a second email
    const { action: old } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_ship_advice", summary: "x", createdBy: "dispatcher" });
    await ctx.db.update(actions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(actions.id, old.id));
    await expect(approveAction(ctx.db, { actionId: old.id, orgId: s.orgId, channel: "app", userId: s.userId }, deps)).rejects.toMatchObject({ code: "E_ACTION_EXPIRED" });
  });

  it("another organisation's action is 'not found', for approve and reject", async () => {
    const s = await heroShipment(ctx, "SHP-603");
    const { action } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_ship_advice", summary: "x", createdBy: "dispatcher" });
    await expect(approveAction(ctx.db, { actionId: action.id, orgId: "org_other", channel: "api" }, mail().deps)).rejects.toMatchObject({ code: "E_NOT_FOUND" });
    await expect(rejectAction(ctx.db, { actionId: action.id, orgId: "org_other", channel: "api" })).rejects.toMatchObject({ code: "E_NOT_FOUND" });
    expect((await ctx.db.select().from(actions).where(eq(actions.id, action.id)))[0].status).toBe("pending");
  });

  it("reject sends nothing, keeps the findings open, and is single use", async () => {
    const s = await heroShipment(ctx, "SHP-604");
    await party(s.orgId, "cha", "Kumar Clearing", ["abhi+cha@example.com"]);
    const f = await finding(s.orgId, s.shipmentId, "CHA-001");
    const { action } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_cha_corrections", summary: "x", createdBy: "dispatcher", payload: { shipmentRef: "SHP-604", corrections, findingIds: [f] } });
    const { send } = mail();
    const r = await rejectAction(ctx.db, { actionId: action.id, orgId: s.orgId, channel: "app", userId: s.userId, reason: "I will call them" });
    expect(r.action.status).toBe("rejected"); expect(send).not.toHaveBeenCalled();
    expect((await ctx.db.select().from(findings).where(eq(findings.id, f)))[0].status).toBe("open");
    await expect(rejectAction(ctx.db, { actionId: action.id, orgId: s.orgId, channel: "app" })).rejects.toMatchObject({ code: "E_ACTION_USED" });
  });

  it("an executor failure becomes status failed with a code, and the findings stay open (recipient off the allow-list)", async () => {
    const s = await heroShipment(ctx, "SHP-605");
    await party(s.orgId, "cha", "Kumar Clearing", ["someone@not-allowed.io"]);
    const f = await finding(s.orgId, s.shipmentId, "CHA-001");
    const { action } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_cha_corrections", summary: "x", createdBy: "dispatcher", payload: { shipmentRef: "SHP-605", corrections, findingIds: [f] } });
    const { deps, send } = mail();
    const r = await approveAction(ctx.db, { actionId: action.id, orgId: s.orgId, channel: "app", userId: s.userId }, deps);
    expect(r).toMatchObject({ executed: false, errorCode: "E_NOT_ALLOWED_RECIPIENT" }); expect(r.action.status).toBe("failed"); expect(r.action.errorCode).toBe("E_NOT_ALLOWED_RECIPIENT");
    expect(send).not.toHaveBeenCalled(); expect((await ctx.db.select().from(findings).where(eq(findings.id, f)))[0].status).toBe("open");
  });

  it("no CHA address on file is a plain validation failure, not a crash", async () => {
    const s = await heroShipment(ctx, "SHP-606");
    const { action } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_cha_corrections", summary: "x", createdBy: "dispatcher", payload: { shipmentRef: "SHP-606", corrections } });
    const r = await approveAction(ctx.db, { actionId: action.id, orgId: s.orgId, channel: "app", userId: s.userId }, mail().deps);
    expect(r).toMatchObject({ executed: false, errorCode: "E_VALIDATION" });
  });
});

describe("the other executors", () => {
  it("apply_suggestion writes the verified fact, accepts the suggestion and the finding, and asks the Examiner to look again", async () => {
    const { orgId, userId, shipmentId } = await seedBasics(ctx.db, "SHP-610");
    await verifyFact(ctx.db, { orgId, shipmentId, key: "totals.qty", value: "4800", authority: "PL", changedBy: "agent:test" });
    const fid = await finding(orgId, shipmentId, "QTY-001");
    const sid = newId("suggestion");
    await ctx.db.insert(suggestions).values({ id: sid, findingId: fid, factKey: "totals.qty", proposed: "5000", authority: { docType: "PL", reason: "r" }, effect: { regenerates: [], notifies: [] } });
    const { action } = await createAction(ctx.db, { orgId, shipmentId, type: "apply_suggestion", summary: "Set quantity to 5,000.", createdBy: "examiner", payload: { factKey: "totals.qty", value: "5000", authority: "PL", findingId: fid, suggestionId: sid } });
    const r = await approveAction(ctx.db, { actionId: action.id, orgId, channel: "app", userId }, mail().deps);
    expect(r.executed).toBe(true);
    expect((await getFact(ctx.db, shipmentId, "totals.qty"))).toMatchObject({ value: "5000", status: "verified", verifiedBy: `approval:${action.id}` });
    expect((await ctx.db.select().from(suggestions).where(eq(suggestions.id, sid)))[0].status).toBe("accepted");
    expect((await ctx.db.select().from(findings).where(eq(findings.id, fid)))[0].status).toBe("accepted");
    expect((await ctx.db.select().from(jobs)).some((j) => j.kind === "examiner.check" && (j.payload as { shipmentId?: string }).shipmentId === shipmentId)).toBe(true);
  });

  it("generate_pack respects the gate: blocked while a blocker is open, queued once it is clear", async () => {
    const s = await heroShipment(ctx, "SHP-611");
    const f = await finding(s.orgId, s.shipmentId, "QTY-001");
    const mk = () => createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "generate_pack", summary: "Generate the pack.", createdBy: "clerk" });
    const a1 = (await mk()).action;
    expect(await approveAction(ctx.db, { actionId: a1.id, orgId: s.orgId, channel: "app", userId: s.userId }, mail().deps)).toMatchObject({ executed: false, errorCode: "E_BLOCKERS_OPEN" });
    await ctx.db.update(findings).set({ status: "resolved" }).where(eq(findings.id, f));
    const a2 = (await mk()).action;
    expect((await approveAction(ctx.db, { actionId: a2.id, orgId: s.orgId, channel: "app", userId: s.userId }, mail().deps)).executed).toBe(true);
    expect((await ctx.db.select().from(jobs)).some((j) => j.kind === "clerk.generate" && (j.payload as { shipmentId?: string }).shipmentId === s.shipmentId)).toBe(true);
  });

  it("send_ship_advice mails the buyer's master address with facts only", async () => {
    const s = await heroShipment(ctx, "SHP-612");
    await party(s.orgId, "buyer", "Thames Street Apparel Ltd", ["abhi+buyer@example.com"]);
    const { action } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_ship_advice", summary: "Send shipping advice.", createdBy: "dispatcher" });
    const { deps, send } = mail();
    expect((await approveAction(ctx.db, { actionId: action.id, orgId: s.orgId, channel: "app", userId: s.userId }, deps)).executed).toBe(true);
    const m = send.mock.calls[0][0] as { to: string[]; text: string; subject: string };
    expect(m.to).toEqual(["abhi+buyer@example.com"]); expect(m.subject).toContain("TSA-PO-7781"); expect(m.text).toContain("Vessel / voyage: MV Kaveri Star / 650W"); expect(m.text).toContain("Expected sailing (ETD): 2026-12-20");
  });

  it("handoff_exchange (real Clerk flow): approval locks the facts and emails the CHA the package link", async () => {
    const s = await heroShipment(ctx, "SHP-613");
    await party(s.orgId, "cha", "Kumar Clearing", ["abhi+cha@example.com"]);
    await generatePack(ctx.db, s);
    const b = await buildExchange(ctx.db, s);
    const { deps, send } = mail();
    const r = await approveAction(ctx.db, { actionId: b.actionId!, orgId: s.orgId, channel: "app", userId: s.userId }, deps);
    expect(r.executed).toBe(true);
    const m = send.mock.calls[0][0] as { to: string[]; subject: string; text: string };
    expect(m.to).toEqual(["abhi+cha@example.com"]); expect(m.subject).toBe("SHP-613: exchange package v1"); expect(m.text).toContain("https://niryatiqai.vercel.app/app/s/SHP-613/pack");
    expect((await getFact(ctx.db, s.shipmentId, "ref.invoice_no"))!.status).toBe("locked");
  }, 180_000);
});

describe("listing", () => {
  it("filters by status and shipment, newest first, and sweeps expired offers", async () => {
    const a = await seedBasics(ctx.db, "SHP-620"), b = await seedBasics(ctx.db, "SHP-621");
    const x = await createAction(ctx.db, { orgId: a.orgId, shipmentId: a.shipmentId, type: "send_ship_advice", summary: "first", createdBy: "d" });
    await createAction(ctx.db, { orgId: a.orgId, shipmentId: a.shipmentId, type: "generate_pack", summary: "second", createdBy: "d" });
    await createAction(ctx.db, { orgId: b.orgId, shipmentId: b.shipmentId, type: "generate_pack", summary: "other org", createdBy: "d" });
    await ctx.db.update(actions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(actions.id, x.action.id));
    const pending = await listActions(ctx.db, a.orgId, { status: "pending", shipmentRef: "SHP-620" });
    expect(pending.map((p) => p.summary)).toEqual(["second"]);
    expect((await listActions(ctx.db, a.orgId, { status: "expired" })).map((p) => p.summary)).toEqual(["first"]);
    expect((await listActions(ctx.db, a.orgId, { shipmentRef: "SHP-NOPE" }))).toEqual([]);
    expect(pending[0]).toMatchObject({ type: "generate_pack", status: "pending", shipmentRef: "SHP-620", ladder: { step: "in_app", nextAt: null }, decidedChannel: null });
    expect(toActionDto(x.action, "SHP-620").createdBy).toBe("d");
  });

  it("an approved action that never ran is run once more by the sweep", async () => {
    const s = await heroShipment(ctx, "SHP-622");
    await party(s.orgId, "buyer", "Thames Street Apparel Ltd", ["abhi+buyer@example.com"]);
    const { action } = await createAction(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, type: "send_ship_advice", summary: "x", createdBy: "d" });
    const { decideAction } = await import("@/lib/core/approvals");
    await decideAction(ctx.db, { actionId: action.id, decision: "approve", channel: "app", userId: s.userId });
    await ctx.db.update(actions).set({ decidedAt: new Date(Date.now() - 5 * 60_000) }).where(eq(actions.id, action.id));
    const { deps, send } = mail();
    expect(await runStrandedActions(ctx.db, s.orgId, deps)).toBe(1);
    expect(send).toHaveBeenCalledOnce();
    expect(await runStrandedActions(ctx.db, s.orgId, deps)).toBe(0);
    void and;
  });
});
