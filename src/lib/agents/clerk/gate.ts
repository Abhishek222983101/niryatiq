/** SPEC §8.1: canGenerate = no open blocker AND every fact the templates print is present and not "ungrounded-only". Otherwise E_BLOCKERS_OPEN (HTTP 409 with the list). */
import { and, eq, inArray } from "drizzle-orm";
import type { DbOrTx } from "@/lib/db/client";
import { findings, observations } from "@/lib/db/schema";
import { getFacts } from "@/lib/core/facts";
import { NqError } from "@/lib/core/errors";
import { FactView } from "@/lib/platform/factview";
import { makePackData } from "./data";
import { TEMPLATES } from "./templates";

export type Gate = {
  ok: boolean;
  blockers: Array<{ findingId: string; ruleId: string; message: string }>;
  missing: string[];
  ungrounded: string[];
};

export async function evaluateGate(db: DbOrTx, shipmentId: string): Promise<Gate> {
  const [open, rows] = await Promise.all([
    db.select().from(findings).where(and(eq(findings.shipmentId, shipmentId), eq(findings.status, "open"), eq(findings.severity, "blocker"))),
    getFacts(db, shipmentId),
  ]);
  const view = new FactView(rows);
  const data = makePackData("x", view, 0, "");
  const applicable = TEMPLATES.filter((t) => t.applies(view));
  const missing = [...new Set(applicable.flatMap((t) => t.required(view)))].filter((k) => !view.has(k));
  const used = new Set(applicable.flatMap((t) => t.factKeys(data)));
  const obsIds = rows.filter((r) => used.has(r.factKey) && r.status === "proposed" && r.sourceObservationId).map((r) => r.sourceObservationId!);
  const bad = new Set(obsIds.length ? (await db.select({ id: observations.id }).from(observations).where(and(inArray(observations.id, obsIds), eq(observations.grounded, false)))).map((o) => o.id) : []);
  const ungrounded = rows.filter((r) => used.has(r.factKey) && r.status === "proposed" && r.sourceObservationId && bad.has(r.sourceObservationId)).map((r) => r.factKey);
  const blockers = open.map((f) => ({ findingId: f.id, ruleId: f.ruleId, message: f.message }));
  return { ok: blockers.length === 0 && missing.length === 0 && ungrounded.length === 0, blockers, missing, ungrounded };
}

export function assertGate(g: Gate): void {
  if (g.ok) return;
  const parts: string[] = [];
  if (g.blockers.length) parts.push(`${g.blockers.length} blocker${g.blockers.length === 1 ? "" : "s"} open (${g.blockers.map((b) => b.ruleId).join(", ")})`);
  if (g.missing.length) parts.push(`missing: ${g.missing.join(", ")}`);
  if (g.ungrounded.length) parts.push(`not read from a document: ${g.ungrounded.join(", ")}`);
  throw new NqError("E_BLOCKERS_OPEN", `Fix the blockers first: ${parts.join("; ")}.`, { blockers: g.blockers, missing: g.missing, ungrounded: g.ungrounded });
}
