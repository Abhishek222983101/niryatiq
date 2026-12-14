/**
 * Job `customs.assess` (SPEC §1, §7): HS suggestion per line, HSC-003, scheme checks SCH-002 / SCH-003, price band PRC-004, incentive estimate.
 * Writes findings through `reconcileFindings` (producer "customs", D-F46) so it resolves only its own rule ids. Never overwrites a printed HS (SPEC §7.1).
 * Enqueues `examiner.check` only when it proposed a new fact.
 */
import { and, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { hsPredictions } from "@/lib/db/schema";
import { getFacts, proposeFact } from "@/lib/core/facts";
import { getOrgSettings } from "@/lib/core/org";
import { newId } from "@/lib/core/ids";
import { dec, toNumber } from "@/lib/core/decimal";
import { FactView } from "@/lib/platform/factview";
import { reconcileFindings, type FindingDraft, type ReconcileResult } from "@/lib/platform/findings-out";
import { suggestHs, type Hs, type HsOptions } from "./hs";
import { estimateIncentives, fobInr } from "./estimate";
import { checkUnitValue, loadBands, basisLabel, type BandsFile } from "./price";
import { RODTEP_END, SCHEME_LABEL, rateFor, type Scheme } from "./rates";
import { claimsForLine, primarySchemeFor, schemeMismatches } from "./schemes";
import { prefillFromHistory } from "@/lib/agents/archivist/history";
import { historyAnomalies } from "@/lib/agents/archivist/anomaly";

export const CUSTOMS_RULE_IDS = ["HSC-003", "SCH-002", "SCH-003", "PRC-004", "WGT-004"] as const;
export type AssessDeps = { suggest?: (description: string) => Promise<Hs>; hsOptions?: HsOptions; /** tests inject bands; null = rule off */ bands?: BandsFile | null };

const pct = (p: number) => `${Math.round(p * 100)} %`;
const ymd = (s: string | null): string | null => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);

export type AssessResult = { predictions: number; proposedFacts: number; findings: ReconcileResult; estimate: ReturnType<typeof estimateIncentives> | null };

