---
doc: landing-spec
purpose: The finale landing page, header, footer and site pages, section by section: copy, component, animation, props, data, reduced-motion behaviour, the port manifest from Bunker / round 1, the 21st component map, and acceptance checks.
status: active (finale)
owner: Abhishek
last_updated: 2026-12-12
reads_with: [DESIGN-SYSTEM.md, ../07-FINALE/12-ROUND-2-DECISIONS.md §7]
---
# NiryatIQ: landing and site spec (finale)

## 0. How to use
Build sections in the order of §3, one sub-phase each (BUILD-PLAN P11). For each: port or fetch the component (§1, §4), restyle to tokens, wire the data, check reduced motion, screenshot 390 + 1440. Copy in §3 is final unless the owner changes it; do not improvise marketing text (DESIGN-SYSTEM §1.1 rule 4).

## 1. Port manifest
| Target file (logithon-2026) | Source | Action |
|---|---|---|
| `src/components/landing/Reveal.tsx` | `~/bunker/apps/web/components/landing/Reveal.tsx` | copy |
| `src/components/landing/StoryPanel.tsx` | Bunker `components/landing/StoryPanel.tsx` | copy, then edit content + live props |
| `src/components/landing/Scenes.tsx` | Bunker `components/landing/Scenes.tsx` | copy |
| `src/components/landing/Terminal.tsx` | Bunker `components/landing/Terminal.tsx` | copy, edit tabs |
| `src/components/landing/sections/*.tsx` | Bunker `LandingSections.tsx` (JudgePath, ForAgents, Faq, FinalCta patterns) | edit into one file per section |
| `src/components/kit/index.tsx` | Bunker `components/kit/index.tsx` | copy (DataTag kinds: `live` / `demo` / `estimate` / `unverified`, label "verified:false", D-F35) |
| `src/components/ui/CornerFrame.tsx`, `DotGrid.tsx` | Bunker `components/ui/` | copy |
| `src/components/site/SiteHeader.tsx`, `headerNav.ts` | Bunker `components/site/` | edit (our nav, keep keyboard dropdown logic) |
| `src/components/guide/{PageGuide,TourBar}.tsx`, `src/content/guides.ts`, `src/components/guide/tour.ts` | Bunker `components/guide/`, `content/guides.ts` | edit content |
| `src/lib/ui/live.ts` | Bunker `lib/ui/live.ts` | copy (`useLive(url, ms)`) |
| `src/app/globals.css` utilities | Bunker `app/globals.css` (`.sec-pad .h-xl .h-lg .lead .reveal-pre/.reveal-in .fade-up .pop-in .stamp-in .pulse-dot .dg-fill .dg-wire-live main#main` transition, reduced-motion block) | merge; keep our tokens |
| `src/components/landing/pipeline-hero.tsx` | round 1 (21st "RevOps Pipeline Hero", wrapcoders) | **props only**; node ids are fixed by the path layout |
| `src/components/landing/halftone-wordmark-footer.tsx` | round 1 (21st "Halftone Wordmark Footer") | props only |
| `src/components/landing/Frame.tsx`, `Faq.tsx`, `FinalCta.tsx` | round 1 | edit content; remove the blurred glow from FinalCta |
| `HowItWorks`, `HubDiagram`, `TrustBeam`, `ink-orbit-features`, `Pricing`, `RulebookChangelog`, `PackPreview`, `WhatYouGet`, `globe`, `ProductDiagrams` | round 1 | drop from the landing (files stay; imports removed) |
| `src/app/(site)/pricing`, `product` | round 1 | move to `archive/r1-app/` (P0.2) |

## 2. Header and footer

**Header** (`SiteHeader`, sticky, 64 px, transparent → `bg/85 + blur + hairline` after 8 px scroll): mark + "NiryatIQ" · nav: **Product ▾** (Live desk → `/app/s/SHP-118` · Inbox → `/app/inbox` · Ask → `/app/ask` · Radar → `/app/radar`; each with a one-line hint) · **Proof** → `/proof` · **Developers ▾** (Quickstart · API reference · Webhooks · Panel · MCP → `/docs/*`) · **Trust** → `/trust` · right: theme toggle, primary button **"Open the live desk"** → `/app/s/SHP-118` (the tour starts only from `/app?tour=1`, D-F28). Mobile: right sheet (Base UI Dialog) with the same groups. Active link: 1 px underline.

