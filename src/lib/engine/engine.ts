import jsonLogic from "json-logic-js";
import { countryByIso, fta, hsByCode, rates, rules, schemes, RULES_AS_OF } from "../data";
import type {
  DocItem,
  Facts,
  FlagItem,
  FtaItem,
  IncentiveItem,
  Pack,
  PackEvent,
  ShipmentInput,
} from "../schema";
import { formatINR } from "../format";

export class EngineError extends Error {}

/** Build the facts the rules run against. Pure. */
export function buildFacts(input: ShipmentInput & { hs8: string }): Facts {
  const hs = hsByCode(input.hs8);
  if (!hs) throw new EngineError(`Unknown HS code ${input.hs8}`);
  const country = countryByIso(input.destination);
  if (!country) throw new EngineError(`Unsupported destination ${input.destination}`);
  return {
    hs: { hs8: hs.hs8, hs6: hs.hs8.slice(0, 6), heading: hs.heading, chapter: hs.chapter },
    policy: hs.policy,
    destination: { iso: country.iso, eu: country.eu, fta: country.fta },
    mode: input.mode,
    fob_inr: input.fob_inr,
    qty: input.qty,
    profile: { msme: input.msme },
  };
}

const CLASS_ORDER = { mandatory: 0, conditional: 1, destination: 2 } as const;
const SEVERITY_ORDER = { block: 0, warn: 1, info: 2 } as const;

/** Run every rule; return documents and flags, de-duplicated by id. Pure. */
export function evaluateRules(facts: Facts): { documents: DocItem[]; flags: FlagItem[] } {
  const documents = new Map<string, DocItem>();
  const flags = new Map<string, FlagItem>();
  for (const r of rules) {
    const fired = r.when === true || Boolean(jsonLogic.apply(r.when, facts));
    if (!fired) continue;
    const t = r.then;
    if (t.kind === "document" && !documents.has(t.id)) {
      documents.set(t.id, {
        id: t.id,
        title: t.title,
        why: t.why,
        class: t.class ?? "mandatory",
        issuer: t.issuer,
        stage: t.stage,
        rule_id: r.rule_id,
        source_id: r.source_id,
      });
    }
    if (t.kind === "flag" && !flags.has(t.id)) {
      flags.set(t.id, {
        id: t.id,
        title: t.title,
        why: t.why,
        severity: t.severity ?? "info",
        rule_id: r.rule_id,
        source_id: r.source_id,
      });
    }
  }
  return {
    documents: [...documents.values()].sort((a, b) => CLASS_ORDER[a.class] - CLASS_ORDER[b.class]),
    flags: [...flags.values()].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]),
  };
}

function schemeCovers(chapters: number[] | string, chapter: number): boolean {
  if (Array.isArray(chapters)) return chapters.includes(chapter);
  if (chapters === "all") return true;
  const m = /^not (.+)$/.exec(chapters);
  if (m) return !m[1].split(",").map(Number).includes(chapter);
  return false;
}

/** Incentive estimates. Amounts only come from rate rows; never invented. Pure. */
export function computeIncentives(facts: Facts): IncentiveItem[] {
  const out: IncentiveItem[] = [];
  const eligibleSchemes = new Set<string>();
  for (const s of schemes) {
    if (schemeCovers(s.chapters, facts.hs.chapter) && (!s.msme_only || facts.profile.msme)) {
      eligibleSchemes.add(s.scheme);
    }
  }
  for (const s of schemes) {
    const covers = eligibleSchemes.has(s.scheme);
    const excludedBy = [...eligibleSchemes].find((other) => other !== s.scheme && s.excludes.includes(other));
    if (s.msme_only && !facts.profile.msme) continue;
    if (!covers && !excludedBy) continue;
    const rate = rates.find((r) => r.scheme === s.scheme && r.hs8 === facts.hs.hs8);
    const base = {
      scheme: s.scheme,
      name: s.name,
      long: s.long,
      claim: s.claim,
      valid_until: s.valid_until,
      source_id: rate?.source_id ?? s.source_id,
    };
    if (!covers) {
      // Covered by a mutually exclusive scheme: show why it is not claimable.
      out.push({
        ...base,
        eligible: false,
        amount_inr: null,
        rate_pct: null,
        effective_rate_pct: null,
        formula: `Not claimable: this product is covered by ${excludedBy}`,
        verified: true,
        excluded_by: excludedBy,
      });
      continue;
    }
    if (s.no_amount) {
      out.push({
        ...base,
        eligible: true,
        amount_inr: null,
        rate_pct: null,
        effective_rate_pct: null,
        formula: "Support through banks; no fixed rate per shipment",
        verified: true,
      });
      continue;
    }
    if (!rate) {
      out.push({
        ...base,
        eligible: true,
        amount_inr: null,
        rate_pct: null,
        effective_rate_pct: null,
        formula: "Rate for this exact code not loaded yet",
        verified: false,
      });
      continue;
    }
    const capped = s.scheme === "RoDTEP" && facts.hs.chapter > 24;
    const effective = capped ? rate.rate_pct * 0.5 : rate.rate_pct;
    const amount = Math.round((effective / 100) * facts.fob_inr);
    out.push({
      ...base,
      eligible: true,
      amount_inr: amount,
      rate_pct: rate.rate_pct,
      effective_rate_pct: effective,
      formula: capped
        ? `${rate.rate_pct}% notified × 50% cap = ${effective}% of FOB ${formatINR(facts.fob_inr)}`
        : `${effective}% of FOB ${formatINR(facts.fob_inr)}`,
      verified: rate.verified,
      note: capped ? s.cap_note : rate.note,
    });
  }
  const order = (i: IncentiveItem) => (i.eligible ? (i.amount_inr ?? -1) : -2);
  return out.sort((a, b) => order(b) - order(a));
}

