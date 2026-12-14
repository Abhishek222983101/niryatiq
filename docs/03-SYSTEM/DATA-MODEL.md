---
doc: data-model
purpose: Every table, column, index, relation, ownership and authorization rule (Neon Postgres + Drizzle). The backend-schema doc of the six-doc set.
status: active (finale). Round-1 (no DB) archived.
owner: Abhishek
last_updated: 2026-12-12
reads_with: [CANON.md, SPEC.md, API.md]
---
# NiryatIQ: data model

## 1. Conventions
- Postgres 17 on Neon, project `niryatiq`, region `aws-ap-southeast-1`. Branches: `main` (production demo), `dev` (local), `seed` (pristine snapshot after `pnpm db:seed`, used to reset). Extensions: `vector`, `pg_trgm` (no pgcrypto, D-F50).
- ORM: Drizzle (`src/lib/db/schema.ts`); migrations by drizzle-kit into `drizzle/` (SQL files are reviewed and committed). Runtime driver `@neondatabase/serverless` (HTTP for single queries, WebSocket `Pool` for transactions). Tests: PGlite in-process with the vector + pg_trgm extensions [VERIFY in P1.1], same schema, no network.
- Ids: `text` primary keys `<prefix>_<ulid>` (CANON §8). Timestamps `timestamptz` default `now()`. Money: `bigint` minor units + `char(3)` currency. Decimals for quantities/weights: `numeric(14,3)`. Flexible shapes: `jsonb` validated by zod at the boundary (SPEC §2); columns use the custom `jsonb<T>()` in `schema.ts`, never drizzle's built-in (double-parse bug, D-F49).
- Every row carries `org_id` (single demo org today; multi-tenant later without migration pain).
- Append-only tables (`audit_events`, `fact_versions`, `approvals`, `call_events`) have a trigger that raises on UPDATE/DELETE.

## 2. Entity diagram
<!-- mmd:30-er -->
```mermaid
erDiagram
  orgs ||--o{ parties : has
  orgs ||--o{ products : has
  orgs ||--o{ shipments : has
  shipments ||--o{ documents : files
  documents ||--|| document_blobs : bytes
  documents ||--o| doc_texts : parsed
  documents ||--o{ observations : yields
  shipments ||--o{ facts : "truth record"
  facts ||--o{ fact_versions : history
  shipments ||--o{ verdicts : matrix
  shipments ||--o{ line_groups : aligns
  shipments ||--o{ findings : raises
  findings ||--o{ suggestions : proposes
  shipments ||--o{ actions : needs
  actions ||--o{ approvals : decided_by
  actions ||--o| calls : via
  calls ||--o{ call_events : captions
  shipments ||--o{ messages : thread
  shipments ||--o{ generated_documents : pack
  shipments ||--o{ exchange_packages : handoff
  shipments ||--o{ deadlines : radar
  shipments ||--o{ audit_events : timeline
  shipments ||--o{ chunks : indexed
  orgs ||--o{ api_keys : issues
  orgs ||--o{ webhook_endpoints : notifies
  webhook_endpoints ||--o{ webhook_deliveries : attempts
```

## 3. Tables

### 3.1 Organisation and masters (XportPRO: Organisation / Product / LC / Advance Licence masters)
**orgs** · `id` pk · `name` · `settings jsonb` = `{ escalationProfile: 'demo'|'prod', callLanguage: 'hinglish'|'en'|'hi', hsModelUrl, demoClockOffsetMin, fxSource }` · `created_at`.

**users** · `id` pk · `org_id` fk · `name` · `role` (`owner`·`clerk`·`viewer`) · `email` · `phone_last4` · `created_at`. (Demo: one owner "Ramesh", one clerk "Priya".)

**parties** · `id` pk · `org_id` · `kind` (`exporter`·`buyer`·`consignee`·`notify`·`supplier`·`cha`·`forwarder`·`bank`) · `name` · `name_norm` (stored, written by `normaliseParty()`: lower, punctuation and Ltd/Pvt/Limited stripped; D-F50) · `address` · `country` char(2) · `iec` · `gstin` · `ad_code` · `emails text[]` · `aliases text[]` · `created_at`. Index: `(org_id, kind)`, trigram GIN on `name_norm`.

