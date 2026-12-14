import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { DbOrTx } from "../client";
import { findings, suggestions } from "../schema";
import type { Finding, Suggestion } from "@/lib/core/types";

type FindingRow = typeof findings.$inferSelect;
type SuggestionRow = typeof suggestions.$inferSelect;

export const toSuggestion = (s: SuggestionRow): Suggestion => ({
  id: s.id, findingId: s.findingId, factKey: s.factKey, proposed: s.proposed, authority: s.authority, alternatives: s.alternatives, effect: s.effect, status: s.status as Suggestion["status"],
});
export const toFinding = (f: FindingRow, s?: SuggestionRow): Finding => ({
  id: f.id, shipmentId: f.shipmentId, ruleId: f.ruleId, severity: f.severity as Finding["severity"], factKeys: f.factKeys, observationIds: f.observationIds, message: f.message,
  impact: f.impact, source: f.source, status: f.status as Finding["status"], related: f.related, ...(s ? { suggestion: toSuggestion(s) } : {}),
  createdAt: f.createdAt.toISOString(), resolvedAt: f.resolvedAt?.toISOString() ?? null,
});

const SEVERITY_ORDER = sql`case ${findings.severity} when 'blocker' then 0 when 'warning' then 1 else 2 end`;

/** Blockers first, then warnings, then info; within a severity the biggest ₹ first. */
export async function listFindings(db: DbOrTx, shipmentId: string, status?: string): Promise<Finding[]> {
  const rows = await db.select().from(findings)
    .where(and(eq(findings.shipmentId, shipmentId), status ? eq(findings.status, status) : undefined))
    .orderBy(SEVERITY_ORDER, sql`coalesce((${findings.impact}->>'inr')::numeric, 0) desc`, asc(findings.createdAt));
  if (!rows.length) return [];
  const sugs = await db.select().from(suggestions).where(inArray(suggestions.findingId, rows.map((r) => r.id)));
  const byFinding = new Map<string, SuggestionRow>();
  for (const s of sugs) byFinding.set(s.findingId, s);
  return rows.map((f) => toFinding(f, byFinding.get(f.id)));
}

export async function getFindingRow(db: DbOrTx, id: string): Promise<FindingRow | null> {
  const [r] = await db.select().from(findings).where(eq(findings.id, id)).limit(1);
  return r ?? null;
}
