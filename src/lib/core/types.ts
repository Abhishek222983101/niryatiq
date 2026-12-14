/**
 * THE shared contract (T1 owns; T2 and T3 import, never copy). zod schemas + inferred types for CANON §3-§5 and SPEC §2.
 * A change here after P1.6 needs a `CONTRACT-CHANGE:` note in LANE-NOTES.md (TERMINALS.md §3).
 */
import { z } from "zod";

// ---------- CANON enums ----------
export const DOC_TYPES = ["PO", "PI", "CI", "PL", "SI", "GSTINV", "SUPINV", "LC", "BKG", "CHK", "BL", "COO", "INS", "EMAIL", "OTHER"] as const;
export const DocType = z.enum(DOC_TYPES);
export type DocType = z.infer<typeof DocType>;

export const GEN_KINDS = ["CI", "PL_PDF", "PL_XLSX", "SI", "CHA_SHEET", "GST_ENDORSE", "COO_DATA", "SHIP_ADVICE", "BOE_DRAFT", "SCHEME_DECL", "EXCHANGE_ZIP"] as const;
export const GenKind = z.enum(GEN_KINDS);
export type GenKind = z.infer<typeof GenKind>;

export const VERDICTS = ["match", "close", "mismatch", "unavailable"] as const;
export const Verdict = z.enum(VERDICTS);
export type Verdict = z.infer<typeof Verdict>;
export const VERDICT_LABEL: Record<Verdict, string> = { match: "Match", close: "Close match", mismatch: "No match", unavailable: "Unavailable" };

export const Severity = z.enum(["blocker", "warning", "info"]);
export type Severity = z.infer<typeof Severity>;
export const FindingStatus = z.enum(["open", "accepted", "overridden", "dismissed", "resolved"]);
export type FindingStatus = z.infer<typeof FindingStatus>;
export const FactStatus = z.enum(["proposed", "verified", "locked"]);
export type FactStatus = z.infer<typeof FactStatus>;
export const DocStatus = z.enum(["received", "classified", "read", "checked", "failed"]);
export type DocStatus = z.infer<typeof DocStatus>;
export const SHIPMENT_STATUSES = ["draft", "intake", "checking", "no_go", "go", "pack_ready", "handed_off", "cha_back", "cleared", "shipped", "realising", "closed"] as const;
export const ShipmentStatus = z.enum(SHIPMENT_STATUSES);
export type ShipmentStatus = z.infer<typeof ShipmentStatus>;
export const ActionStatus = z.enum(["pending", "approved", "rejected", "expired", "executed", "failed"]);
export type ActionStatus = z.infer<typeof ActionStatus>;
export const ACTION_TYPES = ["apply_suggestion", "send_cha_corrections", "generate_pack", "handoff_exchange", "send_ship_advice"] as const;
export const ActionType = z.enum(ACTION_TYPES);
export type ActionType = z.infer<typeof ActionType>;
export const ApprovalChannel = z.enum(["app", "email", "whatsapp", "voice", "api"]);
export type ApprovalChannel = z.infer<typeof ApprovalChannel>;
export const ApprovalDecision = z.enum(["approve", "reject", "override", "dismiss"]);
export type ApprovalDecision = z.infer<typeof ApprovalDecision>;
export const JobStatus = z.enum(["queued", "running", "done", "failed", "dead"]);
export type JobStatus = z.infer<typeof JobStatus>;
export const DocChannel = z.enum(["upload", "email", "whatsapp", "api", "generated"]);
export type DocChannel = z.infer<typeof DocChannel>;
export const Role = z.enum(["owner", "clerk", "viewer"]);
export type Role = z.infer<typeof Role>;
export const PartyKind = z.enum(["exporter", "buyer", "consignee", "notify", "supplier", "cha", "forwarder", "bank"]);
export type PartyKind = z.infer<typeof PartyKind>;
export const AGENT_IDS = ["mailroom", "reader", "examiner", "customs", "clerk", "archivist", "dispatcher"] as const;
export const AgentId = z.enum(AGENT_IDS);
export type AgentId = z.infer<typeof AgentId>;
export const STAGES = ["02", "03", "04", "05", "06", "07"] as const;
export const Stage = z.enum(STAGES);
export type Stage = z.infer<typeof Stage>;

// ---------- job kinds (SPEC §1) ----------
export const JOB_KINDS = [
  "mailroom.poll", "mailroom.ingest_message", "mailroom.classify", "reader.parse", "reader.extract",
  "examiner.check", "customs.assess", "dispatcher.evaluate", "dispatcher.notify",
  "clerk.generate", "clerk.exchange", "archivist.index", "webhook.deliver",
] as const;
export const JobKind = z.enum(JOB_KINDS);
export type JobKind = z.infer<typeof JobKind>;