**products** · `id` · `org_id` · `style_no` · `description` · `hs8` char(8) · `hs_verified bool` · `uqc` · `pcs_per_package int` · `net_kg_per_unit numeric(10,4)` · unique `(org_id, style_no)`.

**lc_master** · `id` · `org_id` · `lc_no` · `issuing_bank` · `applicant_party_id` fk parties · `amount_minor bigint` · `currency` · `expiry date` · `latest_shipment date` · `partial_allowed bool` · `tolerance_pct numeric(5,2)` · `source_document_id` fk documents · unique `(org_id, lc_no)`.

**advance_licences** · `id` · `org_id` · `licence_no` · `kind` (`AA`·`EPCG`) · `valid_to date` · `items jsonb` (light; shown in masters, used only by SCH rules later).

### 3.2 Shipments
**shipments** · `id` · `org_id` · `ref` unique (`SHP-118`) · `status` (CANON §5, computed) · `stage` (`02`…`07`) · `title` · `buyer_party_id` · `mode` · `is_history bool` (seeded past shipments) · `export_date date` · `facts_hash text` · `created_at` · `updated_at` · `closed_at`. Index `(org_id, status)`, `(org_id, export_date)`.

### 3.3 Documents
**documents** · `id` · `org_id` · `shipment_id` fk null (null = unfiled, waits in inbox) · `parent_document_id` fk null (attachment of an email) · `message_id` fk messages null · `channel` (`upload`·`email`·`whatsapp`·`api`·`generated`) · `doc_type` · `doc_type_confidence real` · `doc_type_signals jsonb` · `status` · `file_name` · `mime` · `bytes int` · `sha256 char(64)` · `pages int` · `quality jsonb` · `filing jsonb` (`{reason, matchedKey}`) · `error_code` · `created_at`. Unique `(org_id, sha256)` where `channel <> 'generated'`. Index `(shipment_id, doc_type)`.

**document_blobs** · `document_id` pk fk · `data bytea` (≤ 10 MB; generated PDFs too). Separate so list queries never pull bytes. [DECISION D-F09: bytea for the demo; object storage later.]

**doc_texts** · `document_id` pk · `format` · `tokens jsonb` · `cells jsonb` · `lines jsonb` · `quality jsonb` (SPEC §5.1 `DocText`).

### 3.4 Understanding
**observations** · `id` · `org_id` · `shipment_id` · `document_id` · `fact_key` · `line_no int null` · `raw text` · `value jsonb` · `confidence real` · `grounded bool` · `evidence jsonb` · `readers text[]` · `alt jsonb` · `created_at`. Index `(shipment_id, fact_key)`, `(document_id)`.

**line_groups** · `id` · `shipment_id` · `idx int` · `members jsonb` (`[{documentId, lineNo}]`) · unique `(shipment_id, idx)`.

**facts** (the truth record) · `id` · `org_id` · `shipment_id` · `fact_key` · `value jsonb` · `status` (`proposed`·`verified`·`locked`) · `authority text` (doc type, `MASTER`, `CUSTOMS`, `HISTORY`) · `source_observation_id` · `version int` · `verified_by` (user id or `rule:<id>`) · `approval_id` · `updated_at`. Unique `(shipment_id, fact_key)`.

**fact_versions** (append-only) · `id` · `fact_id` · `version` · `value jsonb` · `status` · `changed_by` · `approval_id` · `at`.

**verdicts** · pk `(shipment_id, fact_key, document_id)` · `verdict` · `observation_id` · `ref_observation_id` · `computed_at`. Rebuilt by `examiner.check` in one transaction.

**findings** · `id` · `org_id` · `shipment_id` · `rule_id` · `severity` · `status` · `fact_keys text[]` · `observation_ids text[]` · `message` · `impact jsonb` · `source jsonb` · `dedupe_key` unique (`rule:factKeys:docIds`) · `resolution jsonb` (`{by, reason, approvalId}`) · `created_at` · `resolved_at`. Index `(shipment_id, status, severity)`.

