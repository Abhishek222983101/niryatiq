/**
 * Drizzle schema = DATA-MODEL §3, table for table. T1 owns this file.
 * Ids are `<prefix>_<ulid>` text (CANON §8), generated in code (core/ids.ts). Timestamps are timestamptz.
 * Append-only tables (audit_events, fact_versions, approvals, call_events) are protected by triggers in drizzle/0001_*.sql.
 * Enum-like text columns carry CHECK constraints built from the same arrays as core/types.ts, so SQL and code cannot drift.
 */
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn, bigint, bigserial, boolean, char, check, customType, date, index, integer, numeric,
  pgTable, primaryKey, real, smallint, text, timestamp, uniqueIndex, vector,
} from "drizzle-orm/pg-core";
import {
  ACTION_TYPES, DOC_TYPES, GEN_KINDS, JOB_KINDS, SHIPMENT_STATUSES, STAGES,
  type DocType, type Evidence, type OrgSettings,
} from "@/lib/core/types";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

/**
 * jsonb WITHOUT drizzle's double parse. Drizzle's built-in `jsonb` calls JSON.parse on any string the driver returns, but our
 * drivers (Neon Pool, PGlite) already return parsed values. So a stored "1840" came back as the number 1840 and "true" as a
 * boolean, which corrupts every decimal-string fact. Found by tests/unit/db/jsonb.test.ts on 13 Dec; same bug on Neon.
 */
const jsonb = <T = unknown>(name: string) =>
  customType<{ data: T; driverData: unknown }>({ dataType: () => "jsonb", toDriver: (v) => JSON.stringify(v), fromDriver: (v) => v as T })(name);

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => ts("created_at").notNull().defaultNow();
const inList = (col: string, values: readonly string[]) => sql.raw(`${col} in (${values.map((v) => `'${v}'`).join(", ")})`);

// ============ 3.1 Organisation and masters ============
export const orgs = pgTable("orgs", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  settings: jsonb("settings").$type<OrgSettings>().notNull().default(sql`'{}'::jsonb`),
  createdAt: createdAt(),
});

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  name: text("name").notNull(),
  role: text("role").notNull(),
  email: text("email"),
  phoneLast4: char("phone_last4", { length: 4 }),
  createdAt: createdAt(),
}, () => [check("users_role_chk", inList("role", ["owner", "clerk", "viewer"]))]);

export const parties = pgTable("parties", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  /** computed by canon `normaliseParty()` on every write (not a SQL generated column: one implementation, in TypeScript) */
  nameNorm: text("name_norm").notNull(),
  address: text("address"),
  country: char("country", { length: 2 }),
  iec: text("iec"),
  gstin: text("gstin"),
  adCode: text("ad_code"),
  emails: text("emails").array().notNull().default(sql`'{}'::text[]`),
  aliases: text("aliases").array().notNull().default(sql`'{}'::text[]`),
  createdAt: createdAt(),
}, (t) => [
  index("parties_org_kind_idx").on(t.orgId, t.kind),
  index("parties_name_trgm_idx").using("gin", t.nameNorm.op("gin_trgm_ops")),
  check("parties_kind_chk", inList("kind", ["exporter", "buyer", "consignee", "notify", "supplier", "cha", "forwarder", "bank"])),
]);

export const products = pgTable("products", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  styleNo: text("style_no").notNull(),
  description: text("description").notNull(),
  hs8: char("hs8", { length: 8 }),
  hsVerified: boolean("hs_verified").notNull().default(false),
  uqc: text("uqc"),
  pcsPerPackage: integer("pcs_per_package"),
  netKgPerUnit: numeric("net_kg_per_unit", { precision: 10, scale: 4 }),
}, (t) => [uniqueIndex("products_org_style_uq").on(t.orgId, t.styleNo)]);

export const lcMaster = pgTable("lc_master", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  lcNo: text("lc_no").notNull(),
  issuingBank: text("issuing_bank"),
  applicantPartyId: text("applicant_party_id").references(() => parties.id),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  currency: char("currency", { length: 3 }).notNull(),
  expiry: date("expiry", { mode: "string" }),
  latestShipment: date("latest_shipment", { mode: "string" }),
  partialAllowed: boolean("partial_allowed").notNull().default(false),
  tolerancePct: numeric("tolerance_pct", { precision: 5, scale: 2 }).notNull().default("0"),
  sourceDocumentId: text("source_document_id").references((): AnyPgColumn => documents.id),
}, (t) => [uniqueIndex("lc_master_org_lc_uq").on(t.orgId, t.lcNo)]);

