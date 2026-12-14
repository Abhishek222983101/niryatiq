---
doc: prd
purpose: What NiryatIQ must do for the LogiTHON 3.0 finale (PS 2), how success is measured, and how every PS word is traced to a test.
status: active (finale). Round-1 PRD archived at docs/99-ARCHIVE/round-1/02-PRODUCT/PRD.md
owner: Abhishek
last_updated: 2026-12-12
reads_with: [../03-SYSTEM/CANON.md, ../03-SYSTEM/SPEC.md, ../07-FINALE/09-PS-LINE-BY-LINE.md, ../04-DELIVERY/features.json]
---
# NiryatIQ: product requirements (finale)

## 0. How to use this file
- **Build agent:** find your FR ids in §6, their acceptance in §7, the test file in §9. Do not read §1–§4 to code.
- **Human:** §1–§5 is the product in five minutes.
- IDs: `R*`/`E*` = PS lines (from 07-FINALE/09, never renumber); `FR-nn` = requirement; `AC-nn` = acceptance; `F-nn` = the same number in `04-DELIVERY/features.json` (F-12 tracks FR-12); `EV-nn` = proof shown to judges.
- Truth labels as in AGENTS.md. Anything not sourced is `[ASSUMED]` or `verified:false`.

## 1. Product on one page
**One line:** NiryatIQ reads every paper of an export shipment, in any format, finds where the papers disagree, tells the exporter what to fix and why, and writes the remaining papers from one verified set of facts, inside XportPRO, through an API.

**Who:** the exporter's office at an Indian MSME (1–3 people doing paperwork, no compliance team, living in email, WhatsApp and Excel). [CONFIRMED PS "MSME exporters"]

**Problem and today's workaround:** the same 20-odd facts (buyer, goods, HS code, quantity, weight, price, currency, ports) are retyped across 6–12 documents by different people at different times. Today the check is a person comparing PDFs side by side, or nobody, until customs queries the shipping bill, the bank refuses LC documents, or the IGST refund fails (SB005). [CONFIRMED PS problem paragraph; consequences per 07-FINALE/02, 08]

**Thesis:** XportPRO already *stores* and *generates*. The gap the PS names is *understanding*: meaning, provenance, disagreement and reasoning on every fact. NiryatIQ is that layer: **AI reads, code decides, you approve.** Every screen follows **Confirm before you commit** (the UPI / Confirmation-of-Payee pattern: Match · Close match · No match · Unavailable).

**Hero story:** Ramesh Exports, Tiruppur → Thames Street Apparel, London. 5,000 T-shirts, sea FCL Tuticorin → Felixstowe, LC. Seven planted errors A1–A7 (04-DELIVERY/SCENARIOS.md). Two more shipments (Germany, Japan) and 40 past shipments prove it is not a T-shirt demo.

## 2. The problem statement, verbatim, with IDs [CONFIRMED]
> **[R0][R1][R2][R3]** How might we develop an AI-powered export documentation assistant that understands **[R4]** buyer orders, **[R5]** invoices, **[R6]** packing lists, **[R7]** supplier documents and **[R8]** other trade documents, **[R9]** extracts relevant information, **[R10]** identifies discrepancies and **[R11]** intelligently assists **[R12]** exporters in **[R13]** preparing accurate export documentation **[R14]** including schemes. Incentives.
>
> **Problem:** **[R15]** MSME exporters deal with **[R16]** multiple documents containing repetitive information. **[R17]** The same shipment information is entered across different documents, increasing the possibility of **[R18a]** human errors, **[R18b]** inconsistencies, **[R18c]** delays and **[R18d]** compliance issues. The challenge is to create an intelligent assistant **[R19]** within XportPRO that can **[R20]** understand documents rather than simply store or generate them.
>
> **Expected:**
> - **[E1.1–E1.4]** AI-based extraction from PDF, Excel, scanned documents and emails
> - **[E2.1–E2.8]** Automatic identification of buyer, seller, product, HS code, quantity, price, currency and shipment details
> - **[E3]** Intelligent comparison of purchase orders, commercial invoices, packing lists and shipping instructions
> - **[E4.1–E4.4]** Identification of missing information and inconsistent quantities, weights, prices
> - **[E5]** AI-powered correction suggestions
> - **[E6]** Automatic generation of export documents from verified shipment information
> - **[E7.1–E7.3]** Intelligent document repository with search and historical reference

