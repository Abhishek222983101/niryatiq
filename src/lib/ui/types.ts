/**
 * View types for the host shell: exactly the shapes in API.md §2 and §2.1.
 * Contract types (Finding, Evidence, AuditEvent…) come from `@/lib/core/types` (T1's, never copied).
 * When T1 publishes `@/lib/platform/schemas` (P1.3), swap these for re-exports; names stay the same.
 */
import type {
  ActionStatus, ActionType, ApprovalChannel, AuditEvent, DocChannel, DocStatus, DocType, FactStatus, Finding, GenKind, ShipmentStatus, Stage, Verdict,
} from "@/lib/core/types";

export type { AuditEvent, Finding, Verdict, DocType, GenKind, Stage, ShipmentStatus, FactStatus, ActionStatus, ActionType, ApprovalChannel, DocStatus };

export type Readiness = {
  verdict: "go" | "no_go" | "checking";
  blockers: { findingId: string; ruleId: string; message: string }[];
  warnings: number;
  inrAtRisk: number;
  inrVerified: boolean;
  nextDeadline: { code: string; dueAt: string } | null;
};

export type Shipment = {
  id: string; ref: string; title: string; status: ShipmentStatus; stage: Stage; mode: "SEA" | "AIR" | null;
  buyer: { id: string; name: string; country: string | null } | null;
  destination: { portCode: string | null; country: string | null } | null;
  isHistory: boolean; exportDate: string | null; createdAt: string; updatedAt: string; documentCount?: number; openFindings?: number;
};
export type ShipmentRow = Shipment & { readiness: Readiness };
export type ShipmentDetail = { shipment: Shipment; readiness: Readiness };

export type DocSummary = {
  id: string; fileName: string; docType: DocType; docTypeConfidence: number; status: DocStatus; channel: DocChannel;
  shipmentRef: string | null; filing?: { reason: string; matchedKey?: string | null } | null;
  messageId?: string | null; pages?: number | null; observationCount?: number; errorCode?: string | null; createdAt: string;
};

export type MatrixCell = {
  verdict: Verdict; raw: string; value: unknown; observationId: string | null;
  /** D-F36: shown once the fact is verified and our own document will be regenerated */
  after?: { value: unknown; verdict: "match"; reason: "regenerates" | "source_differs" };
};
export type Matrix = {
  facts: string[];
  truth: Record<string, { value: unknown; status: FactStatus }>;
  documents: DocSummary[];
  cells: Record<string, Record<string, MatrixCell>>;
};

export type DocText = {
  format: "pdf" | "image" | "xlsx" | "email";
  pages: { n: number; widthPt?: number; heightPt?: number; widthPx?: number; heightPx?: number }[];
  cells?: Record<string, Record<string, { v: string; merged?: string }>>;
  lines?: string[];
};

export type FactVersion = { version: number; value: unknown; status: FactStatus; changedBy: string | null; approvalId: string | null; at: string };

export type DecisionBody = { decision: "accept" | "override" | "dismiss" | "reopen"; value?: unknown; reason?: string };
export type DecisionResult = { finding: Finding; changedFacts: string[]; verdicts: unknown; readiness?: Readiness };

export type Action = {
  id: string; shipmentId: string; shipmentRef?: string; type: ActionType; summary: string; status: ActionStatus; payload?: unknown;
  expiresAt: string; createdBy: string; decidedChannel?: ApprovalChannel | null; decidedAt?: string | null; executedAt?: string | null;
  errorCode?: string | null;
  ladder?: { step: "in_app" | "email" | "voice" | "stopped"; nextAt?: string | null } | null;
};
export type Call = { id: string; actionId: string; status: "dry_run" | "queued" | "ringing" | "in_progress" | "completed" | "no_answer" | "failed"; dryRun: boolean; toLast4: string | null; startedAt?: string | null; endedAt?: string | null };
export type CallEvent = { seq: number; kind: "said" | "heard" | "status"; textHi?: string | null; textEn?: string | null; confidence?: number | null; at: string };

export type GeneratedDocument = {
  id: string; genKind: GenKind; version: number; factsHash: string; documentId: string; fileName: string; createdAt: string;
  needsRegen: boolean; valueCheck?: { checked: number; differences: number };
};
export type ExchangePackage = {
  version: number; factsHash: string; downloadUrl: string;
  manifest: { files: { name: string; sha256: string; bytes: number }[]; schema?: string; sbFields?: number; sbFieldsWithEvidence?: number };
};
export type Deadline = { code: string; label?: string; dueAt: string; source: string; shipmentRef?: string; touchesBlocker?: boolean; state?: "ok" | "soon" | "overdue" };

export type AskQuery = { metric: string; groupBy?: string; filters: Record<string, unknown> };
export type AskResponse = {
  query?: AskQuery; rows: Record<string, unknown>[]; answer: string; sql?: string;
  /** "Which buyer do you mean?" */ clarify?: string | null; options?: string[];
};
export type SearchHit = { kind: "doc_text" | "shipment_summary" | "finding" | "shipment" | "document"; shipmentRef: string; documentId?: string | null; title: string; snippet: string; score: number };

export type Message = { id: string; direction: "in" | "out"; mailboxRole: "exporter" | "cha" | "buyer"; from: string; to: string[]; subject: string; at: string; documentIds: string[]; shipmentRef?: string | null; body?: string };

export type SystemStatus = {
  jobs: { queued: number; running: number; dead: number; recent: { id: string; kind: string; status: string; at: string }[] };
  llm: { today: number; byModel: Record<string, number> };
  sidecar: { mode: string; configured: boolean; healthy: boolean | null };
  calls: { enabled: boolean; dryRun: boolean; usedToday: number; cap: number };
};
export type OrgSettingsView = { escalationProfile: "demo" | "prod"; callLanguage: "hinglish" | "en" | "hi"; hsModelUrl: string | null; demoClockOffsetMin: number };
export type SessionInfo = { role: "owner" | "clerk" | "viewer"; owner: boolean; demo: { clockOffsetMin: number; callsDryRun: boolean }; /** the address mail is forwarded to, when the API knows it [ASSUMED, optional] */ inbox?: string };

export type MasterKind = "org" | "parties" | "products" | "lc" | "licences";

export type NqErrorCode = string;