**suggestions** · `id` · `finding_id` fk · `fact_key` · `proposed jsonb` · `authority jsonb` · `alternatives jsonb` · `effect jsonb` · `status` (`open`·`accepted`·`rejected`).

### 3.5 Customs desk
**hs_predictions** · `id` · `shipment_id` · `line_no` · `text` · `model` · `version` · `result jsonb` (sidecar response item) · `fallback bool` · `at`.

**deadlines** · `id` · `shipment_id` · `code` · `due_at timestamptz` · `source text` · `computed_at`. Unique `(shipment_id, code)`.

### 3.6 Actions, approvals, channels
**actions** · `id` · `org_id` · `shipment_id` · `type` (`apply_suggestion`·`send_cha_corrections`·`generate_pack`·`handoff_exchange`·`send_ship_advice`) · `payload jsonb` · `summary text` (read aloud / shown on the handoff sheet) · `status` · `token_hash char(64)` · `expires_at` · `created_by` (agent id or user id) · `ladder jsonb` (`{step, nextAt, history[]}`) · `decided_at` · `decided_channel` · `executed_at` · `error_code`. Index `(shipment_id, status)`.

**approvals** (append-only) · `id` · `org_id` · `action_id` null · `finding_id` null · `user_id` null · `channel` · `decision` (`approve`·`reject`·`override`·`dismiss`) · `reason` · `evidence jsonb` (`{speech, confidence, digits, callSid, ip, userAgent}`) · `at`.

**messages** · `id` · `org_id` · `shipment_id` null · `channel` (`email`·`whatsapp`) · `direction` (`in`·`out`) · `message_id` unique (RFC Message-ID or Twilio SID) · `mailbox_role` (`exporter`·`cha`·`buyer`) · `from` · `to text[]` · `subject` · `party_id` null · `raw_document_id` (the `.eml`) · `at`.

**calls** · `id` · `action_id` · `call_sid` · `to_last4` · `status` (`dry_run`·`queued`·`ringing`·`in_progress`·`completed`·`no_answer`·`failed`) · `dry_run bool` · `started_at` · `ended_at` · `cost_estimate_usd numeric(6,3)`.

**call_events** (append-only) · `id` · `call_id` · `seq int` · `kind` (`said`·`heard`·`status`) · `text_hi` · `text_en` · `confidence real` · `at`.

**presence** · pk `(user_id, shipment_id)` · `seen_at` (heartbeat every 30 s from an open workspace; the ladder reads it).

### 3.7 Clerk
**generated_documents** · `id` · `shipment_id` · `gen_kind` · `version int` · `facts_hash` · `document_id` (a `documents` row with `channel='generated'`) · `created_at`. Unique `(shipment_id, gen_kind, version)`.

**exchange_packages** · `id` · `shipment_id` · `version` · `manifest jsonb` · `document_id` (the zip) · `facts_hash` · `sent_action_id` null · `created_at`.

### 3.8 Repository
**chunks** · `id` · `org_id` · `shipment_id` · `document_id` null · `kind` (`doc_text`·`shipment_summary`·`finding`) · `text` · `tsv tsvector` generated always as `to_tsvector('english', text)` stored · `embedding vector(384)` null. Indexes: GIN `(tsv)`, GIN trigram `(text)` where `kind='shipment_summary'`, HNSW `(embedding vector_cosine_ops)`.

### 3.9 Platform and jobs
**jobs** · `id` · `kind` · `payload jsonb` · `status` · `attempts int` · `run_after timestamptz` · `dedupe_key` · `locked_at` · `error jsonb` · `created_at`. Partial unique `(dedupe_key) where status in ('queued','running')`. Claim: `SELECT … WHERE status='queued' AND run_after <= now() ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1`.

