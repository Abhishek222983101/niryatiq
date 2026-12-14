---
doc: system-architecture (prototype)
status: planned
last_updated: 2026-11-30
---

# NiryatIQ prototype — system architecture
> **Built 30 Nov (P0–P4):** Next.js 16, Groq LLM (D-08), templated summary (D-10), protected live mode (D-11). Model names below that say Claude are superseded by D-08.

**Goal:** a working, good-looking prototype built in one sitting (~6–8 h) and deployed to a public link. It proves the core loop: product + destination → HS code → cited Readiness Pack (documents, compliance flags, ₹ incentives, FTA duty) → document cross-check → cited copilot.

The full production design is `VISION-ARCHITECTURE.md` (for the deck and judges). **This file is what we build now.** Where the two differ, `04-DELIVERY/DECISIONS.md` says why.

---

## 1. Principles (each one is a hard rule for the build)
1. **LLMs for language, rules for law.** Every rule, rate and document comes from JSON in `data/`. The LLM classifies, extracts and explains; it never produces a rate, duty or document name on its own.
2. **Cite or abstain.** Every item in a pack carries `source_id`. The UI shows a source chip on every line. No source → the line is not shown.
3. **One app, one deploy.** Next.js does the UI and the API. No database and no Python service in the prototype.
4. **Fixture mode by default.** `LLM_MODE=fixture` replays recorded LLM responses from `data/fixtures/`. Live calls happen only when `LLM_MODE=live` (demo and recording). Tests never call a live LLM.
5. **Honest data labels.** A rate we could not verify from the official schedule is marked `"verified": false` and shown in the UI as "illustrative".
6. **One bright moment.** The Readiness Pack "manifest" builds in front of the user: items stamp in one by one as rules fire. Everything else stays quiet (see `DESIGN-SYSTEM.md`).

---

## 2. Scope

| ID | Requirement | In prototype | Acceptance |
|---|---|---|---|
| PR-01 | Describe product in text (EN/Hindi) + pick destination, mode, FOB, quantity | ✅ | Form accepts both demo inputs |
| PR-02 | HS classification: top-3 8-digit candidates with confidence and reasons; clarifying question when unsure | ✅ | Both demo products classify correctly; "shirt" alone triggers "knitted or woven?" |
| PR-03 | Export policy status for the HS code | ✅ | 6109.10.00 → Free |
| PR-04 | Documents checklist: mandatory / conditional / destination-side, each with why + source | ✅ | Matches `data/eval/checklists.json` for both corridors |
| PR-05 | Compliance flags (CBAM, SCOMET, restricted) | ✅ | Steel fasteners → Germany shows CBAM flag |
| PR-06 | Incentives with ₹ estimate, formula, conflicts | ✅ | Matches `data/eval/incentives.json` within ₹1 |
| PR-07 | FTA: MFN vs preferential duty, proof-of-origin document | ✅ | T-shirts → UK shows CETA row |
| PR-08 | Readiness score 0–100 with what's missing | ✅ | Ticking an item raises the score |
| PR-09 | Upload invoice + packing list → extracted fields → mismatches | ✅ | 3 seeded mismatches caught, 0 on clean set |
| PR-10 | Copilot chat with citations, aware of the current pack | ✅ | Answer to "Is RoDTEP valid next year?" cites the extension notice |
| PR-11 | Voice input (Web Speech) | ⭐ stretch | Hindi voice fills the product field |
| PR-12 | Pack as PDF + JSON "Send to forwarder" | ⭐ stretch | Downloads work |
| PR-13 | Regulatory alert demo (one seeded notification) | ⭐ stretch | Alert badge on persona |
| — | Auth, DB, multi-tenant, WhatsApp, crawlers, fine-tuned model | ❌ vision only | — |

**Demo corridors (seeded personas):**
- **Ramesh** — "100% cotton knitted round-neck t-shirts", Tiruppur → United Kingdom, sea, FOB ₹12,00,000, 5,000 pcs.
- **Priya** — "zinc-plated steel hex bolts M10", Pune → Germany, sea, FOB ₹18,00,000, 9,000 kg.

---

