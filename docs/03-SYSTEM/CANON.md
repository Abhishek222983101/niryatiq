---
doc: canon
purpose: The one list of names. Code, docs, UI copy and tests use these spellings exactly.
status: active (finale)
owner: Abhishek
last_updated: 2026-12-12
reads_with: [SPEC.md, DATA-MODEL.md, API.md]
---
# CANON: canonical names for NiryatIQ (finale)

> If a name is not here, it does not exist yet. To add one, add a row here in the same change. Never rename a row; deprecate it (`~~old~~ → new`).

## 1. Product words

| Canon | Meaning | Never say |
|---|---|---|
| **NiryatIQ** | Our product: document understanding for exporters, delivered as an API + an embeddable panel + a reference host shell | "AI-powered", "chatbot" |
| **Host shell** | Our XportPRO-style reference client at `/app`. It talks only to the public API | "XportPRO" for our screens; never use Softlink/XportPRO logos |
| **Truth record** | The one verified set of facts for a shipment (`facts` table). Documents are views of it | "database entry" |
| **Fact** | One canonical field of a shipment, e.g. `totals.gross_kg` | "data point" |
| **Observation** | What one document says about one fact (`extractions` row) | |
| **Evidence** | Pointer from an observation to the source: doc + page + bbox, or sheet + cell, or email line | "citation" (that is for rules) |
| **Finding** | A problem the Examiner found (rule id, severity, observations involved) | "error", "alert" |
| **Suggestion** | Proposed fix for a finding: value + authority reason + alternatives + impact | "auto-fix" |
| **Action** | Something that changes the outside world and needs an approval (send mail, hand off, generate pack) | |
| **Approval** | A human yes on one action, on one channel, logged | |
| **Pack** | The generated document set for a shipment | |
| **Exchange package** | The structured handoff to the CHA side (JSON + PDFs + codes + evidence) | "export" |
| **Go / No-Go** | Readiness verdict: No-Go while any `blocker` finding is open | |
| **Confirm before you commit** | The design rule (UPI name look-up / UK Confirmation of Payee) | |
| **AI reads, code decides, you approve** | The trust line | |

## 2. The seven agents

| id | Name (UI) | Job, one line | Code |
|---|---|---|---|
| `mailroom` | Mailroom | Takes in email, WhatsApp and uploads; splits attachments; names the document type; files it to a shipment | `src/lib/agents/mailroom/` |
| `reader` | Reader | Reads each document (PDF, Excel, scan, email) into observations with evidence | `src/lib/agents/reader/` |
| `examiner` | Examiner | Lines documents up, runs the rule catalogue, gives Match / Close match / No match / Unavailable, writes findings + suggestions | `src/lib/agents/examiner/` |
| `customs` | Customs desk | HS code (our model), schemes (RoDTEP / RoSCTL / drawback), shipping-bill declarations, e-Sanchit codes, incentive estimate | `src/lib/agents/customs/` |
| `clerk` | Clerk | Generates the pack and the Exchange package from the truth record, only on Go | `src/lib/agents/clerk/` |
| `archivist` | Archivist | Indexes everything; search; Ask; history pre-fill; price-anomaly check | `src/lib/agents/archivist/` |
| `dispatcher` | Dispatcher | Deadlines, escalation ladder (app → email → WhatsApp → call), approvals | `src/lib/agents/dispatcher/` |

## 3. Document types (`doc_type`)

| Code | Name | Typical format | Role in checks |
|---|---|---|---|
| `PO` | Purchase order | email body / PDF | commercial authority when no LC |
| `PI` | Proforma invoice | PDF | price reference |
| `CI` | Commercial invoice | PDF / XLSX | compared |
| `PL` | Packing list | XLSX | authority for packed qty, cartons, weights |
| `SI` | Shipping instructions | PDF / email | compared |
| `GSTINV` | GST tax invoice | PDF | invoice no. must equal CI (SB005) |
| `SUPINV` | Supplier (manufacturer) invoice | scan / photo | supplier GSTIN, invoice no., GST rate |
| `LC` | Letter of credit (MT700) | PDF / text | top authority when present (UCP 600) |
| `BKG` | Booking confirmation | PDF / email | vessel, cut-offs |
| `CHK` | CHA checklist (draft shipping bill) | PDF | must equal the truth record |
| `BL` | Draft bill of lading | PDF | compared (stretch) |
| `COO` | Certificate of origin data | PDF | generated |
| `INS` | Insurance certificate | PDF | read only (stretch) |
| `EMAIL` | Email body treated as a document | .eml / IMAP | PO often lives here |
| `OTHER` | Anything else | any | stored + searchable, not checked |