export const advanceLicences = pgTable("advance_licences", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  licenceNo: text("licence_no").notNull(),
  kind: text("kind").notNull(),
  validTo: date("valid_to", { mode: "string" }),
  items: jsonb("items").$type<unknown[]>().notNull().default(sql`'[]'::jsonb`),
}, () => [check("adv_lic_kind_chk", inList("kind", ["AA", "EPCG"]))]);

// ============ 3.2 Shipments ============
export const shipments = pgTable("shipments", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  ref: text("ref").notNull(),
  status: text("status").notNull().default("draft"),
  stage: text("stage").notNull().default("02"),
  title: text("title").notNull(),
  buyerPartyId: text("buyer_party_id").references(() => parties.id),
  mode: text("mode"),
  isHistory: boolean("is_history").notNull().default(false),
  exportDate: date("export_date", { mode: "string" }),
  factsHash: text("facts_hash"),
  createdAt: createdAt(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  closedAt: ts("closed_at"),
}, (t) => [
  uniqueIndex("shipments_ref_uq").on(t.ref),
  index("shipments_org_status_idx").on(t.orgId, t.status),
  index("shipments_org_export_idx").on(t.orgId, t.exportDate),
  check("shipments_status_chk", inList("status", SHIPMENT_STATUSES)),
  check("shipments_stage_chk", inList("stage", STAGES)),
  check("shipments_mode_chk", sql`mode is null or mode in ('SEA','AIR')`),
]);

// ============ 3.3 Documents ============
export const messages = pgTable("messages", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  shipmentId: text("shipment_id").references(() => shipments.id),
  channel: text("channel").notNull(),
  direction: text("direction").notNull(),
  /** RFC 822 Message-ID or Twilio SID; unique so a message is never ingested twice */
  messageId: text("message_id").notNull(),
  mailboxRole: text("mailbox_role"),
  from: text("from").notNull(),
  to: text("to").array().notNull().default(sql`'{}'::text[]`),
  subject: text("subject"),
  partyId: text("party_id").references(() => parties.id),
  rawDocumentId: text("raw_document_id").references((): AnyPgColumn => documents.id),
  at: ts("at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("messages_message_id_uq").on(t.messageId),
  index("messages_shipment_idx").on(t.shipmentId, t.at),
  check("messages_channel_chk", inList("channel", ["email", "whatsapp"])),
  check("messages_direction_chk", inList("direction", ["in", "out"])),
  check("messages_mailbox_chk", sql`mailbox_role is null or mailbox_role in ('exporter','cha','buyer')`),
]);

export const documents = pgTable("documents", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  shipmentId: text("shipment_id").references(() => shipments.id),
  parentDocumentId: text("parent_document_id").references((): AnyPgColumn => documents.id),
  messageId: text("message_id").references(() => messages.id),
  channel: text("channel").notNull(),
  docType: text("doc_type").$type<DocType>(),
  docTypeConfidence: real("doc_type_confidence"),
  docTypeSignals: jsonb("doc_type_signals").$type<string[]>(),
  status: text("status").notNull().default("received"),
  fileName: text("file_name").notNull(),
  mime: text("mime").notNull(),
  bytes: integer("bytes").notNull(),
  sha256: char("sha256", { length: 64 }).notNull(),
  pages: integer("pages"),
  quality: jsonb("quality").$type<Record<string, unknown>>(),
  filing: jsonb("filing").$type<{ reason: string; matchedKey?: string }>(),
  errorCode: text("error_code"),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("documents_org_sha_uq").on(t.orgId, t.sha256).where(sql`channel <> 'generated'`),
  index("documents_shipment_type_idx").on(t.shipmentId, t.docType),
  index("documents_unfiled_idx").on(t.orgId, t.createdAt).where(sql`shipment_id is null`),
  check("documents_channel_chk", inList("channel", ["upload", "email", "whatsapp", "api", "generated"])),
  check("documents_status_chk", inList("status", ["received", "classified", "read", "checked", "failed"])),
  check("documents_type_chk", sql`doc_type is null or ${inList("doc_type", DOC_TYPES)}`),
  check("documents_bytes_chk", sql`bytes >= 0 and bytes <= 10485760`),
]);

