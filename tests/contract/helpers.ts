import { readFileSync, existsSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { buildPath, endpoint, pathParams, routeFileFor, ENDPOINTS, type EndpointDef } from "@/lib/platform/endpoints";
import { seedMasters } from "../../tools/seed/masters";
import { documents, findings, observations, suggestions, verdicts, deadlines, shipments } from "@/lib/db/schema";
import { newId } from "@/lib/core/ids";
import { putFact } from "@/lib/core/facts";
import { appendEvent, agent } from "@/lib/core/events";

export type Example = { params?: Record<string, string>; query?: Record<string, string>; body?: unknown; headers?: Record<string, string>; rawBody?: string; expectStatus?: number };

/** An endpoint is "pending" while its route file still exports it as `notBuilt("<id>")`. Computed from the files, so it can never go stale. */
export function pendingEndpoints(): EndpointDef[] {
  return ENDPOINTS.filter((d) => {
    const f = routeFileFor(d.path);
    if (!existsSync(f)) return true;
    return new RegExp(`export const ${d.method}\\s*=\\s*notBuilt\\(\\s*["']${d.id.replace(/\./g, "\\.")}["']`).test(readFileSync(f, "utf8"));
  });
}

/** ids made by seedContractData; an example can write `__CI__` / `__PL__` as a path value */
export const SEEDED: Record<string, string> = {};

export async function invoke(id: string, o: Example = {}): Promise<Response> {
  const def = endpoint(id);
  const file = routeFileFor(def.path).replace(/^src\//, "@/").replace(/\.ts$/, "");
  const mod = (await import(/* @vite-ignore */ file)) as Record<string, (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>>;
  const handler = mod[def.method];
  if (typeof handler !== "function") throw new Error(`${file} does not export ${def.method}`);
  // path params the example does not give get a harmless placeholder (stubs ignore them; built routes 404)
  const sub = (v: string): string => v === "__CI__" ? SEEDED.ci : v === "__PL__" ? SEEDED.pl : v === "__FINDING__" ? SEEDED.finding : v;
  const params = Object.fromEntries(pathParams(def.path).map((k) => [k, sub(o.params?.[k] ?? (k === "ref" ? "SHP-118" : "x"))]));
  const url = new URL(`http://localhost:3000/api/v1${buildPath(def.path, params)}`);
  for (const [k, v] of Object.entries(o.query ?? {})) url.searchParams.set(k, v);
  const hasBody = o.body !== undefined || o.rawBody !== undefined;
  const req = new Request(url, {
    method: def.method, headers: { ...(o.body !== undefined ? { "content-type": "application/json" } : {}), ...o.headers },
    body: !hasBody ? undefined : o.rawBody ?? JSON.stringify(o.body),
  });
  return handler(req, { params: Promise.resolve(params) });
}

/** Masters + SHP-118 with two read documents, a disagreement, a verified fact, one blocker with its suggestion, a deadline and an event. */
export async function seedContractData(db: Db) {
  const m = await seedMasters(db);
  const shipmentId = m.shipment["SHP-118"];
  const [ci, pl] = [newId("document"), newId("document")];
  const doc = (id: string, type: "CI" | "PL", name: string, sha: string) => db.insert(documents).values({ id, orgId: m.orgId, shipmentId, channel: "email", docType: type, docTypeConfidence: 0.95, status: "checked", fileName: name, mime: "application/pdf", bytes: 1000, sha256: sha.repeat(64).slice(0, 64), pages: 1 });
  await doc(ci, "CI", "02-ci.pdf", "a"); await doc(pl, "PL", "03-pl.xlsx", "b");
  const [oCi, oPl] = [newId("observation"), newId("observation")];
  await db.insert(observations).values([
    { id: oCi, orgId: m.orgId, shipmentId, documentId: ci, factKey: "totals.qty", raw: "5,000", value: "5000", confidence: 0.97, grounded: true, evidence: [{ kind: "pdf", documentId: ci, page: 1, bbox: [10, 10, 60, 20], tokenIds: ["t1"] }], readers: ["text", "llm"] },
    { id: oPl, orgId: m.orgId, shipmentId, documentId: pl, factKey: "totals.qty", raw: "4,800", value: "4800", confidence: 0.95, grounded: true, evidence: [{ kind: "cell", documentId: pl, sheet: "PL", ref: "H14" }], readers: ["text", "llm"] },
  ]);
  await db.insert(verdicts).values([{ shipmentId, factKey: "totals.qty", documentId: ci, verdict: "match", observationId: oCi }, { shipmentId, factKey: "totals.qty", documentId: pl, verdict: "mismatch", observationId: oPl, refObservationId: oCi }]);
  await putFact(db, { orgId: m.orgId, shipmentId, key: "totals.qty", value: "5000", status: "verified", authority: "PL", changedBy: m.ownerId, sourceObservationId: oCi });
  const fid = newId("finding");
  await db.insert(findings).values({ id: fid, orgId: m.orgId, shipmentId, ruleId: "QTY-001", severity: "blocker", status: "open", factKeys: ["totals.qty"], observationIds: [oCi, oPl], message: "Quantity differs: invoice 5,000 vs packing list 4,800.", impact: { inr: 85000, basis: "Illustrative: shipping bill amendment fee and delay", verified: false }, source: { label: "Customs practice", verified: false }, dedupeKey: "QTY-001:totals.qty:" + ci + "," + pl });
  await db.insert(suggestions).values({ id: newId("suggestion"), findingId: fid, factKey: "totals.qty", proposed: "5000", authority: { docType: "PL", reason: "The packing list carton rows add up to 5,000" }, alternatives: [{ value: "4800", when: "If you are shipping 4,800 (a partial shipment)" }], effect: { regenerates: ["CI", "PL_PDF"], notifies: [] } });
  await db.insert(deadlines).values({ id: newId("deadline"), shipmentId, code: "DLN-001", dueAt: new Date(Date.now() + 14 * 3600_000), source: "booking" });
  await db.update(shipments).set({ status: "no_go" }).where(eq(shipments.id, shipmentId));
  await appendEvent(db, { orgId: m.orgId, shipmentId, type: "finding.created", actor: agent("examiner"), data: { ruleId: "QTY-001" } });
  void and;
  SEEDED.ci = ci; SEEDED.pl = pl; SEEDED.finding = fid;
  return { ...m, shipmentId, ci, pl, findingId: fid };
}