**Footer** (`halftone-wordmark-footer`, cursor-reactive dots, sleeps off-screen, static under reduced motion): wordmark `niryatiq`; palette from tokens (`surface-2` background, `ink` dots, `signal` warm); meta line **"AI reads. Code decides. You approve."**; status line "Demo data · rates marked verified:false are unverified · LogiTHON 3.0 · PS 2". Columns: **Product** (Live desk, Inbox, Ask, Deadline radar, Masters) · **Proof** (Measured results, HS model card, W&B report, Honest limits) · **Developers** (Quickstart, API reference, openapi.json, llms.txt, Panel, MCP, Exchange package) · **Project** (Problem statement, UI credits; "GitHub repo" only once the owner gives a public URL, Q-F11). "Back to top" link. No AI attribution (AGENTS Never).

## 3. Landing sections (order, copy, component, motion, data)
Every band: `<Frame id tone>` + `.sec-pad` + `<Reveal>`; alternate `tone="muted"`.

| # | id | Headline / copy (final) | Component | Motion (reduced-motion fallback) | Data |
|---|---|---|---|---|---|
| 1 | `hero` | H1 **"Every shipment has one truth."** Sub: "NiryatIQ reads the buyer's order, the invoice, the packing list and the supplier's bill, in any format. It finds where they disagree, tells you what to fix and why, and writes the rest from one verified record. Inside XportPRO, through an API." CTAs: **Open the live desk** / Read the API | `PipelineHero` props: sources (ids fixed: `salesforce`→"Buyer email · PO", `intercom`→"Invoice · PDF", `segment`→"Packing list · Excel", `mailchimp`→"Supplier bill · photo", `snowflake`→"LC · MT700"); destinations (`slack`→"Pack · CI PL SI", `linkedin`→"CHA · Exchange package", `hubspot`→"Owner · phone approval", `salesforce-dest`→"Repository · search"); `connectLabel="Read"` `syncLabel="Verify"`; presets: "Is SHP-118 ready?" · "What is blocking it?" · "What did we ship to Japan?" | animated wires + pulses (static wires, no pulses) | presets answer from `GET /api/v1/shipments/SHP-118` (30 s) and `/ask` recorded answer |
| 2 | `reads` | Eyebrow "Reads what you already get" | `Marquee` (Magic UI, pause on hover, edge mask) pills: PDF invoices · Excel packing lists · phone photos · email bodies · MT700 letters of credit · GST invoices · supplier bills · booking confirmations · CHA checklists · WhatsApp | 40 s marquee (static wrapped row) | – |
| 3 | `problem` | **"One fact. Nine papers. One typo."** Lead: "The same 20-odd facts are typed again on every document. When one paper says 4,800 and the others say 5,000, customs stops the shipment or the bank refuses to pay." | **Scroll-stacking cards** (21st #44650, gsap ScrollTrigger): 9 paper cards (PO, PI, CI, PL, SI, GST invoice, supplier bill, LC, CHA checklist) stack; "5,000 pcs" highlights in each; the PL card shows 4,800 and turns `v-mismatch` with the label "No match" | scroll-scrubbed (static 3×3 grid with the PL card marked) | static fixture copy, `DataTag demo` |
| 4 | `how` | **"Read. Check. Fix. Send."** | `StoryPanel` (4 tabs, autoplay 3.2/2.8/3.0/3.0 s when in view, progress bar, replay): **Read**: evidence box on an Excel cell ("Gross 1,840 kg · Packing list · cell H14", D-F27) · **Check**: mini matrix with 4 verdicts · **Fix**: resolver card "Accept 1,840 kg: the packing list is weighed at the factory" · **Send**: pack list + phone caption "haan, bhej do" → green stamp | autoplay only in view (no autoplay; tabs clickable) | footer line per step from live readiness: blockers, ₹ at risk |
| 5 | `confirm` | **"Confirm before you commit."** Lead: "UPI shows the payee's name before you pay. NiryatIQ shows every value and where it came from before anything is generated or sent." | `CornerFrame` with 4 animated rows: `buyer.name` Match · `ship.port_loading` "Tuticorin" vs "INTUT" Close match · `totals.gross_kg` 1,840 vs 1,480 No match · `exporter.ad_code` Unavailable; + `ProofChip`s RBI name look-up (Apr 2025), Pay.UK Confirmation of Payee | rows stamp in sequence on view (all shown) | fixture |
| 6 | `sits` | **"Inside XportPRO. Ahead of the CHA."** Lead: "We don't replace XportPRO or the customs broker's tools. We make the data that flows between them right, and hand it over as structured data instead of PDFs." | **Animated beam** (21st #34961, rewrite to `motion/react`): left XportPRO stages 02–06 → centre NiryatIQ → right "Logi-Sys Exchange → CHA (AI Workbench side)"; return beam "checklist back" | beams flow (static lines) | – |
| 7 | `stages` | **"Seven stages. One assistant beside each."** | **Scroll timeline** (21st #35029): 02 Order: "Reads the PO from the email body" · 03 Pre-shipment: "Checks CI, PL, SI against the order and the LC" · 04 Customs: "Hands the CHA a structured package, then checks what comes back" · 05 Shipment: "Watches cut-offs and LC dates" · 06 Post-shipment: "Puts RoSCTL / RoDTEP / drawback on the shipping bill, watches the 31 Dec RoDTEP end" · 07 Reporting: "Answers 'what did we ship to Japan?' from your own records" · 01 Setup: "Learns your masters once" | line fills on scroll (static list) | – |
| 8 | `proof` | **"Measured, not claimed."** | `KpiStrip` of 4 `Stat` + `NumberTicker`: planted errors caught (n/n) · fields read correctly (%) · HS model top-3 at HS6 (%) · median time email → findings (s); each with `DataTag` + "how measured" link | ticker counts up once in view (final number shown) | **only** `evals/reports/*.json`, `ml/reports/hs-v1.json` (static import; a report with `status: "pending"` shows "pending" + `DataTag`, never a number, D-F30) |
| 9 | `model` | **"We trained our own HS classifier."** Lead: "Tens of thousands of public customs rulings, a small model fine-tuned on our GPU, tested on rulings it never saw and on Indian exporter descriptions. Here is how it compares." | bar chart (dataviz) TF-IDF baseline · frozen embeddings · LLM only · **niryat-hs-v1**, with CI whiskers; links: model card, W&B report, JSON | bars grow once (static) | `ml/reports/hs-v1.json` (chart hidden, "Model report pending" line + link to /proof while `status` is `pending`) |
| 10 | `developers` | **"Plug it in with an API key."** | `Terminal` tabs: `curl` (POST /documents) · `panel` (script tag + element) · `webhook` (verify signature, Node) · `mcp` (tools/list); one-liners + chips openapi.json · llms.txt · /docs | typing animation < 2.5 s (full text) | real snippets from `/docs` |
| 11 | `judge` | **"Try it in two minutes."** | `JudgePath`: 6 cards: Open SHP-118 → click a red cell → accept a fix → generate the pack → ask about Japan → open /proof; big CTA "Start the tour" → `?tour=1` | hover only | – |
| 12 | `faq` | **"Straight answers."** | `Accordion`: Is this just OCR? · Does it file with customs? · What if the AI reads a value wrong? · How does it plug into XportPRO? · Which numbers are verified? · Where is my data? | open/close 200 ms | answers in `src/content/faq.ts` (≤ 60 words each, honest lines from 10 §12) |
| 13 | `cta` | Ink panel: **"Is your next shipment ready?"** + "Open the live desk" + "Drop your own documents" (→ `/app?new=1`) + 3 chips (SHP-118 · SHP-119 · SHP-120) | `FinalCta` (DotGrid, no glow) | none | – |

## 4. 21st component map (fetched 12 Dec to `~/.cache/21st-library/`; wishlist `21st-wishlist.txt`)
| 21st id | Name | Used in | Integration notes |
|---|---|---|---|
| 44650 | Scroll-stacking cards | landing §3 | needs `gsap` + ScrollTrigger; register plugin client-side only; kill on unmount |
| 34961 | Animated beam | landing §6 | framer-motion → `motion/react` |
| 35029 | Scroll timeline | landing §7 | restyle to hairlines |
| 39009 | Alignment matrix | `TruthMatrix` | re-skin cells to the 4 verdicts |
| 45627 | Document viewer | `EvidenceDrawer` | add highlight-box overlay |
| 45484 | Diff viewer | `Resolver` | value diff only |
| 29318 | Agent activity | `LiveDesk` | helpers missing → rewrite as one file |
| 48093 | Verification steps | `PackList` | framer-motion → `motion/react` |
| 49008 | Run check | value check card | – |
| 47826 | Upload queue | `UploadQueue` | – |
| 48048 | Support inbox | `InboxList` | – |
| 6474 | iPhone mockup | `PhoneMirror` | captions inside the screen |
| library 18045, 8205, 47840, 47715, 25163, 2075, 23604, 39966 | dropzone, status tracker, KPI card, interval timeline, audit log, command palette, records table, table toolbar | DESIGN-SYSTEM §6 | already in the local library |
Licence of each: check the source page before publishing; credit links in `/trust#credits` and README "UI credits" (Q-F09).

## 5. Site pages
- **/proof**: `PageHeader` "Measured results" · sections: Findings (recall table per rule on A/B/C + controls) · Extraction (accuracy by format and entity group, grounding rate) · Latency · HS model (bars + CI, selective accuracy curve, confusions, W&B report link, model card) · "How we measured" (commands, dataset licences, attribution). Every number from a report; `pnpm check:proof`.
- **/trust**: honest limits (ML-PIPELINE §10, THREAT-MODEL §4), sources list from `08-SOURCES`, every `verified:false` rate/rule (generated from `data/rates`, `data/rules`), UI credits, data handling.
- **/docs**: Quickstart (5 steps with curl), API reference (from `/openapi.json`), Webhooks (events + verification code), Panel, MCP, Exchange package (schema), Errors. Markdown in `src/content/docs/*.md` (written by T3 in P10.5; T2 builds the `/docs/[slug]` renderer and the nav, and shows "Coming soon" for a missing slug, D-F23), also served raw (for agents) and indexed in `/llms.txt`.

## 6. Remove (leftover check)
After P11: `rg -n -i "pricing|globe|rulebook|ink-orbit|hubdiagram|trustbeam" src/app/(site) src/components/landing --glob '!*.bak'` returns only files not imported anywhere; `rg -n -i "bunker|hedera|ens|bloxchain|threat level|agent economy" src` returns nothing (port leftovers).

## 7. Acceptance (L-01…L-12)
| Id | Check |
|---|---|
| L-01 | 13 sections render in order at 390 and 1440 with no horizontal scroll (`shoot.mjs` screenshots looked at) |
| L-02 | Every number on the landing comes from a report or the API (`pnpm check:proof`) and has a `DataTag` |
| L-03 | `REDUCED=1` screenshots show final frames; no autoplay; StoryPanel tabs still work |
| L-04 | Hero presets return live answers from the deployed API |
| L-05 | Header dropdowns work by keyboard (Tab, Enter, arrows, Esc) |
| L-06 | Footer canvas sleeps off-screen (no rAF when not visible; checked in the Performance panel once) |
| L-07 | Lighthouse mobile: LCP ≤ 2.0 s, CLS < 0.05, a11y ≥ 95 |
| L-08 | axe: 0 serious / critical |
| L-09 | `npx impeccable detect` clean on `/`, `/proof`, `/docs` |
| L-10 | No banned words (`rg -n -i "seamless|unlock|supercharge|revolution|all-in-one|AI-powered|next-gen" src`) |
| L-11 | §6 leftover greps clean |
| L-12 | UI credits present for every 21st / Magic UI component used |