Word-by-word meaning and the judge's likely test for each ID: `07-FINALE/09-PS-LINE-BY-LINE.md §1`.

## 3. Goals and success measures

| Goal | Signal (measured, shown on /proof) | Target | Source of the number |
|---|---|---|---|
| Catch what matters | Planted rule hits caught on A + B + C (SCENARIOS §5: A1–A7, B1–B2, C1) | 100 % (10 of 10), 0 missed | `evals/reports/findings.json` |
| Don't cry wolf | False findings on the 3 clean control shipments | ≤ 1 warning, 0 blockers | same |
| Read correctly | Field accuracy on the golden set, after normalisation | digital PDF / XLSX / email ≥ 95 %; scans ≥ 85 % | `evals/reports/extraction.json` |
| Ground every value | Observations with valid evidence (cited tokens contain the value) | ≥ 98 % | same |
| Fast enough to feel live | Email received → findings on screen (hero, 6 docs) | ≤ 60 s p50 (live LLM), ≤ 5 s (fixture) | `evals/reports/latency.json` |
| Real ML, honestly measured | HS model top-1 / top-3 at HS4 and HS6, time-split + out-of-distribution, with 95 % CI | report whatever is measured; beat TF-IDF baseline and LLM-only on the same split | `ml/reports/hs-v1.json` |
| Fits the slot | Demo run time | ≤ 4:30 | rehearsal log |
| Integrable | OpenAPI 3.1 validates; panel loads on a foreign page; MCP lists tools | all three green | `pnpm check:platform` |

## 4. Users and personas

| Persona | Who | Wants | Our answer |
|---|---|---|---|
| **Ramesh** (owner) | Runs Ramesh Exports; on the road half the day | Know if the shipment is safe; approve fast from the phone | Go / No-Go, ₹ at risk, phone approval in Hinglish |
| **Priya** (docs clerk) | Does the typing; Excel-first | Stop retyping; know which paper is right | Truth matrix, resolver with authority reason, pack generation |
| **Kumar Clearing** (CHA) | Files the shipping bill on ICEGATE | Clean data, no re-extraction | Exchange package; a correction note when their checklist differs |
| **Thames Street Apparel** (buyer) | Sends POs by email | Correct invoice and packing list, shipment advice | Generated docs; shipment advice email |
| **Softlink engineer** (integrator; also the judge) | Would plug this into XportPRO | A documented API, events, an embeddable panel | `/docs`, `/openapi.json`, webhooks, `<niryatiq-panel>`, MCP |

## 5. Core features (priority: P0 must ship · P1 should · P2 stretch)

| # | Feature | User benefit | Priority | FR |
|---|---|---|---|---|
| 1 | Mailroom: email, upload, WhatsApp intake; auto-file to shipment | Forward and forget | P0 (WhatsApp P1) | FR-01–05 |
| 2 | Reader: PDF / Excel / scan / email extraction with evidence | Never retype; click any value to see where it came from | P0 | FR-06–12 |
| 3 | Examiner: line alignment, truth matrix, rule catalogue | See every disagreement at once | P0 | FR-13–15 |
| 4 | Suggestions + resolver with authority reasons and ₹ impact | Know what to fix and why | P0 | FR-16–19 |
| 5 | Customs desk: HS model, schemes, SB declarations, estimate | Don't lose the incentive | P0 (model P0, estimate P1) | FR-20–23 |
| 6 | Clerk: gated pack + Exchange package + handoff sheet | Documents right by construction | P0 | FR-24–27 |
| 7 | Dispatcher: deadlines, escalation, CHA back-check, phone approval | Nothing slips while away | P0 (call P0, WhatsApp out P2) | FR-28–32 |
| 8 | Archivist: repository, search, Ask, history, anomaly | Next shipment is faster; "what did we ship to Japan?" | P0 (anomaly P1) | FR-33–36 |
| 9 | Platform: API, webhooks, panel, MCP; host shell on the API | Real integration path into XportPRO | P0 (MCP P1) | FR-37–41 |
| 10 | Experience: one-screen flow, provenance everywhere, live updates, landing + proof | Judges and users trust it | P0 | FR-42–45 |

## 6. Functional requirements (EARS)

