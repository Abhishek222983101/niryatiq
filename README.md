<div align="center">

<img src="docs/assets/finale/banner.png" alt="NiryatIQ: export papers fanning into one verified record. No-Go with 5 blockers, Go with 10 documents and 0 differences, the owner says haan on the call" width="100%">

<br>

**Exporters retype the same numbers into a dozen papers for every shipment, and one slip costs a bank refusal, a stuck GST refund or a lost incentive.**
**NiryatIQ reads every export paper, checks it against one verified record, writes the documents and hands them to the customs agent, inside XportPRO.**

<br>

![tests](https://img.shields.io/badge/tests-1%2C151%20of%201%2C155%20passing-b7791f?style=flat-square)
![planted](https://img.shields.io/badge/planted%20mistakes-7%20of%207%20caught%2C%200%20false%20alarms-0f7b4b?style=flat-square)
![rules](https://img.shields.io/badge/rules-22%2C%20each%20cited-1d3cff?style=flat-square)
![hs](https://img.shields.io/badge/HS%20model-38.4%25%20top--1%20%C2%B7%2058.2%25%20top--3-1d3cff?style=flat-square)
![next](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![postgres](https://img.shields.io/badge/Neon-Postgres-1d3cff?style=flat-square)
![vercel](https://img.shields.io/badge/Vercel-live-000000?style=flat-square&logo=vercel&logoColor=white)

<br>

[**▶ Live site**](https://niryatiqai.vercel.app) &nbsp;·&nbsp;
[**🖥 Live desk (SHP-118)**](https://niryatiqai.vercel.app/app/s/SHP-118) &nbsp;·&nbsp;
[**🎬 Watch the demo (6:35)**](https://abhishek222983101.github.io/niryatiq/) &nbsp;·&nbsp;
[**📊 Deck**](https://github.com/Abhishek222983101/niryatiq/releases/download/finale-2026-12-13/NiryatIQ-LogiTHON-Finale.pptx) &nbsp;·&nbsp;
[**🧾 Proof**](https://niryatiqai.vercel.app/proof) &nbsp;·&nbsp;
[**⚖️ Schemes and the law**](https://niryatiqai.vercel.app/proof#schemes) &nbsp;·&nbsp;
[**🔌 XportPRO guide**](https://niryatiqai.vercel.app/docs/xportpro) &nbsp;·&nbsp;
[**📦 All downloads**](https://github.com/Abhishek222983101/niryatiq/releases/tag/finale-2026-12-13)

<br>

<a href="https://abhishek222983101.github.io/niryatiq/"><img src="docs/assets/finale/video-poster-play.jpg" alt="Watch the finale demo video (6 min 35 s): opens the player with chapters" width="86%"></a>

<sub><b><a href="https://abhishek222983101.github.io/niryatiq/">▶ Watch the full demo with chapters and 1x-3x speed</a></b> (6 min 35 s, plays in the browser)</sub>

<br><br>

<img src="docs/assets/finale/tour.gif" alt="The whole product at 3x speed: papers in, No-Go with five blockers, fixes accepted, ten documents, hand-off, the CHA checklist back-check and the phone approval" width="86%">

<sub>The same demo at 3x speed, as a silent loop.</sub>

</div>

---

## Contents

[In 30 seconds](#in-30-seconds) · [Problem statement](#the-problem-statement) · [See it](#see-it) · [How it works](#how-it-works) · [Architecture](#architecture) · [Schemes and the law](#schemes-and-the-law) · [Inside XportPRO](#inside-xportpro) · [Proof](#proof-measured-not-claimed) · [Verify it yourself](#verify-it-yourself-in-60-seconds) · [Video, deck and downloads](#video-deck-and-downloads) · [Repo map](#repo-map) · [Run it locally](#run-it-locally) · [Deploy](#deploy) · [Working on this repo](#working-on-this-repo-people-and-agents) · [Honest limits](#honest-limits) · [History](#history) · [Team](#team)

## In 30 seconds

| | |
|---|---|
| **Event** | LogiTHON 3.0 (Softlink Global), grand finale 12-13 Dec 2026, **Problem Statement 2** |
| **Team** | Team Paradigm |
| **What it is** | Document understanding for exporters, built as a service that plugs into XportPRO through an API |
| **Live** | https://niryatiqai.vercel.app (Vercel project `niryatiq`, Neon Postgres) |
| **The idea** | One verified record per shipment. Every paper is checked against it, every document is written from it |
| **The rule we built on** | **The AI reads. Fixed rules decide. A person approves.** |
| **Demo shipment** | SHP-118: Ramesh Exports, Tiruppur → Thames Street Apparel, London. 5,000 cotton T-shirts, HS 6109.10.00 |

## The problem statement

LogiTHON 3.0 finale, PS 2 (verbatim, from the organisers' document):

> **How might we** develop an AI-powered export documentation assistant that understands buyer orders, invoices, packing lists, supplier documents and other trade documents, extracts relevant information, identifies discrepancies and intelligently assists exporters in preparing accurate export documentation including schemes. Incentives.
>
> **Problem:** MSME exporters deal with multiple documents containing repetitive information. The same shipment information is entered across different documents, increasing the possibility of human errors, inconsistencies, delays and compliance issues. The challenge is to create an intelligent assistant **within XportPRO** that can **understand documents rather than simply store or generate them**.
>
> **Expected:** AI-based extraction from PDF, Excel, scanned documents and emails · automatic identification of buyer, seller, product, HS code, quantity, price, currency and shipment details · intelligent comparison of purchase orders, commercial invoices, packing lists and shipping instructions · identification of missing information and inconsistent quantities, weights, prices · AI-powered correction suggestions · automatic generation of export documents from verified shipment information · intelligent document repository with search and historical reference.

Every line of the PS is mapped to what we built, where to see it, and the tests that prove it: [/proof#coverage](https://niryatiqai.vercel.app/proof#coverage) and [docs/07-FINALE/09-PS-LINE-BY-LINE.md](docs/07-FINALE/09-PS-LINE-BY-LINE.md).

**Why it hurts** (sources in [docs/07-FINALE/07-METRICS.md](docs/07-FINALE/07-METRICS.md)):

| Fact | Number | Source |
|---|---|---|
| LC document sets refused on first presentation | 65-80% | ICC Banking Commission, TA Briefing No. 3 (2022) |
| Most common IGST refund error | SB005, invoice number mismatch | CBIC / JNCH IGST refund guide |
| Cost to fix SB005 | ₹1,000 per shipping bill, plus delay | Customs Public Notice 10/2021 (Bangalore Air) |
| Incentive missing from the shipping bill | Lost: no change after the EGM | Bangalore Customs Public Notice 01/2021 |

## See it

| Read: every value with its source | Check: No-Go, five blockers |
|---|---|
| <img src="docs/assets/finale/source.gif" alt="Click a value and the original paper opens at the exact box"> | <img src="docs/assets/finale/nogo.gif" alt="The verdict turns No-Go with five blockers and the money at risk"> |
| **Compare: every paper side by side** | **Fix: accept each suggestion, re-check, Go** |
| <img src="docs/assets/finale/matrix.gif" alt="The comparison table with only the differences shown"> | <img src="docs/assets/finale/accept.gif" alt="Accepting the five fixes turns the verdict to Go"> |
| **Write: ten documents from one record** | **Back-check: the CHA's checklist comes back** |
| <img src="docs/assets/finale/pack.gif" alt="Ten documents generated and read back with zero differences"> | <img src="docs/assets/finale/cha.gif" alt="The customs agent's checklist is checked: KGS instead of pieces, RoSCTL line missing"> |
| **Approve: a phone call in Hinglish** | **Inside XportPRO: the embedded panel** |
| <img src="docs/assets/finale/call.gif" alt="The owner is called, says haan, and the corrections go to the CHA"> | <img src="docs/assets/finale/embed.gif" alt="The NiryatIQ panel inside an XportPRO-style order screen"> |

**Pages on the live site**

| Page | What it shows |
|---|---|
| [`/`](https://niryatiqai.vercel.app) | Landing: the problem, how it works, the judge path |
| [`/app`](https://niryatiqai.vercel.app/app) · [`/app/s/SHP-118`](https://niryatiqai.vercel.app/app/s/SHP-118) | The host shell (an XportPRO-style screen that uses only our public API) and the live desk for the demo shipment |
| [`/proof`](https://niryatiqai.vercel.app/proof) | PS coverage, measured results, schemes and the law, how we measured |
| [`/proof/model-card`](https://niryatiqai.vercel.app/proof/model-card) | The HS model: data, licences, test method, baselines, limits |
| [`/architecture`](https://niryatiqai.vercel.app/architecture) | The system running live: each module lights up when its job runs |
| [`/docs`](https://niryatiqai.vercel.app/docs) · [`/docs/xportpro`](https://niryatiqai.vercel.app/docs/xportpro) | API docs and the XportPRO integration guide (10 copy-paste commands) |
| [`/trust`](https://niryatiqai.vercel.app/trust) | Every source we cite, security and data handling |
| [`/embed`](https://niryatiqai.vercel.app/embed) | The one-tag panel inside a stand-in ERP screen |
| [`/openapi.json`](https://niryatiqai.vercel.app/openapi.json) | OpenAPI 3.1 spec of the public API |

## How it works

One shipment goes through seven steps. Each step is a job on a Postgres queue and a line in an append-only audit trail. Nothing leaves the system without a person's approval.

```mermaid
flowchart LR
  A["Papers arrive<br/>email · WhatsApp · upload"] --> B["READ<br/>every value + the box it came from"]
  B --> C["CHECK<br/>22 rules → No-Go, 5 blockers, ₹ at risk"]
  C --> D["FIX<br/>a person accepts each suggestion → re-check → Go"]
  D --> E["WRITE<br/>10 documents, read back: 0 differences"]
  E --> F["HAND OFF<br/>one locked package to the CHA"]
  F --> G["BACK-CHECK<br/>the CHA's checklist: KGS ≠ PCS, RoSCTL missing"]
  G --> H["APPROVE<br/>app → email → phone call; owner says 'haan'"]
  H --> I["Corrections sent to the CHA"]
```

**Seven agents, like a small export office.** They are TypeScript modules with zod contracts, chained by the job queue, not autonomous loops.

| Agent | Job | AI or code |
|---|---|---|
| **Mailroom** | Takes papers in from email (IMAP), WhatsApp and upload; splits, classifies and files each to its shipment | Keyword signals; a language model only below 0.70 confidence |
| **Reader** | Pulls every value from PDF (text layer), Excel (cells), email body and phone photos (OCR), keeping the page and box | Groq `gpt-oss-120b` (text) and `qwen3.8-27b` (images), strict JSON schema; every value must be found on the page |
| **Examiner** | Lines up the papers, gives each cell a verdict, runs 22 rules, decides which paper governs, prices each problem in ₹ | Plain code |
| **Customs desk** | Suggests the HS code, picks the scheme (RoSCTL / RoDTEP / Drawback), lists shipping-bill declarations, sanity-checks prices | Our model `niryat-hs-v1` + plain-code rules |
| **Clerk** | Blocks generation while blockers are open; writes 10 documents from the record; builds the Exchange package for the CHA | Templates, no AI |
| **Dispatcher** | Deadlines and radar; the alert ladder app → email → phone call; hands off to the CHA; back-checks the CHA's checklist | Plain code; "haan" or press 1 becomes one single-use approval |
| **Archivist** | Indexes every paper and shipment; search (keyword + filters + semantic); plain-English Ask with the query shown | A model maps the question to a checked filter; SQL answers |

Principles (each one shows up in code; full list in [SYSTEM-ARCHITECTURE §3.2](docs/03-SYSTEM/SYSTEM-ARCHITECTURE.md)):
1. **One truth per shipment.** Documents are views of the verified record, never copies of each other.
2. **AI reads, code decides, you approve.** Models only turn pixels and prose into observations.
3. **Every value has evidence.** A value that can't be pointed at on its page is flagged and never auto-verified.
4. **Bounded authority.** One approval allows one action, once; it expires and is logged with its channel.
5. **Honest numbers.** Unverified rates show `verified:false` on screen; /proof reads only from report files.
6. **Integration is a contract.** Our own host shell uses only the public API, which proves XportPRO can too.

## Architecture

```mermaid
flowchart LR
  subgraph IN["Papers in"]
    EM["Email inbox (IMAP)"]
    WA["WhatsApp (Twilio)"]
    UP["Upload / XportPRO via API"]
  end
  subgraph NQ["NiryatIQ service · Next.js 16 on Vercel"]
    MR["Mailroom"] --> RD["Reader"] --> EX["Examiner<br/>22 rules"] --> CD["Customs desk<br/>HS · schemes"] --> CL["Clerk<br/>10 docs · package"]
    EX --> DP["Dispatcher<br/>deadlines · ladder · calls"]
    AR["Archivist<br/>search · Ask"]
    TR[("Verified record<br/>facts · evidence · findings<br/>approvals · audit")]
    Q[["Job queue<br/>Postgres SKIP LOCKED"]]
    API["Public surface<br/>REST v1 · OpenAPI 3.1 · webhooks<br/>&lt;niryatiq-panel&gt; · MCP"]
  end
  subgraph EXT["Services"]
    GQ["Groq LLMs"]
    HS["niryat-hs-v1"]
    TW["Twilio voice + WhatsApp"]
    SM["Gmail SMTP (allow-list)"]
    NE[("Neon Postgres<br/>pgvector · FTS")]
  end
  EM --> MR
  WA --> MR
  UP --> API --> MR
  RD -.-> GQ
  CD -.-> HS
  MR & RD & EX & CD & CL & DP & AR --- TR
  TR --- NE
  DP --> TW --> OWN["Owner (phone)"]
  CL --> SM --> CHA["Customs agent (CHA)"]
  CHA -->|checklist back| EM
  XP["XportPRO / host shell"] <-->|REST + events| API
```

| Layer | Choice | Why |
|---|---|---|
| App + API | Next.js 16 (App Router), React 19, Tailwind 4, TypeScript strict | One deployable for pages, API and the job worker routes |
| Data | Neon Postgres + Drizzle (35 tables), pgvector + full-text search; PGlite in tests | One record per shipment, append-only audit, queue with `SKIP LOCKED` |
| Reading | `unpdf` (PDF text + boxes), `exceljs`, `mailparser`, `tesseract.js` (OCR), Groq LLMs with strict schema | Structure first, model second, grounding always |
| HS model | `niryat-hs-v1`: bge-small fine-tuned on public customs rulings (Python, `ml/`) | Suggests the code with confidence; abstains when unsure |
| Channels | Twilio Voice (Hinglish call) and WhatsApp sandbox, Gmail IMAP/SMTP | Owners approve from the factory floor |
| Platform | API keys, rate limits, idempotency, signed webhooks, OpenAPI 3.1, a 3.2 KB web component, read-only MCP server | How XportPRO plugs in |
| Tests | Vitest (unit + contract), Playwright (browser), eval scripts that write `evals/reports/*.json` | Every number on /proof comes from a run |

Deep dives: [docs/03-SYSTEM/SYSTEM-ARCHITECTURE.md](docs/03-SYSTEM/SYSTEM-ARCHITECTURE.md) (plan of record), [DATA-MODEL.md](docs/03-SYSTEM/DATA-MODEL.md), [API.md](docs/03-SYSTEM/API.md), [SPEC.md](docs/03-SYSTEM/SPEC.md), [CANON.md](docs/03-SYSTEM/CANON.md) (names).

## Schemes and the law

The scheme follows the HS code and the notification. Live with every official link: [/proof#schemes](https://niryatiqai.vercel.app/proof#schemes). Source of that page: [src/content/scheme-law.ts](src/content/scheme-law.ts).

| Step | Rule | Law |
|---|---|---|
| 1. HS code first | Incentives are paid per 8-digit ITC-HS code; the code must match on every paper and exist in ITC-HS 2022 (HSC-001/002) | FTP 2023 para 4.54; DGFT ITC-HS schedule |
| 2. Chapters 61-63 → RoSCTL | Apparel and made-ups claim RoSCTL "in exclusion of RoDTEP"; wrong scheme for the chapter is a blocker (SCH-002) | MoT Notification 14/26/2016-IT (2019); PIB 14 Jul 2021; PIB 1 Feb 2024; MoT F.No. 12015/12/2026-TTP, Gazette No. 311 of 1 Oct 2026 (to 31 Dec 2026) |
| 3. Other chapters → RoDTEP | Rates in Appendix 4R, or 4RE for AA/EOU/SEZ since 11 Mar 2024 | FTP para 4.54-4.55; DGFT Notifications 70/2023 and 41/2026-27 |
| 4. Drawback on top | Duty on inputs refunded alongside either scheme | Customs Act 1962 s.75; ICEGATE advisory 30 May 2024; PIB 1 Feb 2024 |
| 5. The LEO date decides | Let Export Order date sets eligibility and rate; RoDTEP with LEO after 31 Dec 2026 warns (SCH-003) | CBIC Circular 55/2026-Customs (10 Dec 2026) |
| 6. It must be on the shipping bill | Every scheme on the record must be on the CHA's checklist; a missing claim line is a blocker (SCH-001) | Bangalore Customs PN 01/2021 and 35/2021 |

Sample shipments: SHP-118 T-shirts (ch. 61) → RoSCTL + Drawback · SHP-119 mini PCs (ch. 84) → RoDTEP + Drawback · SHP-120 screws (ch. 73) → RoDTEP + Drawback.

## Inside XportPRO

API-first, four ways in. Copy-paste guide: [/docs/xportpro](https://niryatiqai.vercel.app/docs/xportpro).

| Way | What it is |
|---|---|
| **REST API v1** | OpenAPI 3.1 at [`/openapi.json`](https://niryatiqai.vercel.app/openapi.json), API keys, idempotent uploads, typed SDK in `src/lib/sdk` |
| **Webhooks** | Signed events when a document is read, a check completes, a hand-off is sent |
| **One-tag panel** | `<niryatiq-panel>` web component (3.2 KB gzip, source in `src/panel`) shows our verdict inside XportPRO's own order screen ([/embed](https://niryatiqai.vercel.app/embed)) |
| **MCP server** | `/api/mcp`, four read-only tools, so XportPRO's AI assistant can ask "is SHP-118 blocked?" |

## Proof: measured, not claimed

Every number here is written by a command into `evals/reports/*.json` and read by [/proof](https://niryatiqai.vercel.app/proof). `pnpm check:proof` fails if the page and the reports disagree.

| What | Result | Command |
|---|---|---|
| Planted mistakes caught | **7 of 7**, 0 false alarms on 3 clean shipments | `pnpm eval:findings` |
| Re-check after a decision | p50 19 ms, **p95 24 ms** (30 runs, in-memory DB) | `pnpm eval:latency` |
| PS 2 coverage | Every PS line mapped to its screen and the tests that prove it (32 rows, all green) | `pnpm eval:coverage` |
| Unit + contract tests | **1,151 of 1,155 pass** (75 files). The 4 failures are contract bookkeeping for two endpoints added on finale day, `calls.ring` and `system.pulse`: no contract example yet, and `GET /system/pulse` is in API.md but not in the registry | `pnpm test` |
| HS model `niryat-hs-v1` | HS6 **38.4% top-1, 58.2% top-3, 65.8% top-5** on 2,534 rulings dated after the training data; baselines TF-IDF 34.4%, frozen embeddings 31.3% | `ml/` (see [MODEL-CARD](ml/reports/MODEL-CARD.md)) |
| Document generation | 10 documents, 196 values compared with the record, 0 differences | `pnpm check:pack` |

Not yet measured, said plainly: **reading accuracy on live model answers**. The extraction pipeline is proven end to end with recorded answers; the accuracy report stays `pending` until real answers are recorded.

## Verify it yourself in 60 seconds

```bash
# 1. The demo shipment through the public API
curl -s https://niryatiqai.vercel.app/api/v1/shipments/SHP-118 | jq '{ref, stage, verdict}'

# 2. The OpenAPI 3.1 spec XportPRO would integrate against
curl -s https://niryatiqai.vercel.app/openapi.json | jq '.info, (.paths | keys | length)'

# 3. An HS code suggestion (the live site uses the keyword fallback; see Honest limits)
curl -s -X POST https://niryatiqai.vercel.app/api/v1/hs/suggest \
  -H 'content-type: application/json' -d '{"description":"cotton knitted T-shirts"}' | jq

# 4. Locally: every proof number recomputed from the shipped fixtures, no network, no LLM
pnpm install && pnpm eval:findings && pnpm check:proof && pnpm test
```

## Video, deck and downloads

Large files live on the GitHub Release [**finale-2026-12-13**](https://github.com/Abhishek222983101/niryatiq/releases/tag/finale-2026-12-13), not in git.

**Watch it in the browser:** https://abhishek222983101.github.io/niryatiq/ (player with 19 chapters, 1x / 1.5x / 2x / 3x, full or 3x version). Link to a moment with `?t=<seconds>`, e.g. [the phone call](https://abhishek222983101.github.io/niryatiq/?t=225).

The watch page is served by GitHub Pages from the `gh-pages` branch (`index.html` + the two videos); `main` stays free of video files.

| File | What | Rebuild from |
|---|---|---|
| `niryatiq-finale.mp4` | Finale video, narrated, 6:35, 1080p, -14 LUFS ([watch online](https://abhishek222983101.github.io/niryatiq/)) | `media/finale-video/` + `finale-video-media.tar` |
| `niryatiq-demo-3x.mp4` | The same at 3x speed (2:12), used on the deck's last slide | `ffmpeg` from the above |
| `niryatiq-demo-screens.mp4` | Screens-only fallback (9:07) | `tools/record-finale.mjs` |
| `NiryatIQ-LogiTHON-Finale.pptx` / `.pdf` | Finale deck, 24 slides, speaker notes on every slide | `presentation/finale-deck/` + `finale-deck-assets.tar` |
| `niryat-hs-v1-model.tar.gz` | Trained HS model, processed training data, model card | `ml/` (unpack into `ml/`) |
| `finale-video-media.tar` | Recordings, narration takes, music for the finale video (`public/`, `vo/`) | unpack into `media/finale-video/` |
| `finale-deck-assets.tar` | The 22 GIF loops and stills the deck is built from | unpack into `presentation/finale-deck/` |
| `round1-video-media.tar` | Round-1 pitch video media and the full-quality render | unpack into `media/round1-video/` |

The Round-1 pitch video (compressed) stays in git at [docs/pitch/](docs/pitch/).

## Repo map

```
.
├── src/
│   ├── app/                 Next.js routes
│   │   ├── (site)/          landing, /proof, /architecture, /docs, /trust
│   │   ├── (app)/app/       host shell + live desk (public API only)
│   │   ├── api/v1/          public REST API      api/mcp  MCP server
│   │   ├── api/voice|whatsapp|internal/   Twilio webhooks, mail poll, worker ticks
│   │   └── embed/           the panel inside a stand-in ERP screen
│   ├── lib/
│   │   ├── agents/          mailroom · reader · examiner · customs · clerk · dispatcher · archivist
│   │   ├── core/ db/ canon/ job queue, audit, approvals; Drizzle schema; names
│   │   ├── channels/        email in/out, WhatsApp, voice
│   │   ├── llm/             Groq client (strict schema, budget, fixture mode)
│   │   ├── platform/ sdk/   keys, rate limit, webhooks, OpenAPI; typed SDK
│   │   └── pipeline/ hs/    pipeline wiring; HS model client + keyword fallback
│   ├── components/          site, app, landing, kit, ui
│   ├── content/             page copy and data (scheme-law.ts, sources.ts …)
│   └── panel/               <niryatiq-panel> web component
├── data/                    rules, rates (verified:false), schemes, fixtures (32 docs, 6 shipments), golden labels, seed
├── drizzle/                 SQL migrations
├── evals/                   eval runners + reports/*.json (read by /proof)
├── tests/                   unit/, contract/, e2e/ (Playwright)
├── tools/                   seed, migrate, fixtures, recorders, check-* scripts, e2e-server.sh
├── ml/                      HS model: scripts, serve/ (FastAPI sidecar), tests, reports (MODEL-CARD)
├── media/
│   ├── finale-video/        Remotion source of the finale video + voice/music/timeline tools
│   └── round1-video/        Remotion source of the Round-1 pitch video + VIDEO-PLAYBOOK.md
├── presentation/
│   └── finale-deck/         build.js (pptxgenjs) + make-assets.sh for the finale deck
├── docs/                    the project notebook (see below)
├── archive/r1-app/          Round-1 screens, kept for reference
├── .claude/                 agent setup: skills, sub-agents, hooks, rules (Context7 IDs)
├── AGENTS.md  CLAUDE.md     rules every coding agent follows here
└── vercel.json              git deploys off: production is deployed by CLI only
```

**The notebook (`docs/`)**

| Folder | What is in it |
|---|---|
| `00-START-HERE.md`, `state.json` | Status table and machine-readable state; read first |
| `01-BUSINESS/` | Round-1 pitch content, video script, deep context |
| `02-PRODUCT/` | PRD with FR rows |
| `03-SYSTEM/` | SYSTEM-ARCHITECTURE (plan of record), SPEC, DATA-MODEL, API, CANON, DESIGN-SYSTEM, INTEGRATIONS |
| `04-DELIVERY/` | BUILD-PLAN, DECISIONS (D-F01…D-F147), CURRENT-STATE (real vs fixture), OPEN-QUESTIONS, features.json |
| `05-SESSIONS/` | Session log |
| `06-HANDOFF/` | Handoff notes |
| `07-FINALE/` | PS analysis, export flow, field map, XportPRO ecosystem, glossary, metrics with sources, PS line by line, research brief and provenance |
| `diagrams/`, `screens/`, `assets/` | Mermaid sources, screenshots per phase, README media |
| `99-ARCHIVE/` | Round-1 docs |

## Run it locally

Needs Node 22+, pnpm 10, a Postgres URL (Neon or local). Tests need no database and no network.

```bash
pnpm install
cp .env.example .env          # fill values; names are documented in the file
pnpm db:migrate && pnpm db:seed
pnpm dev                       # http://localhost:3000

pnpm test                      # unit + contract (PGlite, LLM_MODE=fixture)
pnpm e2e                       # Playwright; uses tools/e2e-server.sh (port 3100, its own DB branch)
pnpm eval:findings && pnpm check:proof
```

Environment variable **names** (values only in `.env`, never committed): `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `LLM_MODE`, `GROQ_API_KEY`, `HS_MODEL_MODE`, `HS_MODEL_URL`, `HS_SIDECAR_TOKEN`, `IMAP_HOST`, `IMAP_USER`, `IMAP_APP_PASSWORD`, `IMAP_FOLDER`, `SMTP_HOST`, `SMTP_PORT`, `MAIL_ALLOWLIST`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_CALLER_ID`, `TWILIO_WHATSAPP_FROM`, `TWILIO_ALLOWED_NUMBERS`, `CALL_TO`, `CALLS_ENABLED`, `CALL_DRY_RUN`, `CALL_DAILY_CAP`, `CALL_TOTAL_CAP`, `PUBLIC_BASE_URL`, `INTERNAL_SECRET`, `WEBHOOK_SIGNING_SECRET`, `DEMO_LIVE_PASSCODE`, `NEXT_DIST_DIR`, `COMTRADE_API_KEY`, `WANDB_API_KEY`, `WANDB_PROJECT`, `AUTO_CALL_ON_CORRECTIONS`, `AUTO_CHA_REPLY`, `WHATSAPP_ALERTS`.

HS model sidecar (optional, GPU): unpack `niryat-hs-v1-model.tar.gz` into `ml/`, then `cd ml && uv sync && uv run uvicorn serve.app:app --port 8008` with `HS_SIDECAR_TOKEN` set; point `HS_MODEL_URL` at it. Without it the app uses the keyword fallback.

## Deploy

- **Where:** Vercel project `niryatiq` → https://niryatiqai.vercel.app. Database: Neon (prod shares the seeded `dev` branch; e2e uses its own branch).
- **How:** from the repo root, `npx vercel deploy --prod --yes`. `.vercelignore` keeps `ml/` (except `ml/reports`) out of the upload.
- **Git pushes do not deploy.** The Vercel project is linked to this repo, so `vercel.json` sets `"git": {"deploymentEnabled": false}`. Pushing to `main` changes nothing live. Remove that line only if you want every push to `main` to go to production.
- **Env:** set the names above in Vercel (Production). Calls stay dry-run unless `CALLS_ENABLED=1` and `CALL_DRY_RUN=0`.
- **After a deploy:** `curl` `/`, `/app`, `/proof`, `/api/v1/shipments/SHP-118` for 200, then open the Proof menu.

## Working on this repo (people and agents)

**Committed:** source (`src/`, `tools/`, `scripts/`, `evals/`, `tests/`), data the app needs (`data/`, `drizzle/`, `schemas/`), the notebook (`docs/`), ML code and reports (`ml/` without data/artifacts), media and deck **sources** (`media/*/src|tools`, `presentation/finale-deck/*.js|*.sh`), README media (`docs/assets/finale/`, each under 7 MB).

**Never committed** (all in `.gitignore`): `.env*` except `.env.example`, `node_modules/`, `.next*/`, `ml/.venv`, `ml/data/raw|processed`, `ml/artifacts`, `ml/wandb`, `media/*/node_modules|public|vo|out`, `presentation/*/assets|qa|*.pptx`, `test-results/`, `graft/`, third-party documents (`docs/07-FINALE/source/`).

**Big files** (video, deck, model, recordings) go to a GitHub Release with `gh release upload <tag> <file>`, and the README links them.

**Before every push:** `pnpm check:secrets && pnpm check:boundaries && pnpm test`, and check `git status` for anything over 10 MB. Commit as the GitHub noreply identity. Coding agents: read [AGENTS.md](AGENTS.md) first; its "Never" list is binding.

## Honest limits

- **Scheme rates, FX (₹88/USD) and cost constants are placeholders**, marked `verified:false` in the app. The scheme *logic* follows the notifications above.
- **Sample shipments are synthetic** with planted errors, because real export papers are confidential. The ML training data is real public rulings.
- **The live site's HS suggestions use the keyword fallback** (`model: "rules-keyword"`): the trained model runs as a GPU sidecar that is not hosted. Its measured results are on the model card.
- **Reading accuracy on live model answers is not measured yet** (pipeline proven with recorded answers).
- **₹ at risk is an estimate** and does not convert CIF to FOB; its basis is shown on every finding.
- **RoSCTL is not in the LEO-date warning** (SCH-003 covers RoDTEP only).
- Cut from scope: WhatsApp media intake in production (F-03), dual OCR + vision disagreement on scans (F-08). Phone approval runs in dry-run by default.
- **4 contract tests fail** (bookkeeping for `calls.ring` and `system.pulse`, see Proof). The endpoints work on the live site.
- **We don't file the shipping bill.** The CHA does, under their licence; NiryatIQ gives them clean, locked inputs.

## History

| Stage | Date | What | Where |
|---|---|---|---|
| Round 1 | Nov-1 Dec 2026 | An advisor: describe a product, get the HS code, documents, incentives with sources, Hindi voice, invoice ↔ packing-list check | branch and tag [`round-1`](https://github.com/Abhishek222983101/niryatiq/tree/round-1), pitch video in `docs/pitch/`, screens in `archive/r1-app/` |
| Finale | 12-13 Dec 2026 | Rebuilt for the finale PS: document understanding, verification, generation, hand-off and back-check, inside XportPRO | `main`, Release `finale-2026-12-13` |

## Team

Team Paradigm, LogiTHON 3.0.

| Name | Role |
|---|---|
| Abhishek Santosh Tiwari | Team lead · AI/ML, models and rules engine |
| Anurag Rai | Backend, data and testing |
| Mahesh Patil | Web app, UI/UX and demo |
| Vallari Panvalkar | Research, deck and pitch video |
