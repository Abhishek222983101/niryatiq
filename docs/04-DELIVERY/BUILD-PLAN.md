---
doc: build-plan (prototype)
status: live checklist
last_updated: 2026-11-30
---

# NiryatIQ prototype — build plan
> **Status 30 Nov:** P0–P4 done and live at https://niryatiq-six.vercel.app. Evidence: 22 vitest (golden corridors exact, HS top-1 25/25), 22 Playwright e2e + axe on desktop and mobile, local and against production. Deviations: Next 16 (not 15); Groq `gpt-oss-120b` instead of Anthropic (D-08); no shadcn CLI, hand-built components + Radix popover (D-09); pack summary is templated from engine output, not LLM (D-10); 4.x adds a JSON "Download pack for my forwarder" (from P7.3). Screens: `docs/screens/p4/`.

**Target:** ~7 hours of focused build → a public Vercel link that runs both demo corridors end to end.
**Read first:** `03-SYSTEM/SYSTEM-ARCHITECTURE.md` (what) and `03-SYSTEM/DESIGN-SYSTEM.md` (look). Tick boxes as you go; this file is the live checklist.

## How to run each phase (token rules)
- **Plan with Opus, build with Sonnet.** Start each phase with `/model sonnet` unless the phase says otherwise. Use Opus only for P2 engine design review and the final review.
- **One phase per session.** At the end of a phase: tick boxes here, update `CURRENT-STATE.md`, add one SESSION-LOG entry, then `/compact` (or start a fresh session). The next session needs only `00-START-HERE.md` + this file's next phase.
- **Find before you read.** `graft ask "<question>"` / `graft skeleton <file>` / `rg` first; read line ranges, not whole files. Rebuild the map after each phase: `graft build .`
- **Library docs via Context7 MCP**, not web search. Exa only in P1 (data), capped at the queries listed.
- **No live LLM in dev or tests.** `LLM_MODE=fixture` default. Record fixtures once per input with `LLM_MODE=record`.
- **Screenshots only of routes you changed**, desktop + mobile, light theme: `node tools/shoot.mjs docs/screens/p<N> /,/ship/demo-ramesh light`. Look at them before ticking a visual check.

## Cut lines (if time runs short)
| Time available | Build | Skip |
|---|---|---|
| 4 h | P0, P1 (Ramesh only), P2, P3 (fixtures), P4, P8 | P5, P6, P7 stretch |
| 6 h | + P5 doc check, Priya corridor | P6 |
| 7–8 h | Everything below | — |

## Difficulty ranking
① **P2 engine** ★★★★★ (correctness of the core) · ② **P1 data** ★★★★☆ (real sources, honest labels) · ③ **P5 doc check** ★★★★☆ · ④ **P3 HS classify** ★★★☆☆ · ⑤ **P4 pack UI** ★★★☆☆ (the signature moment) · ⑥ P6 copilot ★★★☆☆ · ⑦ P7 polish ★★☆☆☆ · ⑧ P0/P8 ★☆☆☆☆
Order below follows dependencies, not difficulty, so nothing breaks.

```mermaid
flowchart LR
    P0["P0 Setup<br/>20 min"] --> P1["P1 Data<br/>60 min"] --> P2["P2 Engine<br/>60 min"] --> P3["P3 HS classify<br/>45 min"] --> P4["P4 Start + Pack UI<br/>90 min"]
    P4 --> P5["P5 Doc check<br/>60 min"]
    P4 --> P6["P6 Copilot<br/>45 min"]
    P5 & P6 --> P7["P7 Polish<br/>45 min"] --> P8["P8 Deploy + demo<br/>20 min"]
```

---