Generated document kinds (`gen_kind`): `CI`, `PL_PDF`, `PL_XLSX`, `SI`, `CHA_SHEET`, `GST_ENDORSE`, `COO_DATA`, `SHIP_ADVICE`, `BOE_DRAFT` (bill of exchange for LC), `SCHEME_DECL`, `EXCHANGE_ZIP`.

## 4. Fact keys (the truth record schema)

Dotted paths. `lines[i]` = line item i (0-based, ordered by line group). Full types, units and authority order are in SPEC §3.

| Group | Keys |
|---|---|
| exporter | `exporter.name` `exporter.address` `exporter.iec` `exporter.gstin` `exporter.ad_code` |
| buyer | `buyer.name` `buyer.address` `buyer.country` |
| consignee / notify | `consignee.name` `consignee.address` `notify.name` |
| supplier | `supplier.name` `supplier.gstin` `supplier.address` `supplier.state` |
| cha | `cha.name` `cha.email` |
| refs | `ref.po_no` `ref.po_date` `ref.invoice_no` `ref.invoice_date` `ref.gst_invoice_no` `ref.lc_no` `ref.lc_expiry` `ref.lc_latest_shipment` `ref.lc_partial_allowed` `ref.lc_tolerance_pct` `ref.booking_no` `ref.supplier_invoice_no` `ref.supplier_invoice_date` `ref.supplier_gst_rate` |
| lines[i] | `lines[i].style_no` `lines[i].description` `lines[i].hs_code` `lines[i].qty` `lines[i].uqc` `lines[i].unit_price` `lines[i].amount` |
| totals | `totals.qty` `totals.amount` `totals.currency` `totals.packages` `totals.package_type` `totals.pcs_per_package` `totals.gross_kg` `totals.net_kg` `totals.cbm` |
| terms | `terms.incoterm` `terms.incoterm_place` `terms.payment` (`LC`·`TT_ADVANCE`·`TT_AFTER`·`DP`·`DA`) |
| ship | `ship.mode` (`SEA`·`AIR`) `ship.load` (`FCL`·`LCL`) `ship.port_loading` `ship.port_discharge` `ship.country_destination` `ship.vessel` `ship.voyage` `ship.etd` `ship.si_cutoff` `ship.container_no` `ship.leo_date` |
| comp | `comp.igst_mode` (`LUT`·`IGST_PAID`) `comp.lut_ref` `comp.schemes` (array of `RODTEP`·`ROSCTL`·`DBK`·`AA`·`EPCG`) `comp.origin_country` |

Ports are UN/LOCODE (`INTUT`, `INMAA`, `INNSA`, `GBFXT`, `DEHAM`, `JPTYO`…). Quantities carry a UQC (`PCS`, `NOS`, `KGS`, `SET`, `PRS`, `MTR`). Money is integer minor units + ISO 4217 currency.

## 5. Verdicts, severities, statuses

| Set | Values (code → UI label) |
|---|---|
| CoP verdict (per fact × document) | `match` → Match · `close` → Close match · `mismatch` → No match · `unavailable` → Unavailable |
| Finding severity | `blocker` · `warning` · `info` |
| Finding status | `open` · `accepted` (suggestion applied) · `overridden` (owner chose another value + reason) · `dismissed` (+ reason) · `resolved` (cleared by re-check) |
| Fact status | `proposed` · `verified` (owner or authority rule) · `locked` (in a handed-off pack) |
| Document status | `received` → `classified` → `read` → `checked` · `failed` (+ error code) |
| Shipment status | `draft` → `intake` → `checking` → `no_go` ⇄ `go` → `pack_ready` → `handed_off` → `cha_back` → `cleared` → `shipped` → `realising` → `closed` |
| Action status | `pending` → `approved` / `rejected` / `expired` → `executed` / `failed` |
| Approval channel | `app` · `email` · `whatsapp` · `voice` · `api` |
| Job status | `queued` → `running` → `done` / `failed` (retries ≤ 3, then `dead`) |
| Matrix cell `after.reason` | `regenerates` (our own document will be regenerated) · `source_differs` (third-party document keeps its value) (D-F36) |
| Report status | `pending` · `final` (SPEC §12.1) |
| DataTag kind | `live` · `demo` · `estimate` · `unverified` (label "verified:false") (D-F35) |
| Principal kind | `session` · `secret` · `publishable` (D-F39) |