### 6.1 Mailroom (intake)
- **FR-01** When the Mailroom poll finds a new message in the exporter inbox, the system shall store the raw `.eml`, create one `EMAIL` document for the body and one document per attachment, and show them in `/app/inbox` within 30 s of the poll. *(R4, E1.4)*
- **FR-02** When a user uploads files (PDF, XLSX, XLS, CSV, JPG, PNG, EML; ≤ 10 MB each, ≤ 20 per batch), the system shall store each file with its SHA-256 and treat an identical hash as a duplicate (linked, not re-read). *(E1)*
- **FR-03** When a WhatsApp message with media arrives from a number in `TWILIO_ALLOWED_NUMBERS`, the system shall ingest the media as documents and reply with a link to the shipment. *(E1.3; P1)*
- **FR-04** The system shall assign every document a `doc_type` with a confidence; if confidence < 0.70 it shall ask the user to confirm the type before checks use it. *(R3)*
- **FR-05** The system shall file each document to a shipment by matching references (PO no., invoice no., LC no., booking no.) and buyer; if nothing matches it shall propose a new shipment and wait for confirmation. *(R17)*

### 6.2 Reader (extraction)
- **FR-06** For a digital PDF, the system shall extract text with page coordinates; if a page has < 20 extractable words it shall treat that page as a scan. *(E1.1)*
- **FR-07** For a spreadsheet, the system shall read every sheet, resolve merged cells, and expand carton ranges (e.g. `1–40`) into package counts. *(E1.2, R6)*
- **FR-08** For a scan or photo, the system shall run OCR for word boxes and a vision model for values; where they disagree it shall mark the observation `close` with both readings and ask the user. *(E1.3)*
- **FR-09** For an email, the system shall separate the new body from quoted history and signature and extract order lines from the body text. *(E1.4, R4)*
- **FR-10** For each document the system shall extract the field set for its type (SPEC §4) as observations, each with evidence (page + bbox, sheet + cell, or email line); a value whose cited source does not contain it after normalisation shall be flagged `ungrounded` and never auto-verified. *(R9, E2)*
- **FR-11** The system shall normalise values (ports → UN/LOCODE, units → UQC, numbers, dates, currency, HS digits, party names) and show the raw text beside the normalised value. *(R3)*
- **FR-12** The system shall identify the eight entity groups (buyer, seller, product, HS code, quantity, price, currency, shipment details) and keep buyer, consignee and notify party distinct. *(E2.1–E2.8)*

### 6.3 Examiner (comparison and findings)
- **FR-13** The system shall align line items across PO, CI, PL, SI (and LC, CHK when present) using style no., description similarity, HS and quantity. *(E3)*
- **FR-14** For each fact × document the system shall compute a verdict `match` / `close` / `mismatch` / `unavailable` and show them as the truth matrix. *(R10, R16)*
- **FR-15** The system shall run the rule catalogue (SPEC §6) covering missing information, quantity, weight and price classes, plus HS, parties, shipment, document, scheme, supplier and CHA rules. *(E4.1–E4.4, R18a–d)*
- **FR-16** Each finding shall state why it matters in plain words with a ₹ and/or delay estimate and its source, marked `verified:false` when unsourced. *(R11)*
- **FR-17** Each finding shall carry a suggestion: proposed value, which document is the authority and why, alternatives, and the cost of ignoring it. *(E5)*
- **FR-18** When the user accepts, overrides (with reason) or dismisses (with reason) a suggestion, the system shall update the truth record, write an approval, and re-run the affected rules, showing the new verdicts within 2 s. *(E5, R2)*
- **FR-19** The system shall never change a `verified` fact or send anything outside without an approval. *(R2)*

### 6.4 Customs desk (HS, schemes)
- **FR-20** For each line the system shall suggest an 8-digit ITC-HS code with top-3 HS6 candidates, a confidence and the nearest training examples; below the abstain threshold it shall say "not sure" and ask. *(R14, E2.4)*
- **FR-21** The system shall determine scheme eligibility per line (RoDTEP, RoSCTL, drawback) with rate, source and `verified` flag, and estimate the amount in ₹. *(R14)*
- **FR-22** The system shall list the shipping-bill declarations the shipment needs (scheme claim lines, LUT / IGST mode, manufacturer details for merchant exports) and include them in the CHA sheet. *(R14, R18d)*
- **FR-23** The system shall warn when the expected LEO date falls after 31 Dec 2026 for a RoDTEP line. *(R14; SCH-003)*