/** bytes live apart so list queries never drag blobs (D-F09: bytea for the demo; object storage later) */
export const documentBlobs = pgTable("document_blobs", {
  documentId: text("document_id").primaryKey().references(() => documents.id, { onDelete: "cascade" }),
  data: customType<{ data: Buffer }>({ dataType: () => "bytea" })("data").notNull(),
});

export const docTexts = pgTable("doc_texts", {
  documentId: text("document_id").primaryKey().references(() => documents.id, { onDelete: "cascade" }),
  format: text("format").notNull(),
  tokens: jsonb("tokens").$type<unknown[]>(),
  /** array of `{id, sheet, ref, value, merged?}` (spreadsheets) */
  cells: jsonb("cells").$type<unknown[]>(),
  lines: jsonb("lines").$type<string[]>(),
  quality: jsonb("quality").$type<Record<string, unknown>>(),
}, () => [check("doc_texts_format_chk", inList("format", ["pdf", "xlsx", "image", "email"]))]);

// ============ 3.4 Understanding ============
export const observations = pgTable("observations", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  shipmentId: text("shipment_id").references(() => shipments.id),
  documentId: text("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  factKey: text("fact_key").notNull(),
  lineNo: integer("line_no"),
  raw: text("raw").notNull(),
  value: jsonb("value"),
  confidence: real("confidence").notNull(),
  grounded: boolean("grounded").notNull().default(false),
  evidence: jsonb("evidence").$type<Evidence[]>().notNull().default(sql`'[]'::jsonb`),
  readers: text("readers").array().notNull().default(sql`'{}'::text[]`),
  alt: jsonb("alt").$type<{ raw: string; value: unknown; reader: "ocr" | "vision" | "llm" }>(),
  createdAt: createdAt(),
}, (t) => [
  index("observations_shipment_fact_idx").on(t.shipmentId, t.factKey),
  index("observations_document_idx").on(t.documentId),
  check("observations_conf_chk", sql`confidence >= 0 and confidence <= 1`),
]);