XportPRO stage mapping (shown on the host-shell spine): `02 Order` (Inquiry, Inward PO) · `03 Pre-shipment` · `04 Customs` (Exchange) · `05 Shipment` (recorded) · `06 Post-shipment` (claims, realisation) · `07 Reporting`.

## 6. Rule IDs (Examiner + Customs desk catalogue; full logic in SPEC §6)

| Family | IDs |
|---|---|
| Quantity | `QTY-001` qty differs across documents · `QTY-002` Σ lines ≠ total · `QTY-003` packages × pcs/package ≠ qty · `QTY-004` partial shipment vs LC 43P |
| Weight | `WGT-001` gross < net · `WGT-002` weight differs across documents · `WGT-003` Σ package weights ≠ total · `WGT-004` net kg per piece outside history band |
| Price | `PRC-001` unit price differs from PO/LC · `PRC-002` qty × price ≠ amount / Σ ≠ total · `PRC-003` currency differs · `PRC-004` unit value outside Comtrade/history band |
| HS | `HSC-001` HS differs across documents · `HSC-002` not a valid 8-digit ITC-HS · `HSC-003` HS disagrees with the model's top-3 |
| Parties | `PTY-001` buyer / consignee name differs · `PTY-002` IEC / GSTIN missing or bad format · `PTY-003` supplier GSTIN missing |
| Shipment | `SHP-001` port differs / not UN/LOCODE · `SHP-002` Incoterm differs · `SHP-003` LC latest-shipment / expiry at risk |
| Document | `DOC-001` required field missing for this doc type · `DOC-002` CI no. ≠ GST invoice no. (SB005) · `DOC-003` LUT / IGST endorsement missing |
| Schemes | `SCH-001` scheme claim line missing on CHA checklist · `SCH-002` wrong scheme for chapter (61–63 → RoSCTL) · `SCH-003` LEO after 31 Dec 2026 → RoDTEP lapses |
| Supplier | `SUP-001` 0.1 % concessional supply → 90-day export clock |
| CHA | `CHA-001` checklist field ≠ truth record |
| Deadlines | `DLN-001` SI cut-off < 24 h · `DLN-002` LC presentation 21 days · `DLN-003` FEMA realisation 9 months |

## 7. Routes

| Route | What |
|---|---|
| `/` | Landing |
| `/proof` | Measured numbers (from `ml/reports/` and `evals/reports/`) |
| `/trust` | Honest limits, data sources, `verified:false` list |
| `/docs`, `/docs/[slug]` | Developer docs portal (API, webhooks, MCP, panel, Exchange package) |
| `/openapi.json` · `/llms.txt` | Machine-readable surface |
| `/app` | Host shell: shipment register (stage spine) |
| `/app/inbox` | Mailroom inbox |
| `/app/s/[ref]` | Shipment workspace (desk · matrix · findings · evidence drawer) |
| `/app/s/[ref]/pack` | Generated pack + handoff sheet |
| `/app/ask` | Repository: search + Ask |
| `/app/radar` | Deadline radar, all shipments |
| `/app/masters` | Organisation / Product / LC / Advance Licence masters |
| `/embed` | A plain HTML host page that loads `<niryatiq-panel>` (proves embedding) |

Query state on `/app/s/[ref]`: `?tab=matrix|findings|documents|timeline&focus=<findingId>&doc=<documentId>`; `?tour=1` on `/app` starts the tour (D-F28). API routes are listed in API.md (§2 public, §2.1 host-shell). Internal: `/api/internal/jobs/run`, `/api/internal/mailroom/poll`; channels: `/api/voice/*`, `/api/whatsapp/inbound`; MCP: `/api/mcp`.

