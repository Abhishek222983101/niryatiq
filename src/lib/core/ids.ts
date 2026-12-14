import { monotonicFactory } from "ulid";

/** CANON §8 id prefixes. One prefix per table; `shp` rows also carry a human `ref` (SHP-118). */
export const ID_PREFIXES = {
  org: "org", user: "usr", party: "pty", product: "prd", lc: "lcm", licence: "lic",
  shipment: "shp", document: "doc", message: "msg", observation: "obs", lineGroup: "lgr",
  fact: "fct", factVersion: "fvr", finding: "fnd", suggestion: "sug", hsPrediction: "hsp",
  deadline: "dln", action: "act", approval: "apr", call: "call", callEvent: "cev",
  generated: "gen", exchange: "pkg", chunk: "chk", job: "job", event: "evt",
  apiKey: "key", webhook: "whk", delivery: "wdl", llmCall: "llm",
} as const;

export type IdKind = keyof typeof ID_PREFIXES;

const ulid = monotonicFactory();

export function newId(kind: IdKind): string {
  return `${ID_PREFIXES[kind]}_${ulid()}`;
}

const ID_RE = /^[a-z]{3,4}_[0-9A-HJKMNP-TV-Z]{26}$/;

export function isId(value: unknown, kind?: IdKind): value is string {
  if (typeof value !== "string" || !ID_RE.test(value)) return false;
  return kind ? value.startsWith(`${ID_PREFIXES[kind]}_`) : true;
}

/** `SHP-118` style shipment reference. */
export const SHIPMENT_REF_RE = /^SHP-\d{1,6}$/;
export const isShipmentRef = (v: unknown): v is string => typeof v === "string" && SHIPMENT_REF_RE.test(v);
