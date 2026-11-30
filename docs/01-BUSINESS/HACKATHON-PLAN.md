# NiryatIQ — Hackathon Plan & Build Plan
LogiTHON 3.0 · PS #2 · 24-hour hackathon · **12–13 Dec 2026**, Atharva University, Malad (W), Mumbai · Team of 2–4 · Prize pool ₹3,00,000 (2 winners × ₹1 L, 2 runners-up × ₹50 k)

Companion docs: `03-SYSTEM/VISION-ARCHITECTURE.md` (the what and why) · `01-BUSINESS/PITCH-PPT-CONTENT.md` (deck) · `01-BUSINESS/VIDEO-SCRIPT.md` (pitch video).

---

## 1. Open questions — get answers first
| # | Question | Who asks | Where |
|---|---|---|---|
| Q1 | Round-1 deadline, slide template and video length for **LogiTHON** (we're using the Quasar 5.0 template structure until confirmed) | Leader | Unstop page "Rounds" tab, or email logithon@softlinkglobal.com / +91 73045 64802 |
| Q2 | Is pre-hackathon code allowed, or only research/data/design? | Leader | Same |
| Q3 | Are paid AI APIs allowed / provided? Is internet available at venue? | Leader | Same |
| Q4 | Judging criteria and weightage | Leader | Same |

Until answered, assume: **no pre-written app code** before 12 Dec; research, datasets, designs and docs are fine.

---

## 2. Team roles (4 people)

| Role | Owns | Hackathon-day focus | Pre-hack focus |
|---|---|---|---|
| **R1 — AI/ML lead** | HS classifier, RAG, agents, verifier | M2, M6, §8 of arch | Collect HS data, build golden sets, test prompts |
| **R2 — Backend & rules** | FastAPI, rules engine, incentive calc, DB | M3, M4, API | Encode rules for the 2 demo corridors as JSON (data, not code) |
| **R3 — Frontend & UX** | Next.js app, Readiness Pack UI, voice | M1 UI, pack screen, chat UI | Figma screens, component list |
| **R4 — Docs, data & pitch** | PPT, video, DocAI test docs, demo script | M5 test set, final demo, pitch | PPT + video (round 1), sample invoices with seeded errors |

With 3 people: R4's work splits between R1 (data) and R3 (deck).

---

## 3. Timeline to the hackathon

```mermaid
gantt
    title NiryatIQ — road to LogiTHON
    dateFormat YYYY-MM-DD
    section Round 1 submission
    Read docs, assign roles            :a1, 2026-11-30, 1d
    Deck draft (own words)             :a2, 2026-12-01, 2d
    Figma mock screens for deck/video  :a3, 2026-12-01, 2d
    Pitch video record + edit          :a4, 2026-12-03, 2d
    Review + submit                    :milestone, a5, 2026-12-05, 0d
    section Pre-hack prep (no app code)
    Collect sources (DGFT, CBIC, FTA)  :b1, 2026-12-02, 4d
    Golden sets (HS, checklist, ₹)     :b2, 2026-12-04, 4d
    Rules as JSON for 2 corridors      :b3, 2026-12-05, 4d
    Sample docs with seeded errors     :b4, 2026-12-06, 3d
    Dry-run the 24h plan on paper      :b5, 2026-12-10, 1d
    section Hackathon
    24-hour build                      :crit, c1, 2026-12-12, 1d
    Judging                            :milestone, c2, 2026-12-13, 0d
```
_Round-1 deadline of 5 Dec is a placeholder until Q1 is answered._

### 3.1 Round-1 checklist (deck + video)
- [ ] Everyone reads `03-SYSTEM/VISION-ARCHITECTURE.md` §1–§5 (30 min)
- [ ] R4 + R3: build deck from `01-BUSINESS/PITCH-PPT-CONTENT.md`, **rewrite in own words**
- [ ] R3: 3 Figma screens (Profile → Readiness Pack → Document check) for deck and video
- [ ] R4: record video from `01-BUSINESS/VIDEO-SCRIPT.md` (1–2 min), upload, set "anyone with link"
- [ ] Leader: final review against template rules, file name `TeamName_PS2_NiryatIQ`, submit

### 3.2 Pre-hack prep (data and research only)
- [ ] **Sources folder** `data/sources/`: FTP 2023 + HBP PDFs, ITC(HS) Schedule 2 export policy, RoDTEP Appendix 4R, RoSCTL schedule, Drawback AIR schedule, Customs Tariff chapters 61, 62, 72, 73, 76, UK CETA tariff schedule + rules-of-origin chapter, EU CBAM regulation summary, SCOMET Appendix 3
- [ ] **Golden sets** `data/eval/`: 100 product descriptions → HS8 (focus Ch. 61/62/73/10/09), 10 corridor checklists, 10 incentive calculations by hand
- [ ] **Rules JSON** `data/rules/`: ~40 rules covering the two demo corridors + generic mandatory docs
- [ ] **Demo docs** `data/demo/`: 1 clean invoice + packing list, 1 set with 3 seeded mismatches
- [ ] Accounts ready: GitHub org, Vercel, Supabase, Railway, LLM API key, Langfuse (all free tiers)

---

## 4. MVP scope for the 24 hours

**Two demo corridors** (one happy path, one risk path):
1. **"Ramesh" — cotton knitted T-shirts, Tiruppur → UK, sea, FOB ₹12 lakh.** Shows: HS 6109.10, Free policy, document checklist, AEPC RCMC, proof of origin under India–UK CETA, RoSCTL vs RoDTEP conflict, Drawback, UK duty saving under CETA, invoice/packing-list mismatch catch, Tamil voice.
2. **"Priya" — steel fasteners, Pune → Germany, sea.** Shows: HS Ch. 73, **CBAM red flag** with data checklist, RoDTEP at the 2026 50% cap.

| In MVP (P0) | Stretch (P1) | Roadmap only (P2) |
|---|---|---|
| Profile, HS classify, Readiness Pack, incentives ₹, FTA duty, DocAI cross-check, cited chat, score | Voice, Hindi/Tamil UI, PDF drafts, Regulatory Radar demo alert, pack JSON handoff | WhatsApp, Logi-Sys live integration, analytics dashboard |

---

## 5. 24-hour build plan — phases and sub-phases

**Difficulty ranking** (hardest first): ① P3 Compliance + incentive engine ② P2 HS classifier ③ P5 DocAI cross-check ④ P4 Copilot + RAG ⑤ P6 Frontend pack ⑥ P1 Skeleton ⑦ P7 Polish. We *start* the hard ones early in parallel but *build* in dependency order so nothing breaks.

```mermaid
gantt
    title 24-hour build (hour 0 = hackathon start)
    dateFormat HH:mm
    axisFormat %H:%M
    section All
    P1 Skeleton + DB + deploy      :p1, 00:00, 2h
    section R2 Backend
    P3 Rules + incentive engine    :crit, p3, 02:00, 7h
    P8 Pack composer API           :p8, 09:00, 3h
    section R1 AI/ML
    P2 HS classifier               :crit, p2, 02:00, 6h
    P4 RAG + copilot agents        :p4, 08:00, 6h
    section R4 Data/Docs
    P5 DocAI extract + cross-check :p5, 02:00, 8h
    section R3 Frontend
    P6 UI: profile, pack, chat     :p6, 02:00, 12h
    section All
    Integration freeze             :milestone, m1, 14:00, 0h
    P7 Polish, voice, i18n, demo   :p7, 14:00, 6h
    Rehearse pitch x3              :p9, 20:00, 3h
    Buffer                         :p10, 23:00, 1h
```

### P1 — Skeleton, DB, deploy (H0–H2) · difficulty ★☆☆☆☆ · all
| Sub-phase | Steps | Done when |
|---|---|---|
| 1.1 Repo | Monorepo: `apps/web` (Next.js 15 + TS + Tailwind + shadcn), `services/ai` (FastAPI + uv), `data/`, `infra/`. Shared `.env.example` | Both apps run locally |
| 1.2 DB | Supabase project; run schema from arch §9.3; enable `vector` extension; seed `hs_codes`, `schemes`, `scheme_rates`, `fta_tariffs` for demo chapters | `select count(*)` works on each table |
| 1.3 Contracts | Pydantic models for `ReadinessPack`, `HSCandidate`, `Requirement`, `Incentive`; generate TS types (openapi-typescript) | Web imports typed client |
| 1.4 Deploy | Web → Vercel, AI → Railway; health checks | Public URLs live by H2 |

### P2 — HS classifier (H2–H8) · difficulty ★★★★☆ · R1
| Sub-phase | Steps | Done when |
|---|---|---|
| 2.1 Index | Embed all 8-digit descriptions for demo chapters (+ chapter/heading text) with bge-m3 → pgvector; also a Postgres full-text index | Query returns sensible top-20 |
| 2.2 Attribute extraction | Small LLM call: product text → `{material, construction, use, form, gender?}` JSON | Works on 10 golden examples |
| 2.3 Retrieve + rerank | Hybrid (FTS + vector, RRF) → bge-reranker top-5 | Top-3 contains right code on ≥ 80% of golden set |
| 2.4 Adjudicate | LLM with GRI rules + chapter notes picks top-1 among top-5, returns reasons; confidence = calibrated mix of reranker score + LLM vote | Returns code + reasons + confidence |
| 2.5 Abstain | If conf < 0.80 or margin < 0.15 → generate a splitting question | "knitted or woven?" appears for ambiguous shirt |
| 2.6 Eval | Script runs golden set → Top-1/Top-3 table printed | **Numbers on a slide** (real, measured) |
_If fine-tuning time exists pre-hack (allowed as research?), train bge-m3 with sentence-transformers MNRL on synthetic pairs; otherwise ship zero-shot + rerank and show fine-tuning in roadmap._

### P3 — Compliance rules + incentive engine (H2–H9) · difficulty ★★★★★ · R2
| Sub-phase | Steps | Done when |
|---|---|---|
| 3.1 Rule evaluator | `json-logic` evaluator; rule loader from `data/rules/*.json`; each result carries `rule_id`, `source_id` | Unit tests on 10 rules pass |
| 3.2 Context builder | Build facts: `hs.chapter/heading/hs8`, `destination.*` (EU member? FTA partner? requires_phyto?), `mode`, `profile.msme`, `fob_inr` | Facts JSON logged per request |
| 3.3 Policy lookup | `hs_codes.export_policy` + conditions | 6109.10.00 → Free |
| 3.4 Documents + risks | Run rules → Mandatory / Conditional / Destination docs; risk flags (CBAM, SCOMET, MRL) | Both demo corridors match golden checklist |
| 3.5 Incentives | Per scheme: eligibility rules → `min(rate × FOB, cap × qty)`; apply 2026 RoDTEP 50% cap outside Ch. 1–24; exclusivity (RoSCTL vs RoDTEP) | Matches hand-computed ₹ within ₹1 |
| 3.6 FTA | `fta_tariffs` lookup MFN vs preferential → buyer saving; RoO summary + proof-of-origin doc | T-shirt → UK shows duty before/after CETA |
| 3.7 Score | Readiness score = weighted completion of required items − penalties for red flags | Score moves when items are ticked |

### P4 — RAG + Copilot agents (H8–H14) · difficulty ★★★☆☆ · R1
| Sub-phase | Steps | Done when |
|---|---|---|
| 4.1 Ingest | Parse source PDFs (pymupdf) → structure-aware chunks with `source_id, section, page, effective_from` → embed → pgvector | ~2–5k chunks searchable |
| 4.2 Hybrid search | FTS + vector + RRF + rerank; filter by effective date | "RoDTEP extension" finds Notif. 41/2026-27 |
| 4.3 LangGraph | Nodes: router → (hs / compliance / incentive / doc / research tools) → verifier → answer. State holds shipment + profile | Multi-turn chat works |
| 4.4 Verifier | Every sentence with a claim must cite a chunk/rule; every number must match a tool output; else regenerate or abstain | Hallucinated number is blocked in a test |
| 4.5 Streaming | SSE from FastAPI → web | Tokens stream; citations render as chips |

### P5 — Document Intelligence (H2–H10) · difficulty ★★★★☆ · R4 (+R1 support)
| Sub-phase | Steps | Done when |
|---|---|---|
| 5.1 Upload | Signed upload to storage; type check; size limit 10 MB | File lands, row created |
| 5.2 Extract | Born-digital PDF → text; image/scan → PaddleOCR; vision-LLM with strict JSON schema → fields + confidence | Demo invoice fields ≥ 90% correct |
| 5.3 Cross-check | Rules: HS equal across docs; Σ line qty = total; unit × qty = amount; net ≤ gross weight; invoice vs packing list weights/qty; Incoterm and consignee match | All 3 seeded mismatches caught, 0 false alarms on clean set |
| 5.4 Draft PDF (P1) | Jinja HTML templates → WeasyPrint → invoice + packing list | PDF downloads |

### P6 — Frontend (H2–H14) · difficulty ★★★☆☆ · R3
| Sub-phase | Steps | Done when |
|---|---|---|
| 6.1 Shell | Layout, nav, language switcher, theme tokens from deck (navy/saffron/teal) | Matches deck look |
| 6.2 Profile wizard | 4 steps, validation, autosave | Profile saved |
| 6.3 New shipment | Product text/photo, destination, mode, value; HS card with breadcrumb + confidence + question flow | Corridor 1 flows to pack |
| 6.4 Readiness Pack | Score ring; tabs: Documents · Compliance · ₹ Incentives · FTA · Sources; each item has "why" + citation chip | Both corridors render |
| 6.5 Doc check | Drag-drop, extracted fields table, mismatch highlights | Seeded errors shown red |
| 6.6 Chat | Side panel, streaming, citation chips open source page | Q&A with citations |

### P7 — Polish (H14–H20) · difficulty ★★☆☆☆ · all
- 7.1 Voice: Web Speech API in/out (hi-IN, ta-IN, en-IN)
- 7.2 i18n strings for Hindi + Tamil on main screens
- 7.3 Regulatory Radar demo: one "new notification" event → alert badge on Ramesh's profile
- 7.4 Pack PDF + JSON "Send to forwarder" button
- 7.5 Empty/error/loading states; mobile check at 360 px
- 7.6 Seed data reset button for repeatable demo

### P8 — Integration freeze & rehearsal (H14 freeze, H20–H24)
- H14: **feature freeze** — only bug fixes after this
- H20–H23: rehearse demo 3× with a timer; record a backup screen video of the full demo in case Wi-Fi dies
- H23–H24: buffer; sleep in shifts earlier (two people rest H16–H19 while two polish)

---

## 6. Demo script (3 min, at the venue)
| Time | Show | Say |
|---|---|---|
| 0:00 | Title + problem stat | "Half of India's goods exports come from MSMEs, but only about 1% of MSMEs export at all…" |
| 0:20 | Ramesh speaks in Tamil: t-shirts to UK | "He just describes his product, by voice, in his language." |
| 0:40 | HS card 6109.10.00 + confidence + reasons | "We classify to 8 digits and show why." |
| 1:00 | Readiness Pack: docs, CETA proof of origin, ₹ incentives, UK duty saving | "Every line is cited; every number comes from the official table." |
| 1:40 | Upload invoice + packing list → 3 mismatches | "This is what customs would have queried." |
| 2:10 | Priya: steel fasteners → Germany → CBAM red flag | "Same engine, different corridor, a real 2026 risk." |
| 2:30 | Chat: "Is RoDTEP still valid next year?" → cited answer with expiry | "Cite-or-abstain — it tells you the rule as of today." |
| 2:45 | Architecture + "Send to forwarder" | "And it hands a clean pack to the forwarder's system — like Logi-Sys." |

## 7. Judge Q&A prep
| Likely question | Answer core |
|---|---|
| How do you stop hallucinations? | Rules decide, LLM explains; numbers only from tools; verifier; cite-or-abstain |
| How accurate is HS classification? | Show measured Top-1/Top-3 on our golden set; abstain + question when unsure |
| What if rules change? | Regulatory Radar, versioned rules, expiry on schemes, human review |
| Why not just ChatGPT? | No citations, stale, no ₹ calc, no doc cross-check, no rules audit trail |
| Business model? | Freemium MSMEs, broker seats, API for ERPs (Logi-Sys) and councils |
| Data privacy? | DPDP Act aligned, India region, encryption, RLS |
| How does it fit Softlink? | Pre-booking compliance layer feeding the forwarder ERP |
