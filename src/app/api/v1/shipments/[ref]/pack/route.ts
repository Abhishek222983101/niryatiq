import { route } from "@/lib/platform/route";
import { getShipmentByRef } from "@/lib/db/repo/shipments";
import { enqueue } from "@/lib/core/jobs";
import { computeFactsHash, getFacts } from "@/lib/core/facts";
import { assertGate, evaluateGate } from "@/lib/agents/clerk/gate";
import { getPack } from "@/lib/agents/clerk/read";

/** POST: gate first (409 E_BLOCKERS_OPEN with the list), then queue clerk.generate. */
export const POST = route("pack.generate", async ({ db, principal, params }) => {
  const s = await getShipmentByRef(db, principal.orgId, params.ref);
  assertGate(await evaluateGate(db, s.id));
  const hash = computeFactsHash(await getFacts(db, s.id));
  const job = await enqueue(db, { kind: "clerk.generate", payload: { orgId: principal.orgId, shipmentId: s.id }, dedupeKey: `clerk.generate:${s.id}:${hash}` });
  return { data: { jobId: job?.id ?? "already-queued" } };
});

export const GET = route("pack.get", async ({ db, principal, params }) => {
  const s = await getShipmentByRef(db, principal.orgId, params.ref);
  return { data: await getPack(db, s.id) };
});