## P0 — Setup (20 min) ✅ 30 Nov ★☆☆☆☆
**Skills:** none. **Model:** Sonnet.
- [x] 0.1 `pnpm create next-app@latest . --ts --tailwind --app --src-dir --eslint --import-alias "@/*"` (keep existing `docs/ data/ tools/ .claude/`). TypeScript `strict: true`.
- [x] 0.2 Install: `motion @number-flow/react sonner lucide-react minisearch json-logic-js zod @anthropic-ai/sdk unpdf` and dev `vitest @playwright/test @types/json-logic-js`. `pnpm exec playwright install chromium`.
- [x] 0.3 `pnpm dlx shadcn@latest init`, then add: button input textarea command popover toggle-group checkbox radio-group tabs sheet tooltip progress table sonner. (shadcn MCP in `.mcp.json` for lookups.)
- [x] 0.4 Tokens from `DESIGN-SYSTEM.md §2` into `globals.css` + `@theme`; fonts via `next/font/google` (IBM Plex Sans 400/500, IBM Plex Mono 500/600). Replace shadcn default colours with our tokens.
- [x] 0.5 `.env.example` (`ANTHROPIC_API_KEY=`, `LLM_MODE=fixture`), `.gitignore` covers `.env*`, `docs/screens/tmp`.
- [x] 0.6 `vitest.config.ts`; `pnpm test` runs (0 tests OK). `graft build .`
**Accept:** `pnpm dev` shows a blank page with Plex fonts on paper background. **Visual:** screenshot `/`.

## P1 — Data (60 min) ✅ 30 Nov ★★★★☆
**Skills:** `exa` (capped: ≤ 8 searches). **Model:** Sonnet. **Rule:** every row has `source_id`; unverified numbers get `"verified": false`.
- [x] 1.1 `data/sources/sources.json`: ~15 sources (FTP 2023, HBP, ITC(HS) Sch. 2, RoDTEP Appendix 4R + Notif. 41/2026-27 extension, RoDTEP 50% cap notice Feb 2026, RoSCTL schedule, Drawback AIR schedule, Customs Tariff Ch. 61/73, India–UK CETA + tariff schedule + RoO chapter, EU CBAM regulation, SCOMET Appendix 3, AEPC RCMC page, EEPC RCMC page, Export Promotion Mission release). Reuse links from `VISION-ARCHITECTURE.md §21`.
- [x] 1.2 `data/hs/ch61.json`, `ch62.json` (only 6105, 6109, 6205 headings), `ch73.json` (7318 heading): 8-digit lines with description + export policy. Source: Customs Tariff / ITC(HS) PDFs → `pdftotext -layout` → small parser script `tools/parse-hs.mjs`. ~40–80 lines total is enough.
- [x] 1.3 `data/hs/questions.json`: splitting questions (knitted vs woven → 61 vs 62; cotton vs synthetic → .10 vs .90; bolts vs screws vs nuts in 7318).
- [x] 1.4 `data/rules/*.json` (~30 rules): core mandatory docs (commercial invoice, packing list, shipping bill, bill of lading/AWB, IEC, LUT for zero-rated GST, e-BRC note); textiles (AEPC RCMC, RoSCTL eligibility, care/fibre labelling at destination); steel (EEPC RCMC, CBAM flag for EU + data checklist, mill test certificate); FTA (UK CETA proof of origin when partner=GB); generic flags (SCOMET check for listed chapters, Restricted/Prohibited policy).
- [x] 1.5 `data/rates/*.json`: RoDTEP, RoSCTL, Drawback rows for the demo HS lines **only**. Try the official schedules; if a number can't be confirmed in ≤ 10 min, enter it with `verified:false` and note it in `OPEN-QUESTIONS.md`.
- [x] 1.6 `data/fta/uk-ceta.json`: MFN vs preferential for 6109.10 and 7318.15 (UK side) + poo doc + RoO note.
- [x] 1.7 `data/sources/chunks.json`: 40–80 short chunks (≤ 120 words) quoted from the sources, each with `source_id` and section — copilot context.
- [x] 1.8 `data/eval/`: `hs-golden.json` (25 descriptions → hs8), `checklists.json` (expected doc/flag IDs per corridor), `incentives.json` (hand-computed ₹ per corridor).
- [x] 1.9 zod schemas in `src/lib/schema.ts` + `src/lib/data.ts` loader; `tests/data.test.ts` validates every JSON file.
**Accept:** `pnpm test` green on data validation. `OPEN-QUESTIONS.md` lists every `verified:false` value.

