import { describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { withTestDb } from "../helpers";
import { heroShipment, eventTypes } from "./hero";
import { exchangePackages, shipments } from "@/lib/db/schema";
import { getFact, putFact, proposeFact } from "@/lib/core/facts";
import { decideAction } from "@/lib/core/approvals";
import { actions } from "@/lib/db/schema";
import { generatePack } from "@/lib/agents/clerk/generate";
import { buildExchange } from "@/lib/agents/clerk/exchange";
import { executeHandoff } from "@/lib/agents/clerk/handoff";
import { getExchange, getPack } from "@/lib/agents/clerk/read";
import { registerHandlers, HANDLED_KINDS, OWNED_KINDS } from "@/lib/agents/clerk/register";
import { createRegistry } from "@/lib/pipeline/orchestrator";

const ctx = withTestDb();

describe("handoff (P6.4)", () => {
  it("approve -> executeHandoff locks the verified facts, marks the package sent, moves status, emails the allow-listed CHA once", async () => {
    const s = await heroShipment(ctx, "SHP-230");
    await ctx.db.update(shipments).set({ status: "go" }).where(eq(shipments.id, s.shipmentId));
    await generatePack(ctx.db, s);
    const b = await buildExchange(ctx.db, s);
    const { action } = await decideAction(ctx.db, { actionId: b.actionId!, decision: "approve", channel: "app", userId: s.userId });
    const send = vi.fn(async () => {});
    const r = await executeHandoff(ctx.db, action, { sendEmail: send, chaEmails: ["cha+niryatiq@example.com"], baseUrl: "https://niryatiqai.vercel.app/" });
    expect(r.emailed).toBe(true); expect(r.lockedFacts).toBeGreaterThan(50);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0]).toMatchObject([{ to: ["cha+niryatiq@example.com"], link: expect.stringMatching(/^https:\/\/niryatiqai\.vercel\.app\/app\/s\/[^/]+\/pack$/), packageVersion: 1 }]);
    expect((await getFact(ctx.db, s.shipmentId, "ref.invoice_no"))!.status).toBe("locked");
    expect((await ctx.db.select().from(exchangePackages).where(eq(exchangePackages.id, b.packageId)))[0].sentActionId).toBe(action.id);
    expect((await ctx.db.select().from(shipments).where(eq(shipments.id, s.shipmentId)))[0].status).toBe("handed_off");
    expect(await eventTypes(ctx, s.shipmentId)).toContain("handoff.ready");
    expect((await getExchange(ctx.db, s.shipmentId))!.manifest).toMatchObject({ sent: true });
  }, 180_000);

  it("a locked fact refuses a plain change; a forced change makes needsRegen, pack v2 and package v2 with 'what changed'; the old offer is superseded", async () => {
    const s = await heroShipment(ctx, "SHP-231");
    await generatePack(ctx.db, s);
    const v1 = await buildExchange(ctx.db, s);
    const { action } = await decideAction(ctx.db, { actionId: v1.actionId!, decision: "approve", channel: "app", userId: s.userId });
    await executeHandoff(ctx.db, action);
    await expect(putFact(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, key: "totals.gross_kg", value: "1850", status: "verified", authority: "PL", changedBy: "user" })).rejects.toMatchObject({ code: "E_FORBIDDEN" });
    await putFact(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, key: "totals.gross_kg", value: "1850", status: "verified", authority: "PL", changedBy: "user", force: true });
    expect((await getPack(ctx.db, s.shipmentId)).needsRegen).toBe(true);
    await generatePack(ctx.db, s);
    const v2 = await buildExchange(ctx.db, s);
    expect(v2.version).toBe(2);
    expect(v2.changes).toEqual([{ key: "totals.gross_kg", from: "1840", to: "1850" }]);
    expect((await getExchange(ctx.db, s.shipmentId))!.manifest).toMatchObject({ version: 2, changes: [{ key: "totals.gross_kg", from: "1840", to: "1850" }], sent: false });
    const [a2] = await ctx.db.select().from(actions).where(eq(actions.id, v2.actionId!));
    expect(a2.summary).toMatch(/exchange package v2 \(1 change since the last one\)/);
  }, 300_000);

  it("a missing package id is a clear error", async () => {
    const s = await heroShipment(ctx, "SHP-232");
    await expect(executeHandoff(ctx.db, { id: "a", orgId: s.orgId, shipmentId: s.shipmentId, payload: {}, summary: "x" })).rejects.toMatchObject({ code: "E_VALIDATION" });
    void proposeFact;
  });
});

describe("registration", () => {
  it("handles exactly clerk.generate and clerk.exchange", () => {
    expect([...HANDLED_KINDS]).toEqual(["clerk.generate", "clerk.exchange"]); expect([...OWNED_KINDS]).toEqual(["clerk.generate", "clerk.exchange"]);
    const reg = createRegistry(); registerHandlers(reg); expect(reg.kinds().sort()).toEqual(["clerk.exchange", "clerk.generate"]);
  });
});

