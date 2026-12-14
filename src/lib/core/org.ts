import { eq } from "drizzle-orm";
import type { DbOrTx } from "@/lib/db/client";
import { orgs, users } from "@/lib/db/schema";
import { and, asc } from "drizzle-orm";
import type { Principal } from "./types";
import { setClockOffsetMin } from "./clock";
import { OrgSettings } from "./types";

export async function getOrgSettings(db: DbOrTx, orgId: string): Promise<OrgSettings> {
  const [o] = await db.select({ settings: orgs.settings }).from(orgs).where(eq(orgs.id, orgId)).limit(1);
  return OrgSettings.parse(o?.settings ?? {});
}

let lastLoad = 0;
/** Applies `orgs.settings.demoClockOffsetMin` to this process's clock (memoised 5 s so every request does not hit the DB). */
export async function applyDemoClock(db: DbOrTx, orgId: string, force = false): Promise<void> {
  const t = Date.now();
  if (!force && t - lastLoad < 5000) return;
  lastLoad = t;
  setClockOffsetMin((await getOrgSettings(db, orgId)).demoClockOffsetMin);
}
export const resetClockMemo = (): void => { lastLoad = 0; };

/** The demo user behind a principal (owner -> Ramesh, otherwise the clerk Priya). Keys act as the clerk. */
export async function userIdFor(db: DbOrTx, p: Principal): Promise<string | null> {
  const role = p.role === "owner" ? "owner" : p.role === "viewer" ? "viewer" : "clerk";
  const [u] = await db.select({ id: users.id }).from(users).where(and(eq(users.orgId, p.orgId), eq(users.role, role))).orderBy(asc(users.createdAt)).limit(1);
  if (u) return u.id;
  const [any] = await db.select({ id: users.id }).from(users).where(eq(users.orgId, p.orgId)).orderBy(asc(users.createdAt)).limit(1);
  return any?.id ?? null;
}
