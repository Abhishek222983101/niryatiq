/**
 * Demo master data (SCENARIOS §1). Every name, number, GSTIN and IEC is a FICTIONAL fixture (format-valid, not a real entity).
 * Idempotent per call: `seedMasters(db)` inserts one org and everything under it.
 */
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../../src/lib/db/client";
import { advanceLicences, lcMaster, orgs, parties, products, shipments, users } from "../../src/lib/db/schema";
import { newId } from "../../src/lib/core/ids";
import { normaliseParty } from "../../src/lib/canon/normalise";
import { OrgSettings } from "../../src/lib/core/types";

export type SeededMasters = {
  orgId: string; ownerId: string; clerkId: string;
  party: Record<string, string>;   // key → party id
  shipment: Record<string, string>; // SHP-118 → shipment id
  product: Record<string, string>;
};

type PartySeed = { key: string; kind: string; name: string; address: string; country: string; iec?: string; gstin?: string; adCode?: string; emails?: string[]; aliases?: string[] };

const PARTIES: PartySeed[] = [
  { key: "ramesh", kind: "exporter", name: "Ramesh Exports", address: "14 Kumaran Road, Tiruppur 641601, Tamil Nadu, India", country: "IN", iec: "AABCR1234M", gstin: "33AABCR1234M1Z5", adCode: "05100041234567", aliases: ["RAMESH EXPORTS", "Ramesh Exports Pvt Ltd"] },
  { key: "thames", kind: "buyer", name: "Thames Street Apparel Ltd", address: "22 Commercial Road, London E1 1LN, United Kingdom", country: "GB", aliases: ["THAMES STREET APPAREL LIMITED", "Thames Street Apparel"] },
  { key: "thamesNotify", kind: "notify", name: "Thames Logistics UK Ltd", address: "Port of Felixstowe, Suffolk, United Kingdom", country: "GB" },
  { key: "rheinwerk", kind: "buyer", name: "Rheinwerk Systeme GmbH", address: "Speicherstadt 12, 20457 Hamburg, Germany", country: "DE" },
  { key: "hanami", kind: "buyer", name: "Hanami Trading KK", address: "3-1 Marunouchi, Chiyoda-ku, Tokyo, Japan", country: "JP" },
  { key: "gulf", kind: "buyer", name: "Gulf Souq Trading LLC", address: "Deira, Dubai, United Arab Emirates", country: "AE" },
  { key: "maple", kind: "buyer", name: "Maple Leaf Outfitters Inc", address: "Granville Street, Vancouver, Canada", country: "CA" },
  { key: "brooklyn", kind: "buyer", name: "Brooklyn Basics LLC", address: "Atlantic Avenue, Brooklyn NY, United States", country: "US" },
  { key: "nordic", kind: "buyer", name: "Nordic Knit AB", address: "Kungsgatan 8, Gothenburg, Sweden", country: "SE" },
  { key: "murugan", kind: "supplier", name: "Sri Murugan Knitting Mills", address: "Avinashi Road, Tiruppur, Tamil Nadu, India", country: "IN", gstin: "33AAFFS5678K1Z2" },
  { key: "kumar", kind: "cha", name: "Kumar Clearing", address: "Harbour Estate Road, Tuticorin, Tamil Nadu, India", country: "IN" },
  { key: "coromandel", kind: "forwarder", name: "Coromandel Freight", address: "Tuticorin, Tamil Nadu, India", country: "IN" },
  { key: "albion", kind: "bank", name: "Albion Bank plc", address: "London, United Kingdom", country: "GB" },
  { key: "kovai", kind: "bank", name: "Kovai Bank", address: "Coimbatore, Tamil Nadu, India", country: "IN" },
];

/** CHA mailbox = the owner's Gmail plus-address (+cha), so demo emails land where we can read them. Falls back to a reserved test domain. */
function chaEmail(): string {
  const user = process.env.IMAP_USER;
  if (user && user.includes("@")) { const [l, d] = user.split("@"); return `${l}+cha@${d}`; }
  return "cha@kumar-clearing.example.test";
}