/** Duty the buyer saves at destination under a trade agreement. Pure. */
export function computeFta(facts: Facts): FtaItem | null {
  const country = countryByIso(facts.destination.iso)!;
  const partner = country.eu ? "EU" : country.iso;
  const row = fta.tariffs.find((t) => t.partner === partner && t.hs6 === facts.hs.hs6);
  if (!row) return null;
  const agreement = row.agreement ? fta.agreements[row.agreement] : null;
  const saving =
    row.pref_pct === null ? 0 : Math.round(((row.mfn_pct - row.pref_pct) / 100) * facts.fob_inr);
  return {
    agreement: row.agreement,
    agreement_name: agreement?.name ?? null,
    partner_name: country.name,
    mfn_pct: row.mfn_pct,
    pref_pct: row.pref_pct,
    buyer_saving_inr: saving,
    verified: row.verified,
    note: row.note,
    source_id: row.source_id,
  };
}

/** Plain-language summary written from the pack itself, so it cannot state anything the rules didn't. */
export function summarise(p: Omit<Pack, "summary">): string {
  const mandatory = p.documents.filter((d) => d.class === "mandatory").length;
  const other = p.documents.length - mandatory;
  const money = p.incentives.reduce((s, i) => s + (i.eligible && i.amount_inr ? i.amount_inr : 0), 0);
  const block = p.flags.find((f) => f.severity === "block");
  const parts = [
    `Your ${p.input.product} (${formatHs(p.hs.hs8)}) can be exported${p.hs.policy === "Free" ? " freely" : ` only under ${p.hs.policy} policy`} to ${p.country.name}.`,
    `You need ${mandatory} core documents and ${other} more for this product and market.`,
  ];
  if (money > 0) parts.push(`You can claim about ${formatINR(money)} in export incentives.`);
  if (p.fta && p.fta.buyer_saving_inr > 0)
    parts.push(
      `Your buyer saves about ${formatINR(p.fta.buyer_saving_inr)} in import duty under ${p.fta.agreement_name} if you send proof of origin.`,
    );
  if (block) parts.push(`Watch out: ${block.title}.`);
  return parts.join(" ");
}

export function formatHs(hs8: string) {
  return `${hs8.slice(0, 4)}.${hs8.slice(4, 6)}.${hs8.slice(6)}`;
}

export function buildPack(input: ShipmentInput & { hs8: string }): Pack {
  const facts = buildFacts(input);
  const { documents, flags } = evaluateRules(facts);
  const base = {
    input,
    hs: hsByCode(input.hs8)!,
    country: countryByIso(input.destination)!,
    documents,
    flags,
    incentives: computeIncentives(facts),
    fta: computeFta(facts),
    rules_as_of: RULES_AS_OF,
  };
  return { ...base, summary: summarise(base) };
}

/** The order rows appear on the manifest. */
export function packEvents(pack: Pack): PackEvent[] {
  const ev: PackEvent[] = [
    { type: "start", data: { input: pack.input, hs: pack.hs, country: pack.country, rules_as_of: pack.rules_as_of } },
    { type: "summary", data: pack.summary },
    ...pack.flags.map((data) => ({ type: "flag" as const, data })),
    ...pack.documents.map((data) => ({ type: "document" as const, data })),
    ...pack.incentives.map((data) => ({ type: "incentive" as const, data })),
  ];
  if (pack.fta) ev.push({ type: "fta", data: pack.fta });
  ev.push({ type: "done", data: { documents: pack.documents.length, flags: pack.flags.length } });
  return ev;
}