### 6.5 Clerk (generation)
- **FR-24** While any `blocker` finding is open, the system shall refuse to generate the pack and list the blockers. *(E6 "verified")*
- **FR-25** On Go, the system shall generate at least eight documents (CANON §3 `gen_kind`) whose every value equals the truth record. *(E6, R13)*
- **FR-26** The system shall build the Exchange package (manifest with SHA-256 per file, SB-field-aligned JSON, PDFs, document-type codes, evidence map). *(R19)*
- **FR-27** Before any handoff the system shall show a handoff sheet (recipient, shipment, key figures, what changed) and send only after approval. *(R2)*

### 6.6 Dispatcher (deadlines, escalation, approvals)
- **FR-28** The system shall compute deadlines per shipment: SI cut-off, LC latest shipment and expiry, 21-day presentation, FEMA 9-month realisation, supplier 90-day clock, RoDTEP 31 Dec 2026. *(R18c)*
- **FR-29** When a blocker is open, a deadline is < 24 h away and the app has seen no owner activity for 30 min (demo: 2 min), the system shall escalate in order: in-app → email → call. *(R18c)*
- **FR-30** A phone call shall approve exactly one pre-computed action: read in Hinglish (English captions on screen), answer by speech or keypad, single-use action id, 10-minute expiry, Twilio signature verified, logged with the transcript. *(R2)*
- **FR-31** When a CHA checklist arrives, the system shall diff it against the truth record and raise `CHA-001` / `SCH-001` findings with a ready "send corrections to CHA" action. *(R8)*
- **FR-32** The system shall send email only to addresses in `MAIL_ALLOWLIST` and show every sent message in the shipment timeline. *(R2)*

### 6.7 Archivist (repository)
- **FR-33** The system shall keep originals, observations, findings, approvals and fact versions; the audit log is append-only. *(E7.1)*
- **FR-34** The system shall search by keyword and filters (buyer, country, HS, date, finding rule) and by meaning when embeddings are available. *(E7.2)*
- **FR-35** The system shall answer history questions ("What did we ship to Japan last year?") by turning the question into a validated filter, running SQL, and returning the table plus a one-line answer whose numbers come only from the SQL result. *(E7.2)*
- **FR-36** The system shall use history to pre-fill new shipments and flag anomalies (pcs per carton, kg per piece, unit price vs past shipments and, when available, Comtrade). *(E7.3; anomaly P1)*

### 6.8 Platform
- **FR-37** The system shall expose REST API v1 described by OpenAPI 3.1 at `/openapi.json`, authenticated with API keys, idempotent on `Idempotency-Key`. *(R19)*
- **FR-38** The system shall deliver signed webhooks (HMAC-SHA256, retries with back-off) for CANON webhook events. *(R19)*
- **FR-39** The system shall ship `<niryatiq-panel>`, a web component that shows a shipment's verdicts and findings and lets the user approve suggestions on any host page with one script tag. *(R19)*
- **FR-40** The system shall expose a read-only MCP server with tools for shipment status, findings, search and Ask. *(R19; P1)*
- **FR-41** The host shell shall use only the public API (no direct DB imports in `src/app/(app)/**`). *(R19)*

### 6.9 Experience
- **FR-42** A new user shall go from dropping files to a Go / No-Go verdict on one screen without training. *(R15)*
- **FR-43** Every displayed fact shall open its evidence (source highlight) in one click. *(R20)*
- **FR-44** Desk, matrix and findings shall update within 2 s of a pipeline event, without reload. *(R0)*
- **FR-45** The landing and `/proof` pages shall show only numbers read from report files. *(R0, honesty)*

## 7. User stories and acceptance criteria

