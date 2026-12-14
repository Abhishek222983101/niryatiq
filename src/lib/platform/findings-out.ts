/**
 * Writer for the findings that T3 modules produce (customs: HSC-003 SCH-002 SCH-003 PRC-004; CHA check: CHA-001 SCH-001; dispatcher: DLN-*).
 * D-F46: a producer resolves ONLY its own rule ids, so a re-check by one module never closes another module's findings.
 * Same dedupe key as the Examiner (`rule:factKeys:docIds`, unique per shipment). T1 may swap this for its own repo `upsertFinding` at I1 (same row shape).
 */
import { and, eq, inArray } from "drizzle-orm";
import type { DbOrTx } from "@/lib/db/client";
import { findings, suggestions } from "@/lib/db/schema";
import { agent, appendEvent } from "@/lib/core/events";
import { newId } from "@/lib/core/ids";
import { now } from "@/lib/core/clock";
import type { Impact, Severity } from "@/lib/core/types";

export type FindingDraft = {
  ruleId: string; severity: Severity; factKeys: string[]; observationIds?: string[]; docIds?: string[]; message: string; impact: Impact; source: { label: string; url?: string; verified: boolean };
  /** attached arithmetic checks shown inside this card (SPEC 6.3 grouping rule) */ related?: Array<{ ruleId: string; message: string; observationIds: string[] }>;
  suggestion?: { factKey: string; proposed: unknown; authority: { docType: string; documentId?: string; reason: string }; alternatives?: Array<{ value: unknown; when: string }>; effect?: { regenerates: string[]; notifies: string[] } };
};
export const dedupeKeyOf = (d: Pick<FindingDraft, "ruleId" | "factKeys" | "docIds">): string => `${d.ruleId}:${[...d.factKeys].sort().join("|")}:${[...(d.docIds ?? [])].sort().join("|")}`;

export type ReconcileResult = { created: string[]; reopened: string[]; resolved: string[]; kept: string[] };

export async function reconcileFindings(db: DbOrTx, p: { orgId: string; shipmentId: string; producer: string; ruleIds: readonly string[]; drafts: FindingDraft[] }): Promise<ReconcileResult> {
  const own = new Set(p.ruleIds);
  for (const d of p.drafts) if (!own.has(d.ruleId)) throw new Error(`producer ${p.producer} may not write ${d.ruleId}`);
  const actor = agent(p.producer);
  const res: ReconcileResult = { created: [], reopened: [], resolved: [], kept: [] };
  const existing = await db.select().from(findings).where(and(eq(findings.shipmentId, p.shipmentId), inArray(findings.ruleId, [...p.ruleIds])));
  const byKey = new Map(existing.map((f) => [f.dedupeKey, f]));
  const fired = new Set<string>();
  for (const d of p.drafts) {
    const key = dedupeKeyOf(d);
    fired.add(key);
    const ex = byKey.get(key);
    if (!ex) {
      const id = newId("finding");
      await db.insert(findings).values({ id, orgId: p.orgId, shipmentId: p.shipmentId, ruleId: d.ruleId, severity: d.severity, status: "open", factKeys: d.factKeys, observationIds: d.observationIds ?? [], message: d.message, impact: d.impact, source: d.source, related: d.related ?? [], dedupeKey: key });
      if (d.suggestion) await db.insert(suggestions).values({ id: newId("suggestion"), findingId: id, factKey: d.suggestion.factKey, proposed: d.suggestion.proposed, authority: d.suggestion.authority, alternatives: d.suggestion.alternatives ?? [], effect: d.suggestion.effect ?? { regenerates: [], notifies: [] }, status: "open" });
      await appendEvent(db, { orgId: p.orgId, shipmentId: p.shipmentId, type: "finding.created", actor, data: { findingId: id, ruleId: d.ruleId, severity: d.severity, message: d.message } });
      res.created.push(id);
    } else if (ex.status === "resolved") {
      await db.update(findings).set({ status: "open", resolvedAt: null, resolution: null, message: d.message, impact: d.impact, severity: d.severity, related: d.related ?? [] }).where(eq(findings.id, ex.id));
      await appendEvent(db, { orgId: p.orgId, shipmentId: p.shipmentId, type: "finding.created", actor, data: { findingId: ex.id, ruleId: d.ruleId, severity: d.severity, message: d.message, reopened: true } });
      res.reopened.push(ex.id);
    } else {
      if (ex.status === "open" && (ex.message !== d.message || ex.severity !== d.severity || JSON.stringify(ex.impact) !== JSON.stringify(d.impact) || JSON.stringify(ex.related) !== JSON.stringify(d.related ?? []))) await db.update(findings).set({ message: d.message, impact: d.impact, severity: d.severity, related: d.related ?? [] }).where(eq(findings.id, ex.id));
      res.kept.push(ex.id);
    }
  }
  for (const ex of existing) {
    if (fired.has(ex.dedupeKey) || ex.status !== "open") continue; // accepted / overridden / dismissed are human decisions: leave them
    await db.update(findings).set({ status: "resolved", resolvedAt: now(), resolution: { by: `rule:${ex.ruleId}`, reason: "cleared by re-check" } }).where(eq(findings.id, ex.id));
    await appendEvent(db, { orgId: p.orgId, shipmentId: p.shipmentId, type: "finding.resolved", actor, data: { findingId: ex.id, ruleId: ex.ruleId, by: "re-check" } });
    res.resolved.push(ex.id);
  }
  return res;
}
