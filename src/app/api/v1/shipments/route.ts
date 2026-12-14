import { route } from "@/lib/platform/route";
import { createShipment, getShipmentDto, listShipments } from "@/lib/db/repo/shipments";

type Q = { status?: string; q?: string; stage?: string; history?: "0" | "1"; limit?: number; cursor?: string };
const offsetOf = (c?: string): number => { const n = Number(c); return Number.isInteger(n) && n >= 0 ? n : 0; };

export const GET = route<Q, undefined>("shipments.list", async ({ db, principal, query }) => {
  const limit = query.limit ?? 50, offset = offsetOf(query.cursor);
  const { rows, hasMore } = await listShipments(db, { orgId: principal.orgId, status: query.status, q: query.q, stage: query.stage, history: query.history === "1", limit, offset });
  return { data: rows, next_cursor: hasMore ? String(offset + limit) : null };
});

export const POST = route<unknown, { title: string; buyerPartyId?: string }>("shipments.create", async ({ db, principal, body }) => {
  const s = await createShipment(db, { orgId: principal.orgId, title: body.title.trim(), buyerPartyId: body.buyerPartyId, actorId: principal.keyId ?? "demo" });
  return { data: (await getShipmentDto(db, principal.orgId, s.ref)).shipment };
});