## 8. IDs and references

| Thing | Format | Example |
|---|---|---|
| Shipment ref | `SHP-<n>` | `SHP-118` (hero), `SHP-119` (B, Germany), `SHP-120` (C, Japan) |
| Row ids | `<prefix>_<ulid>` (full list in `src/lib/core/ids.ts`) | `doc_01JF…`, `obs_`, `fct_`, `fvr_` (fact version), `fnd_`, `sug_`, `act_`, `apr_`, `evt_`, `msg_`, `call_`, `cev_` (call event), `job_`, `gen_`, `pkg_`, `whk_`, `wdl_` (webhook delivery), `org_`, `usr_`, `pty_` (party), `prd_`, `lcm_`, `lic_`, `shp_`, `lgr_` (line group), `hsp_`, `dln_`, `chk_` (chunk), `key_`, `llm_` |
| Requirement (PS) | `R0–R20`, `E1.1–E7.3` (from 07-FINALE/09; never renumber) | `E4.2` |
| Functional req | `FR-nn` | `FR-12` |
| Acceptance | `AC-nn` | `AC-07` |
| Evidence (proof) | `EV-nn` | `EV-04` |
| Feature (features.json) | `F-nn` | `F-21` |
| Threat | `TH-nn` | `TH-03` |
| Decision (finale) | `D-Fnn` | `D-F04` |
| Open question (finale) | `Q-Fnn` | `Q-F02` |
| Owner task | `H-n` | `H-3` |

## 9. Environment variables (names only; values live in `.env` / Vercel)

| Name | Used by | Notes |
|---|---|---|
| `DATABASE_URL` | db (pooled) | Neon `niryatiq`, branch per env |
| `DATABASE_URL_UNPOOLED` | migrations | |
| `LLM_MODE` | llm | `fixture` (default, tests) · `record` (owner-approved) · `live` |
| `GROQ_API_KEY`, `GROQ_API_KEY_2` | llm | rotated by the token budgeter |
| `HS_MODEL_URL` | customs | FastAPI sidecar base URL (empty → fallback) |
| `HS_MODEL_MODE` | customs | `sidecar` · `off` (`onnx` = stretch) |
| `HS_SIDECAR_TOKEN` | customs, ml/serve | bearer between Vercel and the sidecar; separate from `INTERNAL_SECRET` (D-F41) |
| `IMAP_HOST`, `IMAP_USER`, `IMAP_APP_PASSWORD`, `IMAP_FOLDER` | mailroom | Gmail demo inbox |
| `SMTP_HOST`, `SMTP_PORT` | email out | same app password as IMAP |
| `MAIL_ALLOWLIST` | email out | comma list; anything else is refused |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_CALLER_ID` | voice, WhatsApp | |
| `TWILIO_WHATSAPP_FROM`, `TWILIO_ALLOWED_NUMBERS` | WhatsApp | sandbox |
| `CALL_TO` | voice | the owner's number only |
| `CALLS_ENABLED`, `CALL_DRY_RUN`, `CALL_DAILY_CAP`, `CALL_TOTAL_CAP` | voice | defaults `0`, `1`, `6`, `15` |
| `PUBLIC_BASE_URL` | voice, webhooks, panel | `https://niryatiqai.vercel.app` in prod |
| `INTERNAL_SECRET` | internal routes | bearer for `/api/internal/*` |
| `WEBHOOK_SIGNING_SECRET` | webhooks | HMAC-SHA256 |
| `DEMO_LIVE_PASSCODE` | app | unlocks money-spending actions on the public deploy |
| `COMTRADE_API_KEY` | archivist (stretch) | optional |
| `NEXT_DIST_DIR` | next.config (dev only) | per-terminal build dir, e.g. `.next-t2` (D-F32); never set in Vercel |
| `WANDB_API_KEY`, `WANDB_PROJECT` | ml/ (Python only) | stored in `.env` (12 Dec); scripts run `uv run --env-file ../.env …`; never in Vercel |
