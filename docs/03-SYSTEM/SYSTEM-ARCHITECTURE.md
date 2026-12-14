---
doc: system-architecture
purpose: The plan of record for how NiryatIQ (finale) is built: idea, ideology, stack, master diagram, every module, flow, state, failure mode, budget and cost.
status: active (finale) · round-1 version archived at docs/99-ARCHIVE/round-1/03-SYSTEM/SYSTEM-ARCHITECTURE.md
owner: Abhishek
last_updated: 2026-12-12
last_verified_against_code: never (nothing built yet for the finale); run `arch-keeper` after each phase
reads_with: [CANON.md, SPEC.md, DATA-MODEL.md, API.md, TRD.md, ../04-DELIVERY/BUILD-PLAN.md]
---
# NiryatIQ: system architecture and plan of record (finale)

| The core documents | What it answers |
|---|---|
| `02-PRODUCT/PRD.md` | What must it do, how is success measured, PS traceability |
| `03-SYSTEM/TRD.md` | Which technologies, targets and trade-offs |
| **this file** | How the whole system fits together |
| `03-SYSTEM/SPEC.md` | Exact behaviour, rules, algorithms |
| `03-SYSTEM/DESIGN-SYSTEM.md` + `LANDING-SPEC.md` | How it looks and moves |
| `04-DELIVERY/BUILD-PLAN.md` | In what order it gets built, and how each step is proven |

Truth labels: `[CONFIRMED]` owner / PS · `[OBSERVED]` seen in code or a probe · `[ASSUMED]` · `[VERIFY]` library or platform fact to check with Context7 before coding · `[DECISION]` → DECISIONS.md.

## Contents
0 How to use · 1 Product on one page · 2 Problem · 3 Solution and ideology · 4 What the PS demands · 5 Master diagram · 6 Context, containers, deployment · 7 Tech stack · 8 Repository layout · 9 Modules in depth · 10 Data model · 11 API surface · 12 Key flows · 13 State machines · 14 Security · 15 Failure modes · 16 Performance budgets · 17 Cost model · 18 Configuration · 19 Observability · 20 Proof pipeline · 21 Demo plan · 22 New vs reused, AI use · 23 Current vs intended · 24 Open questions and VERIFY list · 25 References

---

## 0. How to use this document
**Build agent:** do not read this whole file per session. Read §8 (layout) and the §9 subsection for your module, then the SPEC section it points to. If code and this file disagree, stop and fix one of them in the same change (run `arch-keeper` for big changes). Diagrams are mermaid, marked `<!-- mmd:NN-name -->`; `node tools/export-mmd.mjs` writes them to `docs/diagrams/NN-name.mmd` and renders `docs/diagrams/index.html` (00–03 structure, 10–17 flows, 20–23 states, 30 ER, 50 gantt).
**Human:** §1, §3, §5 and §21 explain the product in ten minutes.

