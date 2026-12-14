/** What the Examiner works on: an in-memory picture of one shipment. Pure data, so every rule can be tested without a database. */
import type { DocType, Impact, Severity } from "@/lib/core/types";

export type Obs = { id: string; documentId: string; factKey: string; lineNo: number | null; raw: string; value: unknown; confidence: number; grounded: boolean };
export type Doc = { id: string; docType: DocType; fileName: string };
export type FactState = { value: unknown; status: "proposed" | "verified" | "locked"; authority: string };
/** carton-row sums for a packing list (from the parsed sheet), the evidence behind "its own carton rows add up to 5,000" */
export type CartonSums = { rows: number; qty: string | null; net: string | null; gross: string | null; cartons: number | null };

export type Snapshot = {
  docs: Doc[];
  obs: Obs[];
  /** the truth record as it stands (verified wins over proposed) */
  facts: Record<string, FactState>;
  /** carton-row sums per packing-list document id */
  cartons?: Record<string, CartonSums>;
  /** from the masters */
  master?: { exporterIec?: string | null; exporterGstin?: string | null; buyerName?: string | null };
  /** the demo clock "now" */
  now: Date;
  /** SEA or AIR when known (air shipments carry no load type or vessel) */
  mode?: "SEA" | "AIR" | null;
  /** fx and rates for impact; absent → impact has no ₹ figure */
  fx?: Record<string, number>;
};

export type LineGroup = { idx: number; members: Array<{ documentId: string; lineNo: number }> };
export type Verdict = "match" | "close" | "mismatch" | "unavailable";
export type VerdictCell = { factKey: string; documentId: string; verdict: Verdict; observationId: string | null; refObservationId: string | null };
export type Reference = { factKey: string; value: unknown; raw: string; docType: string; documentId: string | null; observationId: string | null; verified: boolean };

export type Draft = {
  ruleId: string; severity: Severity; factKeys: string[]; observationIds: string[]; docIds: string[]; message: string; impact: Impact; source: { label: string; url?: string; verified: boolean };
  related?: Array<{ ruleId: string; message: string; observationIds: string[] }>;
  /** engine-only: what the resolver needs; never stored */
  meta?: { kind: "cross" | "single" | "other"; offenders?: VerdictCell[]; refs?: Reference[]; detail?: { sum?: string; total?: string; kind: string; docId?: string } };
  suggestion?: { factKey: string; proposed: unknown; authority: { docType: string; documentId?: string; reason: string }; alternatives?: Array<{ value: unknown; when: string }>; effect?: { regenerates: string[]; notifies: string[] } };
};

/** What every rule sees. */
export type Ctx = {
  snap: Snapshot;
  groups: LineGroup[];
  verdicts: VerdictCell[];
  refs: Map<string, Reference>;
  /** grouped fact key → doc id → best observation */
  reading: Map<string, Map<string, Obs>>;
  docById: Map<string, Doc>;
  obsById: Map<string, Obs>;
};
