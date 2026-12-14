CREATE EXTENSION IF NOT EXISTS vector;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TABLE "actions" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"shipment_id" text,
	"type" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"summary" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"token_hash" char(64),
	"expires_at" timestamp with time zone NOT NULL,
	"created_by" text NOT NULL,
	"ladder" jsonb DEFAULT '{"step":"in_app","nextAt":null,"history":[]}'::jsonb NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_channel" text,
	"executed_at" timestamp with time zone,
	"error_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "actions_type_chk" CHECK (type in ('apply_suggestion', 'send_cha_corrections', 'generate_pack', 'handoff_exchange', 'send_ship_advice')),
	CONSTRAINT "actions_status_chk" CHECK (status in ('pending', 'approved', 'rejected', 'expired', 'executed', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "advance_licences" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"licence_no" text NOT NULL,
	"kind" text NOT NULL,
	"valid_to" date,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "adv_lic_kind_chk" CHECK (kind in ('AA', 'EPCG'))
);
--> statement-breakpoint
CREATE TABLE "api_keys" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"prefix" text NOT NULL,
	"hash" char(64) NOT NULL,
	"scopes" text[] DEFAULT '{}'::text[] NOT NULL,
	"allowed_origins" text[] DEFAULT '{}'::text[] NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "api_keys_kind_chk" CHECK (kind in ('secret', 'publishable'))
);
--> statement-breakpoint
CREATE TABLE "approvals" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"action_id" text,
	"finding_id" text,
	"user_id" text,
	"channel" text NOT NULL,
	"decision" text NOT NULL,
	"reason" text,
	"evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approvals_channel_chk" CHECK (channel in ('app', 'email', 'whatsapp', 'voice', 'api')),
	CONSTRAINT "approvals_decision_chk" CHECK (decision in ('approve', 'reject', 'override', 'dismiss'))
);
--> statement-breakpoint
CREATE TABLE "audit_events" (
	"seq" bigserial PRIMARY KEY NOT NULL,
	"id" text NOT NULL,
	"org_id" text NOT NULL,
	"shipment_id" text,
	"type" text NOT NULL,
	"actor" jsonb NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "call_events" (
	"id" text PRIMARY KEY NOT NULL,
	"call_id" text NOT NULL,
	"seq" integer NOT NULL,
	"kind" text NOT NULL,
	"text_hi" text,
	"text_en" text,
	"confidence" real,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "call_events_kind_chk" CHECK (kind in ('said', 'heard', 'status'))
);
--> statement-breakpoint
CREATE TABLE "calls" (
	"id" text PRIMARY KEY NOT NULL,
	"action_id" text NOT NULL,
	"call_sid" text,
	"to_last4" char(4),
	"status" text NOT NULL,
	"dry_run" boolean DEFAULT true NOT NULL,
	"started_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"cost_estimate_usd" numeric(6, 3),
	CONSTRAINT "calls_status_chk" CHECK (status in ('dry_run', 'queued', 'ringing', 'in_progress', 'completed', 'no_answer', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "chunks" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"shipment_id" text,
	"document_id" text,
	"kind" text NOT NULL,
	"text" text NOT NULL,
	"tsv" "tsvector" GENERATED ALWAYS AS (to_tsvector('english', text)) STORED,
	"embedding" vector(384),
	CONSTRAINT "chunks_kind_chk" CHECK (kind in ('doc_text', 'shipment_summary', 'finding'))
);
--> statement-breakpoint
CREATE TABLE "deadlines" (
	"id" text PRIMARY KEY NOT NULL,
	"shipment_id" text NOT NULL,
	"code" text NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"source" text NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "doc_texts" (
	"document_id" text PRIMARY KEY NOT NULL,
	"format" text NOT NULL,
	"tokens" jsonb,
	"cells" jsonb,
	"lines" jsonb,
	"quality" jsonb,
	CONSTRAINT "doc_texts_format_chk" CHECK (format in ('pdf', 'xlsx', 'image', 'email'))
);
--> statement-breakpoint
CREATE TABLE "document_blobs" (
	"document_id" text PRIMARY KEY NOT NULL,
	"data" "bytea" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"shipment_id" text,
	"parent_document_id" text,
	"message_id" text,
	"channel" text NOT NULL,
	"doc_type" text,
	"doc_type_confidence" real,
	"doc_type_signals" jsonb,
	"status" text DEFAULT 'received' NOT NULL,
	"file_name" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" integer NOT NULL,
	"sha256" char(64) NOT NULL,
	"pages" integer,
	"quality" jsonb,
	"filing" jsonb,
	"error_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_channel_chk" CHECK (channel in ('upload', 'email', 'whatsapp', 'api', 'generated')),
	CONSTRAINT "documents_status_chk" CHECK (status in ('received', 'classified', 'read', 'checked', 'failed')),
	CONSTRAINT "documents_type_chk" CHECK (doc_type is null or doc_type in ('PO', 'PI', 'CI', 'PL', 'SI', 'GSTINV', 'SUPINV', 'LC', 'BKG', 'CHK', 'BL', 'COO', 'INS', 'EMAIL', 'OTHER')),
	CONSTRAINT "documents_bytes_chk" CHECK (bytes >= 0 and bytes <= 10485760)
);
--> statement-breakpoint
CREATE TABLE "exchange_packages" (
	"id" text PRIMARY KEY NOT NULL,
	"shipment_id" text NOT NULL,
	"version" integer NOT NULL,
	"manifest" jsonb NOT NULL,
	"document_id" text NOT NULL,
	"facts_hash" text NOT NULL,
	"sent_action_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fact_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"fact_id" text NOT NULL,
	"version" integer NOT NULL,
	"value" jsonb,
	"status" text NOT NULL,
	"changed_by" text NOT NULL,
	"approval_id" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "facts" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"shipment_id" text NOT NULL,
	"fact_key" text NOT NULL,
	"value" jsonb,
	"status" text DEFAULT 'proposed' NOT NULL,
	"authority" text NOT NULL,
	"source_observation_id" text,
	"version" integer DEFAULT 1 NOT NULL,
	"verified_by" text,
	"approval_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "facts_status_chk" CHECK (status in ('proposed', 'verified', 'locked'))
);
--> statement-breakpoint
CREATE TABLE "findings" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"shipment_id" text NOT NULL,
	"rule_id" text NOT NULL,
	"severity" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"fact_keys" text[] DEFAULT '{}'::text[] NOT NULL,
	"observation_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"message" text NOT NULL,
	"impact" jsonb NOT NULL,
	"source" jsonb NOT NULL,
	"related" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"dedupe_key" text NOT NULL,
	"resolution" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "findings_severity_chk" CHECK (severity in ('blocker', 'warning', 'info')),
	CONSTRAINT "findings_status_chk" CHECK (status in ('open', 'accepted', 'overridden', 'dismissed', 'resolved'))
);
--> statement-breakpoint
CREATE TABLE "generated_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"shipment_id" text NOT NULL,
	"gen_kind" text NOT NULL,
	"version" integer NOT NULL,
	"facts_hash" text NOT NULL,
	"document_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "generated_kind_chk" CHECK (gen_kind in ('CI', 'PL_PDF', 'PL_XLSX', 'SI', 'CHA_SHEET', 'GST_ENDORSE', 'COO_DATA', 'SHIP_ADVICE', 'BOE_DRAFT', 'SCHEME_DECL', 'EXCHANGE_ZIP'))
);
--> statement-breakpoint
CREATE TABLE "hs_predictions" (
	"id" text PRIMARY KEY NOT NULL,
	"shipment_id" text NOT NULL,
	"line_no" integer DEFAULT 0 NOT NULL,
	"text" text NOT NULL,
	"model" text NOT NULL,
	"version" text NOT NULL,
	"result" jsonb NOT NULL,
	"fallback" boolean DEFAULT false NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "idempotency_keys" (
	"api_key_id" text NOT NULL,
	"key" text NOT NULL,
	"request_hash" char(64) NOT NULL,
	"response" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "idempotency_keys_api_key_id_key_pk" PRIMARY KEY("api_key_id","key")
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"run_after" timestamp with time zone DEFAULT now() NOT NULL,
	"dedupe_key" text,
	"locked_at" timestamp with time zone,
	"error" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jobs_kind_chk" CHECK (kind in ('mailroom.poll', 'mailroom.ingest_message', 'mailroom.classify', 'reader.parse', 'reader.extract', 'examiner.check', 'customs.assess', 'dispatcher.evaluate', 'dispatcher.notify', 'clerk.generate', 'clerk.exchange', 'archivist.index', 'webhook.deliver')),
	CONSTRAINT "jobs_status_chk" CHECK (status in ('queued', 'running', 'done', 'failed', 'dead'))
);
--> statement-breakpoint
CREATE TABLE "lc_master" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"lc_no" text NOT NULL,
	"issuing_bank" text,
	"applicant_party_id" text,
	"amount_minor" bigint NOT NULL,
	"currency" char(3) NOT NULL,
	"expiry" date,
	"latest_shipment" date,
	"partial_allowed" boolean DEFAULT false NOT NULL,
	"tolerance_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"source_document_id" text
);
--> statement-breakpoint
CREATE TABLE "line_groups" (
	"id" text PRIMARY KEY NOT NULL,
	"shipment_id" text NOT NULL,
	"idx" integer NOT NULL,
	"members" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "llm_calls" (
	"id" text PRIMARY KEY NOT NULL,
	"job_id" text,
	"model" text NOT NULL,
	"in_tok" integer DEFAULT 0 NOT NULL,
	"out_tok" integer DEFAULT 0 NOT NULL,
	"ms" integer DEFAULT 0 NOT NULL,
	"key_slot" smallint DEFAULT 0 NOT NULL,
	"mode" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "llm_calls_mode_chk" CHECK (mode in ('fixture', 'record', 'live'))
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"shipment_id" text,
	"channel" text NOT NULL,
	"direction" text NOT NULL,
	"message_id" text NOT NULL,
	"mailbox_role" text,
	"from" text NOT NULL,
	"to" text[] DEFAULT '{}'::text[] NOT NULL,
	"subject" text,
	"party_id" text,
	"raw_document_id" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messages_channel_chk" CHECK (channel in ('email', 'whatsapp')),
	CONSTRAINT "messages_direction_chk" CHECK (direction in ('in', 'out')),
	CONSTRAINT "messages_mailbox_chk" CHECK (mailbox_role is null or mailbox_role in ('exporter','cha','buyer'))
);
--> statement-breakpoint
CREATE TABLE "observations" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"shipment_id" text,
	"document_id" text NOT NULL,
	"fact_key" text NOT NULL,
	"line_no" integer,
	"raw" text NOT NULL,
	"value" jsonb,
	"confidence" real NOT NULL,
	"grounded" boolean DEFAULT false NOT NULL,
	"evidence" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"readers" text[] DEFAULT '{}'::text[] NOT NULL,
	"alt" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "observations_conf_chk" CHECK (confidence >= 0 and confidence <= 1)
);
--> statement-breakpoint
CREATE TABLE "orgs" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parties" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"name_norm" text NOT NULL,
	"address" text,
	"country" char(2),
	"iec" text,
	"gstin" text,
	"ad_code" text,
	"emails" text[] DEFAULT '{}'::text[] NOT NULL,
	"aliases" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "parties_kind_chk" CHECK (kind in ('exporter', 'buyer', 'consignee', 'notify', 'supplier', 'cha', 'forwarder', 'bank'))
);
--> statement-breakpoint
CREATE TABLE "presence" (
	"user_id" text NOT NULL,
	"shipment_id" text NOT NULL,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "presence_user_id_shipment_id_pk" PRIMARY KEY("user_id","shipment_id")
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"style_no" text NOT NULL,
	"description" text NOT NULL,
	"hs8" char(8),
	"hs_verified" boolean DEFAULT false NOT NULL,
	"uqc" text,
	"pcs_per_package" integer,
	"net_kg_per_unit" numeric(10, 4)
);
--> statement-breakpoint
CREATE TABLE "shipments" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"ref" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"stage" text DEFAULT '02' NOT NULL,
	"title" text NOT NULL,
	"buyer_party_id" text,
	"mode" text,
	"is_history" boolean DEFAULT false NOT NULL,
	"export_date" date,
	"facts_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	CONSTRAINT "shipments_status_chk" CHECK (status in ('draft', 'intake', 'checking', 'no_go', 'go', 'pack_ready', 'handed_off', 'cha_back', 'cleared', 'shipped', 'realising', 'closed')),
	CONSTRAINT "shipments_stage_chk" CHECK (stage in ('02', '03', '04', '05', '06', '07')),
	CONSTRAINT "shipments_mode_chk" CHECK (mode is null or mode in ('SEA','AIR'))
);
--> statement-breakpoint
CREATE TABLE "suggestions" (
	"id" text PRIMARY KEY NOT NULL,
	"finding_id" text NOT NULL,
	"fact_key" text NOT NULL,
	"proposed" jsonb,
	"authority" jsonb NOT NULL,
	"alternatives" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"effect" jsonb NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	CONSTRAINT "suggestions_status_chk" CHECK (status in ('open', 'accepted', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"email" text,
	"phone_last4" char(4),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_role_chk" CHECK (role in ('owner', 'clerk', 'viewer'))
);
--> statement-breakpoint
CREATE TABLE "verdicts" (
	"shipment_id" text NOT NULL,
	"fact_key" text NOT NULL,
	"document_id" text NOT NULL,
	"verdict" text NOT NULL,
	"observation_id" text,
	"ref_observation_id" text,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "verdicts_shipment_id_fact_key_document_id_pk" PRIMARY KEY("shipment_id","fact_key","document_id"),
	CONSTRAINT "verdicts_verdict_chk" CHECK (verdict in ('match', 'close', 'mismatch', 'unavailable'))
);
--> statement-breakpoint
CREATE TABLE "webhook_deliveries" (
	"id" text PRIMARY KEY NOT NULL,
	"endpoint_id" text NOT NULL,
	"event_seq" bigint NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"last_status" integer,
	"next_attempt_at" timestamp with time zone,
	CONSTRAINT "webhook_deliveries_status_chk" CHECK (status in ('pending', 'ok', 'failed', 'dead'))
);
--> statement-breakpoint
CREATE TABLE "webhook_endpoints" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"url" text NOT NULL,
	"events" text[] DEFAULT '{}'::text[] NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "actions" ADD CONSTRAINT "actions_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actions" ADD CONSTRAINT "actions_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advance_licences" ADD CONSTRAINT "advance_licences_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_action_id_actions_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."actions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_finding_id_findings_id_fk" FOREIGN KEY ("finding_id") REFERENCES "public"."findings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "call_events" ADD CONSTRAINT "call_events_call_id_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calls" ADD CONSTRAINT "calls_action_id_actions_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."actions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chunks" ADD CONSTRAINT "chunks_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chunks" ADD CONSTRAINT "chunks_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chunks" ADD CONSTRAINT "chunks_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deadlines" ADD CONSTRAINT "deadlines_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_texts" ADD CONSTRAINT "doc_texts_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_blobs" ADD CONSTRAINT "document_blobs_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_parent_document_id_documents_id_fk" FOREIGN KEY ("parent_document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_message_id_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_packages" ADD CONSTRAINT "exchange_packages_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_packages" ADD CONSTRAINT "exchange_packages_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_packages" ADD CONSTRAINT "exchange_packages_sent_action_id_actions_id_fk" FOREIGN KEY ("sent_action_id") REFERENCES "public"."actions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact_versions" ADD CONSTRAINT "fact_versions_fact_id_facts_id_fk" FOREIGN KEY ("fact_id") REFERENCES "public"."facts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facts" ADD CONSTRAINT "facts_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facts" ADD CONSTRAINT "facts_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facts" ADD CONSTRAINT "facts_source_observation_id_observations_id_fk" FOREIGN KEY ("source_observation_id") REFERENCES "public"."observations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "findings" ADD CONSTRAINT "findings_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "findings" ADD CONSTRAINT "findings_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_documents" ADD CONSTRAINT "generated_documents_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_documents" ADD CONSTRAINT "generated_documents_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hs_predictions" ADD CONSTRAINT "hs_predictions_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lc_master" ADD CONSTRAINT "lc_master_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lc_master" ADD CONSTRAINT "lc_master_applicant_party_id_parties_id_fk" FOREIGN KEY ("applicant_party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lc_master" ADD CONSTRAINT "lc_master_source_document_id_documents_id_fk" FOREIGN KEY ("source_document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "line_groups" ADD CONSTRAINT "line_groups_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_raw_document_id_documents_id_fk" FOREIGN KEY ("raw_document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observations" ADD CONSTRAINT "observations_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observations" ADD CONSTRAINT "observations_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observations" ADD CONSTRAINT "observations_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parties" ADD CONSTRAINT "parties_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presence" ADD CONSTRAINT "presence_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presence" ADD CONSTRAINT "presence_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_buyer_party_id_parties_id_fk" FOREIGN KEY ("buyer_party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_finding_id_findings_id_fk" FOREIGN KEY ("finding_id") REFERENCES "public"."findings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verdicts" ADD CONSTRAINT "verdicts_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verdicts" ADD CONSTRAINT "verdicts_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verdicts" ADD CONSTRAINT "verdicts_observation_id_observations_id_fk" FOREIGN KEY ("observation_id") REFERENCES "public"."observations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verdicts" ADD CONSTRAINT "verdicts_ref_observation_id_observations_id_fk" FOREIGN KEY ("ref_observation_id") REFERENCES "public"."observations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_endpoint_id_webhook_endpoints_id_fk" FOREIGN KEY ("endpoint_id") REFERENCES "public"."webhook_endpoints"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_event_seq_audit_events_seq_fk" FOREIGN KEY ("event_seq") REFERENCES "public"."audit_events"("seq") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook_endpoints" ADD CONSTRAINT "webhook_endpoints_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "actions_shipment_status_idx" ON "actions" USING btree ("shipment_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "actions_token_hash_uq" ON "actions" USING btree ("token_hash") WHERE token_hash is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "api_keys_hash_uq" ON "api_keys" USING btree ("hash");--> statement-breakpoint
CREATE INDEX "approvals_action_idx" ON "approvals" USING btree ("action_id");--> statement-breakpoint
CREATE UNIQUE INDEX "approvals_one_per_action_uq" ON "approvals" USING btree ("action_id") WHERE action_id is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "audit_events_id_uq" ON "audit_events" USING btree ("id");--> statement-breakpoint
CREATE INDEX "audit_events_shipment_seq_idx" ON "audit_events" USING btree ("shipment_id","seq");--> statement-breakpoint
CREATE INDEX "audit_events_org_seq_idx" ON "audit_events" USING btree ("org_id","seq");--> statement-breakpoint
CREATE UNIQUE INDEX "call_events_call_seq_uq" ON "call_events" USING btree ("call_id","seq");--> statement-breakpoint
CREATE INDEX "calls_action_idx" ON "calls" USING btree ("action_id");--> statement-breakpoint
CREATE INDEX "chunks_tsv_idx" ON "chunks" USING gin ("tsv");--> statement-breakpoint
CREATE INDEX "chunks_summary_trgm_idx" ON "chunks" USING gin ("text" gin_trgm_ops) WHERE kind = 'shipment_summary';--> statement-breakpoint
CREATE INDEX "chunks_embedding_idx" ON "chunks" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "chunks_shipment_idx" ON "chunks" USING btree ("shipment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "deadlines_shipment_code_uq" ON "deadlines" USING btree ("shipment_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "documents_org_sha_uq" ON "documents" USING btree ("org_id","sha256") WHERE channel <> 'generated';--> statement-breakpoint
CREATE INDEX "documents_shipment_type_idx" ON "documents" USING btree ("shipment_id","doc_type");--> statement-breakpoint
CREATE INDEX "documents_unfiled_idx" ON "documents" USING btree ("org_id","created_at") WHERE shipment_id is null;--> statement-breakpoint
CREATE UNIQUE INDEX "exchange_packages_uq" ON "exchange_packages" USING btree ("shipment_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "fact_versions_fact_version_uq" ON "fact_versions" USING btree ("fact_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "facts_shipment_key_uq" ON "facts" USING btree ("shipment_id","fact_key");--> statement-breakpoint
CREATE UNIQUE INDEX "findings_dedupe_uq" ON "findings" USING btree ("shipment_id","dedupe_key");--> statement-breakpoint
CREATE INDEX "findings_shipment_status_idx" ON "findings" USING btree ("shipment_id","status","severity");--> statement-breakpoint
CREATE UNIQUE INDEX "generated_documents_uq" ON "generated_documents" USING btree ("shipment_id","gen_kind","version");--> statement-breakpoint
CREATE INDEX "hs_predictions_shipment_idx" ON "hs_predictions" USING btree ("shipment_id","line_no");--> statement-breakpoint
CREATE UNIQUE INDEX "jobs_dedupe_active_uq" ON "jobs" USING btree ("dedupe_key") WHERE dedupe_key is not null and status in ('queued','running');--> statement-breakpoint
CREATE INDEX "jobs_claim_idx" ON "jobs" USING btree ("status","run_after","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "lc_master_org_lc_uq" ON "lc_master" USING btree ("org_id","lc_no");--> statement-breakpoint
CREATE UNIQUE INDEX "line_groups_shipment_idx_uq" ON "line_groups" USING btree ("shipment_id","idx");--> statement-breakpoint
CREATE INDEX "llm_calls_at_idx" ON "llm_calls" USING btree ("at");--> statement-breakpoint
CREATE UNIQUE INDEX "messages_message_id_uq" ON "messages" USING btree ("message_id");--> statement-breakpoint
CREATE INDEX "messages_shipment_idx" ON "messages" USING btree ("shipment_id","at");--> statement-breakpoint
CREATE INDEX "observations_shipment_fact_idx" ON "observations" USING btree ("shipment_id","fact_key");--> statement-breakpoint
CREATE INDEX "observations_document_idx" ON "observations" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "parties_org_kind_idx" ON "parties" USING btree ("org_id","kind");--> statement-breakpoint
CREATE INDEX "parties_name_trgm_idx" ON "parties" USING gin ("name_norm" gin_trgm_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "products_org_style_uq" ON "products" USING btree ("org_id","style_no");--> statement-breakpoint
CREATE UNIQUE INDEX "shipments_ref_uq" ON "shipments" USING btree ("ref");--> statement-breakpoint
CREATE INDEX "shipments_org_status_idx" ON "shipments" USING btree ("org_id","status");--> statement-breakpoint
CREATE INDEX "shipments_org_export_idx" ON "shipments" USING btree ("org_id","export_date");--> statement-breakpoint
CREATE INDEX "suggestions_finding_idx" ON "suggestions" USING btree ("finding_id");--> statement-breakpoint
CREATE INDEX "webhook_deliveries_pending_idx" ON "webhook_deliveries" USING btree ("status","next_attempt_at");