export const lineGroups = pgTable("line_groups", {
  id: text("id").primaryKey(),
  shipmentId: text("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
  idx: integer("idx").notNull(),
  members: jsonb("members").$type<Array<{ documentId: string; lineNo: number }>>().notNull(),
}, (t) => [uniqueIndex("line_groups_shipment_idx_uq").on(t.shipmentId, t.idx)]);

export const facts = pgTable("facts", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  shipmentId: text("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
  factKey: text("fact_key").notNull(),
  value: jsonb("value"),
  status: text("status").notNull().default("proposed"),
  authority: text("authority").notNull(),
  sourceObservationId: text("source_observation_id").references(() => observations.id, { onDelete: "set null" }),
  version: integer("version").notNull().default(1),
  verifiedBy: text("verified_by"),
  approvalId: text("approval_id"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("facts_shipment_key_uq").on(t.shipmentId, t.factKey),
  check("facts_status_chk", inList("status", ["proposed", "verified", "locked"])),
]);

export const factVersions = pgTable("fact_versions", {
  id: text("id").primaryKey(),
  factId: text("fact_id").notNull().references(() => facts.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  value: jsonb("value"),
  status: text("status").notNull(),
  changedBy: text("changed_by").notNull(),
  approvalId: text("approval_id"),
  at: ts("at").notNull().defaultNow(),
}, (t) => [uniqueIndex("fact_versions_fact_version_uq").on(t.factId, t.version)]);

export const verdicts = pgTable("verdicts", {
  shipmentId: text("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
  factKey: text("fact_key").notNull(),
  documentId: text("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  verdict: text("verdict").notNull(),
  observationId: text("observation_id").references(() => observations.id, { onDelete: "set null" }),
  refObservationId: text("ref_observation_id").references(() => observations.id, { onDelete: "set null" }),
  computedAt: ts("computed_at").notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.shipmentId, t.factKey, t.documentId] }),
  check("verdicts_verdict_chk", inList("verdict", ["match", "close", "mismatch", "unavailable"])),
]);

export const findings = pgTable("findings", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  shipmentId: text("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
  ruleId: text("rule_id").notNull(),
  severity: text("severity").notNull(),
  status: text("status").notNull().default("open"),
  factKeys: text("fact_keys").array().notNull().default(sql`'{}'::text[]`),
  observationIds: text("observation_ids").array().notNull().default(sql`'{}'::text[]`),
  message: text("message").notNull(),
  impact: jsonb("impact").$type<{ inr?: number; delayDays?: number; basis: string; verified: boolean }>().notNull(),
  source: jsonb("source").$type<{ label: string; url?: string; verified: boolean }>().notNull(),
  /** same-root intra-document checks shown inside this card (SPEC §6.3 grouping rule) */
  related: jsonb("related").$type<Array<{ ruleId: string; message: string; observationIds: string[] }>>().notNull().default(sql`'[]'::jsonb`),
  /** `rule:factKeys:docIds`, unique per shipment so a re-check upserts instead of duplicating */
  dedupeKey: text("dedupe_key").notNull(),
  /** `wrote`: the fact versions this decision created, so a reopen can put each one back exactly */
  resolution: jsonb("resolution").$type<{ by: string; reason?: string; approvalId?: string; wrote?: Array<{ key: string; version: number }> }>(),
  createdAt: createdAt(),
  resolvedAt: ts("resolved_at"),
}, (t) => [
  uniqueIndex("findings_dedupe_uq").on(t.shipmentId, t.dedupeKey),
  index("findings_shipment_status_idx").on(t.shipmentId, t.status, t.severity),
  check("findings_severity_chk", inList("severity", ["blocker", "warning", "info"])),
  check("findings_status_chk", inList("status", ["open", "accepted", "overridden", "dismissed", "resolved"])),
]);

export const suggestions = pgTable("suggestions", {
  id: text("id").primaryKey(),
  findingId: text("finding_id").notNull().references(() => findings.id, { onDelete: "cascade" }),
  factKey: text("fact_key").notNull(),
  proposed: jsonb("proposed"),
  authority: jsonb("authority").$type<{ docType: string; documentId?: string; reason: string }>().notNull(),
  alternatives: jsonb("alternatives").$type<Array<{ value: unknown; when: string }>>().notNull().default(sql`'[]'::jsonb`),
  effect: jsonb("effect").$type<{ regenerates: string[]; notifies: string[] }>().notNull(),
  status: text("status").notNull().default("open"),
}, (t) => [
  index("suggestions_finding_idx").on(t.findingId),
  check("suggestions_status_chk", inList("status", ["open", "accepted", "rejected"])),
]);

// ============ 3.5 Customs desk ============
export const hsPredictions = pgTable("hs_predictions", {
  id: text("id").primaryKey(),
  shipmentId: text("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
  lineNo: integer("line_no").notNull().default(0),
  text: text("text").notNull(),
  model: text("model").notNull(),
  version: text("version").notNull(),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
  fallback: boolean("fallback").notNull().default(false),
  at: ts("at").notNull().defaultNow(),
}, (t) => [index("hs_predictions_shipment_idx").on(t.shipmentId, t.lineNo)]);

export const deadlines = pgTable("deadlines", {
  id: text("id").primaryKey(),
  shipmentId: text("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  dueAt: ts("due_at").notNull(),
  source: text("source").notNull(),
  computedAt: ts("computed_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("deadlines_shipment_code_uq").on(t.shipmentId, t.code)]);

// ============ 3.6 Actions, approvals, channels ============
export const actions = pgTable("actions", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  shipmentId: text("shipment_id").references(() => shipments.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  /** read aloud on the call and shown on the handoff sheet */
  summary: text("summary").notNull(),
  status: text("status").notNull().default("pending"),
  /** SHA-256 of the single-use token; the token itself is never stored */
  tokenHash: char("token_hash", { length: 64 }),
  expiresAt: ts("expires_at").notNull(),
  createdBy: text("created_by").notNull(),
  ladder: jsonb("ladder").$type<{ step: string; nextAt: string | null; history: Array<{ step: string; at: string; result?: string }> }>().notNull().default(sql`'{"step":"in_app","nextAt":null,"history":[]}'::jsonb`),
  decidedAt: ts("decided_at"),
  decidedChannel: text("decided_channel"),
  executedAt: ts("executed_at"),
  errorCode: text("error_code"),
  createdAt: createdAt(),
}, (t) => [
  index("actions_shipment_status_idx").on(t.shipmentId, t.status),
  uniqueIndex("actions_token_hash_uq").on(t.tokenHash).where(sql`token_hash is not null`),
  check("actions_type_chk", inList("type", ACTION_TYPES)),
  check("actions_status_chk", inList("status", ["pending", "approved", "rejected", "expired", "executed", "failed"])),
]);

export const approvals = pgTable("approvals", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  actionId: text("action_id").references(() => actions.id),
  findingId: text("finding_id").references(() => findings.id),
  userId: text("user_id").references(() => users.id),
  channel: text("channel").notNull(),
  decision: text("decision").notNull(),
  reason: text("reason"),
  evidence: jsonb("evidence").$type<{ speech?: string; confidence?: number; digits?: string; callSid?: string; ip?: string; userAgent?: string }>().notNull().default(sql`'{}'::jsonb`),
  at: ts("at").notNull().defaultNow(),
}, (t) => [
  index("approvals_action_idx").on(t.actionId),
  /** an action is decided once: at most one non-override approval per action */
  uniqueIndex("approvals_one_per_action_uq").on(t.actionId).where(sql`action_id is not null`),
  check("approvals_channel_chk", inList("channel", ["app", "email", "whatsapp", "voice", "api"])),
  check("approvals_decision_chk", inList("decision", ["approve", "reject", "override", "dismiss"])),
]);

export const calls = pgTable("calls", {
  id: text("id").primaryKey(),
  actionId: text("action_id").notNull().references(() => actions.id),
  callSid: text("call_sid"),
  toLast4: char("to_last4", { length: 4 }),
  status: text("status").notNull(),
  dryRun: boolean("dry_run").notNull().default(true),
  startedAt: ts("started_at"),
  endedAt: ts("ended_at"),
  costEstimateUsd: numeric("cost_estimate_usd", { precision: 6, scale: 3 }),
}, (t) => [
  index("calls_action_idx").on(t.actionId),
  check("calls_status_chk", inList("status", ["dry_run", "queued", "ringing", "in_progress", "completed", "no_answer", "failed"])),
]);

export const callEvents = pgTable("call_events", {
  id: text("id").primaryKey(),
  callId: text("call_id").notNull().references(() => calls.id),
  seq: integer("seq").notNull(),
  kind: text("kind").notNull(),
  textHi: text("text_hi"),
  textEn: text("text_en"),
  confidence: real("confidence"),
  at: ts("at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("call_events_call_seq_uq").on(t.callId, t.seq),
  check("call_events_kind_chk", inList("kind", ["said", "heard", "status"])),
]);

export const presence = pgTable("presence", {
  userId: text("user_id").notNull().references(() => users.id),
  shipmentId: text("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
  seenAt: ts("seen_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.shipmentId] })]);

// ============ 3.7 Clerk ============
export const generatedDocuments = pgTable("generated_documents", {
  id: text("id").primaryKey(),
  shipmentId: text("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
  genKind: text("gen_kind").notNull(),
  version: integer("version").notNull(),
  factsHash: text("facts_hash").notNull(),
  documentId: text("document_id").notNull().references(() => documents.id),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("generated_documents_uq").on(t.shipmentId, t.genKind, t.version),
  check("generated_kind_chk", inList("gen_kind", GEN_KINDS)),
]);

export const exchangePackages = pgTable("exchange_packages", {
  id: text("id").primaryKey(),
  shipmentId: text("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  manifest: jsonb("manifest").$type<Record<string, unknown>>().notNull(),
  documentId: text("document_id").notNull().references(() => documents.id),
  factsHash: text("facts_hash").notNull(),
  sentActionId: text("sent_action_id").references(() => actions.id),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("exchange_packages_uq").on(t.shipmentId, t.version)]);

// ============ 3.8 Repository ============
export const chunks = pgTable("chunks", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  shipmentId: text("shipment_id").references(() => shipments.id, { onDelete: "cascade" }),
  documentId: text("document_id").references(() => documents.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  text: text("text").notNull(),
  tsv: tsvector("tsv").generatedAlwaysAs(sql`to_tsvector('english', text)`),
  embedding: vector("embedding", { dimensions: 384 }),
}, (t) => [
  index("chunks_tsv_idx").using("gin", t.tsv),
  index("chunks_summary_trgm_idx").using("gin", t.text.op("gin_trgm_ops")).where(sql`kind = 'shipment_summary'`),
  index("chunks_embedding_idx").using("hnsw", t.embedding.op("vector_cosine_ops")),
  index("chunks_shipment_idx").on(t.shipmentId),
  check("chunks_kind_chk", inList("kind", ["doc_text", "shipment_summary", "finding"])),
]);

// ============ 3.9 Platform and jobs ============
export const jobs = pgTable("jobs", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  status: text("status").notNull().default("queued"),
  attempts: integer("attempts").notNull().default(0),
  runAfter: ts("run_after").notNull().defaultNow(),
  dedupeKey: text("dedupe_key"),
  lockedAt: ts("locked_at"),
  error: jsonb("error").$type<{ code?: string; message: string }>(),
  createdAt: createdAt(),
}, (t) => [
  /** a second enqueue with the same key is ignored while the first is queued or running */
  uniqueIndex("jobs_dedupe_active_uq").on(t.dedupeKey).where(sql`dedupe_key is not null and status in ('queued','running')`),
  index("jobs_claim_idx").on(t.status, t.runAfter, t.createdAt),
  check("jobs_kind_chk", inList("kind", JOB_KINDS)),
  check("jobs_status_chk", inList("status", ["queued", "running", "done", "failed", "dead"])),
]);

export const auditEvents = pgTable("audit_events", {
  seq: bigserial("seq", { mode: "number" }).primaryKey(),
  id: text("id").notNull(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  shipmentId: text("shipment_id").references(() => shipments.id),
  type: text("type").notNull(),
  actor: jsonb("actor").$type<{ kind: "agent" | "user" | "system"; id: string }>().notNull(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  at: ts("at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("audit_events_id_uq").on(t.id),
  index("audit_events_shipment_seq_idx").on(t.shipmentId, t.seq),
  index("audit_events_org_seq_idx").on(t.orgId, t.seq),
]);

export const apiKeys = pgTable("api_keys", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  prefix: text("prefix").notNull(),
  /** SHA-256 of the key; the key is shown once at creation and never stored */
  hash: char("hash", { length: 64 }).notNull(),
  scopes: text("scopes").array().notNull().default(sql`'{}'::text[]`),
  allowedOrigins: text("allowed_origins").array().notNull().default(sql`'{}'::text[]`),
  lastUsedAt: ts("last_used_at"),
  revokedAt: ts("revoked_at"),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("api_keys_hash_uq").on(t.hash),
  check("api_keys_kind_chk", inList("kind", ["secret", "publishable"])),
]);

export const webhookEndpoints = pgTable("webhook_endpoints", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id),
  url: text("url").notNull(),
  events: text("events").array().notNull().default(sql`'{}'::text[]`),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const webhookDeliveries = pgTable("webhook_deliveries", {
  id: text("id").primaryKey(),
  endpointId: text("endpoint_id").notNull().references(() => webhookEndpoints.id, { onDelete: "cascade" }),
  eventSeq: bigint("event_seq", { mode: "number" }).notNull().references(() => auditEvents.seq),
  status: text("status").notNull().default("pending"),
  attempts: smallint("attempts").notNull().default(0),
  lastStatus: integer("last_status"),
  nextAttemptAt: ts("next_attempt_at"),
}, (t) => [
  index("webhook_deliveries_pending_idx").on(t.status, t.nextAttemptAt),
  check("webhook_deliveries_status_chk", inList("status", ["pending", "ok", "failed", "dead"])),
]);

export const idempotencyKeys = pgTable("idempotency_keys", {
  /** api key id, or `session` for same-origin callers */
  apiKeyId: text("api_key_id").notNull(),
  key: text("key").notNull(),
  requestHash: char("request_hash", { length: 64 }).notNull(),
  response: jsonb("response").$type<{ status: number; body: unknown }>().notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.apiKeyId, t.key] })]);

export const llmCalls = pgTable("llm_calls", {
  id: text("id").primaryKey(),
  jobId: text("job_id"),
  model: text("model").notNull(),
  inTok: integer("in_tok").notNull().default(0),
  outTok: integer("out_tok").notNull().default(0),
  ms: integer("ms").notNull().default(0),
  keySlot: smallint("key_slot").notNull().default(0),
  mode: text("mode").notNull(),
  at: ts("at").notNull().defaultNow(),
}, (t) => [index("llm_calls_at_idx").on(t.at), check("llm_calls_mode_chk", inList("mode", ["fixture", "record", "live"]))]);

export const SCHEMA = {
  orgs, users, parties, products, lcMaster, advanceLicences, shipments, messages, documents, documentBlobs, docTexts,
  observations, lineGroups, facts, factVersions, verdicts, findings, suggestions, hsPredictions, deadlines, actions,
  approvals, calls, callEvents, presence, generatedDocuments, exchangePackages, chunks, jobs, auditEvents, apiKeys,
  webhookEndpoints, webhookDeliveries, idempotencyKeys, llmCalls,
};
export type Schema = typeof SCHEMA;
export type Row<T extends keyof Schema> = Schema[T]["$inferSelect"];
export type NewRow<T extends keyof Schema> = Schema[T]["$inferInsert"];