## 1. Product on one page
**NiryatIQ** is document understanding for Indian exporters, built to live inside **XportPRO** (Softlink's exporter ERP). [CONFIRMED PS] It is an **API-first service** with three faces: a REST API + webhooks + MCP for XportPRO's engineers, an embeddable `<niryatiq-panel>`, and our own XportPRO-style **host shell** that uses only that API. [DECISION D-F03]

- **Reads** POs from email bodies, invoices from PDFs, packing lists from messy Excel, supplier bills from phone photos, LCs, bookings and the CHA's checklist.
- **Understands** what each value means and where it came from (evidence on the source).
- **Checks** every fact across every document (Match / Close match / No match / Unavailable) and runs a rule catalogue.
- **Suggests** the fix, the authority document and why, and the ₹ / delay at stake.
- **Generates** the pack from one verified truth record, only when nothing blocks.
- **Hands off** to the CHA as a structured Exchange package, then checks what comes back.
- **Escalates** when a deadline is close, up to a Hinglish phone call that approves one action.
- **Remembers**: a searchable repository with history-aware pre-fill, anomalies and plain-English questions.
- **Classifies HS** with a model we trained and measured ourselves.

## 2. The problem, with evidence
Same facts retyped across 6–12 documents → errors, inconsistencies, delays, compliance issues. [CONFIRMED PS] Concrete costs used in our impact lines (sources in `07-FINALE/08-SOURCES.md`): IGST refund rejection when the invoice number differs between the GST return and the shipping bill (error SB005); scheme claims (RoDTEP, RoSCTL) must be on the shipping bill and RoDTEP cannot be changed after EGM; LC documents are checked by banks against the credit (UCP 600) and discrepancies cost fees and payment delays; RoDTEP ends 31 Dec 2026 with the LEO date deciding the rate (CBIC Circ. 55/2026). The ecosystem already has CHA-side AI (Softlink's AI Workbench, 2 Dec 2026, inside Logi-Sys); the exporter side, where the data is born, does not. [OBSERVED 07-FINALE/04, 12 §1]

## 3. Solution and ideology

### 3.1 The loop
`intake → read → understand → check → suggest → approve → generate → hand off → check what comes back → remember`. Each arrow is an agent job (§9); nothing outside the system changes without an approval.

### 3.2 Principles (the ideology; each one shows up in code)
1. **One truth per shipment.** Documents are views of the truth record (`facts`), not copies of each other. (R17)
2. **AI reads, code decides, you approve.** LLMs only turn pixels and prose into observations. Rules, authority, arithmetic and money are deterministic code. Humans approve every change. (R1, R2)
3. **Confirm before you commit.** Every value is shown with its verdict and its source before anything is generated or sent (UPI name look-up / UK Confirmation of Payee pattern). [CONFIRMED mentors' analogy, 07-FINALE/12 §3]
4. **Every value has evidence.** A value that cannot be pointed at on the source is flagged `ungrounded` and never auto-verified. (R9, R20)
5. **Honest numbers.** Rates and rules carry sources; unsourced ones are `verified:false` on screen. Metrics on /proof are read from report files only. (AGENTS Never)
6. **Bounded authority.** One approval = one action, single use, expiring, logged with channel evidence. (CEO quote "observe / recommend / prepare / act" with accountability, 07-FINALE/08)
7. **Integration is a contract.** The host shell may use only the public API; that proves XportPRO could do the same. (R19)
8. **Works offline from the venue.** Fixture mode replays recorded model answers; the demo never depends on Wi-Fi luck.

### 3.3 The seven agents
Mailroom → Reader → Examiner → Customs desk → Clerk, with Archivist and Dispatcher alongside (CANON §2). Agents are TypeScript modules with zod contracts, chained by a Postgres job queue (§9.1); they are not autonomous loops. "Agent" here means a named job with one responsibility, a visible trail on the live desk, and a human gate before side effects.

### 3.4 AI vs code, per step
| Step | LLM / ML | Deterministic code |
|---|---|---|
| Classify document | fallback only (< 0.70) | keyword signals |
| Extract values | yes (text, vision) | regex/structure extractors first; grounding; normalisers |
| Compare, rules, authority, ₹ | no | yes |
| HS code | **our model** (+ LLM fallback) | validity, consistency rules |
| Generate documents | no | templates from facts |
| Phone approval | no (keyword intent) | yes |
| Ask history | maps question → filter | SQL + answer template |

## 4. What the PS demands
Gist: read 4 formats, identify 8 entity groups, compare PO/CI/PL/SI, catch missing / quantity / weight / price issues, suggest corrections, generate from verified info, keep a searchable repository with history, inside XportPRO, understanding rather than storing. Coverage: every PS id → FR → test → proof in `02-PRODUCT/PRD.md §9`. Domain extras a judge expects (SB005, LC rules, CHA back-check, RoDTEP end date): `07-FINALE/09 §3`, implemented as rules DOC-002, QTY-004/SHP-003, CHA-001, SCH-003.

## 5. Master diagram
<!-- mmd:00-master -->
```mermaid
flowchart LR
  subgraph IN["Channels"]
    EM["Gmail inbox<br/>+niryatiq"]
    WA["WhatsApp<br/>(Twilio sandbox)"]
    UP["Upload<br/>(host shell / panel / API)"]
  end

  subgraph NQ["NiryatIQ service (Next.js 16 on Vercel)"]
    direction LR
    MR["Mailroom<br/>split · classify · file"]
    RD["Reader<br/>PDF · Excel · scan · email<br/>tokens → LLM → grounding → normalise"]
    EX["Examiner<br/>align lines · verdicts · rules<br/>authority · suggestions · ₹"]
    CD["Customs desk<br/>HS model · schemes<br/>SB declarations · estimate"]
    CL["Clerk<br/>gate · pack · Exchange zip"]
    DP["Dispatcher<br/>deadlines · ladder · actions"]
    AR["Archivist<br/>index · search · Ask · history"]
    TR[("Truth record<br/>facts · observations · evidence<br/>findings · approvals · audit")]
    Q[["Job queue<br/>(Postgres, SKIP LOCKED)"]]
    API["Public surface<br/>REST v1 · OpenAPI · webhooks<br/>MCP · &lt;niryatiq-panel&gt;"]
  end

  subgraph EXT["Services"]
    GQ["Groq<br/>gpt-oss-120b · qwen3.8 vision"]
    HS["niryat-hs-v1 sidecar<br/>(laptop GPU via tunnel)"]
    TW["Twilio Voice<br/>Hinglish call"]
    SM["Gmail SMTP<br/>allow-list"]
    NE[("Neon Postgres<br/>pgvector · FTS")]
  end

  subgraph OUT["People and downstream"]
    OWN["Ramesh (owner)<br/>phone · app"]
    SHELL["Host shell /app<br/>(XportPRO-style, API only)"]
    CHA["Kumar Clearing (CHA)<br/>Logi-Sys / AI Workbench side"]
  end

  EM --> MR
  WA --> MR
  UP --> API --> MR
  MR --> Q
  Q --> RD --> EX --> CD
  CD --> EX
  EX --> DP
  EX -->|Go| CL
  RD -. LLM .-> GQ
  CD -. classify .-> HS
  AR -. embed .-> HS
  MR & RD & EX & CD & CL & DP & AR --- TR
  TR --- NE
  DP -->|call| TW --> OWN
  DP -->|email| SM
  CL -->|Exchange package| SM --> CHA
  CHA -->|checklist back| EM
  SHELL <-->|REST + events| API
  API --- TR
  AR --- TR
```
Reading the picture: everything enters through the Mailroom, becomes observations with evidence, is judged against the truth record, and leaves only through an approved action (Clerk's pack, Dispatcher's email or call). The host shell sits on the same public API any XportPRO screen would use.

## 6. Context, containers, deployment

### 6.1 Context
<!-- mmd:01-context -->
```mermaid
flowchart TB
  Owner(["Exporter office<br/>Ramesh · Priya"]) -->|forwards mail, uploads, approves| NQ["NiryatIQ"]
  Buyer(["Buyer"]) -->|PO email| NQ
  Supplier(["Supplier / factory"]) -->|bill photo| NQ
  NQ -->|Exchange package, corrections| CHA(["CHA (Logi-Sys side)"])
  CHA -->|checklist back| NQ
  XP["XportPRO (host)"] <-->|REST · webhooks · panel| NQ
  Agents["Any AI agent"] -->|MCP read-only| NQ
  NQ --> Groq[("Groq")] & Twilio[("Twilio")] & Gmail[("Gmail")] & Neon[("Neon")]
```

### 6.2 Containers
<!-- mmd:02-containers -->
```mermaid
flowchart LR
  subgraph Browser
    SH["Host shell (React 19, /app)"]
    LP["Landing + /proof + /docs"]
    PN["panel.js (Shadow DOM)"]
  end
  subgraph Vercel["Vercel: Next.js 16 app"]
    RH["Route handlers /api/v1/*"]
    JR["Job runner (/api/internal/jobs/run + after())"]
    VO["Voice + WhatsApp webhooks"]
    MC["/api/mcp"]
    LIB["src/lib: agents · canon · llm · channels · platform · db"]
  end
  subgraph Laptop["Presenter laptop"]
    SC["FastAPI sidecar :8008<br/>niryat-hs-v1"]
    CF["cloudflared quick tunnel"]
    WK["pnpm worker (dev / fallback)"]
  end
  NEON[("Neon Postgres<br/>main · dev · seed")]
  SH & PN --> RH
  LP --> RH
  RH & JR & VO & MC --> LIB --> NEON
  LIB -->|HTTPS| CF --> SC
```

### 6.3 Deployment
<!-- mmd:03-deployment -->
```mermaid
flowchart TB
  dev["Laptop: pnpm dev · pnpm worker · LLM_MODE=fixture · Neon dev branch"] -->|npx vercel --prod (phase gate green)| prod["Vercel prod niryatiqai.vercel.app<br/>LLM_MODE=live (recorded answers first) · Neon main"]
  prod -->|webhooks| tw["Twilio"]
  prod -->|tunnel URL in org settings| side["Laptop sidecar (GPU)"]
  fallback["Venue fallback: pnpm build && pnpm start + cloudflared → public URL for Twilio"] -.-> tw
```
Rules: deploy from `main` only after the phase gate; environment variables per CANON §9; `seed` branch kept as the reset point; no paid plan assumed [VERIFY Vercel plan, P0.4].

## 7. Tech stack

### 7.1 Why these
| Layer | Choice | Why | Rejected |
|---|---|---|---|
| App | Next.js 16 App Router, React 19, TypeScript | Already the round-1 base [OBSERVED package.json]; route handlers = API; one deploy | separate FastAPI backend (two deploys) |
| Styling | Tailwind 4, our tokens, Base UI, Magic UI pieces, motion | Same family as Bunker / round 1 (DESIGN-SYSTEM) | stock shadcn look |
| DB | Neon Postgres + Drizzle, pgvector, FTS, pg_trgm | Real relational truth record, branches for reset, MCP access | JSON files (round 1), Supabase |
| Queue | Postgres `jobs` + `SKIP LOCKED` | No extra service; durable; serverless-friendly | Redis/BullMQ, Inngest (another account) |
| Live updates | polling `events?after=seq` with ETag every 1.5 s | Works on any plan, simple, cache-friendly | SSE (function duration), websockets |
| LLM | Groq (gpt-oss-120b, qwen3.8-27b vision) | Owner's keys, fast, free tier; measured on our invoice probe | Anthropic (round-1 D-05 replaced by D-08) |
| OCR | tesseract.js (word boxes) + vision model | Boxes for evidence; vision for accuracy; both disagreeing → ask | cloud OCR APIs (keys, cost) |
| PDF in | unpdf (pdf.js) | text + coordinates; already a dependency | pdf-parse (no coordinates) |
| Excel | exceljs | merges, multiple sheets, writes XLSX too | SheetJS npm build (stale on npm) |
| Email | imapflow, mailparser, nodemailer | standard, maintained | Gmail API (OAuth setup) |
| PDF out | @react-pdf/renderer | templates as React, server-side | Puppeteer (heavy on Vercel) |
| Rules | json-logic (round-1 engine) + TS cross-doc rules | rules as data, testable | LLM judging |
| Voice | Twilio Programmable Voice, `<Gather input="dtmf speech" language="hi-IN">`, Polly neural voice | existing account, Hindi speech | WhatsApp-only approval |
| ML | sentence-transformers + scikit-learn, FastAPI sidecar | fits 8 GB GPU; honest baselines | fine-tuning a big LLM |
| Tests | Vitest (unit, PGlite), Playwright + axe (e2e, a11y) | already in the repo | – |

### 7.2 Versions
Pinned from the round-1 lockfile [OBSERVED]: `next 16.4.6`, `react 19.3.0`, `tailwindcss 4.3.3`, `motion ^14.14`, `zod ^4.6.7`, `@base-ui/react ^1.9`, `unpdf ^2.2.3`, `json-logic-js ^2.0.5`, `vitest ^5.1.2`, `@playwright/test ^1.65.1`. New in P0 (latest on install day, then pinned in the lockfile): `drizzle-orm`, `drizzle-kit`, `@neondatabase/serverless`, `@electric-sql/pglite`, `groq-sdk`, `twilio`, `imapflow`, `mailparser`, `nodemailer`, `exceljs`, `@react-pdf/renderer`, `tesseract.js`, `sharp`, `@napi-rs/canvas`, `ulid`, `jszip`, `esbuild` (panel build), `gsap` (one landing section). Python: see ML-PIPELINE §7. Before using any of them: Context7 ID from `.claude/rules/context7.md`.

### 7.3 Front end and back end at a glance
Front end: `(site)` landing / proof / trust / docs; `(app)/app` host shell; `embed` page; `src/panel` web component. Back end: route handlers under `src/app/api/**`, all logic in `src/lib/**` (pure modules + db repositories), job runner, channel webhooks, sidecar client.

## 8. Repository layout (target; P0 creates the folders)
```
src/
  app/
    (site)/page.tsx  proof/  trust/  docs/[[...slug]]/          landing family (LANDING-SPEC)
    (app)/app/layout.tsx page.tsx inbox/ s/[ref]/ s/[ref]/pack/ ask/ radar/ masters/   host shell (API-only)
    embed/page.tsx                                              foreign-host demo for <niryatiq-panel>
    api/v1/**            public REST (API.md §2)
    api/internal/jobs/run/route.ts  api/internal/mailroom/poll/route.ts
    api/voice/{twiml,gather}/[actionId]/route.ts  api/voice/status/route.ts  api/whatsapp/inbound/route.ts
    api/mcp/route.ts   openapi.json/route.ts   llms.txt/route.ts
  lib/
    core/        ids.ts types.ts errors.ts events.ts(audit) jobs.ts(queue+runner) clock.ts money.ts approvals.ts
    canon/       fields.ts doctypes.ts normalise/{number,date,unit,currency,port,hs,party,ref,incoterm}.ts
    db/          schema.ts client.ts repo/{shipments,documents,observations,facts,findings,actions,messages,chunks}.ts
    agents/      mailroom/ reader/ examiner/ customs/ clerk/ archivist/ dispatcher/   (SPEC §4–§10)
    pipeline/    orchestrator.ts (job kinds → handlers, SPEC §1)
    llm/         client.ts (round 1, extended) budget.ts fixtures.ts prompts/
    channels/    email-in.ts email-out.ts voice.ts voice-script.ts whatsapp.ts
    platform/    auth.ts schemas.ts openapi.ts webhooks.ts mcp.ts ratelimit.ts idempotency.ts
    sdk/         client.ts (typed fetch for the host shell and panel)
    engine/ hs/ rag/  (round 1, reused: json-logic engine, HS fallback)
  components/
    landing/ site/ ui/ (round 1) · kit/ (Bunker kit port) · app/ (workspace) · story/ (landing scenes)
  panel/         niryatiq-panel.ts (esbuild → public/panel.js)
ml/              ML-PIPELINE §7
data/            seed/ fixtures/{shipments,llm}/ golden/ rules/ rates/ hs/ ports.json costs.json esanchit.json tessdata/ comtrade/
schemas/         exchange.v1.json
evals/           run-*.ts reports/*.json
tests/           unit/** (vitest + PGlite) · e2e/** (playwright)
tools/           make-fixtures.ts demo-send.ts export-mmd.mjs shoot.mjs check-*.mjs build-panel.mjs
drizzle/         SQL migrations
archive/r1-app/  round-1 app routes moved out of the build (P0.2)
```

## 9. Modules in depth
Each: purpose · files · in → out · SPEC reference · tests.

### 9.1 Core: jobs, audit, approvals (`src/lib/core`)
Job queue and runner (SPEC §1): `enqueue(kind, payload, dedupeKey)`, `runOnce(budgetMs = 25_000)` claims with `SKIP LOCKED`, dispatches to `pipeline/orchestrator.ts`, records `audit_events` (`job.started/finished/failed`). `events.ts` appends audit rows and fans out webhook deliveries. `approvals.ts` is the only writer of `approvals` and the only path that flips `actions.status`. Tests: `core/jobs.test.ts` (concurrency: two runners never take one job), `core/audit.test.ts` (append-only trigger), `core/approvals.test.ts` (single use, expiry).

### 9.2 Canon (`src/lib/canon`)
Fact registry, doc types, normalisers (SPEC §3). Pure, no I/O, table-driven tests. Port table `data/ports.json` (UN/LOCODE + aliases: "Tuticorin", "V.O. Chidambaranar", "VOC Port" → `INTUT`; "Nhava Sheva", "JNPT" → `INNSA`; "Felixstowe" → `GBFXT`…).

### 9.3 Mailroom (`agents/mailroom`, `channels/email-in.ts`, `channels/whatsapp.ts`)
In: IMAP messages, uploads, WhatsApp media, API emails. Out: `documents` (+ blobs), `messages`, classification, filing. SPEC §4.1, §4.3, §9.4, §9.7. Tests: `mailroom/email.test.ts` (fixture `.eml` with 3 attachments → 4 documents), `mailroom/classify.test.ts`, `mailroom/file.test.ts`.

### 9.4 Reader (`agents/reader`)
`parse(document) → DocText` per format; `extract(docText, docType) → Observation[]` = deterministic extractors → LLM (fixture-aware) → grounding → normalisation → confidence. SPEC §5. Tests per format + `ground.test.ts` + `injection.test.ts` + `entities.test.ts` (8 groups present on hero CI).

### 9.5 Examiner (`agents/examiner`)
`check(shipmentId)`: align lines → verdicts → rules → findings (upsert by `dedupe_key`, auto-resolve those no longer firing) → suggestions → readiness. Dependency index for partial re-checks. SPEC §6. Tests: `align`, `cop`, `rules` (one case per rule id), `resolver` (arithmetic self-consistency, transposition, partial shipment), `impact`, `cha`.

### 9.6 Customs desk (`agents/customs`)
HS client with timeout + fallback; schemes from `data/rates/rates.json`; declarations; e-Sanchit suggestions; estimate. SPEC §7. Tests: `customs/hs.test.ts` (sidecar mocked with recorded responses; fallback path), `schemes.test.ts` (ch. 61 → RoSCTL; 8471 → RoDTEP + DBK; 31 Dec rule).

### 9.7 Clerk (`agents/clerk`)
`gate` → `generate` (react-pdf templates + exceljs) → store as `documents(channel='generated')` + `generated_documents` → `exchange` (jszip, manifest, SHA-256, schema validation). SPEC §8. Tests: `gate.test.ts`, `pack.test.ts` (render + re-extract = facts), `exchange.test.ts` (schema + hashes).

### 9.8 Dispatcher (`agents/dispatcher`, `channels/{email-out,voice,voice-script}.ts`)
Deadlines, ladder, actions, executors, voice call, email out. SPEC §9. Tests: `deadlines.test.ts`, `ladder.test.ts` (fake clock: in_app → email at +2 min → voice at +4 min; presence stops it), `voice.test.ts` (TwiML snapshot, signature, intents), `email-out.test.ts` (allow-list).

### 9.9 Archivist (`agents/archivist`)
Index on every read/check; hybrid search; Ask; history pre-fill; anomaly. SPEC §10. Tests: `search.test.ts` (PGlite FTS), `ask.test.ts` (fixture LLM → AskQuery → SQL equals hand SQL), `history.test.ts`.

### 9.10 Platform (`lib/platform`, `app/api/v1`, `panel/`, `api/mcp`)
Auth principals, scopes, CORS for publishable keys, idempotency, rate limiting, OpenAPI generation, webhooks, MCP tools, panel build. API.md. Tests: `platform/auth.test.ts`, `openapi.test.ts` (validates), `webhooks.test.ts` (signature), `panel.spec.ts` (e2e on `/embed`).

### 9.11 Host shell (`app/(app)/app`, `components/app`)
Register, inbox, workspace (desk, matrix, findings + resolver, evidence drawer, readiness, phone mirror, timeline), pack + handoff, ask, radar, masters. Data via `lib/sdk` + polling hook `useLive(url, 1500)`. DESIGN-SYSTEM §7 page specs. Boundary rule enforced by `pnpm check:boundaries`.

### 9.12 Landing, proof, docs (`app/(site)`, `components/{landing,story,site,kit}`)
LANDING-SPEC. `/proof` reads `ml/reports/*.json` and `evals/reports/*.json` at build time; `/docs` renders markdown from `content/docs/*.md` + an API reference from `/openapi.json`.

### 9.13 ML (`ml/`)
Python, outside the Next.js build. ML-PIPELINE.

## 10. Data model
Tables, columns, indexes, authorization: `DATA-MODEL.md` (ER diagram `30-er` there). Key invariants: one `facts` row per (shipment, fact key); append-only audit/approvals/fact versions; documents deduped by SHA-256; generated documents are documents too (so search and evidence work the same way).

## 11. API surface
`API.md`: REST v1 (≈ 30 endpoints), webhooks (11 events, HMAC), panel, MCP (4 read-only tools), Exchange package, internal and channel routes.

## 12. Key flows

### 12.1 Buyer PO email → findings on screen (R4, E1.4, E2, E3, E4)
<!-- mmd:10-email-to-findings -->
```mermaid
sequenceDiagram
  autonumber
  participant G as Gmail (+niryatiq)
  participant UI as Workspace (polling)
  participant API as /api
  participant Q as jobs
  participant M as Mailroom
  participant R as Reader
  participant L as Groq
  participant E as Examiner
  UI->>API: POST /internal/mailroom/poll (every 20 s while open)
  API->>Q: enqueue mailroom.poll
  Q->>M: poll → new message (Message-ID unseen)
  M->>M: store .eml, split body + 3 attachments, classify (signals)
  M->>Q: reader.parse × 4 (filed to SHP-118 by PO no.)
  Q->>R: parse (pdf/xlsx/email) → DocText tokens
  R->>L: extract (fixture or live), token ids cited
  L-->>R: JSON fields
  R->>R: ground · normalise · confidence → observations
  R->>Q: examiner.check (debounced 3 s)
  Q->>E: align · verdicts · rules · suggestions
  E-->>API: audit events (finding.created ×5, shipment.no_go)
  UI->>API: GET /shipments/SHP-118/events?after=n
  API-->>UI: new events → desk, matrix, readiness update
```

### 12.2 Scan with two readers (E1.3, FR-08)
<!-- mmd:11-scan-dual-read -->
```mermaid
sequenceDiagram
  autonumber
  participant R as Reader
  participant T as tesseract.js
  participant V as Groq vision
  R->>R: sharp: orient, deskew, grayscale, ≤2000 px
  R->>T: words + boxes + conf
  R->>V: page image + field schema
  V-->>R: values (no coordinates trusted)
  R->>R: ground vision values on OCR tokens
  alt agree
    R->>R: confidence ↑ (readers: ocr+vision)
  else disagree (e.g. 1,610 vs 1,810)
    R->>R: keep higher-confidence value, store alt, verdict close → "Which is right?" chip
  end
```

### 12.3 Resolve a finding (E5, FR-18)
<!-- mmd:12-resolve -->
```mermaid
sequenceDiagram
  autonumber
  participant U as Priya
  participant API as POST /findings/{id}/decision
  participant X as Examiner
  participant DB as facts / approvals / audit
  U->>API: accept (WGT-002 → 1,840 kg, PL is weighed)
  API->>DB: approval row (channel app) · fact verified v+1 · fact_versions
  API->>X: re-check rules touching totals.gross_kg
  X->>DB: finding resolved · verdicts updated · CI marked needs_regen
  API-->>U: changed facts + verdicts (< 2 s)
```

### 12.4 Generate and hand off (E6, R19, FR-24–27)
<!-- mmd:13-pack-handoff -->
```mermaid
sequenceDiagram
  autonumber
  participant U as Ramesh
  participant C as Clerk
  participant D as Dispatcher
  participant S as SMTP
  U->>C: Generate pack
  C->>C: gate: blockers? (409 + list if any)
  C->>C: render 8 docs from facts · check:pack · store
  C->>C: Exchange zip: manifest + SB JSON + codes + evidence + PDFs
  C->>D: action handoff_exchange (summary for the handoff sheet)
  U->>D: Approve on the handoff sheet
  D->>S: email Kumar Clearing (+cha) with the package link
  D-->>U: timeline "Handed off · facts locked · v1"
```

### 12.5 CHA checklist back → phone approval (R8, R2, FR-29–31)
<!-- mmd:14-cha-call -->
```mermaid
sequenceDiagram
  autonumber
  participant CHA as CHA email
  participant E as Examiner
  participant D as Dispatcher
  participant T as Twilio
  participant P as Ramesh's phone
  participant UI as Workspace
  CHA->>E: CHK read → CHA-001 (UQC KGS≠PCS) + SCH-001 (RoSCTL line missing)
  E->>D: action send_cha_corrections + ladder start
  D->>UI: in-app nudge (t0)
  D->>D: +2 min no presence → email to owner
  D->>T: +4 min → calls.create(to=CALL_TO, url=twiml/{action}?t=token)
  T->>P: "Namaste Ramesh ji… haan bolein ya 1 dabayein"
  P-->>T: "haan, bhej do"
  T->>D: POST gather (signature + token verified)
  D->>D: intent=approve (keywords) · atomic approve · execute
  D->>CHA: correction email (allow-listed)
  D-->>UI: finding resolved · "Approved by phone 14:32 · 'haan, bhej do'"
```

### 12.6 Ask history (E7.2, FR-35)
<!-- mmd:15-ask -->
```mermaid
sequenceDiagram
  autonumber
  participant U as User
  participant A as Archivist
  participant L as Groq
  participant DB as Postgres
  U->>A: "What did we ship to Japan last year?"
  A->>L: map to AskQuery (strict schema)
  L-->>A: {metric:list, filters:{country:JP, relative:last_year}}
  A->>A: code resolves dates (2025-01-01..2025-12-31), zod validate
  A->>DB: whitelisted drizzle query (read-only)
  DB-->>A: rows
  A-->>U: table + "6 shipments to Japan in 2025, 7,200 kg, $48,300" + SQL shown
```

### 12.7 HS suggestion (FR-20, HSC-003)
<!-- mmd:16-hs -->
```mermaid
sequenceDiagram
  autonumber
  participant C as Customs desk
  participant S as Sidecar (tunnel)
  participant F as Fallback (round-1 rules + LLM)
  C->>S: POST /v1/classify (2.5 s timeout)
  alt sidecar up
    S-->>C: hs6 top-3, hs4, abstain, neighbours, india8
  else down / off
    C->>F: classify
    F-->>C: suggestion labelled "fallback"
  end
  C->>C: compare with printed HS → HSC-003 if not in top-3
```

### 12.8 Panel on a foreign host page (R19, FR-39)
<!-- mmd:17-panel -->
```mermaid
sequenceDiagram
  autonumber
  participant H as Host page (/embed or XportPRO)
  participant P as panel.js
  participant API as /api/v1 (CORS, pk_ key)
  H->>P: <niryatiq-panel shipment key api>
  P->>API: GET /shipments/SHP-118 · /findings
  API-->>P: readiness + findings
  P->>API: POST /findings/{id}/decision (accept)
  API-->>P: new verdicts
  P-->>H: CustomEvent niryatiq:verdict
```

## 13. State machines

### 13.1 Document
<!-- mmd:20-document-state -->
```mermaid
stateDiagram-v2
  [*] --> received
  received --> classified: classify (≥0.70 or user confirmed)
  received --> received: low confidence → waits in inbox
  classified --> read: parse + extract
  read --> checked: examiner.check
  received --> failed: E_UNSUPPORTED_TYPE / E_FILE_TOO_LARGE
  classified --> failed: E_OCR_FAILED / E_LLM_SCHEMA (after retries)
  failed --> classified: user retries / re-types
```

### 13.2 Shipment (computed)
<!-- mmd:21-shipment-state -->
```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> intake: first document
  intake --> checking: jobs pending
  checking --> no_go: open blocker
  checking --> go: no blocker
  no_go --> checking: decision / new document
  go --> pack_ready: pack generated
  pack_ready --> handed_off: handoff approved
  handed_off --> cha_back: CHK read
  cha_back --> no_go: CHA-001 / SCH-001
  cha_back --> cleared: checklist matches
  cleared --> shipped --> realising --> closed
```

### 13.3 Action and escalation ladder
<!-- mmd:22-action-state -->
```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> approved: app / email link / voice / api
  pending --> rejected
  pending --> expired: expires_at passed
  approved --> executed
  approved --> failed: executor error (retry from screen)
  state pending {
    [*] --> in_app
    in_app --> email: +2 min (demo) no presence
    email --> voice: +2 min, calls enabled, caps ok
    voice --> stopped: answered / no answer
    in_app --> stopped: owner active
  }
```

### 13.4 Call
<!-- mmd:23-call-state -->
```mermaid
stateDiagram-v2
  [*] --> dry_run: CALL_DRY_RUN=1
  [*] --> queued: live
  queued --> ringing --> in_progress
  in_progress --> completed: approve / reject / review
  in_progress --> in_progress: unclear → re-prompt once
  ringing --> no_answer
  queued --> failed
  dry_run --> completed: "Simulate answer"
```

## 14. Security
Full table: `THREAT-MODEL.md` (TH-01…TH-15). Highlights: documents are untrusted input (schema + grounding beat prompt injection); Twilio signature + single-use expiring action tokens; calls dial only `CALL_TO`; email only to the allow-list; secrets only in env; append-only audit; publishable keys cannot approve actions; passcode for anything that spends money on the public deploy.

## 15. Reliability and failure modes
| Failure | Detection | Behaviour |
|---|---|---|
| Groq 429 / budget exhausted | budgeter, response headers | job waits for the window; UI shows "queued (reading other files)"; no 429 loop |
| Groq down / venue offline | timeouts | fixture answers for fixture documents; deterministic extractors for others; "Needs a look" chips |
| LLM returns bad JSON | zod | one repair call → `E_LLM_SCHEMA`, partial observations kept |
| Scan unreadable | OCR mean conf < 40 | `E_OCR_FAILED`, ask for a clearer photo (WhatsApp reply / inbox chip) |
| Sidecar unreachable | 2.5 s timeout, `/health` | fallback HS, labelled; /proof still shows the measured report |
| Neon cold start | first query > 1 s | single retry; skeletons in UI |
| Job crashes mid-way | `locked_at` older than 60 s | reclaimed; idempotent handlers (dedupe keys, upserts) |
| Duplicate email / upload | Message-ID / SHA-256 unique | linked, not re-read (`E_DUPLICATE`) |
| Twilio call not answered | status callback `no-answer` | ladder stops, reminder stays in app, nothing executed |
| Voice webhook unreachable (no public URL) | call fails to fetch TwiML | dry-run + "Simulate answer"; venue fallback via cloudflared |
| Vercel function limit hit | 504 / logs | jobs are < 25 s by design; heavy pages split per page |
| Wrong value accepted by a human | audit + fact versions | "Undo" creates a new version and re-checks |

## 16. Performance budgets
| Path | Budget | Basis |
|---|---|---|
| Landing LCP (4G, mid phone) | ≤ 2.0 s | Bunker budget; Lighthouse in P12 |
| JS per route (gzip) | ≤ 180 KB landing, ≤ 250 KB workspace | Bunker budget; `tools/size-check.mjs` |
| UI feedback for any click | ≤ 400 ms (optimistic) | Doherty threshold |
| Decision → new verdicts | ≤ 2 s p95 | FR-18 |
| Email received → findings (hero, live) | ≤ 60 s p50 | Groq TPM math: ~14k tokens over 2 keys (16k TPM) |
| Same with fixtures | ≤ 5 s | demo fallback |
| Examiner re-check (hero) | ≤ 500 ms p95 | no LLM in Examiner |
| HS sidecar | ≤ 150 ms p50 per text (CPU) | ML-PIPELINE §6 [estimate] |
| Panel script | ≤ 30 KB gzip | API §4 |

## 17. Cost model
| Item | Unit cost | Demo use | Total |
|---|---|---|---|
| Groq | free tier | ~50 documents recorded + live runs | $0 |
| Twilio voice | ≈ $0.09 / call | ≤ 15 live calls (cap) | ≤ $1.35 |
| Twilio WhatsApp sandbox | free | few messages | $0 |
| Gmail | free | – | $0 |
| Neon | free plan | 1 project, 3 branches | $0 |
| Vercel | current plan | 1 project | $0 extra |
| GPU training | own laptop | ~1 h | electricity |
Production note (pitch): per shipment ≈ 6–12 documents ≈ 15–25k LLM tokens; at Groq paid rates this is cents per shipment [ASSUMED, quote only with a source at pitch time].

## 18. Configuration and secrets
All names in CANON §9; `.env.example` lists them with comments. Org-level runtime settings (no redeploy): `orgs.settings.{escalationProfile, callLanguage, hsModelUrl}`. Feature flags via env: `CALLS_ENABLED`, `CALL_DRY_RUN`, `HS_MODEL_MODE`, `LLM_MODE`.

## 19. Observability
`audit_events` = the product timeline and the debug log; `llm_calls` = token/latency per call (shown on an owner-only `/app/masters?tab=system`); `jobs` with errors; Vercel logs for crashes; `evals/reports/*` for quality. Every job logs `{jobId, kind, shipment, ms, outcome}` as one JSON line.

## 20. Proof pipeline and judging
`pnpm eval:extract`, `eval:findings`, `eval:latency`, `uv run ml/scripts/05_eval.py` write JSON reports → `/proof` renders them at build → `pnpm check:proof` fails if a page number differs from its report. Demo evidence list EV-01…EV-08 in PRD §9. "Nothing is marked done without a proof that opens."

## 21. Demo plan
4:30 script with beats, stage and PS clause per beat: `07-FINALE/12-ROUND-2-DECISIONS.md §8`; fixture design (documents, planted errors, history): `04-DELIVERY/SCENARIOS.md`; judge Q&A: `04-DELIVERY/JUDGE-QA.md`. Demo controls (owner panel in `/app/masters?tab=demo`): send step emails, reset demo, toggle dry-run, set the sidecar URL.

## 22. New vs reused, and AI use
Reused from round 1 [OBSERVED]: json-logic engine, HS fallback classifier, rates data (still `verified:false`), LLM client + rate limiter, landing components (pipeline-hero, Frame, Diagram, HowItWorks, Faq, FinalCta, halftone footer, Magic UI pieces), fonts and tokens. Ported from Bunker: Reveal, StoryPanel, Scenes, kit primitives (DataTag, ProofChip, Stat, PageHeader, Section), CornerFrame, DotGrid, header dropdowns. New for the finale: everything in §9.1–9.11 and the ML pipeline. AI use in building: Claude Code (Opus plans and reviews, Sonnet builds); no AI attribution in the app UI or README credits (AGENTS Never).

## 23. Current vs intended (arch-keeper keeps this table true)
| Area | Intended (this doc) | Current [OBSERVED 12 Dec] | Gap closes in |
|---|---|---|---|
| Storage | Neon + Drizzle | JSON files + localStorage (round 1) | P1 |
| Extraction | 4 formats, grounding, normalisers | 2-document invoice/PL cross-check (`src/lib/docs`) | P3 |
| Checks | full catalogue + resolver | 1 cross-check | P4 |
| HS | own model + fallback | round-1 keyword + LLM classifier | P5 |
| Generation | 8 documents + Exchange zip | readiness pack summary | P6 |
| Channels | IMAP, SMTP, Twilio voice, WhatsApp | none | P3, P8 |
| Platform | API v1, webhooks, panel, MCP | 5 internal routes | P10 |
| UI | host shell + Bunker-level landing | round-1 app + landing | P7, P11 |

## 24. Open questions and VERIFY list
Owner questions: `04-DELIVERY/OPEN-QUESTIONS.md` (Q-F01…). Platform facts to check with Context7 before coding (each becomes `[OBSERVED]` or a DECISIONS row): Vercel function max duration on the linked plan · `after()` behaviour on Vercel · Groq strict JSON schema per model · unpdf `renderPageAsImage` + `@napi-rs/canvas` on Vercel · tesseract.js language data loading on Vercel · PGlite vector + pg_trgm extensions · zod 4 `toJSONSchema` for OpenAPI · MCP adapter for Next 16 · Polly Kajal neural voice name and `hi-IN` support in TwiML · PyTorch wheel for RTX 5050.

## 25. References
`07-FINALE/08-SOURCES.md` (domain sources), `07-FINALE/12` (round-2 decisions), `07-FINALE/13` (build inputs: models, call script, email, Neon), Bunker architecture (`~/bunker/docs/02-architecture/SYSTEM-ARCHITECTURE.md`) for structure, Anthropic "Effective harnesses for long-running agents" (features.json pattern), UCP 600 (ICC), CBIC / DGFT circulars as listed in 08.
