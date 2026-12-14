import { asc, eq } from "drizzle-orm";
import type { DbOrTx } from "../client";
import { advanceLicences, lcMaster, orgs, parties, products } from "../schema";
import { NqError } from "@/lib/core/errors";
import { OrgSettings } from "@/lib/core/types";

export const MASTER_KINDS = ["org", "parties", "products", "lc", "licences"] as const;
export type MasterKind = (typeof MASTER_KINDS)[number];

export async function getMasters(db: DbOrTx, orgId: string, kind: string): Promise<unknown[]> {
  switch (kind as MasterKind) {
    case "org": { const [o] = await db.select().from(orgs).where(eq(orgs.id, orgId)); return o ? [{ id: o.id, name: o.name, settings: OrgSettings.parse(o.settings ?? {}) }] : []; }
    case "parties": return (await db.select().from(parties).where(eq(parties.orgId, orgId)).orderBy(asc(parties.kind), asc(parties.name))).map((p) => ({ id: p.id, kind: p.kind, name: p.name, address: p.address, country: p.country, iec: p.iec, gstin: p.gstin, adCode: p.adCode, emails: p.emails, aliases: p.aliases }));
    case "products": return (await db.select().from(products).where(eq(products.orgId, orgId)).orderBy(asc(products.styleNo))).map((p) => ({ id: p.id, styleNo: p.styleNo, description: p.description, hs8: p.hs8, hsVerified: p.hsVerified, uqc: p.uqc, pcsPerPackage: p.pcsPerPackage, netKgPerUnit: p.netKgPerUnit }));
    case "lc": return (await db.select().from(lcMaster).where(eq(lcMaster.orgId, orgId)).orderBy(asc(lcMaster.lcNo))).map((l) => ({ id: l.id, lcNo: l.lcNo, issuingBank: l.issuingBank, amountMinor: l.amountMinor, currency: l.currency, expiry: l.expiry, latestShipment: l.latestShipment, partialAllowed: l.partialAllowed, tolerancePct: l.tolerancePct }));
    case "licences": return (await db.select().from(advanceLicences).where(eq(advanceLicences.orgId, orgId)).orderBy(asc(advanceLicences.licenceNo))).map((l) => ({ id: l.id, licenceNo: l.licenceNo, kind: l.kind, validTo: l.validTo }));
    default: throw new NqError("E_NOT_FOUND", `Unknown master "${kind}".`);
  }
}