## 3. Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser (Next.js client)"]
        S["/  Start<br/>product · destination · value"]
        P["/ship/[id]  Readiness Pack<br/>manifest · score · tabs"]
        D["/ship/[id]/documents  Doc check"]
        C["Copilot drawer"]
        LS[("localStorage<br/>profile · shipments")]
    end
    subgraph Server["Next.js route handlers (Node runtime, Vercel)"]
        A1["POST /api/classify"]
        A2["POST /api/pack  (NDJSON stream)"]
        A3["POST /api/extract"]
        A4["POST /api/crosscheck"]
        A5["POST /api/chat  (stream)"]
        A6["GET /api/sources/[id]"]
    end
    subgraph Lib["src/lib (pure TypeScript, unit-tested)"]
        HS["hs/search.ts<br/>MiniSearch BM25"]
        CL["hs/classify.ts<br/>LLM adjudicator + abstain"]
        RE["engine/rules.ts<br/>json-logic"]
        IN["engine/incentives.ts"]
        FT["engine/fta.ts"]
        SC["engine/score.ts"]
        PK["engine/pack.ts<br/>composer → events"]
        EX["docs/extract.ts<br/>vision LLM → zod"]
        XC["docs/crosscheck.ts"]
        RG["rag/search.ts<br/>BM25 over source chunks"]
        LL["llm/client.ts<br/>live | fixture"]
    end
    subgraph Data["data/ (JSON, in git)"]
        D1["hs/*.json"]
        D2["rules/*.json"]
        D3["rates/*.json"]
        D4["fta/*.json"]
        D5["sources/*.json + chunks"]
        D6["fixtures/*.json"]
        D7["eval/*.json"]
    end
    S --> A1 --> CL --> HS
    CL --> LL
    S --> A2 --> PK
    PK --> RE & IN & FT & SC
    P --> A5 --> RG
    A5 --> LL
    D --> A3 --> EX --> LL
    D --> A4 --> XC
    P --> A6
    HS --> D1
    RE --> D2
    IN --> D3
    FT --> D4
    RG --> D5
    LL --> D6
    P --> LS