| US | Story | AC (Given / When / Then) | FR |
|---|---|---|---|
| US-01 | As Ramesh, I forward the buyer's PO email so I never retype it | **AC-01** Given the hero PO email, when it lands in the inbox, then within one poll an `EMAIL` document exists, typed `PO`, filed to SHP-118, with 12/12 golden fields and evidence on each | FR-01, 04, 05, 09, 10 |
| US-02 | As Priya, I drop a messy Excel packing list | **AC-02** Given `A/PL.xlsx` (merged header, carton ranges), when uploaded, then packages = 100, pcs/package = 50, gross 1,840 kg, and clicking gross highlights cell `H14` (SCENARIOS §2) | FR-02, 07, 10, 43 |
| US-03 | As Priya, I photograph the supplier bill | **AC-03** Given `A/SUPINV.jpg` (rotated 4°, blur), when read, then supplier GSTIN and invoice no. are extracted; any OCR/vision disagreement is shown as Close match with both readings | FR-08 |
| US-04 | As Ramesh, I see every disagreement at once | **AC-04** Given hero docs PO, CI, PL, SI, LC, GSTINV, SUPINV, when checks finish, then the matrix shows QTY-001, WGT-002, HSC-001, PRC-001, DOC-002 as `mismatch` cells and the verdict is No-Go with 5 blockers | FR-13–15 |
| US-05 | As Ramesh, I know why each problem matters | **AC-05** Every hero finding shows a plain sentence, a ₹/delay line with source or `verified:false`, and an authority reason | FR-16, 17 |
| US-06 | As Priya, I fix with one click and see it go green | **AC-06** Given WGT-002 open, when "Accept: 1,840 kg (packing list is weighed)" is clicked, then the fact becomes verified, the CI cell shows 1,840 with `match` and the caption "after regeneration" (matrix `after`, D-F36), and the timeline logs the approval, all within 2 s | FR-18, 19, 44 |
| US-07 | As Priya, I can't generate a wrong pack | **AC-07** Given any blocker open, when "Generate pack" is pressed, then nothing is generated and the blockers are listed; given none open, then ≥ 8 documents generate and a value check (`pnpm check:pack SHP-118`) finds 0 differences vs facts | FR-24, 25 |
| US-08 | As Kumar Clearing, I get data I don't re-key | **AC-08** The Exchange zip validates against `schemas/exchange.v1.json`, every file's SHA-256 matches the manifest, every SB field has an evidence link | FR-26, 27 |
| US-09 | As Ramesh on the road, I approve by phone | **AC-09** Given CHA-001 + SCH-001 on the returned checklist and the ladder reaching `voice`, when the call is answered with "haan, bhej do" (or 1), then exactly one action executes (correction email to the CHA allow-listed address), the action id cannot be reused, and the dashboard shows "Approved by phone" within 3 s | FR-29–32 |
| US-10 | As Ramesh, I get my incentives | **AC-10** SHP-118 lines show RoSCTL (not RoDTEP) for ch. 61 with rate + source flag; SHP-119 shows RoDTEP + drawback; the CHA sheet lists the claim declarations | FR-20–23 |
| US-11 | As Ramesh, I ask about history | **AC-11** "What did we ship to Japan last year?" returns a table of the seeded Japan shipments (count and totals equal a direct SQL check) and a one-line answer quoting those numbers | FR-34, 35 |
| US-12 | As the Softlink engineer, I integrate in a day | **AC-12** `/openapi.json` validates (OpenAPI 3.1), `/embed` shows the panel working against the API with a publishable key, a webhook test delivery verifies with the documented HMAC, MCP `tools/list` returns 4 tools | FR-37–41 |
| US-13 | As a judge, I trust the numbers | **AC-13** `/proof` numbers equal the JSON reports byte for byte (`pnpm check:proof`) | FR-45 |
| US-14 | As a new user, I need no training | **AC-14** From `/app` with an empty shipment, drop the 8 hero files `01`–`08` (D-F26) → verdict visible on the same screen, no navigation needed | FR-42 |

## 8. Out of scope for the finale (say so if asked)
- Filing on ICEGATE, e-Sanchit upload, IRP e-invoice generation, bank submission. We prepare and hand off; the CHA files. [DECISION D-F05]
- Real XportPRO / Logi-Sys / BoxyAI connections (no public API, no credentials). Our host shell stands in and uses only our public API. [CONFIRMED 07-FINALE/12 §6]
- Imitating BoxyAI or AI Workbench, their names, mascots or screens.
- Multi-tenant sign-up, billing, SSO. One demo organisation with roles.
- Legal advice. Rates and rules carry sources; unsourced ones are `verified:false`.
- Languages other than English documents (Hindi voice is in scope; Hindi documents are not).

## 9. Traceability matrix (PS → FR → test → proof)

