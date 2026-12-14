import { route } from "@/lib/platform/route";
import { getShipmentByRef } from "@/lib/db/repo/shipments";
import { enqueue } from "@/lib/core/jobs";
import { computeFactsHash, getFacts } from "@/lib/core/facts";
import { NqError } from "@/lib/core/errors";
import { assertGate, evaluateGate } from "@/lib/agents/clerk/gate";
import { getExchange, getPack } from "@/lib/agents/clerk/read";

/** POST: (re)build the Exchange package from the current pack. Also creates the pending handoff_exchange action the handoff sheet approves. */
export const POST = route("exchange.build", async ({ db, principal, params }) => {
  const s = await getShipmentByRef(db, principal.orgId, params.ref);
  assertGate(await evaluateGate(db, s.id));
  const pack = await getPack(db, s.id);
  if (!pack.documents.length) throw new NqError("E_VALIDATION", "Generate the pack first.");
  if (pack.needsRegen) throw new NqError("E_VALIDATION", "The pack is out of date with the record. Regenerate the pack first.");
  const hash = computeFactsHash(await getFacts(db, s.id));
  const job = await enqueue(db, { kind: "clerk.exchange", payload: { orgId: principal.orgId, shipmentId: s.id }, dedupeKey: `clerk.exchange:${s.id}:${hash}` });
  return { data: { jobId: job?.id ?? "already-queued" } };
});

export const GET = route("exchange.get", async ({ db, principal, params }) => {
  const s = await getShipmentByRef(db, principal.orgId, params.ref);
  const x = await getExchange(db, s.id);
  if (!x) throw new NqError("E_NOT_FOUND", "No exchange package yet.");
  return { data: x };
});