## P2 — Engine (60 min) ✅ 30 Nov ★★★★★
**Skills:** none. **Model:** Sonnet to write; **Opus to review** 2.6.
- [x] 2.1 `engine/facts.ts`: build `Facts` from input (hs6/heading/chapter, destination ISO → `eu`, `fta`).
- [x] 2.2 `engine/rules.ts`: evaluate all rules with json-logic; return typed results with `rule_id` + `source_id`; de-duplicate by `then.id`.
- [x] 2.3 `engine/incentives.ts`: per scheme `estimate = min(rate_pct/100 × fob_inr, cap_per_unit × qty)`; RoDTEP ×0.5 cap for chapters outside 1–24 (if the rate file holds pre-cap rates — check the source note); exclusivity: RoSCTL-eligible lines don't get RoDTEP; return formula string + `verified`.
- [x] 2.4 `engine/fta.ts`: MFN vs pref → buyer duty saving in ₹ (`(mfn − pref) × fob`), labelled as the buyer's saving.
- [x] 2.5 `engine/score.ts`: score = 100 × done/required, minus 15 per blocking flag (floor 0); returns `missing[]`.
- [x] 2.6 `engine/pack.ts`: compose → ordered `PackEvent[]`; `/api/pack/route.ts` streams NDJSON with 150 ms pacing (0 ms when `?fast=1` for tests).
- [x] 2.7 `tests/golden.test.ts`: both corridors match `checklists.json` and `incentives.json`.
**Accept:** golden tests green; `curl -N -X POST localhost:3000/api/pack -d @data/demo/ramesh.json` streams events.

## P3 — HS classification (45 min) ✅ 30 Nov ★★★☆☆
**Skills:** `claude-api` (load before writing `llm/client.ts`). **Model:** Sonnet.
- [x] 3.1 `llm/client.ts`: one `callJSON({model, system, input, schema})` helper; structured output validated with zod; modes `live | fixture | record`. Fixture key = sha1(model + system + input). Missing fixture in `fixture` mode → clear error naming the key.
- [x] 3.2 `hs/search.ts`: MiniSearch over `description + heading text`, boosted fields, Hinglish synonym map (`banian → vest`, `kurta`, `hosiery → knitted`).
- [x] 3.3 `hs/classify.ts`: BM25 top-15 → Sonnet adjudicator (codes restricted to candidates) → top-3 + reasons + confidence → abstain rule → question from `questions.json`.
- [x] 3.4 `/api/classify/route.ts`.
- [x] 3.5 `tools/record-fixtures.mjs`: runs the golden set + demo inputs once in `record` mode (needs key; ~30 calls — the only paid step so far).
- [x] 3.6 `tests/hs.test.ts` (fixture mode): golden top-3 accuracy printed; assert ≥ 80% top-3 on the 25.
**Accept:** both demo products classify right in fixture mode; "shirt" triggers the question. Put the measured top-1/top-3 into `CURRENT-STATE.md` (real numbers for the deck).

## P4 — Start screen + Readiness Pack UI (90 min) ✅ 30 Nov ★★★☆☆
**Skills:** `frontend-design`, `charles-design-laws`, then `charles-ux-animation` for 4.5. **Model:** Sonnet.
- [x] 4.1 App shell: top bar (wordmark "NiryatIQ" in Plex Sans 500, Sources link, theme toggle), footer disclaimer.
- [x] 4.2 `/` Start per DESIGN-SYSTEM §3.1: composer, persona labels, step indicator. Shipment saved to localStorage with id; `demo-ramesh` and `demo-priya` ids are preseeded.
- [x] 4.3 HS step inline (§3.2) with question flow.
- [x] 4.4 `/ship/[id]`: `Manifest` reads the NDJSON stream (`fetch` + `ReadableStream` reader + line split) and appends rows; header block; sections; `SourceChip` popover.
- [x] 4.5 Stamp-in motion (§2 Motion), `ScoreDial`, `MoneyCard` with Number Flow; checkbox ticks update score live; reduced-motion path.
- [x] 4.6 Mobile layout: single column, sticky score bar.
**Accept:** Ramesh flow from `/` to a full pack in < 10 s in fixture mode. **Visual:** screenshots `/`, `/ship/demo-ramesh`, `/ship/demo-priya` desktop + mobile; run `charles-unslop` audit on them and fix every tell before ticking.

