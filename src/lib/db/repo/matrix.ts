import { eq, inArray } from "drizzle-orm";
import type { DbOrTx } from "../client";
import { documents, observations, verdicts } from "../schema";
import { FACTS, factDef, templateKey, parseLineKey } from "@/lib/canon/fields";
import { getFacts } from "@/lib/core/facts";
import { jsonEqual } from "@/lib/core/json";
import type { DocType, Evidence } from "@/lib/core/types";
import type { FactDto, Matrix } from "@/lib/platform/schemas";
import { docSummariesForShipment } from "./documents";

/** Our own documents get regenerated from the truth record; third-party documents keep their printed value (D-F36). */
const OURS: DocType[] = ["CI", "PL", "SI", "GSTINV", "COO"];

const REGISTRY_INDEX = new Map(FACTS.map((f, i) => [f.key, i]));
const LINE_BLOCK = REGISTRY_INDEX.get("lines[i].style_no") ?? 0;

/**
 * Registry order (CANON §4 groups). All `lines[n].*` facts sit together where the line block is, ordered by line number
 * then by field order; unknown keys go last.
 */
export function sortFactKeys(keys: string[]): string[] {
  const rank = (k: string): [number, number, number] => {
    const lk = parseLineKey(k);
    if (lk) return [LINE_BLOCK, lk.index, REGISTRY_INDEX.get(templateKey(k)) ?? 9999];
    return [REGISTRY_INDEX.get(k) ?? 9999, 0, 0];
  };
  return [...keys].sort((a, b) => { const x = rank(a), y = rank(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || a.localeCompare(b); });
}

export async function getFactDtos(db: DbOrTx, shipmentId: string): Promise<FactDto[]> {
  const rows = await getFacts(db, shipmentId);
  const obsIds = rows.map((r) => r.sourceObservationId).filter((x): x is string => !!x);
  const obs = obsIds.length ? await db.select({ id: observations.id, evidence: observations.evidence }).from(observations).where(inArray(observations.id, obsIds)) : [];
  const ev = new Map<string, Evidence[]>(obs.map((o) => [o.id, o.evidence]));
  return sortFactKeys(rows.map((r) => r.factKey)).map((k) => {
    const r = rows.find((x) => x.factKey === k)!;
    return { key: r.factKey, value: r.value, status: r.status as FactDto["status"], authority: r.authority, version: r.version, evidence: (r.sourceObservationId && ev.get(r.sourceObservationId)) || [], verifiedBy: r.verifiedBy, updatedAt: r.updatedAt.toISOString() };
  });
}

export async function buildMatrix(db: DbOrTx, shipmentId: string): Promise<Matrix> {
  const [docs, factRows, verdictRows] = await Promise.all([
    docSummariesForShipment(db, shipmentId), getFacts(db, shipmentId), db.select().from(verdicts).where(eq(verdicts.shipmentId, shipmentId)),
  ]);
  const obsIds = [...new Set(verdictRows.map((v) => v.observationId).filter((x): x is string => !!x))];
  const obs = obsIds.length ? await db.select().from(observations).where(inArray(observations.id, obsIds)) : [];
  const obsById = new Map(obs.map((o) => [o.id, o]));
  const docType = new Map((await db.select({ id: documents.id, t: documents.docType }).from(documents).where(eq(documents.shipmentId, shipmentId))).map((d) => [d.id, d.t]));
  const truthByKey = new Map(factRows.map((f) => [f.factKey, f]));

  const cells: Matrix["cells"] = {};
  for (const v of verdictRows) {
    const o = v.observationId ? obsById.get(v.observationId) : undefined;
    const truth = truthByKey.get(v.factKey);
    const settled = truth && truth.status !== "proposed";
    const differs = settled && v.verdict !== "match" && o && !jsonEqual(o.value, truth.value);
    const mine = OURS.includes((docType.get(v.documentId) ?? "OTHER") as DocType);
    (cells[v.factKey] ??= {})[v.documentId] = {
      verdict: v.verdict as "match" | "close" | "mismatch" | "unavailable", raw: o?.raw ?? null, value: o?.value ?? null, observationId: v.observationId,
      ...(differs ? { after: { value: truth.value, verdict: "match" as const, reason: mine ? ("regenerates" as const) : ("source_differs" as const) } } : {}),
    };
  }
  const keys = sortFactKeys([...new Set([...factRows.map((f) => f.factKey), ...Object.keys(cells)])]).filter((k) => factDef(k));
  const truth: Matrix["truth"] = {};
  for (const f of factRows) truth[f.factKey] = { value: f.value, status: f.status as "proposed" | "verified" | "locked" };
  return { facts: keys, truth, documents: docs, cells };
}