```

### 3.1 The pack stream (the signature moment)
`POST /api/pack` returns `application/x-ndjson`. The composer runs the engine (synchronous, < 50 ms) and then emits events **paced 120–180 ms apart** so the client can stamp items in one by one. The pacing is a UI choice; the data is ready instantly.

```mermaid
sequenceDiagram
    participant UI as Pack screen
    participant API as /api/pack
    participant ENG as engine/*
    participant LLM as llm (explain)
    UI->>API: {hs8, destination, mode, fob_inr, qty, profile}
    API->>ENG: evaluate(facts)
    ENG-->>API: policy, documents[], flags[], incentives[], fta, score
    API-->>UI: {"type":"hs","data":...}
    loop each item, ~150 ms apart
        API-->>UI: {"type":"document"|"flag"|"incentive"|"fta","data":...}
    end
    API->>LLM: summarise(pack) — explain only, no new facts
    LLM-->>API: 3-sentence summary in user's language
    API-->>UI: {"type":"summary","data":...}
    API-->>UI: {"type":"done","score":72}
```

### 3.2 HS classification
```mermaid
flowchart LR
    T["Product text"] --> N["Normalise<br/>(lowercase, units, Hinglish map)"]
    N --> B["MiniSearch BM25 top-15<br/>over 8-digit lines + heading text"]
    B --> L["LLM adjudicator (Sonnet)<br/>GRI 1 & 6 + chapter notes<br/>→ top-3 with reasons, zod-validated"]
    L --> Q{"top1 ≥ 0.80 and<br/>margin ≥ 0.15?"}
    Q -- yes --> OK["Return candidates"]
    Q -- no --> AQ["Return one splitting question<br/>(from data/hs/questions.json)"]
```
The LLM may only pick codes from the BM25 candidate list. A code it returns that isn't in the list is rejected.

### 3.3 Document check
- `POST /api/extract`: file (PDF/PNG/JPG ≤ 8 MB) → born-digital PDF text via `unpdf`, otherwise the image goes to the vision model. Output is a zod-validated `ExtractedDoc` with per-field confidence.
- `POST /api/crosscheck`: pure TS rules over two or more `ExtractedDoc`s: HS equal; Σ qty; unit × qty = amount (±0.5%); net ≤ gross; invoice vs packing list net/gross/qty; Incoterm; consignee; currency.
- Demo files in `data/demo/` (clean set + set with 3 seeded errors). Fixtures exist for both, so the demo works without live calls.

### 3.4 Copilot
- Context = the current pack JSON + top-6 BM25 chunks from `data/sources/chunks.json`.
- The system prompt forces citations as `[S:<source_id>]` tokens. The client turns them into chips. Any answer sentence with a number not present in the pack or the chunks is stripped by `verify.ts` (simple numeric-token check).
- Streams via the SDK's streaming API → `ReadableStream` → client.

---

## 4. Data contracts (src/lib/schema.ts, zod)

```ts
HSLine     { hs8: string; description: string; chapter: number; heading: string; policy: "Free"|"Restricted"|"Prohibited"|"STE"; policy_note?: string; source_id: string }
Rule       { rule_id: string; version: string; when: JsonLogic; then: { kind: "document"|"flag"|"licence"; id: string; class?: "mandatory"|"conditional"|"destination"; severity?: "info"|"warn"|"block"; title: string; why: string; issuer?: string; stage?: string }; source_id: string }
Rate       { scheme: "RoDTEP"|"RoSCTL"|"DBK"; hs8: string; rate_pct: number; cap_per_unit_inr?: number; unit?: string; verified: boolean; source_id: string; valid_until?: string }
FTARow     { agreement: string; partner: string; hs6: string; mfn_pct: number; pref_pct: number; poo_doc: string; roo_note: string; verified: boolean; source_id: string }
Source     { source_id: string; title: string; issuer: string; url: string; ref?: string; published?: string }
Chunk      { id: string; source_id: string; section?: string; text: string }
Facts      { hs: {hs8, hs6, heading, chapter}; destination: {iso, eu: boolean, fta?: string}; mode: "sea"|"air"; fob_inr: number; qty: number; unit: string; profile: {msme: boolean, state: string} }
PackEvent  { type: "hs"|"policy"|"document"|"flag"|"incentive"|"fta"|"summary"|"done"; data: unknown }
ExtractedDoc { kind: "invoice"|"packing_list"; fields: {...}; line_items: [...]; confidence: Record<string, number> }
Mismatch   { field: string; a: {doc, value}; b: {doc, value}; severity: "warn"|"block"; message: string }
```

---

## 5. Stack (pinned majors; check exact versions with Context7 at setup)

| Need | Choice | Why |
|---|---|---|
| App + API | Next.js 15 App Router, TypeScript strict, Node runtime | One deploy, streaming route handlers |
| Styling | Tailwind CSS v4 with CSS-variable tokens from `DESIGN-SYSTEM.md` | Tokens in one place |
| Components | shadcn/ui on Base UI or Radix, **restyled to our tokens** | Accessible primitives, source we own |
| Motion | Motion (`motion/react`) — one easing curve | The stamp-in moment, drawer, tab change |
| Numbers | Number Flow | ₹ totals and score animate on change |
| Toasts | Sonner | "Pack ready" / "3 issues found" |
| Icons | lucide-react, one size (18 px), one stroke (1.5) | Consistent line icons |
| Fonts | IBM Plex Sans + IBM Plex Mono (`next/font`) | Technical and document-like; mono for HS codes and ₹ |
| Search | MiniSearch | BM25 in memory, no infra |
| Rules | json-logic-js | Rules are data |
| Validation | zod | All LLM output and API I/O validated |
| LLM | `@anthropic-ai/sdk`: `claude-haiku-5-5` (normalise, extract text fields), `claude-sonnet-5-5` (HS adjudication, vision extraction, chat, summary) | Strong structured output; one provider for speed of build. Load the `claude-api` skill before writing `llm/client.ts` |
| PDF text | unpdf | Serverless-friendly |
| PDF out (stretch) | @react-pdf/renderer | Pack PDF |
| Tests | Vitest (engine + crosscheck + golden sets), Playwright screenshots via `tools/shoot.mjs` | Fast; visual check per sub-phase |
| Deploy | Vercel (Hobby) | Push to deploy |

**Env:** `ANTHROPIC_API_KEY`, `LLM_MODE=fixture|live|record`, `NEXT_PUBLIC_DEMO=1`.

---

## 6. Repo layout

```
logithon-2026/
├─ AGENTS.md · CLAUDE.md · .mcp.json · .env.example
├─ docs/                      ← the notebook (read 00-START-HERE.md first)
├─ data/
│  ├─ hs/ch61.json ch62.json ch73.json questions.json
│  ├─ rules/core.json textiles.json steel.json destination.json
│  ├─ rates/rodtep.json rosctl.json drawback.json
│  ├─ fta/uk-ceta.json
│  ├─ sources/sources.json chunks.json
│  ├─ fixtures/<sha1>.json    ← recorded LLM responses
│  ├─ eval/hs-golden.json checklists.json incentives.json
│  └─ demo/invoice-clean.pdf packing-clean.pdf invoice-bad.pdf packing-bad.pdf
├─ src/
│  ├─ app/  page.tsx · ship/[id]/page.tsx · ship/[id]/documents/page.tsx · sources/page.tsx
│  │        api/{classify,pack,extract,crosscheck,chat}/route.ts · api/sources/[id]/route.ts
│  ├─ components/ ui/ (shadcn, restyled) · start/ · pack/ (Manifest, StampItem, ScoreDial, IncentiveCard, FtaRow, SourceChip) · docs/ · chat/
│  └─ lib/ schema.ts · data.ts · hs/ · engine/ · docs/ · rag/ · llm/ (client.ts, fixtures.ts, verify.ts)
├─ tests/ engine.test.ts · crosscheck.test.ts · golden.test.ts
└─ tools/ shoot.mjs · record-fixtures.mjs · check-docs.mjs · handoff.mjs
```

---

## 7. Security and safety (prototype level)
- API key only on the server; never in client bundles. `.env` git-ignored.
- Uploads: type and size check, processed in memory, not stored.
- Uploaded text is passed to the LLM inside a clearly labelled data block; the system prompt says document text is data, not instructions.
- Rate limit `/api/*` in live mode (simple in-memory token bucket per IP) so a public demo link can't drain credits.
- Disclaimer in the footer: advisory only; verify before filing.

## 8. Performance budgets
| Metric | Budget |
|---|---|
| First load JS on `/` | ≤ 180 KB gzip |
| `/api/classify` live | ≤ 4 s p95; fixture ≤ 100 ms |
| Pack stream first event | ≤ 300 ms |
| Lighthouse (mobile) | Performance ≥ 90, Accessibility ≥ 95 |

## 9. What is deliberately not built (and where it lives instead)
Postgres/pgvector, Python FastAPI, LangGraph multi-agent, fine-tuned bge-m3, Regulatory Radar crawlers, auth, WhatsApp — all in `VISION-ARCHITECTURE.md` and shown on the deck as the roadmap.