## P5 — Document check (60 min) ★★★★☆
**Skills:** `claude-api` (vision input). **Model:** Sonnet.
- [x] 5.1 Make demo docs: `tools/make-demo-docs.mjs` renders 4 PDFs from HTML (clean invoice/packing list for Ramesh; bad set with 3 seeded errors: net weight, HS on invoice `6109.90.00`, quantity 5,000 vs 4,800).
- [x] 5.2 `docs/extract.ts`: unpdf text → Haiku structured extraction; images → Sonnet vision; zod `ExtractedDoc`.
- [x] 5.3 `docs/crosscheck.ts` + `tests/crosscheck.test.ts`: all 3 seeded errors caught, clean set gives 0.
- [x] 5.4 Routes `/api/extract`, `/api/crosscheck`; record fixtures for the 4 demo files.
- [x] 5.5 `/ship/[id]/documents` UI: `DropZone` ×2, "Use demo files", `MismatchTable`, toast; mismatches feed back into the pack score.
**Accept:** demo bad set shows exactly 3 issues. **Visual:** screenshot before/after upload.

## P6 — Copilot (45 min) ★★★☆☆
**Skills:** `claude-api`. **Model:** Sonnet.
- [x] 6.1 `rag/search.ts`: MiniSearch over `chunks.json`.
- [x] 6.2 `/api/chat`: system prompt (cite as `[S:id]`, answer only from pack + chunks, say "I don't know — check <source>" otherwise, reply in user's language); streaming.
- [x] 6.3 `llm/verify.ts`: drop sentences containing numbers not found in pack/chunks; unit test.
- [x] 6.4 Drawer UI: 3 suggested questions, streaming text, citation chips → popover.
- [x] 6.5 Record fixtures for the 3 suggested questions × 2 personas.
**Accept:** "Is RoDTEP valid next year?" answers with the extension date + chip. **Visual:** screenshot drawer open.

## P7 — Polish (45 min) ★★☆☆☆
**Skills:** `charles-unslop` → `charles-polish` → `impeccable` (`npx impeccable detect http://localhost:3000/` and `/ship/demo-ramesh`) → `hallmark` second opinion only if something still looks generic.
- [x] 7.1 Fix every unslop/impeccable finding; re-screenshot.
- [x] 7.2 Empty, loading, error states (classify fails → keep the input, show retry).
- [x] 7.3 Stretch: voice input (Web Speech, `hi-IN`/`en-IN`), Hindi summary, pack JSON download, one seeded "regulatory alert".
- [x] 7.4 Accessibility pass (DESIGN-SYSTEM §5); contrast check both themes.
- [ ] 7.5 `pnpm build` passes; first-load JS on `/` ≤ 180 KB. — build passes; first-load JS is 316 KB, budget missed (see size-check)
**Accept:** impeccable detect clean on both routes.

## P8 — Deploy + demo prep (20 min) ★☆☆☆☆
- [x] 8.1 Vercel project; env `LLM_MODE=fixture` (default) — public link costs nothing; a `?live=1` toggle only works with a demo passcode env.
- [x] 8.2 In-memory rate limit on `/api/*` in live mode.
- [x] 8.3 Smoke test the public link: both corridors + doc check + copilot.
- [ ] 8.4 Record a 1:45 screen capture for the pitch video (`01-BUSINESS/VIDEO-SCRIPT.md`) and 4 screenshots for the deck.
- [x] 8.5 Update `00-START-HERE.md`, `CURRENT-STATE.md`, `CHANGELOG.md`; `graft build .`
**Accept:** public link works in an incognito window on a phone.
