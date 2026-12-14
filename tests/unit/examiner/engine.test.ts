import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { alignLines, similarity } from "@/lib/agents/examiner/align";
import { runExaminer } from "@/lib/agents/examiner/engine";
import { impactOf } from "@/lib/agents/examiner/impact";
import { closeOcr } from "@/lib/agents/reader/scan";
import { compareObservation } from "@/lib/canon/fields";
import { snapshotFor } from "../../../evals/snapshot";
import type { Snapshot } from "@/lib/agents/examiner/types";
import { line, S1, snapOf } from "./helpers";

let hero: Snapshot, heroRun: ReturnType<typeof runExaminer>;
beforeAll(async () => { hero = (await snapshotFor("SHP-118")).snap; heroRun = runExaminer(hero); }, 120_000);
afterAll(async () => { await closeOcr(); });
const doc = (t: string) => hero.docs.find((d) => d.docType === t)!;

describe("P4.1 line alignment", () => {
  it("SHP-118: PO, CI, PL, SI, LC, GST invoice, supplier bill and checklist line up in exactly 2 groups", () => {
    expect(heroRun.groups).toHaveLength(2);
    expect(heroRun.groups.map((g) => g.members.length)).toEqual([8, 8]); // PO, CI, PL, SI, LC, GSTINV, CHK and the mill's own bill (photo)
  });
  it("an extra line that is only on the PO gets its own group", () => {
    const s = snapOf([{ type: "PO", facts: { ...line(0, { ...S1, qty: "100" }), ...line(1, { style_no: "TS-9", description: "Wool scarf grey", qty: "5" }) } }, { type: "CI", facts: line(0, { ...S1, qty: "100" }) }]);
    const g = alignLines(s.docs, s.obs);
    expect(g).toHaveLength(2); expect(g[1].members).toHaveLength(1);
  });
  it("two different style numbers are never the same product, however alike the descriptions", () => expect(similarity({ documentId: "a", lineNo: 0, style: "TS-1", description: "Cotton T-shirt", hs6: "610910", qty: "5" }, { documentId: "b", lineNo: 0, style: "TS-2", description: "Cotton T-shirt", hs6: "610910", qty: "5" })).toBe(0));
  it("a line is not punished for what its document never prints (no style no. on the checklist)", () => expect(similarity({ documentId: "a", lineNo: 0, style: "TS-1", description: "Cotton T-shirt white 180 GSM", hs6: "610910", qty: "5" }, { documentId: "b", lineNo: 0, style: null, description: "Cotton T-shirt white 180 GSM", hs6: "610910", qty: "5" })).toBeGreaterThanOrEqual(0.8));
  it("groups are sticky: a late document never renumbers lines that exist", () => {
    const s1 = snapOf([{ type: "CI", facts: { ...line(0, { ...S1, qty: "5" }), ...line(1, { style_no: "TS-2", description: "Hooded sweatshirt navy fleece", qty: "7" }) } }]);
    const first = alignLines(s1.docs, s1.obs);
    const s2 = snapOf([{ type: "CI", facts: { ...line(0, { ...S1, qty: "5" }), ...line(1, { style_no: "TS-2", description: "Hooded sweatshirt navy fleece", qty: "7" }) } }, { type: "PO", facts: { ...line(0, { style_no: "TS-2", description: "Hooded sweatshirt navy fleece", qty: "7" }), ...line(1, { ...S1, qty: "5" }) } }]);
    const withPrev = alignLines(s2.docs, s2.obs, first.map((g) => ({ ...g, members: g.members.map((m) => ({ ...m, documentId: s2.docs[0].id })) })));
    expect(withPrev.map((g) => g.idx)).toEqual([0, 1]);
    expect(withPrev[0].members.find((m) => m.documentId === s2.docs[1].id)?.lineNo).toBe(1); // PO line 2 joined CI line 1's group, not the other way round
  });
});

