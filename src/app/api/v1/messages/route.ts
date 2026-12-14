import { route } from "@/lib/platform/route";
import { listMessages } from "@/lib/db/repo/messages";

type Q = { mailbox?: "exporter" | "cha" | "buyer"; shipment?: string; limit?: number; cursor?: string };
const offsetOf = (c?: string): number => { const n = Number(c); return Number.isInteger(n) && n >= 0 ? n : 0; };

export const GET = route<Q, undefined>("messages.list", async ({ db, principal, query }) => {
  const limit = query.limit ?? 50, offset = offsetOf(query.cursor);
  const { rows, hasMore } = await listMessages(db, { orgId: principal.orgId, mailbox: query.mailbox, shipmentRef: query.shipment, limit, offset });
  return { data: rows, next_cursor: hasMore ? String(offset + limit) : null };
});
