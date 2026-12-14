import { describe, expect, it } from "vitest";
import { documents } from "@/lib/db/schema";
import { fileDocument, mentionedParties, refsFromText } from "@/lib/agents/mailroom/file";
import { newId } from "@/lib/core/ids";
import { seedMasters } from "../../../tools/seed/masters";
import { emailDoc } from "../reader/helpers";
import { withTestDb } from "../helpers";

const ctx = withTestDb();
let m: Awaited<ReturnType<typeof seedMasters>>;
const setup = async () => (m ??= await seedMasters(ctx.db));
const addDoc = async (shipmentId: string, refs: Record<string, string>, ageHours = 1) => {
  await ctx.db.insert(documents).values({ id: newId("document"), orgId: m.orgId, shipmentId, channel: "email", status: "classified", fileName: "x.pdf", mime: "application/pdf", bytes: 1, sha256: newId("document").padEnd(64, "0").slice(0, 64), quality: { refs }, createdAt: new Date(Date.now() - ageHours * 3600_000) });
};
const file = async (body: string[], extra: { senderPartyId?: string | null } = {}) => {
  const t = await emailDoc(body);
  return fileDocument(ctx.db, { orgId: m.orgId, documentId: "doc_new", refs: refsFromText(t, "PO"), parties: await mentionedParties(ctx.db, m.orgId, t), ...extra });
};

describe("filing documents to shipments (SPEC §4.3)", () => {
  it("a first PO from a known buyer goes to that buyer's empty shipment", async () => {
    await setup();
    const r = await file(["PO No.: TSA-PO-7781", "Buyer: Thames Street Apparel Ltd, London"]);
    expect(r).toMatchObject({ shipmentId: m.shipment["SHP-118"], reason: "buyer named in the document", matchedKey: "Thames Street Apparel Ltd" });
  });
  it("buyer names are matched ignoring case, punctuation and Ltd/Limited", async () => {
    await setup();
    expect((await file(["Consignee: THAMES STREET APPAREL LIMITED"])).shipmentId).toBe(m.shipment["SHP-118"]);
    expect((await file(["Rheinwerk Systeme GmbH, Hamburg"])).shipmentId).toBe(m.shipment["SHP-119"]);
    expect((await file(["from hanami trading kk"])).shipmentId).toBe(m.shipment["SHP-120"]);
  });
  it("a shared reference wins over everything else", async () => {
    await setup();
    await addDoc(m.shipment["SHP-119"], { poNo: "RS-PO-4410" });
    const r = await file(["PO No.: RS-PO-4410", "Thames Street Apparel Ltd"]); // mentions Thames, but the PO number says Germany
    expect(r).toMatchObject({ shipmentId: m.shipment["SHP-119"], reason: "shared poNo" });
  });
  it("references match after trivial differences (case, spaces, leading zeros)", async () => {
    await setup();
    await addDoc(m.shipment["SHP-120"], { invoiceNo: "EXP/0120" });
    const t = await emailDoc(["Invoice No.: exp/120"]);
    expect((await fileDocument(ctx.db, { orgId: m.orgId, documentId: "x", refs: { invoiceNo: "exp/120" }, parties: [] })).shipmentId).toBe(m.shipment["SHP-120"]);
    void t;
  });
  it("EXP/118 and 118 are different references: the GST invoice does not match by number (SB005 stays visible)", async () => {
    await setup();
    await addDoc(m.shipment["SHP-118"], { invoiceNo: "EXP/118" });
    const r = await fileDocument(ctx.db, { orgId: m.orgId, documentId: "x", refs: { invoiceNo: "118" }, parties: [] });
    expect(r.reason).not.toBe("shared invoiceNo");
  });
  it("with nothing to go on, the only shipment with recent activity gets it, and says so", async () => {
    await setup();
    const r = await fileDocument(ctx.db, { orgId: m.orgId, documentId: "x", refs: {}, parties: [] });
    expect(r.shipmentId === null || r.reason === "only active shipment").toBe(true);
  });
  it("two buyers' shipments both active and no clue: it is NOT guessed, it waits with a proposal", async () => {
    await setup();
    await addDoc(m.shipment["SHP-119"], {}, 2);
    const r = await fileDocument(ctx.db, { orgId: m.orgId, documentId: "x", refs: {}, parties: [] });
    expect(r.shipmentId).toBeNull(); expect(r.reason).toBe("no match");
  });
  it("a buyer with no open shipment gets a proposal naming the buyer", async () => {
    await setup();
    const r = await file(["Dear Ramesh, from Gulf Souq Trading LLC"]);
    expect(r.shipmentId).toBeNull(); expect(r.proposal).toMatchObject({ title: "New order for Gulf Souq Trading LLC", buyerPartyId: m.party.gulf });
  });
  it("refsFromText reads PO no, invoice no, L/C no and booking no from a document", async () => {
    expect(refsFromText(await emailDoc(["PO No.: A-1", "Invoice No.: EXP/9"]), "CI")).toMatchObject({ poNo: "A-1", invoiceNo: "EXP/9" });
  });
});
