# NiryatIQ — System Architecture
### AI-Powered Export Compliance & Incentive Intelligence Platform
**LogiTHON 3.0 (Softlink Global) · Problem Statement #2 — AI-Powered Export Documentation & Intelligence**
Version 1.0 · 30 Nov 2026 · Team: _<team name>_

> **The one-line pitch:** NiryatIQ turns "I want to ship *this product* to *that country*" into a complete, cited **Export Readiness Pack** — every document you need, every compliance rule that applies, and every rupee of incentive you are leaving on the table — in under 60 seconds, in your language.

> **Design principle that runs through the whole system:** *LLMs for language, rules for law.* The AI understands the exporter and the documents; a deterministic, versioned rules engine decides what the law requires. Every answer carries a citation to the DGFT / CBIC source it came from. No citation → no answer.

---

## Table of contents
1. [Problem statement — word for word, and what it actually demands](#1-problem-statement)
2. [The problem in depth](#2-the-problem-in-depth)
3. [Users and personas](#3-users-and-personas)
4. [Product requirements (PRD) with IDs](#4-product-requirements)
5. [Solution overview and user journey](#5-solution-overview)
6. [High-level system architecture](#6-high-level-architecture)
7. [Module deep-dive (frontend + backend view)](#7-module-deep-dive)
8. [AI / ML architecture](#8-ai--ml-architecture)
9. [Data layer and knowledge ingestion](#9-data-layer)
10. [Tech stack and why](#10-tech-stack)
11. [API design](#11-api-design)
12. [Security, privacy and trust](#12-security-privacy-trust)
13. [Scalability, performance and reliability (NFRs)](#13-nfrs)
14. [Observability and evaluation](#14-observability-and-evaluation)
15. [Deployment topology](#15-deployment)
16. [Integration with Softlink Logi-Sys and the ecosystem](#16-integrations)
17. [Business model and impact](#17-business-model-and-impact)
18. [Roadmap](#18-roadmap)
19. [Risks and mitigations](#19-risks)
20. [Glossary](#20-glossary)
21. [Sources](#21-sources)

---

## 1. Problem statement

**Verbatim (LogiTHON 3.0 brochure, PS #2):**
> **AI-Powered Export Documentation & Intelligence.** Scenario: *AI-Based Export Compliance & Incentive Assistant – Creating an intelligent assistant to help exporters understand applicable export documentation, compliance requirements and relevant incentive schemes.*

**What the judges are really asking for — the four demands hidden in that sentence:**

| # | Phrase in the PS | What it means in product terms | Where we cover it |
|---|---|---|---|
| D1 | "intelligent assistant" | Conversational, context-aware, multi-turn, reasons about *this* exporter — not a static FAQ | M6 Copilot, M1 Export Profile |
| D2 | "applicable export documentation" | Given product + destination + mode, produce the *exact* list of documents — and help create them | M3 Compliance Engine, M5 Document Intelligence |
| D3 | "compliance requirements" | Export policy (Free/Restricted/Prohibited/STE), licences, registrations, product certifications, destination-country rules (CBAM, MRLs, labelling) | M2 HS Classifier, M3 Compliance Engine, M7 Regulatory Radar |
| D4 | "relevant incentive schemes" | Which schemes apply (RoDTEP, RoSCTL, Duty Drawback, Advance Authorisation, EPCG, FTA preference, Export Promotion Mission) and **how much money** | M4 Incentive Navigator |
| D5 (implied) | "help exporters understand" | Plain language, Indian languages, explain *why*, show the source | M6 Copilot, citations everywhere |
| D6 (implied, sponsor) | Softlink is a logistics-software company | Must plug into the forwarder/logistics workflow, not live as an island | M8 Integration Hub (Logi-Sys handoff) |

---

## 2. The problem in depth

### 2.1 The size of the game
- India's total exports (goods + services) hit a record **US$ 824.9 billion in FY 2024-25**; merchandise exports were about **US$ 437 billion**. ([Lok Sabha answer / commerce.gov.in](https://www.commerce.gov.in/wp-content/uploads/2025/07/LSUSQ-No.-253.pdf), [Newsonair](https://www.newsonair.gov.in/indias-total-exports-rise-6-per-cent-to-all-time-high-of-824-9-billion-rbi/))
- **MSMEs ship ~48.5% of India's merchandise exports** (48.55% in FY25, up from 45.74%). ([KNN India](https://knnindia.co.in/news/newsdetails/msme/msmes-account-for-4855-of-indias-merchandise-exports-in-fy25-government))
- Yet only **~1% of MSMEs export at all** — the gap is export readiness, not demand. ([Forvis Mazars](https://www.forvismazars.com/in/en/insights/market-insights/why-99-of-msmes-don-t-export))

### 2.2 The rulebook changes faster than a small exporter can read it
In the last 12 months alone:

| Date | Change | Why an exporter cares |
|---|---|---|
| 1 Jan 2026 | **EU CBAM definitive phase** begins — carbon cost on steel, aluminium, cement, fertilisers, hydrogen, electricity | GTRI estimates Indian steel/aluminium exporters may need to cut prices 15–22% ([SteelOrbis/GTRI](https://www.steelorbis.com/steel-news/latest-news/gtri-eus-cbam-effective-january-1-likely-to-force-indian-steel-exporters-to-cut-prices-by-15-22-1427205.htm)) |
| 23 Feb 2026 | **RoDTEP rates capped at 50%** for products outside HS Ch. 1–24 ([EY](https://www.ey.com/en_in/technical/alerts-hub/2026/02/dgft-restricts-rodtep-benefits-to-50pc-of-notified-rates-and-value-caps-on-exported-products)) | Incentive maths changed overnight |
| 15 Jul 2026 | **India–UK CETA in force** — UK tariffs removed on 99% of Indian goods ([ODI](https://odi.org/en/insights/historic-uk-india-trade-deal-enters-into-force-now-comes-implementation/)) | Only exporters who file correct proof of origin get the zero duty |
| 30 Sep 2026 | RoDTEP extended to **31 Dec 2026** (Notif. 41/2026-27) ([TaxGuru](https://taxguru.in/dgft/rodtep-scheme-extended-december-31-2026-dta-aa-sez-eou-exports.html)) | Scheme lives on 3–6-month extensions; exporters cannot plan |
| FY26–FY31 | **Export Promotion Mission**, ₹25,060 crore (Niryat Protsahan ₹10,401 cr + Niryat Disha ₹14,659 cr), delivered by DGFT on one digital platform ([Business Today](https://www.businesstoday.in/latest/economy/story/cabinet-approves-rs-25060-crore-export-promotion-mission-to-boost-indias-global-trade-competitiveness-501951-2025-11-12)) | New money, new eligibility rules, new portal |

### 2.3 The pain, stated as the exporter feels it
1. **"Which documents do I need?"** — Core set (invoice, packing list, shipping bill, bill of lading/AWB) is easy; the *conditional* ones (phytosanitary, health certificate, RCMC from the right council, preferential certificate of origin, SCOMET licence, CBAM data) are where shipments get held.
2. **"Is my product even allowed?"** — Export policy lives in the ITC(HS) schedule at 8-digit level. Wrong HS code = wrong policy, wrong duty, wrong incentive, possible penalty.
3. **"What money am I owed?"** — RoDTEP vs RoSCTL vs Duty Drawback vs Advance Authorisation have overlapping, mutually exclusive rules. Many small exporters never claim.
4. **"What changed this week?"** — DGFT notifications, public notices, trade notices, CBIC circulars. Nobody reads them all.
5. **Knowledge is locked in consultants and CHAs** — expensive, slow, and in English legalese.
6. **Documents disagree with each other** — HS code on the invoice ≠ shipping bill; net weight on packing list ≠ invoice. Each mismatch is a query from customs.

### 2.4 Why existing options fail
| Option | What it does | What it misses |
|---|---|---|
| DGFT / ICEGATE portals | Authoritative sources and filing | Not advisory; scattered across PDFs; no "for my shipment" view |
| Trade Connect e-platform | Information + connect to Indian missions | Information portal, not a reasoning engine over your product |
| Customs brokers / consultants | Expert advice | Cost, latency, not available at 11 pm, not scalable to 6 crore MSMEs |
| Generic chatbots (ChatGPT etc.) | Fluent answers | Hallucinate rates and notification numbers; no citations; stale; no document generation |
| Freight-forwarding ERPs | Execute shipments | Assume the exporter already knows what is required |

**Our wedge:** a *grounded*, *cited*, *shipment-specific* reasoning layer that sits **before** the shipment is booked and hands a clean pack to the forwarder.

---

## 3. Users and personas

| Persona | Who | Job to be done | Win condition |
|---|---|---|---|
| **P1 — Ramesh, first-time MSME exporter** | Garment unit, Tiruppur; 25 staff; Tamil + basic English | "I got a UK buyer enquiry. What do I need to ship?" | Clear checklist in Tamil, drafts of invoice and packing list, knows he gets zero UK duty under CETA |
| **P2 — Priya, export manager at a mid-size firm** | Engineering goods, Pune; ships to EU and US | "Are we CBAM-exposed? Are we claiming every rupee?" | CBAM flag + data checklist, incentive leakage report |
| **P3 — Imran, customs broker / freight forwarder** | Uses Logi-Sys daily | "Clients send messy documents. I re-check everything by hand." | Upload → cross-document mismatch report in seconds |
| **P4 — Export Promotion Council / DGFT officer** | Policy side | "How do we push scheme awareness to districts?" | Analytics on what exporters ask, where awareness gaps are |

---

## 4. Product requirements

Priority: **P0** = must be in the hackathon demo · **P1** = build if time allows · **P2** = shown in roadmap only.

### 4.1 Functional requirements

| ID | Requirement | Priority | Acceptance test |
|---|---|---|---|
| FR-01 | Exporter creates a profile: IEC, GSTIN, Udyam (MSME), sector, location, products, target markets | P0 | Profile saved; later answers use it without re-asking |
| FR-02 | User describes a product in free text (any of 5 languages) or uploads a photo/spec sheet | P0 | System accepts "100% cotton round-neck t-shirt, knitted" and Hindi equivalent |
| FR-03 | System predicts the **8-digit ITC(HS) code** with top-3 candidates, confidence, and reasoning | P0 | Top-3 shown with confidence %; asks a clarifying question when confidence < threshold |
| FR-04 | System returns **export policy status** for the HS code (Free / Restricted / Prohibited / STE) and any policy conditions | P0 | Policy matches ITC(HS) Schedule 2 for test codes |
| FR-05 | Given HS + destination + mode + value, generate the **required documents checklist**, split into Mandatory / Conditional / Destination-side, each with "why" and source | P0 | Checklist for the demo scenarios matches the golden answer |
| FR-06 | Flag **regulatory risks**: SCOMET, restricted items, CBAM, MRL / food safety, sanctions | P0 | Steel fastener → EU triggers CBAM flag |
| FR-07 | **Incentive Navigator**: list applicable schemes with eligibility verdict, estimated ₹ benefit and conflicts (e.g. RoDTEP vs RoSCTL) | P0 | Benefit estimate shown with formula and rate source |
| FR-08 | **FTA advisor**: preferential duty in destination vs MFN duty, rules-of-origin summary, proof-of-origin document needed | P0 | T-shirt → UK shows MFN vs CETA duty and origin document |
| FR-09 | **Document Intelligence**: upload invoice / packing list / PO (PDF/image) → structured extraction | P0 | Fields extracted with ≥ 90% field accuracy on the demo set |
| FR-10 | **Cross-document consistency check**: HS, quantities, weights, values, Incoterms, consignee across docs | P0 | Seeded mismatches are all caught |
| FR-11 | **Auto-draft documents**: commercial invoice, packing list, export declaration summary as PDF | P1 | Downloadable PDF with profile + shipment data |
| FR-12 | **Copilot chat** with citations to DGFT/CBIC sources, multi-turn, remembers shipment context | P0 | Every factual answer has ≥ 1 clickable citation |
| FR-13 | **Multilingual + voice**: English, Hindi, Marathi, Gujarati, Tamil; speech in, speech out | P1 | Voice question in Hindi answered in Hindi |
| FR-14 | **Regulatory Radar**: ingest new notifications, diff against the last version, alert affected exporters | P1 | A new notification touching HS Ch. 61 alerts the Tiruppur profile |
| FR-15 | **Export Readiness Score** (0–100) per shipment with what is missing | P0 | Score updates as checklist items are completed |
| FR-16 | **Forwarder handoff**: export the Readiness Pack as JSON + PDF for Logi-Sys / forwarder | P1 | Pack downloads; API endpoint returns the same JSON |
| FR-17 | **WhatsApp channel** for the copilot | P2 | Roadmap |
| FR-18 | **Policy analytics dashboard** for EPCs/DGFT | P2 | Roadmap |

### 4.2 Non-functional requirements

| ID | Requirement | Target |
|---|---|---|
| NFR-01 | Readiness Pack latency (p95) | < 8 s end to end; first token in chat < 1.5 s |
| NFR-02 | Groundedness | 100% of regulatory claims carry a citation; faithfulness ≥ 0.9 on eval set |
| NFR-03 | HS classification accuracy (target) | Top-3 @ 6-digit ≥ 90%, Top-1 @ 8-digit ≥ 75% on held-out set |
| NFR-04 | Freshness | New DGFT notification searchable within 6 h of publication |
| NFR-05 | Availability | 99.5% (prod target) |
| NFR-06 | Privacy | DPDP Act 2023 aligned; PII encrypted; data stays in India region |
| NFR-07 | Accessibility | WCAG 2.2 AA; works on a ₹8,000 Android phone on 4G |
| NFR-08 | Cost | < ₹2 LLM cost per Readiness Pack (routing + caching) |
| NFR-09 | Explainability | Every verdict shows "why" + the rule ID + source |

---

## 5. Solution overview

### 5.1 The product in one picture

```mermaid
flowchart LR
    A["Exporter<br/>(web · voice · WhatsApp)"] --> B["Tell us what you ship<br/>text / photo / documents"]
    B --> C["HS Classifier<br/>8-digit ITC-HS + confidence"]
    C --> D["Compliance Engine<br/>policy · documents · risks"]
    C --> E["Incentive Navigator<br/>RoDTEP · RoSCTL · Drawback · FTA · EPM"]
    B --> F["Document Intelligence<br/>extract · cross-check · draft"]
    D --> G["EXPORT READINESS PACK<br/>checklist · risk flags · ₹ benefits · drafts · citations"]
    E --> G
    F --> G
    G --> H["Forwarder / Logi-Sys handoff"]
    R["Regulatory Radar<br/>DGFT · CBIC · FTA updates"] -.keeps fresh.-> D
    R -.keeps fresh.-> E
```

### 5.2 Core modules

| Module | Name | One line |
|---|---|---|
| M1 | Export Profile ("Export Passport") | Who you are — IEC, GST, MSME, products, markets — captured once |
| M2 | HS Classifier | Product description/photo → 8-digit ITC(HS) code with reasoning |
| M3 | Compliance Engine | Deterministic rules over a compliance knowledge graph → documents, licences, risks |
| M4 | Incentive Navigator | Scheme eligibility + ₹ benefit calculator + conflict resolver |
| M5 | Document Intelligence | OCR + layout extraction + cross-document checks + draft generation |
| M6 | Copilot | Multilingual, voice-enabled, cited conversational layer over everything |
| M7 | Regulatory Radar | Crawls, diffs and classifies new notifications; alerts affected users |
| M8 | Integration Hub | Readiness Pack API, Logi-Sys handoff, webhooks, WhatsApp |
| M9 | Admin & Analytics | Rule authoring, eval dashboards, policy insights |

### 5.3 User journey (the demo path)

```mermaid
sequenceDiagram
    actor U as Exporter (Ramesh, Tiruppur)
    participant UI as NiryatIQ Web
    participant O as Orchestrator Agent
    participant HS as HS Classifier
    participant CE as Compliance Engine
    participant IN as Incentive Navigator
    participant DI as Document Intelligence
    U->>UI: "Cotton knitted t-shirts, 5,000 pcs to UK, sea, FOB ₹12 lakh" (Tamil voice)
    UI->>O: transcribed + translated intent
    O->>HS: classify(product text)
    HS-->>O: 6109.10.00 (92%), alt 6109.90 (5%) + reasoning
    O->>CE: requirements(HS, UK, sea, value, profile)
    O->>IN: incentives(HS, UK, value, profile)
    CE-->>O: 9 documents, 2 conditional, 0 red flags, sources
    IN-->>O: RoSCTL + Drawback + CETA duty saving (₹ estimate)
    U->>UI: uploads draft invoice + packing list
    UI->>DI: extract + cross-check
    DI-->>O: 2 mismatches (net weight, HS on invoice)
    O-->>UI: Export Readiness Pack, score 72/100, fix list, cited
    U->>UI: "Send to my forwarder"
    UI-->>U: Pack sent (JSON + PDF)
```

---

## 6. High-level architecture

### 6.1 Layered view

```mermaid
flowchart TB
    subgraph L1["① Experience layer"]
        W["Next.js 15 web app (PWA)"]
        V["Voice I/O<br/>(STT / TTS, Indic)"]
        WA["WhatsApp bot (roadmap)"]
        AD["Admin console"]
    end
    subgraph L2["② Edge & gateway"]
        CDN["CDN / WAF"]
        GW["API Gateway<br/>auth · rate limit · SSE streaming"]
    end
    subgraph L3["③ Application services"]
        PS["Profile service"]
        SS["Shipment service"]
        RP["Readiness Pack composer"]
        NS["Notification service"]
    end
    subgraph L4["④ Intelligence layer"]
        ORC["Agent Orchestrator<br/>(LangGraph state machine)"]
        HSC["HS Classifier<br/>(fine-tuned embeddings + LLM adjudicator)"]
        RULE["Compliance Rules Engine<br/>(versioned JSON-Logic DSL)"]
        INC["Incentive Calculator"]
        RAG["Hybrid RAG<br/>BM25 + dense + reranker"]
        DOC["DocAI<br/>OCR · layout · extraction · validation"]
        VER["Verifier / Guardrails<br/>citation & faithfulness check"]
    end
    subgraph L5["⑤ Knowledge & data layer"]
        PG[("PostgreSQL 16<br/>+ pgvector")]
        KG[("Compliance Knowledge Graph<br/>HS ↔ policy ↔ doc ↔ scheme ↔ FTA")]
        OBJ[("Object storage<br/>uploads · source PDFs")]
        RED[("Redis<br/>cache · queues · sessions")]
    end
    subgraph L6["⑥ Ingestion & ops"]
        CRW["Regulatory crawlers<br/>DGFT · CBIC · FTA texts"]
        ETL["Parse → chunk → embed → rule extraction"]
        EVAL["Eval harness + golden sets"]
        OBS["OpenTelemetry · Langfuse · Sentry"]
    end
    L1 --> L2 --> L3 --> L4 --> L5
    L6 --> L5
    L4 -.traces.-> OBS
```

### 6.2 Request flow — "Generate Readiness Pack"

```mermaid
flowchart LR
    R["POST /v1/readiness-packs"] --> V1["Validate + load profile"]
    V1 --> C{"HS code given?"}
    C -- no --> HS["HS Classifier"]
    HS --> Q{"confidence ≥ 0.80?"}
    Q -- no --> ASK["Ask clarifying question<br/>(material? knitted/woven? use?)"]
    ASK --> HS
    Q -- yes --> FAN
    C -- yes --> FAN["Parallel fan-out"]
    FAN --> P1["Policy lookup<br/>(ITC-HS Sch. 2)"]
    FAN --> P2["Document rules<br/>(KG traversal)"]
    FAN --> P3["Destination rules<br/>(CBAM · MRL · labels)"]
    FAN --> P4["Incentives<br/>(rates × FOB, caps)"]
    FAN --> P5["FTA duty + RoO"]
    P1 & P2 & P3 & P4 & P5 --> M["Merge + conflict resolve"]
    M --> X["LLM explainer<br/>(plain language, user's language)"]
    X --> G["Verifier: every claim ↔ citation"]
    G --> OUT["Readiness Pack JSON + PDF<br/>+ score"]
```

**Why this shape:** the five lookups are independent, so they run in parallel (latency ≈ the slowest one, not the sum). The LLM only *explains* results the rules produced — it never invents a rate or a document.

---

## 7. Module deep-dive

### M1 — Export Profile ("Export Passport")
- **Frontend:** 4-step onboarding wizard (Business → Registrations → Products → Markets). Autosave. Language picker on step 0.
- **Backend:** `profiles` table; IEC/GSTIN format validation (regex + checksum for GSTIN). Optional fetch of public IEC details (roadmap: DGFT API).
- **Why it matters:** Removes repeated questions and drives personalisation — MSME status unlocks Niryat Protsahan checks; location drives Districts-as-Export-Hubs suggestions.

### M2 — HS Classifier
- **Input:** free text, photo, or spec sheet in any supported language.
- **Pipeline:** normalise → translate to English (keep original) → attribute extraction (material, process, use, form) → retrieval over 12k+ tariff lines with fine-tuned embeddings → hierarchical re-rank (Chapter → Heading → Sub-heading → Tariff item) → LLM adjudicator applies the **General Rules of Interpretation (GRI 1–6)** to the top-5 → calibrated confidence.
- **Abstain logic:** if top-1 confidence < 0.80 or top-1/top-2 margin < 0.15, ask a targeted question that splits the candidates (e.g. "Is the fabric knitted or woven?" splits Ch. 61 vs 62).
- **Frontend:** code card with tree breadcrumb (`61 › 6109 › 6109.10 › 6109.10.00`), confidence bar, "why this code" bullets, alternative codes.

### M3 — Compliance Engine
- **Heart of the system.** A **versioned rules engine** over a **compliance knowledge graph**.
- **Rule format (JSON-Logic DSL), one example:**
```json
{
  "rule_id": "DOC-PHYTO-001",
  "version": "2026-11-01",
  "when": { "and": [
      { "in": [ { "var": "hs.chapter" }, [6,7,8,9,10,12] ] },
      { "==": [ { "var": "destination.requires_phyto" }, true ] } ] },
  "then": { "require_document": "PHYTOSANITARY_CERTIFICATE",
            "issuer": "Plant Quarantine Organisation of India (NPPO)",
            "stage": "pre-shipment" },
  "source": { "doc": "Plant Quarantine Order / destination import rules",
              "url": "<source url>", "section": "<section>" }
}
```
- **Outputs:** policy status, document checklist (Mandatory / Conditional / Destination), licences and registrations (RCMC from the right Export Promotion Council, APEDA, FSSAI, BIS…), risk flags (SCOMET, CBAM, MRL, sanctions), each with `rule_id` + citation.
- **Why rules and not just an LLM:** auditable, testable, deterministic, and updates are a data change, not a model retrain. Judges and customs officers can see exactly which rule fired.

### M4 — Incentive Navigator
- **Schemes covered:** RoDTEP (Appendix 4R/4RE), RoSCTL (apparel and made-ups), Duty Drawback (All Industry Rates), Advance Authorisation, EPCG, FTA preferential duty savings, Export Promotion Mission (Niryat Protsahan / Niryat Disha), Districts as Export Hubs, Status Holder benefits.
- **Calculator:** `benefit = min(rate × FOB_value, value_cap × quantity)` per scheme; applies 2026 caps (e.g. RoDTEP 50% cap outside Ch. 1–24); flags **mutually exclusive** combinations (RoDTEP vs RoSCTL on the same line; Drawback rate type interactions).
- **FTA module:** MFN vs preferential duty at destination × shipment value = **landed-cost advantage for the buyer** — a sales argument the exporter can use.
- **Frontend:** "Money on the table" card — total ₹, per-scheme breakdown, how to claim (portal, form, timeline), scheme expiry date chip.

### M5 — Document Intelligence (DocAI)
- **Pipeline:** upload → file-type sniff + malware scan → OCR (PaddleOCR / docTR for scans; native text for digital PDFs) → layout model → field extraction with a vision-LLM using a strict JSON schema → field-level confidence → **cross-document validation rules** (HS, net/gross weight, quantity, unit price × qty = total, Incoterm, consignee, currency, port codes) → mismatch report.
- **Draft generation:** commercial invoice and packing list templates filled from profile + shipment + extracted data → PDF.
- **Security:** uploaded documents are treated as untrusted; text extracted from them is never executed as instructions (prompt-injection guard).

### M6 — Copilot
- Multi-turn chat that knows the active shipment and profile.
- **Tools it can call:** `classify_hs`, `get_requirements`, `get_incentives`, `get_fta`, `search_regulations`, `check_documents`, `explain_rule`.
- Streaming answers (SSE), clickable citations that open the source PDF at the right page, "Was this right?" feedback that flows into the eval set.
- **Languages:** English, Hindi, Marathi, Gujarati, Tamil at launch (Indic STT/TTS).

### M7 — Regulatory Radar
- Scheduled crawlers for DGFT notifications, public notices, trade notices, CBIC customs circulars and tariff notifications, FTA updates.
- New doc → parse → **classify** (which HS chapters, which schemes, which countries) → **diff** against the previous version → **impact match** against exporter profiles → alert ("RoDTEP extended to 31 Dec 2026 — affects 3 of your products").
- Candidate rule changes go to a **human review queue** before they change the rules engine (no silent auto-edits of legal logic).

### M8 — Integration Hub
- Public REST API for Readiness Packs; webhooks on pack completion and regulatory alerts.
- **Logi-Sys handoff:** pack exported as structured JSON mapped to shipment fields a forwarding ERP expects (shipper, consignee, HS, quantities, documents list, incentive claims).

### M9 — Admin & Analytics
- Rule editor with test-before-publish, eval dashboards, ingestion status, "most asked questions by district" analytics for EPCs.

---

## 8. AI / ML architecture

### 8.1 Agent topology

```mermaid
flowchart TB
    U["User turn"] --> ORC["Supervisor / Orchestrator<br/>(intent routing, plan, state)"]
    ORC --> A1["HS Agent"]
    ORC --> A2["Compliance Agent"]
    ORC --> A3["Incentive Agent"]
    ORC --> A4["Document Agent"]
    ORC --> A5["Research Agent<br/>(RAG over regulations)"]
    A1 --> T1[["tool: hs_search · hs_tree · gri_check"]]
    A2 --> T2[["tool: rules_engine · kg_query"]]
    A3 --> T3[["tool: rate_lookup · calc · fta_duty"]]
    A4 --> T4[["tool: ocr · extract · cross_check · draft_pdf"]]
    A5 --> T5[["tool: hybrid_search · fetch_section"]]
    A1 & A2 & A3 & A4 & A5 --> VER["Verifier / Critic<br/>claims ↔ citations · numeric re-check · policy guardrails"]
    VER -- fail --> ORC
    VER -- pass --> OUT["Answer + citations + confidence"]
```

- **Framework:** LangGraph (explicit state machine, checkpoints, human-in-the-loop interrupts). Each node is a typed function; the graph is unit-testable.
- **Model routing (cost/latency):** a small fast model (Claude Haiku 5.5) for intent routing, extraction and translation; a stronger model (Claude Sonnet 5.5) for adjudication and explanation; an open-weights fallback (e.g. Qwen-class model via an OpenAI-compatible endpoint) for resilience. Routing is config-driven.
- **Hard rule:** numbers (rates, caps, duties) are **only** produced by tools. The Verifier re-computes every number in the final answer and rejects any number that no tool returned.

### 8.2 Hybrid RAG over regulations

```mermaid
flowchart LR
    Q["Query + context<br/>(HS, country, scheme)"] --> QR["Query rewrite<br/>+ metadata filters"]
    QR --> S1["BM25 / sparse<br/>(exact notification nos., HS codes)"]
    QR --> S2["Dense vectors<br/>bge-m3 (multilingual)"]
    S1 & S2 --> F["Reciprocal Rank Fusion"]
    F --> RR["Cross-encoder reranker<br/>bge-reranker-v2-m3"]
    RR --> CTX["Top-k chunks<br/>with section + page + effective date"]
    CTX --> GEN["Grounded generation<br/>(cite-or-abstain)"]
```

- **Why hybrid:** regulatory text is full of exact tokens (Notification 41/2026-27, `6109.10.00`) that dense vectors blur; BM25 nails them, dense handles paraphrase and Hindi queries.
- **Chunking:** structure-aware (by paragraph / appendix row), with parent-section linking so the model sees the heading hierarchy.
- **Temporal awareness:** every chunk carries `effective_from` / `effective_to`; queries default to "in force today" and superseded text is filtered out.

### 8.3 HS Classifier — the real ML pipeline

| Stage | What we do |
|---|---|
| **Data** | (a) Customs Tariff of India 8-digit lines and ITC(HS) export schedule descriptions as label anchors; (b) Explanatory notes and chapter/section notes as context; (c) **synthetic training pairs**: LLM-generated realistic product descriptions per tariff line (trade-style, Hinglish, misspellings), human-spot-checked; (d) **hard negatives** from sibling codes in the same heading |
| **Model** | Bi-encoder fine-tuned from `bge-m3` with contrastive loss (MultipleNegativesRankingLoss + hard negatives); hierarchical heads for chapter / heading / sub-heading |
| **Inference** | Retrieve top-20 → cross-encoder re-rank → LLM adjudicator applies GRI rules + chapter notes to top-5 → calibrated confidence (temperature scaling on a validation split) |
| **Evaluation** | Held-out split **by product family** (no leakage between train and test); report Top-1 / Top-3 accuracy at 4-, 6- and 8-digit; Expected Calibration Error; abstain rate |
| **Targets** | Top-3 @ 6-digit ≥ 90%; Top-1 @ 8-digit ≥ 75%; ECE ≤ 0.05 |
| **Feedback loop** | Broker corrections and user confirmations become new labelled pairs → monthly re-train → A/B against current model |

### 8.4 Document Intelligence ML
- **OCR:** PaddleOCR (multilingual, fast on CPU) for scans; skip OCR for born-digital PDFs.
- **Extraction:** vision-LLM with a strict JSON schema (`invoice_no`, `date`, `consignee`, `line_items[] {desc, hs, qty, unit, unit_price, amount}`, `net_wt`, `gross_wt`, `incoterm`, `currency`, `ports`).
- **Validation:** deterministic cross-checks + arithmetic checks; anything with field confidence < 0.85 is highlighted for the user.
- **Metrics:** field-level precision/recall, document-level exact match, mismatch-detection recall on a seeded test set.

### 8.5 Guardrails and responsible AI
- **Cite-or-abstain:** if retrieval returns nothing above threshold, the copilot says it does not know and points to the official portal.
- **Numeric guard:** every number traced to a tool output.
- **Freshness guard:** answers show "rule as of <date>"; schemes on short extensions show their expiry.
- **Scope guard:** no legal opinion on disputes; escalate to a licensed customs broker.
- **Prompt-injection defence:** uploaded documents and crawled pages are data, wrapped and labelled; tools have allow-lists; no tool can send data outside the tenant.
- **Disclaimer:** advisory tool; the filing on ICEGATE/DGFT remains the exporter's responsibility.

### 8.6 Evaluation harness
| Eval set | Size (target) | Metric |
|---|---|---|
| HS golden set | 500 product descriptions, expert-labelled | Top-1/Top-3 @ 4/6/8-digit |
| Requirements golden set | 60 (product, country, mode) scenarios | Checklist precision/recall |
| Incentive golden set | 40 scenarios with hand-computed ₹ | Absolute error |
| RAG Q&A set | 150 questions from DGFT FAQs and handbook | Faithfulness, answer relevance, citation precision |
| DocAI set | 50 synthetic invoices/packing lists with seeded errors | Field F1, mismatch recall |

Run on every change in CI; dashboards in Langfuse.

---

## 9. Data layer

### 9.1 Knowledge sources

| Source | Owner | What we take | Refresh |
|---|---|---|---|
| Foreign Trade Policy 2023 + Handbook of Procedures | DGFT | Scheme rules, procedures | On amendment |
| ITC(HS) Export Policy Schedule 2 | DGFT | Policy status per 8-digit code | On notification |
| RoDTEP Appendix 4R / 4RE | DGFT | Rates, value caps | On notification |
| RoSCTL schedules | Ministry of Textiles / DGFT | Rates for apparel/made-ups | On notification |
| Duty Drawback All Industry Rates | CBIC | Drawback rates and caps | Annual + amendments |
| Customs Tariff of India | CBIC | 8-digit nomenclature, notes | Budget + amendments |
| SCOMET list (Appendix 3) | DGFT | Dual-use controls | On notification |
| FTA texts + tariff schedules + rules of origin (UAE CEPA, Australia ECTA, UK CETA, EFTA TEPA, ASEAN, Japan, Korea…) | Dept. of Commerce | Preferential duties, RoO, proof-of-origin format | On change |
| Commodity board requirements (APEDA, EIC, FSSAI, Spices Board, MPEDA, Tea/Coffee Boards) | Boards | Registrations, certificates | Quarterly review |
| Destination rules: EU CBAM, EU MRLs, US FDA prior notice, labelling | Destination govts | Import-side requirements | Monthly review |
| Export Promotion Mission guidelines | DGFT | Niryat Protsahan / Niryat Disha eligibility | On release |
| Trade Connect (trade.gov.in) | DoC | Market and scheme info | Periodic |

### 9.2 Ingestion pipeline

```mermaid
flowchart LR
    S["Sources<br/>(HTML · PDF · XLS)"] --> C["Crawler<br/>(scheduled, polite, hashed)"]
    C --> D{"Changed?<br/>(content hash)"}
    D -- no --> STOP["skip"]
    D -- yes --> P["Parse<br/>PDF tables · appendix rows"]
    P --> N["Normalise<br/>HS codes · dates · units"]
    N --> CH["Structure-aware chunking<br/>+ metadata"]
    CH --> E["Embed (dense + sparse)"]
    E --> VDB[("pgvector")]
    N --> RX["Rule extraction<br/>(LLM-proposed)"]
    RX --> HR["Human review queue"]
    HR --> RE[("Rules + KG<br/>versioned")]
    N --> IMP["Impact matcher → alerts"]
```

### 9.3 Core schema (simplified)

```text
profiles(id, org_name, iec, gstin, udyam, sector, state, district, languages[], created_at)
products(id, profile_id, description, hs8, hs_confidence, attributes jsonb)
shipments(id, profile_id, product_id, destination_iso, mode, incoterm, fob_inr, qty, unit, status)
readiness_packs(id, shipment_id, score, checklist jsonb, risks jsonb, incentives jsonb, fta jsonb, citations jsonb, rules_version, created_at)
documents(id, shipment_id, type, storage_key, extracted jsonb, confidence jsonb, mismatches jsonb)
hs_codes(hs8 pk, description, chapter, heading, subheading, export_policy, policy_conditions)
rules(rule_id, version, dsl jsonb, source_id, effective_from, effective_to, status)
schemes(scheme_id, name, type, eligibility jsonb, valid_until)
scheme_rates(scheme_id, hs8, rate_pct, value_cap, unit, effective_from, effective_to, source_id)
fta_tariffs(agreement, partner_iso, hs6, mfn_rate, pref_rate, staging, roo_ref)
sources(source_id, title, issuer, url, notification_no, published_on, hash)
chunks(id, source_id, section, page, text, embedding vector(1024), sparse jsonb, effective_from, effective_to)
alerts(id, profile_id, source_id, impact jsonb, read_at)
```

### 9.4 Compliance knowledge graph (concept)

```mermaid
flowchart LR
    HS["HS code<br/>6109.10.00"] -- "policy" --> POL["Free"]
    HS -- "in chapter" --> CH["Ch. 61 apparel, knitted"]
    CH -- "council" --> EPC["AEPC (RCMC)"]
    HS -- "incentive" --> RS["RoSCTL rate"]
    HS -- "incentive" --> DBK["Drawback AIR"]
    HS -- "to partner" --> FTA["UK CETA<br/>pref. duty"]
    FTA -- "needs" --> POO["Proof of origin"]
    HS -- "destination rule" --> LAB["UK labelling / textile fibre rules"]
    RS -- "excludes" --> RD["RoDTEP"]
```

---

## 10. Tech stack

| Layer | Choice | Why this, not the alternative |
|---|---|---|
| Web app | **Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui** | Server components = fast first paint on low-end phones; huge component ecosystem; one deploy |
| i18n | next-intl + Indic fonts (Noto Sans family) | Five languages from day one |
| Voice | Browser Web Speech for demo; Indic STT/TTS service in prod | Zero install; works on Android Chrome |
| API gateway | **Go (Fiber)** in production; Next.js route handlers in the hackathon build | Go: tiny memory, high concurrency for SSE streams. Hackathon: fewer moving parts |
| AI services | **Python 3.12 + FastAPI + Pydantic v2** | The ML ecosystem lives in Python; Pydantic gives strict typed I/O for LLM tools |
| Agent framework | **LangGraph** | Explicit graph, checkpoints, human-in-loop; easier to debug than free-form agents |
| Rules engine | JSON-Logic DSL evaluated in Python (prod: compiled hot path) | Rules are data; non-engineers can author them; easy to test |
| LLMs | Claude Haiku 5.5 (routing/extraction), Claude Sonnet 5.5 (reasoning/explanation), open-weights fallback | Quality where it matters, cost where it doesn't |
| Embeddings / rerank | **bge-m3** (dense + sparse, 100+ languages), **bge-reranker-v2-m3** | Open weights, multilingual, strong on retrieval benchmarks, self-hostable |
| OCR | **PaddleOCR**; vision-LLM for extraction | Fast CPU OCR; LLM handles messy layouts |
| Database | **PostgreSQL 16 + pgvector** (Supabase in hackathon) | One store for relational + vectors + full-text; fewer services |
| Cache / queue | **Redis** (Upstash) + ARQ workers (prod: Temporal for long workflows) | Cache rate lookups and LLM answers; background ingestion |
| Object storage | S3-compatible (Supabase Storage) | Uploads, source PDFs |
| PDF generation | WeasyPrint (HTML → PDF) | Templated, looks like real trade documents |
| Observability | OpenTelemetry, **Langfuse** (LLM traces + evals), Sentry | See every agent step, token cost and failure |
| CI/CD | GitHub Actions: lint, tests, eval suite gate | Bad model changes cannot ship |
| Hosting | Vercel (web), Railway/Fly.io (FastAPI), Supabase (DB). Prod: AWS ap-south-1 (Mumbai) | Fast to ship; prod keeps data in India |

---

## 11. API design

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/v1/profiles` | Create/update exporter profile |
| POST | `/v1/hs/classify` | `{text, image_url?, lang}` → `{candidates:[{hs8, desc, confidence, reasons[]}], question?}` |
| POST | `/v1/readiness-packs` | `{profile_id, hs8 or product_text, destination, mode, fob_inr, qty}` → full pack |
| GET | `/v1/readiness-packs/{id}` | Fetch pack (JSON) |
| GET | `/v1/readiness-packs/{id}/pdf` | Download pack PDF |
| POST | `/v1/documents` | Upload doc → `{doc_id}`; extraction runs async |
| GET | `/v1/documents/{id}` | Extracted fields + confidence |
| POST | `/v1/shipments/{id}/cross-check` | Mismatch report across all docs of a shipment |
| POST | `/v1/incentives/estimate` | `{hs8, fob_inr, qty, destination}` → per-scheme ₹ |
| GET | `/v1/fta/{partner}/{hs6}` | MFN vs preferential duty + RoO summary |
| POST | `/v1/chat` (SSE) | Streaming copilot with tool calls and citations |
| GET | `/v1/alerts` | Regulatory alerts for the profile |
| POST | `/v1/handoff/logisys` | Push pack to forwarder system (webhook/adapter) |

**Readiness Pack response (abridged):**
```json
{
  "pack_id": "rp_01J...",
  "score": 72,
  "hs": { "code": "61091000", "confidence": 0.92, "policy": "Free" },
  "documents": [
    { "id": "COMMERCIAL_INVOICE", "class": "mandatory", "status": "uploaded", "issues": 1 },
    { "id": "PROOF_OF_ORIGIN_UK_CETA", "class": "conditional", "why": "Needed to claim preferential duty in the UK", "rule_id": "FTA-UK-POO-001", "citation": "src_..." }
  ],
  "risks": [],
  "incentives": [
    { "scheme": "RoSCTL", "eligible": true, "estimate_inr": 0, "formula": "rate × FOB, capped", "citation": "src_..." }
  ],
  "fta": { "agreement": "India-UK CETA", "mfn_rate_pct": 0, "pref_rate_pct": 0, "buyer_saving_inr": 0 },
  "rules_version": "2026-11-30",
  "disclaimer": "Advisory. Verify before filing."
}
```
_(Values are placeholders; the live system fills them from the rate tables.)_

---

## 12. Security, privacy and trust
- **Auth:** email/phone OTP; JWT with short expiry; org-level RBAC (Owner, Staff, Broker).
- **Tenant isolation:** Postgres Row-Level Security on every tenant table.
- **Data protection:** TLS 1.3 in transit; AES-256 at rest; PII (IEC, GSTIN, bank details) in encrypted columns; signed URLs for documents with 15-minute expiry.
- **DPDP Act 2023:** consent at onboarding, purpose limitation, data export and deletion on request, India-region storage.
- **LLM data handling:** zero-retention API settings where available; PII redaction before prompts where the field is not needed.
- **Supply chain:** dependency pinning, SBOM, secret scanning in CI.
- **Audit log:** every Readiness Pack stores the rules version and sources used — reproducible later.

---

## 13. NFRs — scalability, performance, reliability
- **Stateless services** behind a load balancer; horizontal scale on CPU/queue depth.
- **Caching:** rate and policy lookups cached per `(hs8, rules_version)`; identical questions served from a semantic cache.
- **Parallel fan-out** in pack generation; p95 target < 8 s.
- **Graceful degradation:** if the LLM provider is down → fallback model; if all LLMs are down → rules-only pack (still correct, less prose).
- **Load target (prod design):** 10k Readiness Packs/day, 200 concurrent chat streams per node.
- **Cost control:** small-model routing, prompt caching for long static system prompts and regulation context, token budgets per request.

---

## 14. Observability and evaluation
- **Traces:** every agent step, tool call, token count and latency in Langfuse; correlation ID from browser to DB.
- **Dashboards:** pack latency, citation coverage, abstain rate, HS confidence distribution, user feedback (thumbs), cost per pack.
- **Release gate:** CI runs the golden sets; a change that drops any metric beyond tolerance cannot merge.

---

## 15. Deployment

```mermaid
flowchart LR
    U["Users"] --> V["Vercel<br/>Next.js + edge cache"]
    V --> API["FastAPI on Railway / Fly.io<br/>(2+ instances)"]
    API --> SB[("Supabase<br/>Postgres + pgvector + Storage")]
    API --> RD[("Upstash Redis")]
    API --> LLM["LLM APIs<br/>(primary + fallback)"]
    W["ARQ workers<br/>ingestion · OCR"] --> SB
    CRON["Scheduler<br/>(crawlers)"] --> W
    API -.-> LF["Langfuse · Sentry"]
```

Production path: AWS ap-south-1 — ECS Fargate services, RDS Postgres, ElastiCache, S3, CloudFront + WAF.

---

## 16. Integrations
- **Softlink Logi-Sys:** NiryatIQ produces the "know what's required" layer *before* a shipment is booked; Logi-Sys executes it. The Readiness Pack maps onto forwarder shipment fields, so the forwarder receives clean, pre-validated data. Softlink has publicly described AI document processing and an embedded assistant in Logi-Sys ([The Loadstar](https://theloadstar.com/ls_press_release/logi-sys-expands-its-edge-as-the-go-to-intelligent-cloud-platform-for-logistics/), [ITLN](https://www.itln.in/technology/softlink-outlines-ai-led-logistics-automation-roadmap-at-iics-2025-1357525)) — NiryatIQ is a natural compliance-and-incentive module for that stack.
- **Government rails (roadmap, via official APIs where available):** DGFT (IEC, scheme applications), ICEGATE (shipping bill status), e-BRC.
- **Channels:** WhatsApp Business API, email, webhooks.

---

## 17. Business model and impact

### 17.1 Business model
| Tier | Who | Price idea |
|---|---|---|
| Free | First-time MSME exporters | 3 Readiness Packs / month, copilot |
| Pro | Active exporters | ₹999–2,499 / month: unlimited packs, DocAI, alerts |
| Broker / Forwarder | CHAs, forwarders | Per-seat + per-pack; white-label |
| API / Platform | ERPs like Logi-Sys, banks, EPCs | Usage-based API |
| Government / EPC | Councils, district export hubs | Licence for outreach + analytics |

### 17.2 Impact we will measure (targets, not claims)
- Time to know "what do I need": days → **under 1 minute**.
- Customs queries from document mismatches: **↓ 50%** for users who run cross-check.
- Incentive capture: surface every applicable scheme; track **₹ identified vs ₹ claimed**.
- Reach: Indian-language first, voice-first for non-English exporters.

---

## 18. Roadmap

| Phase | Timing | Scope |
|---|---|---|
| Hackathon MVP | 12–13 Dec 2026 | M1–M6 core, 2 demo corridors (Apparel→UK, Steel→EU), 3 languages |
| Pilot | Q1 2027 | 50 MSMEs via one Export Promotion Council; full HS coverage; Regulatory Radar live |
| Scale | Q2–Q3 2027 | WhatsApp, Logi-Sys integration, 10 languages, broker workspace |
| Platform | 2028 | Public API, bank trade-finance integration (Niryat Protsahan), import-side compliance |

---

## 19. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| LLM states a wrong rate or document | Legal/financial harm | Numbers only from tools; verifier; cite-or-abstain |
| Rules go stale (schemes extended every 3–6 months) | Wrong advice | Regulatory Radar + `valid_until` on every scheme + "as of" stamp |
| HS misclassification | Cascades to everything | Abstain + clarifying questions; top-3 shown; broker override |
| Source PDFs are messy | Bad ingestion | Table-aware parsing + human review for rule changes |
| Government portals change layout | Crawler breaks | Hash monitoring + alert on parse failure |
| Data privacy | Trust | DPDP alignment, India region, encryption, RLS |
| Over-reliance | User skips verification | Clear disclaimer; filing stays with exporter/broker |

---

## 20. Glossary
**IEC** Importer-Exporter Code · **DGFT** Directorate General of Foreign Trade · **CBIC** Central Board of Indirect Taxes & Customs · **ICEGATE** Customs e-filing portal · **ITC(HS)** Indian Trade Classification (Harmonized System), 8-digit · **RoDTEP** Remission of Duties and Taxes on Exported Products · **RoSCTL** Rebate of State and Central Taxes and Levies (apparel/made-ups) · **AIR** All Industry Rate (Duty Drawback) · **EPCG** Export Promotion Capital Goods · **AA** Advance Authorisation · **RCMC** Registration-cum-Membership Certificate · **SCOMET** Special Chemicals, Organisms, Materials, Equipment and Technologies · **CBAM** EU Carbon Border Adjustment Mechanism · **FTA / CEPA / CETA / TEPA** trade agreements · **RoO** Rules of Origin · **GRI** General Rules of Interpretation (HS) · **EPM** Export Promotion Mission · **RAG** Retrieval-Augmented Generation · **DPDP** Digital Personal Data Protection Act 2023.

---

## 21. Sources
_All opened/checked 30 Nov 2026._
- Exports FY25: [commerce.gov.in Lok Sabha answer](https://www.commerce.gov.in/wp-content/uploads/2025/07/LSUSQ-No.-253.pdf) · [Newsonair (RBI revised)](https://www.newsonair.gov.in/indias-total-exports-rise-6-per-cent-to-all-time-high-of-824-9-billion-rbi/)
- MSME export share: [KNN India](https://knnindia.co.in/news/newsdetails/msme/msmes-account-for-4855-of-indias-merchandise-exports-in-fy25-government) · [Forvis Mazars — why ~99% of MSMEs don't export](https://www.forvismazars.com/in/en/insights/market-insights/why-99-of-msmes-don-t-export)
- Export Promotion Mission: [Business Today](https://www.businesstoday.in/latest/economy/story/cabinet-approves-rs-25060-crore-export-promotion-mission-to-boost-indias-global-trade-competitiveness-501951-2025-11-12)
- RoDTEP: [TaxGuru — extended to 31 Dec 2026](https://taxguru.in/dgft/rodtep-scheme-extended-december-31-2026-dta-aa-sez-eou-exports.html) · [EY — 50% cap](https://www.ey.com/en_in/technical/alerts-hub/2026/02/dgft-restricts-rodtep-benefits-to-50pc-of-notified-rates-and-value-caps-on-exported-products) · [DGFT RoDTEP page](https://www.dgft.gov.in/CP/?opt=RoDTEP)
- India–UK CETA: [ODI](https://odi.org/en/insights/historic-uk-india-trade-deal-enters-into-force-now-comes-implementation/) · [Business Today explainer](https://www.businesstoday.in/latest/economy/story/bt-explainer-india-uk-ceta-zero-duty-on-99-of-exports-137-services-sectors-opens-for-india-537679-2026-06-18)
- EU CBAM: [Down To Earth](https://www.downtoearth.org.in/economy/eus-carbon-rules-enter-implementation-phase-putting-indian-msmes-under-pressure) · [SteelOrbis / GTRI](https://www.steelorbis.com/steel-news/latest-news/gtri-eus-cbam-effective-january-1-likely-to-force-indian-steel-exporters-to-cut-prices-by-15-22-1427205.htm)
- Softlink Logi-Sys: [The Loadstar](https://theloadstar.com/ls_press_release/logi-sys-expands-its-edge-as-the-go-to-intelligent-cloud-platform-for-logistics/) · [ITLN](https://www.itln.in/technology/softlink-outlines-ai-led-logistics-automation-roadmap-at-iics-2025-1357525)
- Hackathon: LogiTHON 3.0 brochure (local: `~/Downloads/logitech broucher.pdf`) · [Unstop listing](https://unstop.com/hackathons/logithon-2026-softlink-global-ltd-1827287)