export async function seedMasters(db: Db): Promise<SeededMasters> {
  const orgId = newId("org");
  const ownerId = newId("user"), clerkId = newId("user");
  await db.insert(orgs).values({ id: orgId, name: "Ramesh Exports", settings: OrgSettings.parse({}) });
  const last4 = (process.env.CALL_TO ?? "").replace(/\D/g, "").slice(-4);
  await db.insert(users).values([
    { id: ownerId, orgId, name: "Ramesh", role: "owner", email: process.env.IMAP_USER ?? null, phoneLast4: last4.length === 4 ? last4 : null },
    { id: clerkId, orgId, name: "Priya", role: "clerk", email: null, phoneLast4: null },
  ]);
  const party: Record<string, string> = {};
  for (const p of PARTIES) {
    const id = newId("party"); party[p.key] = id;
    await db.insert(parties).values({
      id, orgId, kind: p.kind, name: p.name, nameNorm: normaliseParty(p.name), address: p.address, country: p.country, iec: p.iec ?? null, gstin: p.gstin ?? null, adCode: p.adCode ?? null,
      emails: p.key === "kumar" ? [chaEmail()] : p.emails ?? [], aliases: p.aliases ?? [],
    });
  }
  const product: Record<string, string> = {};
  const prod = (key: string, v: { styleNo: string; description: string; hs8: string; hsVerified: boolean; uqc: string; pcs: number; netKg: string }) => { product[key] = newId("product"); return { id: product[key], orgId, styleNo: v.styleNo, description: v.description, hs8: v.hs8, hsVerified: v.hsVerified, uqc: v.uqc, pcsPerPackage: v.pcs, netKgPerUnit: v.netKg }; };
  await db.insert(products).values([
    prod("white", { styleNo: "TS-180-WHT", description: "Men's 100% cotton knitted crew-neck T-shirt, white, 180 GSM", hs8: "61091000", hsVerified: true, uqc: "PCS", pcs: 50, netKg: "0.2900" }),
    prod("navy", { styleNo: "TS-180-NVY", description: "Men's 100% cotton knitted crew-neck T-shirt, navy, 180 GSM", hs8: "61091000", hsVerified: true, uqc: "PCS", pcs: 50, netKg: "0.2900" }),
    // Q-F05: 84714110 (micro computer) replaces 84714100, which is not an ITC-HS 2022 line (D-F88); the bolt code is valid
    prod("minipc", { styleNo: "MPC-N100-8G", description: "Industrial fanless mini PC, Intel N100, 8 GB", hs8: "84714110", hsVerified: false, uqc: "NOS", pcs: 1, netKg: "1.2000" }),
    prod("bolt", { styleNo: "BOLT-M8X40-A2", description: "Stainless steel hex bolts M8x40, A2-70", hs8: "73181500", hsVerified: false, uqc: "PCS", pcs: 1000, netKg: "0.0200" }),
  ]);
  await db.insert(lcMaster).values({
    id: newId("lc"), orgId, lcNo: "ALB/LC/26/0912", issuingBank: "Albion Bank plc", applicantPartyId: party.thames, amountMinor: 1_700_000, currency: "USD",
    expiry: "2027-01-15", latestShipment: "2026-12-31", partialAllowed: false, tolerancePct: "0",
  });
  await db.insert(advanceLicences).values({ id: newId("licence"), orgId, licenceNo: "0310123456", kind: "AA", validTo: "2027-06-30", items: [{ input: "Cotton yarn 30s", note: "demo only" }] });

  const shipment = await seedLiveShipments(db, orgId, party);
  return { orgId, ownerId, clerkId, party, shipment, product };
}

/** The three live demo shipments (SHP-118/119/120). Shared by the first seed and the runtime demo reset. */
export async function seedLiveShipments(db: Db, orgId: string, party: Record<string, string>): Promise<Record<string, string>> {
  const shipment: Record<string, string> = {};
  const ship = (ref: string, title: string, buyer: string, mode: "SEA" | "AIR", stage: string) => { shipment[ref] = newId("shipment"); return { id: shipment[ref], orgId, ref, title, buyerPartyId: party[buyer], mode, status: "intake", stage }; };
  await db.insert(shipments).values([
    ship("SHP-118", "5,000 T-shirts to London", "thames", "SEA", "03"),
    ship("SHP-119", "200 mini PCs to Hamburg", "rheinwerk", "SEA", "02"), // Order stage: not yet pre-shipment (matches the canned scenario)
    ship("SHP-120", "24,000 bolts to Tokyo (air)", "hanami", "AIR", "02"),
  ]);
  return shipment;
}

/** Rebuild the id maps of an already-seeded organisation (the demo reset re-seeds only the live shipments). */
export async function loadMasters(db: Db): Promise<SeededMasters> {
  const [org] = await db.select().from(orgs).limit(1);
  if (!org) throw new Error("no organisation: run pnpm db:seed first");
  const us = await db.select().from(users).where(eq(users.orgId, org.id));
  const ps = await db.select().from(parties).where(eq(parties.orgId, org.id));
  const pr = await db.select().from(products).where(eq(products.orgId, org.id));
  const party: Record<string, string> = {};
  for (const k of PARTIES) { const row = ps.find((x) => x.name === k.name); if (row) party[k.key] = row.id; }
  const byStyle: Record<string, string> = { "TS-180-WHT": "white", "TS-180-NVY": "navy", "MPC-N100-8G": "minipc", "BOLT-M8X40-A2": "bolt" };
  const product: Record<string, string> = {};
  for (const row of pr) if (byStyle[row.styleNo]) product[byStyle[row.styleNo]] = row.id;
  const sh = await db.select().from(shipments).where(and(eq(shipments.orgId, org.id), eq(shipments.isHistory, false)));
  return { orgId: org.id, ownerId: us.find((u) => u.role === "owner")!.id, clerkId: us.find((u) => u.role === "clerk")!.id, party, product, shipment: Object.fromEntries(sh.map((x) => [x.ref, x.id])) };
}

/** Wipes every table (append-only guards lifted for this one transaction). Dev/test/demo-reset only. */
export async function resetAll(db: Db): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`set local nq.allow_reset = 'on'`);
    await tx.execute(sql`truncate table orgs, jobs, llm_calls, idempotency_keys cascade`);
  });
}
