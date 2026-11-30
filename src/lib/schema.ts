import { z } from "zod";

export const Source = z.object({
  source_id: z.string(),
  title: z.string(),
  issuer: z.string(),
  url: z.url(),
  ref: z.string().optional(),
  published: z.string().optional(),
});
export type Source = z.infer<typeof Source>;

export const HSLine = z.object({
  hs8: z.string().regex(/^\d{8}$/),
  description: z.string(),
  chapter: z.number().int(),
  heading: z.string().regex(/^\d{4}$/),
  heading_text: z.string(),
  policy: z.enum(["Free", "Restricted", "Prohibited", "STE"]),
  verified: z.boolean(),
  source_id: z.string(),
  keywords: z.string(),
});
export type HSLine = z.infer<typeof HSLine>;

export const HSQuestion = z.object({
  id: z.string(),
  when_headings: z.array(z.string()),
  question: z.string(),
  hint: z.string(),
  options: z.array(z.object({ label: z.string(), add: z.string() })),
  signals: z.array(z.string()),
});
export type HSQuestion = z.infer<typeof HSQuestion>;

export const RuleThen = z.object({
  kind: z.enum(["document", "flag"]),
  id: z.string(),
  class: z.enum(["mandatory", "conditional", "destination"]).optional(),
  severity: z.enum(["info", "warn", "block"]).optional(),
  title: z.string(),
  why: z.string(),
  issuer: z.string().optional(),
  stage: z.string().optional(),
});
export const Rule = z.object({
  rule_id: z.string(),
  when: z.any(),
  then: RuleThen,
  source_id: z.string(),
});
export type Rule = z.infer<typeof Rule>;

export const Rate = z.object({
  scheme: z.enum(["RoDTEP", "RoSCTL", "DBK"]),
  hs8: z.string(),
  rate_pct: z.number().nonnegative(),
  verified: z.boolean(),
  note: z.string().optional(),
  source_id: z.string(),
});
export type Rate = z.infer<typeof Rate>;

export const Scheme = z.object({
  scheme: z.enum(["RoDTEP", "RoSCTL", "DBK", "EPM"]),
  name: z.string(),
  long: z.string(),
  chapters: z.union([z.array(z.number()), z.string()]),
  excludes: z.array(z.string()),
  claim: z.string(),
  source_id: z.string(),
  valid_until: z.string().nullable(),
  cap_note: z.string().optional(),
  msme_only: z.boolean().optional(),
  no_amount: z.boolean().optional(),
});
export type Scheme = z.infer<typeof Scheme>;

export const Country = z.object({
  iso: z.string().length(2),
  name: z.string(),
  name_hi: z.string().optional(),
  eu: z.boolean(),
  fta: z.string().nullable(),
});
export type Country = z.infer<typeof Country>;

export const FtaData = z.object({
  countries: z.array(Country),
  agreements: z.record(z.string(), z.object({ name: z.string(), in_force: z.string(), source_id: z.string() })),
  tariffs: z.array(
    z.object({
      agreement: z.string().nullable(),
      partner: z.string(),
      hs6: z.string(),
      mfn_pct: z.number(),
      pref_pct: z.number().nullable(),
      verified: z.boolean(),
      note: z.string().optional(),
      source_id: z.string(),
    }),
  ),
});

export const Chunk = z.object({ id: z.string(), source_id: z.string(), text: z.string() });

/** What the user asks for. Validated at every API boundary. */
export const ShipmentInput = z.object({
  product: z.string().trim().min(2).max(300),
  destination: z.string().length(2),
  mode: z.enum(["sea", "air"]),
  fob_inr: z.number().positive().max(1e10),
  qty: z.number().positive().max(1e9),
  unit: z.string().max(12).default("pcs"),
  msme: z.boolean().default(true),
  hs8: z.string().regex(/^\d{8}$/).optional(),
});
export type ShipmentInput = z.infer<typeof ShipmentInput>;

export type Facts = {
  hs: { hs8: string; hs6: string; heading: string; chapter: number };
  policy: HSLine["policy"];
  destination: { iso: string; eu: boolean; fta: string | null };
  mode: "sea" | "air";
  fob_inr: number;
  qty: number;
  profile: { msme: boolean };
};

export type DocItem = {
  id: string;
  title: string;
  why: string;
  class: "mandatory" | "conditional" | "destination";
  issuer?: string;
  stage?: string;
  rule_id: string;
  source_id: string;
};
export type FlagItem = {
  id: string;
  title: string;
  why: string;
  severity: "info" | "warn" | "block";
  rule_id: string;
  source_id: string;
};
export type IncentiveItem = {
  scheme: Scheme["scheme"];
  name: string;
  long: string;
  eligible: boolean;
  amount_inr: number | null;
  rate_pct: number | null;
  effective_rate_pct: number | null;
  formula: string;
  verified: boolean;
  note?: string;
  claim: string;
  valid_until: string | null;
  excluded_by?: string;
  source_id: string;
};
export type FtaItem = {
  agreement: string | null;
  agreement_name: string | null;
  partner_name: string;
  mfn_pct: number | null;
  pref_pct: number | null;
  buyer_saving_inr: number;
  verified: boolean;
  note?: string;
  source_id: string;
};

export type AlertItem = { id: string; date: string; title: string; body: string; source_id: string };

export type Pack = {
  input: ShipmentInput & { hs8: string };
  hs: HSLine;
  country: Country;
  documents: DocItem[];
  flags: FlagItem[];
  incentives: IncentiveItem[];
  fta: FtaItem | null;
  summary: string;
  summary_hi: string;
  alerts: AlertItem[];
  rules_as_of: string;
};

export type PackEvent =
  | { type: "start"; data: { input: Pack["input"]; hs: HSLine; country: Country; rules_as_of: string } }
  | { type: "document"; data: DocItem }
  | { type: "flag"; data: FlagItem }
  | { type: "incentive"; data: IncentiveItem }
  | { type: "fta"; data: FtaItem }
  | { type: "summary"; data: { en: string; hi: string } }
  | { type: "alert"; data: AlertItem }
  | { type: "done"; data: { documents: number; flags: number } }
  | { type: "error"; data: string };

export type HSCandidate = { hs8: string; description: string; heading_text: string; confidence: number; reasons: string[] };
export type ClassifyResult = {
  candidates: HSCandidate[];
  question: HSQuestion | null;
  method: "ai" | "keyword";
  translated?: string;
};