**audit_events** (append-only, the timeline) · `seq bigserial` pk · `id` · `org_id` · `shipment_id` null · `type` (e.g. `document.received`, `finding.created`, `action.approved`, `call.answered`, `pack.generated`) · `actor jsonb` (`{kind:'agent'|'user'|'system', id}`) · `data jsonb` · `at`. Index `(shipment_id, seq)`. Live updates poll `?after=<seq>`.

**api_keys** · `id` · `org_id` · `name` · `kind` (`secret`·`publishable`) · `prefix` (first 8 chars, shown) · `hash` (SHA-256) · `scopes text[]` · `allowed_origins text[]` (publishable only) · `last_used_at` · `revoked_at`.

**webhook_endpoints** · `id` · `org_id` · `url` · `events text[]` · `active bool`. Signing secret: `WEBHOOK_SIGNING_SECRET` (one demo org) [DECISION D-F10].

**webhook_deliveries** · `id` · `endpoint_id` · `event_seq` fk audit_events · `status` (`pending`·`ok`·`failed`·`dead`) · `attempts` · `last_status` · `next_attempt_at`.

**idempotency_keys** · pk `(api_key_id, key)` · `request_hash` · `response jsonb` · `created_at` (purged after 24 h).

**llm_calls** · `id` · `job_id` · `model` · `in_tok` · `out_tok` · `ms` · `key_slot smallint` · `mode` · `at`.

## 4. Who can do what (authorization)
| Entity | viewer | clerk | owner | API secret key (scope) | publishable key (panel) |
|---|---|---|---|---|---|
| shipments, documents, findings, facts: read | ✔ | ✔ | ✔ | `shipments:read` | ✔ (one shipment, allowed origin) |
| upload documents | – | ✔ | ✔ | `documents:write` | – |
| accept / override / dismiss suggestions | – | ✔ | ✔ | `findings:write` | ✔ (panel) [DECISION D-F11] |
| approve outbound actions (email CHA, handoff, ship advice) | – | – | ✔ (app, email link, voice) | `actions:approve` | – |
| generate pack | – | ✔ | ✔ | `pack:write` | – |
| masters edit | – | ✔ | ✔ | – | – |
| keys, webhooks, reset demo | – | – | ✔ + `DEMO_LIVE_PASSCODE` | – | – |
Public deploy: anonymous visitors are `clerk` on the demo org for in-app actions (so judges can click everything); anything that spends money or leaves the system (live LLM, email, call) asks for `DEMO_LIVE_PASSCODE`. Enforced in `src/lib/platform/auth.ts`, tested in `tests/unit/platform/auth.test.ts`.

## 5. Validation
zod schemas in `src/lib/core/types.ts` and `src/lib/platform/schemas.ts` validate every API body and every `jsonb` write. Fact values are validated by the fact registry type (SPEC §3). Uploads: MIME sniffed from magic bytes (not the extension).

## 6. Retention and deletion
Demo data only; no real customer data is stored [CONFIRMED owner]. Blobs ≤ 10 MB. Append-only tables are never deleted except by "Reset demo", which truncates non-seed rows and re-runs the seed in one transaction (`pnpm db:seed --reset`, or the owner button). Idempotency keys purge after 24 h; `llm_calls` after 30 days.

## 7. Migrations and seed
- `pnpm db:generate` (drizzle-kit) → review SQL → `pnpm db:migrate` (uses `DATABASE_URL_UNPOOLED`). Migration `0000` creates extensions and the append-only trigger function.
- `pnpm db:seed` loads, from `data/seed/`: the org, users, parties (exporter Ramesh Exports, buyers Thames Street Apparel / Rheinwerk Systeme / Hanami Trading, supplier Sri Murugan Knitting Mills, CHA Kumar Clearing, forwarder Coromandel Freight), products, the LC for SHP-118, three live shipments (`SHP-118`, `SHP-119`, `SHP-120`, no documents yet; the demo sends them), and 40 history shipments (facts, a few findings, summary chunks). Fixture design: `04-DELIVERY/SCENARIOS.md`.
- After seeding `main`, create/refresh branch `seed` from it (Neon MCP `create_branch` or console) so a full reset is one branch reset.