| PS id | FR | Test (must exist and pass) | Proof (EV) | Feature |
|---|---|---|---|---|
| R0 | FR-44, FR-45 | `tests/e2e/hero.spec.ts` on the deployed URL | EV-01 hero run recording | F-44 |
| R1 | FR-08, FR-10, FR-20 | `tests/unit/reader/*.test.ts` | EV-02 extraction report | F-10 |
| R2 | FR-18, FR-19, FR-27, FR-30 | `tests/unit/core/approvals.test.ts`, `tests/unit/channels/voice.test.ts` | EV-05 call log + audit row | F-19 |
| R3 | FR-04, FR-11 | `tests/unit/canon/normalise.test.ts` | EV-02 | F-11 |
| R4 | FR-01, FR-09 | `tests/unit/mailroom/email.test.ts` | EV-01 beat 0:20 | F-01 |
| R5 | FR-10, DOC-002 | `tests/unit/examiner/rules.test.ts` (DOC-002) | EV-03 findings report | F-15 |
| R6 | FR-07 | `tests/unit/reader/xlsx.test.ts` | EV-02 | F-07 |
| R7 | FR-08, PTY-003, SUP-001 | `tests/unit/reader/scan.test.ts` | EV-02 | F-08 |
| R8 | FR-31 | `tests/unit/examiner/cha.test.ts` | EV-01 beat 3:05 | F-31 |
| R9 | FR-10, FR-43 | `tests/unit/reader/ground.test.ts` | EV-02 grounding % | F-43 |
| R10 | FR-14, FR-15 | `tests/unit/examiner/cop.test.ts` | EV-03 | F-14 |
| R11 | FR-16 | `tests/unit/examiner/impact.test.ts` | screenshot `docs/screens/p7/` | F-16 |
| R12 | FR-01, FR-05 | e2e hero | EV-01 | F-05 |
| R13 | FR-25 | `tests/unit/clerk/pack.test.ts` + `pnpm check:pack` | EV-06 pack zip | F-25 |
| R14 | FR-20–23 | `tests/unit/customs/schemes.test.ts` | EV-04 HS report, EV-01 beat 3:40 | F-21 |
| R15 | FR-42 | e2e `first-use.spec.ts` | screenshot | F-42 |
| R16, R17 | FR-05, FR-14 | `tests/unit/core/facts.test.ts` | matrix screenshot | F-14 |
| R18a–d | FR-15, FR-28, FR-29 | rules + `deadlines.test.ts` | EV-03 | F-28 |
| R19 | FR-26, FR-37–41 | `pnpm check:platform` | EV-07 /docs + /embed | F-37 |
| R20 | FR-43 | e2e evidence click | EV-01 | F-43 |
| E1.1 | FR-06 | `reader/pdf.test.ts` | EV-02 | F-06 |
| E1.2 | FR-07 | `reader/xlsx.test.ts` | EV-02 | F-07 |
| E1.3 | FR-08 | `reader/scan.test.ts` | EV-02 | F-08 |
| E1.4 | FR-01, FR-09 | `mailroom/email.test.ts` | EV-02 | F-09 |
| E2.1–2.8 | FR-12 | `reader/entities.test.ts` | EV-02 per-group table | F-12 |
| E3 | FR-13, FR-14 | `examiner/align.test.ts` | EV-03 | F-13 |
| E4.1–4.4 | FR-15 | `examiner/rules.test.ts` (one case per class) | EV-03 | F-15 |
| E5 | FR-17, FR-18 | `examiner/resolver.test.ts` | EV-01 beat 2:05 | F-17 |
| E6 | FR-24, FR-25 | `clerk/gate.test.ts`, `clerk/pack.test.ts` | EV-06 | F-24 |
| E7.1 | FR-33 | `core/audit.test.ts` | timeline screenshot | F-33 |
| E7.2 | FR-34, FR-35 | `archivist/ask.test.ts` | EV-01 beat 4:05 | F-35 |
| E7.3 | FR-36 | `archivist/history.test.ts` | EV-03 anomaly row | F-36 |

Evidence list (what judges can open): EV-01 hero run (deployed, recorded) · EV-02 `evals/reports/extraction.json` · EV-03 `evals/reports/findings.json` · EV-04 `ml/reports/hs-v1.json` + model card · EV-05 call log + audit row · EV-06 generated pack zip for SHP-118 · EV-07 `/docs`, `/openapi.json`, `/embed` · EV-08 `evals/reports/latency.json`.

## 10. Open questions
Finale questions are `Q-Fnn` rows in `04-DELIVERY/OPEN-QUESTIONS.md`. Each has a default, so the build never blocks on them.