// ---------- evidence (SPEC §2, D-F31) ----------
const Bbox = z.tuple([z.number(), z.number(), z.number(), z.number()]);
export const Evidence = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pdf"), documentId: z.string(), page: z.number().int().min(1), bbox: Bbox, tokenIds: z.array(z.string()) }),
  z.object({ kind: z.literal("image"), documentId: z.string(), page: z.number().int().min(1), bbox: Bbox, tokenIds: z.array(z.string()) }),
  z.object({ kind: z.literal("cell"), documentId: z.string(), sheet: z.string(), ref: z.string(), range: z.string().optional() }),
  z.object({ kind: z.literal("email"), documentId: z.string(), line: z.number().int().min(0), charStart: z.number().int().min(0), charEnd: z.number().int().min(0) }),
]);
export type Evidence = z.infer<typeof Evidence>;

export const Reader = z.enum(["text", "ocr", "vision", "llm"]);
export const Observation = z.object({
  id: z.string(), documentId: z.string(), shipmentId: z.string().nullable().default(null),
  factKey: z.string(), lineNo: z.number().int().nullable().default(null),
  raw: z.string(), value: z.unknown(),
  confidence: z.number().min(0).max(1), grounded: z.boolean(),
  evidence: z.array(Evidence), readers: z.array(Reader),
  alt: z.object({ raw: z.string(), value: z.unknown(), reader: z.enum(["ocr", "vision", "llm"]) }).optional(),
});
export type Observation = z.infer<typeof Observation>;

// ---------- findings and suggestions ----------
export const Impact = z.object({ inr: z.number().optional(), delayDays: z.number().optional(), basis: z.string(), verified: z.boolean() });
export type Impact = z.infer<typeof Impact>;
export const FindingSource = z.object({ label: z.string(), url: z.string().optional(), verified: z.boolean() });
export const Suggestion = z.object({
  id: z.string(), findingId: z.string(), factKey: z.string(), proposed: z.unknown(),
  authority: z.object({ docType: z.string(), documentId: z.string().optional(), reason: z.string() }),
  alternatives: z.array(z.object({ value: z.unknown(), when: z.string() })),
  effect: z.object({ regenerates: z.array(z.string()), notifies: z.array(z.string()) }),
  status: z.enum(["open", "accepted", "rejected"]).default("open"),
});
export type Suggestion = z.infer<typeof Suggestion>;
export const Finding = z.object({
  id: z.string(), shipmentId: z.string(), ruleId: z.string(), severity: Severity,
  factKeys: z.array(z.string()), observationIds: z.array(z.string()), message: z.string(),
  impact: Impact, source: FindingSource, status: FindingStatus,
  /** same-root intra-document checks attached to this card (SPEC §6.3 grouping rule) */
  related: z.array(z.object({ ruleId: z.string(), message: z.string(), observationIds: z.array(z.string()) })).default([]),
  suggestion: Suggestion.optional(),
  createdAt: z.string(), resolvedAt: z.string().nullable().default(null),
});
export type Finding = z.infer<typeof Finding>;

// ---------- facts ----------
export const Fact = z.object({
  id: z.string(), shipmentId: z.string(), factKey: z.string(), value: z.unknown(), status: FactStatus,
  authority: z.string(), sourceObservationId: z.string().nullable(), version: z.number().int(),
  verifiedBy: z.string().nullable(), approvalId: z.string().nullable(), updatedAt: z.string(),
});
export type Fact = z.infer<typeof Fact>;

// ---------- principal (D-F39) ----------
export const Principal = z.object({
  kind: z.enum(["session", "secret", "publishable"]), orgId: z.string(), role: Role,
  scopes: z.array(z.string()), keyId: z.string().optional(),
});
export type Principal = z.infer<typeof Principal>;

export const SCOPES = ["shipments:read", "documents:write", "findings:write", "pack:write", "actions:approve", "webhooks:write", "owner"] as const;
export type Scope = (typeof SCOPES)[number];

// ---------- org settings ----------
export const OrgSettings = z.object({
  escalationProfile: z.enum(["demo", "prod"]).default("demo"),
  callLanguage: z.enum(["hinglish", "en", "hi"]).default("hinglish"),
  hsModelUrl: z.string().url().nullable().default(null),
  demoClockOffsetMin: z.number().int().min(-43200).max(43200).default(0),
  fxSource: z.string().default("fixed"),
});
export type OrgSettings = z.infer<typeof OrgSettings>;

// ---------- audit events ----------
export const Actor = z.object({ kind: z.enum(["agent", "user", "system"]), id: z.string() });
export type Actor = z.infer<typeof Actor>;
export const AuditEvent = z.object({
  seq: z.number().int(), id: z.string(), shipmentId: z.string().nullable(), type: z.string(),
  actor: Actor, data: z.record(z.string(), z.unknown()), at: z.string(),
});
export type AuditEvent = z.infer<typeof AuditEvent>;

/** Event types written by T1 core. Others are free-form dotted names (`agent.noun.verb`). */
export const EVENT_TYPES = [
  "document.received", "document.classified", "document.read", "document.failed", "document.filed",
  "fact.proposed", "fact.verified", "fact.restored", "finding.created", "finding.resolved", "finding.decided",
  "check.completed", "action.created", "action.approved", "action.rejected", "action.expired", "action.executed",
  "call.started", "call.answered", "pack.generated", "exchange.built", "job.failed", "shipment.status", "shipment.go", "shipment.no_go",
] as const;