describe("P4.2 verdicts and the truth record", () => {
  it("port names written differently are close; 1,840 vs 1,480 is a mismatch; formatting is not a difference", () => {
    expect(compareObservation("ship.port_loading", { raw: "Tuticorin", value: "INTUT" }, { raw: "V.O. Chidambaranar Port, Tuticorin", value: "INTUT" })).toMatch(/match|close/);
    expect(compareObservation("totals.gross_kg", { raw: "1,480", value: "1480" }, { raw: "1,840", value: "1840" })).toBe("mismatch");
    expect(compareObservation("totals.gross_kg", { raw: "1,840.000 KGS", value: "1840" }, { raw: "1840", value: "1840" })).toBe("match");
  });
  it("hero: the packing list is the document that is wrong about the total quantity", () => {
    const cells = heroRun.verdicts.filter((v) => v.factKey === "totals.qty");
    expect(cells.find((v) => v.documentId === doc("PL").id)?.verdict).toBe("mismatch");
    expect(cells.find((v) => v.documentId === doc("CI").id)?.verdict).toBe("match");
    expect(heroRun.refs.get("totals.qty")).toMatchObject({ docType: "COMPUTED", value: "5000" });
  });
  it("missing but required on a document → unavailable", () => {
    const s = snapOf([{ type: "PO", facts: { "totals.currency": "USD" } }, { type: "CI", facts: { "totals.qty": "5" } }]);
    expect(runExaminer(s).verdicts.find((v) => v.factKey === "totals.currency" && v.documentId === s.docs[1].id)?.verdict).toBe("unavailable");
  });
  it("a verified fact beats authority", () => {
    const s = snapOf([{ type: "PL", facts: { "totals.gross_kg": "1840" } }, { type: "CI", facts: { "totals.gross_kg": "1480" } }], { facts: { "totals.gross_kg": { value: "1480", status: "verified", authority: "USER" } } });
    const r = runExaminer(s);
    expect(r.verdicts.find((v) => v.documentId === s.docs[0].id && v.factKey === "totals.gross_kg")?.verdict).toBe("mismatch"); // the PL now disagrees with the owner's value
    expect(r.verdicts.find((v) => v.documentId === s.docs[1].id && v.factKey === "totals.gross_kg")?.verdict).toBe("match");
    expect(r.refs.get("totals.gross_kg")).toMatchObject({ verified: true, value: "1480" });
  });
  it("the checklist is compared only with the truth record, never in cross-document rules", () => {
    const s = snapOf([{ type: "CI", facts: { "totals.qty": "5000" } }, { type: "CHK", facts: { "totals.qty": "4000" } }]);
    expect(runExaminer(s).verdicts.some((v) => v.documentId === s.docs[1].id)).toBe(false);
  });
});

