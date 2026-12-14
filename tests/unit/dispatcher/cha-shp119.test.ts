import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { seedBasics, withTestDb } from "../helpers";
import { actions, documents, findings, observations } from "@/lib/db/schema";
import { checkChaChecklist } from "@/lib/agents/examiner/cha";
import { runCheck } from "@/lib/agents/examiner/check";
import { verifyFact } from "@/lib/core/facts";
import { newId } from "@/lib/core/ids";
import { sha256Hex } from "@/lib/core/hash";

// Owner, 13 Dec: SHP-119 gets its own CHA round (checklist back + call), like SHP-118.
const ctx = withTestDb();
const record = JSON.parse(readFileSync("data/fixtures/shipments/SHP-119/facts.json", "utf8")).facts as Record<string, unknown>;
const golden = JSON.parse(readFileSync("data/golden/SHP-119/06-chk.pdf.json", "utf8")) as { facts: Record<string, { raw: string; value: unknown }> };

async function shp119(ref: string) {
  const { orgId, shipmentId } = await seedBasics(ctx.db, ref);
  const ci = newId("document");
  await ctx.db.insert(documents).values({ id: ci, orgId, shipmentId, channel: "email", docType: "CI", status: "read", fileName: "02-ci.pdf", mime: "application/pdf", bytes: 10, sha256: sha256Hex(ref) });
  for (const [key, value] of Object.entries(record)) {
    const obs = newId("observation");
    await ctx.db.insert(observations).values({ id: obs, orgId, shipmentId, documentId: ci, factKey: key, raw: String(value), value: value as never, confidence: 0.95, grounded: true, evidence: [{ kind: "pdf", documentId: ci, page: 1, bbox: [10, 10, 80, 20], tokenIds: ["t1"] }], readers: ["text"] });
    await verifyFact(ctx.db, { orgId, shipmentId, key, value, authority: "CI", changedBy: "agent:test", sourceObservationId: obs });
  }
  const chk = newId("document");
  await ctx.db.insert(documents).values({ id: chk, orgId, shipmentId, channel: "email", docType: "CHK", status: "read", fileName: "06-chk.pdf", mime: "application/pdf", bytes: 10, sha256: sha256Hex(chk) });
  for (const [factKey, f] of Object.entries(golden.facts)) {
    await ctx.db.insert(observations).values({ id: newId("observation"), orgId, shipmentId, documentId: chk, factKey, raw: f.raw, value: f.value as never, confidence: 0.95, grounded: true, evidence: [{ kind: "pdf", documentId: chk, page: 1, bbox: [10, 10, 80, 20], tokenIds: ["t1"] }], readers: ["text"] });
  }
  return { orgId, shipmentId, chk };
}

describe("06-chk.pdf against the SHP-119 record", () => {
  it("raises CHA-001 (KGS for NOS) + SCH-001 (no RoDTEP line), two corrections and one action; nothing else", async () => {
    const s = await shp119("SHP-719");
    const r = await checkChaChecklist(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, documentId: s.chk });
    const all = await ctx.db.select().from(findings).where(eq(findings.shipmentId, s.shipmentId));
    expect(all.map((f) => f.ruleId).sort()).toEqual(["CHA-001", "SCH-001"]);
    expect(r.corrections.map((c) => [c.chaValue, c.correctValue])).toEqual([["KGS", "NOS"], ["missing", expect.stringMatching(/RoDTEP/)]]);
    const pending = await ctx.db.select().from(actions).where(and(eq(actions.shipmentId, s.shipmentId), eq(actions.type, "send_cha_corrections"), eq(actions.status, "pending")));
    expect(pending).toHaveLength(1);
    expect(pending[0].summary).toMatch(/2 corrections for invoice EXP\/119/);
  });

  it("a bare checklist e-mail (no units, no scheme lines) raises nothing, and the check uses the real checklist", async () => {
    const s = await shp119("SHP-819");
    // the e-mail it came in: filed as CHK, only a body note, newer than the PDF (live SHP-119, 13 Dec)
    const mail = newId("document");
    await ctx.db.insert(documents).values({ id: mail, orgId: s.orgId, shipmentId: s.shipmentId, channel: "email", docType: "CHK", status: "read", fileName: "Customs checklist for SHP-819.eml", mime: "message/rfc822", bytes: 10, sha256: sha256Hex(mail), createdAt: new Date(Date.now() + 60_000) });
    await ctx.db.insert(observations).values({ id: newId("observation"), orgId: s.orgId, shipmentId: s.shipmentId, documentId: mail, factKey: "ref.invoice_no", raw: "EXP/119", value: "EXP/119" as never, confidence: 0.9, grounded: true, evidence: [{ kind: "email", documentId: mail, line: 1 }] as never, readers: ["text"] });
    const bare = await checkChaChecklist(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId, documentId: mail });
    expect(bare.corrections).toEqual([]);
    expect(await ctx.db.select().from(findings).where(eq(findings.shipmentId, s.shipmentId))).toHaveLength(0);
    // the full check picks the PDF, not the newer e-mail
    await runCheck(ctx.db, { orgId: s.orgId, shipmentId: s.shipmentId });
    const cha = (await ctx.db.select().from(findings).where(eq(findings.shipmentId, s.shipmentId))).filter((f) => /^(CHA|SCH)-001$/.test(f.ruleId));
    expect(cha.map((f) => f.ruleId).sort()).toEqual(["CHA-001", "SCH-001"]);
    expect(cha.find((f) => f.ruleId === "SCH-001")!.message).toMatch(/RoDTEP/);
  });
});