export async function assessShipment(db: Db, p: { orgId: string; shipmentId: string }, deps: AssessDeps = {}): Promise<AssessResult> {
  const view = new FactView(await getFacts(db, p.shipmentId));
  const settings = await getOrgSettings(db, p.orgId);
  const suggest = deps.suggest ?? ((d: string) => suggestHs(d, { hsModelUrl: settings.hsModelUrl, ...deps.hsOptions }));
  const lines = view.lines();
  const drafts: FindingDraft[] = [];
  let predictions = 0, proposedFacts = 0;

  // ---- HS suggestion per line (cached per line + text) and HSC-003
  const existing = await db.select().from(hsPredictions).where(eq(hsPredictions.shipmentId, p.shipmentId));
  for (const l of lines) {
    if (!l.description) continue;
    const cached = existing.find((e) => e.lineNo === l.index && e.text === l.description);
    let pred: Hs;
    if (cached) pred = cached.result as unknown as Hs;
    else {
      pred = await suggest(l.description);
      await db.insert(hsPredictions).values({ id: newId("hsPrediction"), shipmentId: p.shipmentId, lineNo: l.index, text: l.description, model: pred.model, version: pred.version, result: pred as unknown as Record<string, unknown>, fallback: pred.fallback });
      predictions++;
    }
    const key = `lines[${l.index}].hs_code`;
    const top3 = pred.hs6.map((h) => h.code);
    if (l.hs8) {
      const hs6 = l.hs8.slice(0, 6);
      if (!pred.fallback && !pred.abstain && top3.length && !top3.includes(hs6)) {
        const proposed = pred.india8.find((c) => c.code.startsWith(top3[0]))?.code ?? null;
        drafts.push({
          ruleId: "HSC-003", severity: "warning", factKeys: [key],
          message: `Our classifier suggests ${top3[0]} (${pct(pred.hs6[0].p)}) for "${l.description}". Please confirm.`,
          impact: { basis: "No money at stake until the code is confirmed.", verified: true },
          source: { label: `${pred.model} ${pred.version} model card`, verified: true },
          ...(proposed ? { suggestion: { factKey: key, proposed, authority: { docType: "CUSTOMS", reason: "Accepted classification." }, alternatives: [{ value: l.hs8, when: "if the printed code is right" }], effect: { regenerates: ["CI", "PL_PDF", "PL_XLSX", "SI", "CHA_SHEET"], notifies: [] } } } : {}),
        });
      }
    } else if (!pred.fallback && !pred.abstain && pred.india8[0]?.code.startsWith(top3[0] ?? "~")) {
      const r = await proposeFact(db, { orgId: p.orgId, shipmentId: p.shipmentId, key, value: pred.india8[0].code, authority: "CUSTOMS", changedBy: "agent:customs" });
      if (r.changed) proposedFacts++;
    }
  }

  // ---- schemes: SCH-002 (wrong scheme for the chapter), SCH-003 (RoDTEP ends 31 Dec 2026)
  const hs8s = lines.map((l) => l.hs8).filter((x): x is string => !!x);
  // nothing on record yet: propose the schemes the HS codes call for (chapter's primary scheme + drawback where listed). A proposal,
  // authority CUSTOMS: the owner confirms it on the handoff sheet; the CHA back-check (SCH-001) needs it (T1 integration, 13 Dec).
  let claimed = view.list("comp.schemes");
  if (!claimed.length && hs8s.length) {
    const proposed = [...new Set(hs8s.flatMap((h) => claimsForLine(h).map((c) => c.scheme)))].sort();
    const r = await proposeFact(db, { orgId: p.orgId, shipmentId: p.shipmentId, key: "comp.schemes", value: proposed, authority: "CUSTOMS", changedBy: "agent:customs" });
    if (r.changed) proposedFacts++;
    claimed = proposed;
  }
  const currency = view.str("totals.currency") ?? "USD";
  const est = lines.length && hs8s.length ? estimateIncentives(lines.filter((l) => l.hs8 && l.amountMinor != null).map((l) => ({ index: l.index, hs8: l.hs8!, amountMinor: l.amountMinor! })), currency, claimed.length ? claimed : undefined) : null;
  for (const m of schemeMismatches(hs8s, claimed)) {
    const rate = rateFor(m.expected, m.hs8);
    const fob = lines.filter((l) => l.hs8 === m.hs8 && l.amountMinor != null).map((l) => fobInr(l.amountMinor!, currency)).filter((x) => x);
    const inr = rate && fob.length ? toNumber(dec(fob.reduce((s, f) => s + f!.inr, 0))) * (rate.ratePct / 100) : undefined;
    drafts.push({
      ruleId: "SCH-002", severity: "blocker", factKeys: ["comp.schemes"],
      message: m.expected === "ROSCTL" ? "Chapters 61-63 claim RoSCTL, not RoDTEP." : `${SCHEME_LABEL[m.claimed]} is for apparel (chapters 61-63). This line claims ${SCHEME_LABEL[m.expected]}.`,
      impact: { ...(inr !== undefined ? { inr: Math.round(inr * 100) / 100 } : {}), basis: `Claim at risk: FOB x ${SCHEME_LABEL[m.expected]} rate${rate ? ` ${rate.ratePct} %` : " (no rate on file)"}`, verified: !!rate?.verified },
      source: { label: "RoDTEP / RoSCTL scope by chapter (07-FINALE/08-SOURCES)", verified: false },
      suggestion: { factKey: "comp.schemes", proposed: claimed.filter((s) => s.toUpperCase() !== m.claimed).concat(claimed.map((s) => s.toUpperCase()).includes(m.expected) ? [] : [m.expected]), authority: { docType: "CUSTOMS", reason: "Accepted classification." }, effect: { regenerates: ["CHA_SHEET", "SCHEME_DECL"], notifies: ["cha"] } },
    });
  }
  const leo = ymd(view.str("ship.leo_date")) ?? ymd(view.str("ship.etd"));
  const hasRodtep = claimed.map((s) => s.toUpperCase()).includes("RODTEP") || hs8s.some((h) => primarySchemeFor(h) === "RODTEP" && claimed.length === 0);
  if (hasRodtep && leo && leo > RODTEP_END) {
    const r = est?.lines.flatMap((x) => x.items).filter((i) => i.scheme === ("RODTEP" as Scheme) && i.inr != null) ?? [];
    const inr = r.length ? Math.round(r.reduce((s, i) => s + (i.inr ?? 0), 0) * 100) / 100 : undefined;
    drafts.push({
      ruleId: "SCH-003", severity: "warning", factKeys: ["comp.schemes"],
      message: `RoDTEP ends 31 Dec 2026; the LEO date decides the rate. Expected LEO ${leo}.`,
      impact: { ...(inr !== undefined ? { inr } : {}), basis: est ? est.basis : "RoDTEP at risk after 31 Dec 2026", verified: !!est?.verified && r.every((i) => i.verified) },
      source: { label: "CBIC Circular 55/2026 (RoDTEP end date)", verified: true },
    });
  }

  // ---- PRC-004: unit value against the Comtrade band (per piece where Comtrade counts items, per kg where it measured weight). Only |robust z| > 3.5 fires.
  const bands = deps.bands !== undefined ? deps.bands : loadBands();
  if (currency === "USD" && bands) {
    const hs6s = new Set(hs8s.map((h) => h.slice(0, 6)));
    let kgDone = false;
    for (const l of lines) {
      const hs6 = l.hs8?.slice(0, 6);
      const band = hs6 ? bands.bands[hs6] : undefined;
      if (!hs6 || !band) continue;
      let chk: ReturnType<typeof checkUnitValue> = null;
      let factKeys: string[] = [];
      if (band.basis === "unit" && l.unitPrice && (l.uqc === "PCS" || l.uqc === "NOS")) {
        chk = checkUnitValue(hs6, Number(l.unitPrice), "unit", bands);
        factKeys = [`lines[${l.index}].unit_price`];
      } else if (band.basis === "kg" && hs6s.size === 1 && !kgDone) {
        kgDone = true;
        const amount = view.num("totals.amount"), netKg = view.num("totals.net_kg");
        if (amount && netKg) { chk = checkUnitValue(hs6, amount / 100 / netKg, "kg", bands); factKeys = ["totals.amount", "totals.net_kg"]; }
      }
      if (chk) drafts.push({
        ruleId: "PRC-004", severity: "info", factKeys,
        message: `$${chk.value} ${basisLabel(chk.basis)} is outside the usual range for HS ${hs6} (P5-P95 $${chk.band.p5}-$${chk.band.p95} ${basisLabel(chk.basis)}, India's exports).`,
        impact: { basis: "Outside the usual range versus India's national average. Not an accusation.", verified: true },
        source: { label: "UN Comtrade, India exports (data/comtrade/bands.json)", verified: true },
      });
    }
  }

  // ---- the buyer's own history (P9.3): usual terms proposed once, then unusual weights and prices as info findings
  proposedFacts += (await prefillFromHistory(db, p)).proposed.length;
  drafts.push(...(await historyAnomalies(db, p)).drafts);

  const findings = await reconcileFindings(db, { orgId: p.orgId, shipmentId: p.shipmentId, producer: "customs", ruleIds: CUSTOMS_RULE_IDS, drafts });
  void and;
  return { predictions, proposedFacts, findings, estimate: est };
}