describe("P4.4 resolver", () => {
  const sug = (rule: string) => heroRun.drafts.find((d) => d.ruleId === rule)!.suggestion!;
  it("A1: propose 5,000, because the packing list's own carton rows / lines add up to 5,000", () => {
    const d = heroRun.drafts.find((x) => x.ruleId === "QTY-001")!;
    expect(d.suggestion).toMatchObject({ factKey: "totals.qty", proposed: "5000" });
    expect(d.suggestion!.authority.reason).toMatch(/packing list's own (carton rows|lines) add up to 5,000/);
    expect(d.related!.map((r) => r.ruleId)).toEqual(expect.arrayContaining(["QTY-002", "QTY-003"]));
  });
  it("A2: propose 1,840 and say two digits look swapped", () => {
    expect(sug("WGT-002")).toMatchObject({ factKey: "totals.gross_kg", proposed: "1840" });
    expect(sug("WGT-002").authority.reason).toMatch(/swapped/);
  });
  it("A4: price comes from the LC", () => { expect(sug("PRC-001")).toMatchObject({ proposed: "3.4" }); expect(sug("PRC-001").authority).toMatchObject({ docType: "LC" }); });
  it("A3: both lines share one finding and one proposed code", () => { const d = heroRun.drafts.find((x) => x.ruleId === "HSC-001")!; expect(d.factKeys).toEqual(["lines[0].hs_code", "lines[1].hs_code"]); expect(d.suggestion!.proposed).toBe("61091000"); });
  it("A5: the GST invoice number should be the commercial invoice's number", () => expect(sug("DOC-002")).toMatchObject({ factKey: "ref.gst_invoice_no", proposed: "EXP/118", effect: { regenerates: expect.arrayContaining(["GSTINV"]) } }));
  it("partial shipment: shipped documents agree and are below the order → an alternative with the LC's rule", () => {
    const L = (q: string) => line(0, { ...S1, qty: q });
    const r = runExaminer(snapOf([{ type: "LC", facts: { "ref.lc_partial_allowed": false } }, { type: "PO", facts: { ...L("100"), "totals.qty": "100" } }, { type: "CI", facts: { ...L("80"), "totals.qty": "80" } }, { type: "PL", facts: { ...L("80"), "totals.qty": "80" } }]));
    const d = r.drafts.find((x) => x.ruleId === "QTY-001" && x.factKeys.includes("totals.qty"))!;
    expect(d.suggestion).toMatchObject({ proposed: "100" }); expect(d.suggestion!.alternatives![0]).toMatchObject({ value: "80" }); expect(d.suggestion!.alternatives![0].when).toMatch(/does NOT allow partial shipments/);
    expect(r.drafts.some((x) => x.ruleId === "QTY-004")).toBe(true);
  });
});

describe("P4.3 impact", () => {
  it("customs_query: days × (detention + demurrage), with the basis and an unverified badge", () => {
    const i = impactOf(["customs_query"], {}); expect(i.inr).toBe(12000); expect(i.verified).toBe(false); expect(i.basis).toMatch(/3 days of customs query × ₹4,000 a day/);
  });
  it("lc_discrepancy adds the bank fee and the payment delay on the shipment value", () => {
    const i = impactOf(["lc_discrepancy"], { amountMinor: 1_660_000, currency: "USD" }); expect(i.inr).toBeGreaterThan(6600); expect(i.basis).toMatch(/discrepancy fee USD 75/); expect(i.delayDays).toBe(7);
  });
  it("igst_refund_at_risk uses the rate for the HS4; with no rate on file there is no ₹ figure rather than ₹0", () => {
    expect(impactOf(["igst_refund_at_risk"], { amountMinor: 1_660_000, currency: "USD", hs8: "61091000" }).inr).toBe(Math.round(16_600 * 88 * 0.05));
    const none = impactOf(["igst_refund_at_risk"], { amountMinor: 1_660_000, currency: "USD", hs8: "99999999" }); expect(none.inr).toBeUndefined(); expect(none.basis).toMatch(/not on file/);
  });
  it("hero: every blocker carries an illustrative impact with a basis", () => { for (const d of heroRun.drafts.filter((x) => x.severity === "blocker")) { expect(d.impact.basis.length).toBeGreaterThan(5); expect(d.impact.verified).toBe(false); } });
});

describe("P4 hero and quiet-when-clean", () => {
  it("SHP-118 → exactly the five planted blockers A1–A5", () => expect(heroRun.drafts.filter((d) => d.severity === "blocker").map((d) => d.ruleId).sort()).toEqual(["DOC-002", "HSC-001", "PRC-001", "QTY-001", "WGT-002"]));
  it("the 3 controls raise nothing", async () => { for (const ref of ["CTRL-1", "CTRL-2", "CTRL-3"]) expect(runExaminer((await snapshotFor(ref)).snap).drafts.map((d) => d.ruleId), ref).toEqual([]); }, 120_000);
  it("decided findings keep their key when the owner overrides a value (no new blocker against the decision)", () => {
    const s = snapOf([{ type: "PL", facts: { "totals.gross_kg": "1840" } }, { type: "CI", facts: { "totals.gross_kg": "1480" } }, { type: "SI", facts: { "totals.gross_kg": "1840" } }]);
    const key = (x: Snapshot) => runExaminer(x).drafts.filter((d) => d.ruleId === "WGT-002").map((d) => `${d.ruleId}:${d.factKeys.join("|")}:${d.docIds.join("|")}`);
    const overridden = { ...s, facts: { "totals.gross_kg": { value: "1480", status: "verified" as const, authority: "USER" } } };
    expect(key(overridden)).toEqual(key(s)); // PL and SI now differ instead of CI, but the dedupe key (rule + fact) is unchanged
  });
});
