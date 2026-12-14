# T1 integration analysis (orchestrator) · 13 Dec 2026

Purpose: one place for what the orchestrator learned from the T2 and T3 handoffs, checked against the code, and the gaps that would break the product end to end. Part A is T3 (done). Part B is T2 (to come). Part C is the fix plan (written after both, approved by the owner before building).

Sources read for Part A: `handoff/T3-SESSION-HANDOFF.md`, `T3-P8-P10.md`, `T3-P5-P6.md`, `T3-understanding.md`, LANE-NOTES (all T3 rows), DECISIONS D-F113…D-F128, OPEN-QUESTIONS Q-F20…Q-F24, and the code paths named below.

---

## Part A · T3 (engines, ML, platform)

### A1. What T3 built (their claim, and whether the code agrees)

| Area | T3 says | Checked by T1 | Note |
|---|---|---|---|
| P5 HS model + sidecar | `niryat-hs-v1`, test HS6 top-1/3/5 38.4 / 58.2 / 65.8 % (CI 36.5–40.3), sidecar on :8008 | reports `final`; sidecar process running (uvicorn :8008) | Below the plan's 50–65 % estimate: /proof must show the real number (T2's `check:proof` covers this) |
| P5 customs desk | `customs.assess` produces HSC-003, SCH-002, SCH-003, PRC-004, WGT-004 | handler exists | **never enqueued by anyone** (gap G2) |
| P6 Clerk | gate, 10 documents, Exchange zip, handoff action | `clerk.generate` enqueued by the pack route and by the handoff action | writes status `pack_ready` / `handed_off` itself (D-F87) |
| P8 dispatcher | deadlines, actions, email out, ladder, voice dry-run, WhatsApp in | `dispatcher.evaluate` enqueued only by `cha.ts` and itself | not enqueued after fact changes (G2) |
| P8.3 CHA back-check | `checkChaChecklist` → CHA-001, SCH-001, `send_cha_corrections` action | function exists | **never called** (G2). So planted A6/A7 never fire in the real flow, and P8.6 has no action to call about |
| P9 archivist | index, hybrid search, Ask (rules reader, 5/5 seeded) | handler exists | `archivist.index` **never enqueued** (G2): search only knows seeded history |
| P10 platform | keys, rate limit, idempotency, CORS, OpenAPI, webhooks, panel, MCP, docs | code present; contract 50/50 | see S1 (G4) and the per-IP limit (G11) |
| Tests | vitest 1,129 / 72 files; T3 Playwright 49 pass 3 skip | my last full run: 1,120 / 69 (before my concurrency fix), green | numbers differ because both lanes added tests at different times |
| typecheck | "1 error, not T3's" | **2 errors now**: `tools/record-translate.ts` and `tools/voice-preflight.ts` (T3's), both "duplicate function" | two import-less scripts become global scripts; fix: `export {}` in each (G10) |

### A2. Integration gaps, ranked (what would break the demo)

| # | Gap | Severity | Evidence | Fix (owner) | Done when |
|---|---|---|---|---|---|
| **G1** | **Nothing runs future-dated jobs.** No cron, no UI call to `POST /api/internal/jobs/run`. Hits T3's ladder and webhook retries AND T1's own debounced `examiner.check` (3 s delay): after an upload on a deployed app the after-response kick runs before the check is due, so the shipment stays "checking" forever | **critical** | `grep jobs/run` in UI = nothing; no `vercel.json` | a scheduler that both lanes rely on: the UI's presence beat / live-desk poll calls the runner (same-origin) every ~20 s while a workspace is open, plus `kickJobs` waits out short delays; Vercel cron is daily-only on Hobby, so it cannot be the clock (T1, with T2 for the beat) | upload one document on the production build, close nothing, Go/No-Go appears within ~10 s; ladder email at +2 min with the page open |
| **G2** | **Pipeline hooks missing (I-1, I-2, I-3).** `examiner.check` does not enqueue `customs.assess` / `dispatcher.evaluate`; the Reader does not enqueue `archivist.index`; a read CHK does not call `checkChaChecklist` | **critical** | grep: zero enqueue sites for `customs.assess`, `archivist.index`; zero callers of `checkChaChecklist` | T1: at the end of `runCheck` enqueue `customs.assess` + `dispatcher.evaluate` (dedupe per shipment); after `document.read` enqueue `archivist.index`; in the CHK read path call `checkChaChecklist` (CHK is already excluded from cross-document rules) | `cha_back` step → CHA-001 + SCH-001 + one pending `send_cha_corrections`; SHP-119 gets SCH/HSC findings; a word from a new document is found by `/search`; flip F-31 only then |
| **G3** | **`demo.reset` fails once the hero flow has run** (T1's own bug). Tables without cascade point at rows the reset deletes: `approvals.action_id`, `calls.action_id` → actions; `call_events.call_id` → calls; `exchange_packages.sent_action_id` → actions; `webhook_deliveries.event_seq` → audit_events. The guard test only looked at references to shipments / documents / messages | **critical for rehearsal** | `schema.ts` lines 364, 382, 397, 436, 523 | delete call_events → calls → approvals of the live shipments' actions, clear `sent_action_id`, delete webhook deliveries of the org's events, then the rest; widen the guard test to every FK into a table the reset deletes from; add a reset test after a full hero run (pack, handoff, call simulate, webhook) | reset after a complete hero run passes and leaves fresh-seed counts |
| **G4** | **S1: keyless non-browser callers get clerk WRITE scopes** (`isSameOriginish` returns true without Origin / Sec-Fetch-Site). Also reaches `POST /api/internal/jobs/run` and `/api/internal/mailroom/poll` | high, before any public URL | `auth.ts` | owner yes on Q-F24 → keyless non-browser = read-only. **Honest limit:** `curl` can send `Sec-Fetch-Site: same-origin` itself, so this stops scanners, not a determined caller. Real protection on a public demo: costly or destructive actions need the owner passcode (demo.send/reset already do), internal runners need `INTERNAL_SECRET` or same-origin + rate limit, and the demo can be reset | tests: curl without headers cannot POST a decision; a browser can; internal runners refuse a keyless curl |
| **G5** | **My e2e global setup resets the shared dev database by default (I-11).** T3's live runs were wiped ~03:12–03:30. Also the hero spec needs an EMPTY SHP-118 while the workspace spec needs the canned one (D-F128) | high (shared data) | `tests/e2e/global-setup.ts` (written by T1 today) | reset only when `E2E_RESET=1` and never against a non-local target; give the reset a mode (`canned` default, `empty-hero` for the hero spec) or seed a separate empty hero shipment | a default browser run changes nothing in the dev DB; workspace and hero both pass on the real API in one run |
| **G6** | **`shipment.go` / `shipment.no_go` never emitted (I-5)**; webhooks, docs and `KNOWN_EVENTS` promise them | medium | grep: no emitter | `runCheck` already detects the status change: emit `shipment.go` / `shipment.no_go` there (T1) | a webhook subscriber receives both during the hero |
| **G7** | **Events `last_seq` (I-8)**: an empty or `limit=1` page returns the oldest seq, the panel needed the newest | low | events route | return the newest seq when the page is empty or truncated | `after=0&limit=1` → newest seq |
| **G8** | **Deadline codes**: readiness `nextDeadline` can show `DLN-001` (a rule id) because the canned seed writes `DLN-001/002` into `deadlines` (I-6, I-7) | low | `data/seed/canned/SHP-118.json` deadlines = DLN-001, DLN-002 | write `si_cutoff` / `lc_presentation` in the canned fixture; filter readiness to `DEADLINE_CODES` | readiness never shows a DLN code |
| **G9** | **Generated documents leak into the matrix and inbox (I-10)**: the pack and the zip are `documents` rows (`channel=generated`, status `checked`) and `docSummariesForShipment` / `listDocuments` do not filter them | medium (matrix would grow 10 columns after a pack) | `repo/documents.ts` has no channel filter | exclude `channel='generated'` from matrix, inbox and the Examiner snapshot; the pack page lists them | after `clerk.generate` the matrix keeps its columns |
| **G10** | **typecheck red** (2 duplicate-`main` errors in T3 tools) | low | `pnpm typecheck` | `export {}` in both files | 0 errors |
| **G11** | **Rate limit 600/min per IP, in memory** (D-F113, Q-F22): at the venue every judge may share one NAT IP; each open workspace polls events + presence | medium on stage | `ratelimit.ts` | raise for the session class at the venue or key the session limit by a cookie id; keep per-key 60 for API keys | 10 browser tabs on one IP for 5 min: no 429 |
| **G12** | **SHP-119 HS code `84714100` is not an ITC-HS line** (D-F88, Q-F05). My HSC-002 is conservative (unknown heading only) so no blocker today, but T3's desk and the story want `84714110` | low | fixtures, golden, seed, history | change in `tools/fixtures/shipments.ts` + seed + history, regenerate fixtures, golden, oracle; rerun both evals | `fixtures:make --check` ok; eval:findings unchanged |
| **G13** | **Whole-project file tracing** from `customs/price.ts` (dynamic `existsSync(path)` read) | medium for deploy (Vercel function size) | `next build` warning | read the bands file through a static path (`path.join(process.cwd(), "data/comtrade/bands.json")` literal) or a JSON import (T3 file) | build shows no "traces the whole project" warning |
| **G14** | Config for real channels (I-13): `HS_MODEL_MODE=sidecar`, `HS_MODEL_URL`, `WEBHOOK_SIGNING_SECRET`, owner address on `MAIL_ALLOWLIST`; Vercel: `PUBLIC_BASE_URL`, `HS_MODEL_URL` + tunnel to :8008, every CANON §9 name (H-8) | owner | `.env.example` | owner sets values; T1 runs preflight | `check:connect` + voice preflight green |
| **G15** | Status after a pack: if facts change after `pack_ready`, `runCheck` leaves the status alone (it only moves draft…go). Readiness still turns No-Go from the blockers, so the screen is right, but `shipments.status` says `pack_ready` | low | `check.ts` OPEN_STATUSES | move `pack_ready` back to `no_go` when a blocker opens (and mark the pack `needsRegen`) | accept → change a fact → status and pack both say "regenerate" |

### A3. Things T1 changed in T3 files (must be told, not hidden)
- `src/lib/agents/dispatcher/deadlines.ts`: select-then-insert replaced by an atomic upsert on `(shipment, code)` (race found by e2e; regression test `tests/unit/examiner/concurrency.test.ts`).
- `src/app/openapi.json/route.ts`: removed `export const dynamic = "force-static"` (not allowed with Cache Components; the route is still static in the build).
- `src/lib/platform/findings-out.ts`: `related` added; open findings are updated only when something changed.
- `tests/unit/dispatcher/{voice,whatsapp}.test.ts`: secret-looking literals replaced with placeholders (`check:secrets` was red); tests still pass.
- `tests/e2e/global-setup.ts` + `playwright.config.ts` (shared harness): the reset that caused T3's incident (G5).

### A4. Owner decisions waiting (one at a time, never assumed)
S1 / Q-F24 (security, before any public URL) · H-6 "dial now?" (P8.6, needs a pending action, which needs G2) · H-5 "record" (Reader) and H-5b "record ask" · B3 baseline (skip recommended) · H-13 W&B Public · Q-F12 India hand-set labels (drafted by the agent; H020, H048 doubtful: "never invent codes" risk) · Q-F14 AMCROSS licence · Q-F20 voice · Q-F21 WhatsApp numbers · Q-F22 rate limit · H-8 push env.

### A5. Feature flags that may flip only after the fix plan runs
F-27 (handoff through the UI), F-30 (phone approval, after P8.6), F-31 (CHA back-check, after G2), F-33 (repository; T1).

---

## Part B · T2 (host shell, site, landing)

Sources read: `handoff/T2-SESSION.md`, `T2-P7.md`, `T2-P11.md`, LANE-NOTES (all T2 rows), DECISIONS D-F70…D-F76, D-F125…D-F128, LANDING-SPEC §3–§4, the code below, and screenshots taken by T1 on 13 Dec of every landing section (1440 and 390) and of the app pages, on T2's stand-in server :3001 (read only).

### B1. What T2 built (their claim, and whether it holds)

| Area | T2 says | Checked by T1 |
|---|---|---|
| P7 host shell | register, inbox, workspace (readiness, live desk, drop zone, matrix, drawer, findings, resolver), pack + handoff + phone, radar timeline, Ask, masters, tour | Looks professional and dense on screen (workspace, findings with "why", drawer with the CI box, register "needs you" banner, radar). **All checked on the stand-in only.** The real-API screens have never been reviewed by eye |
| Data path | components → `nq` → `sdk-adapter.ts` → T1's SDK; stand-in only with `NEXT_PUBLIC_NQ_SOURCE` | holds (typecheck clean, boundaries ok); production builds use the real API |
| P11 site | 13 landing sections, /proof, /model-card, /trust, /docs, /embed with T3's panel | all render; `/embed` panel works against the real API |
| Proof rule | every report number through `<P>`; `check:proof` mutation-tested | holds; the "54.8 %" seen in a screenshot is the count-up animation mid-way (key `hs6.top3` = 58.2 %) |
| Tests | stand-in e2e 167, landing 38, axe 38, hero 1 | not rerun by T1 on the stand-in; on the real API T1's own runs (13 Dec) saw axe serious violations and data-state failures (B3) |

### B2. Integration gaps (T2 ⇄ T1/T3), ranked

| # | Gap | Severity | Evidence | Fix (owner) | Done when |
|---|---|---|---|---|---|
| **H1** | **Real-API e2e: specs share one database and run in parallel** (`fullyParallel: true`); `workspace.spec` tests accept findings, so later tests see fewer blockers. This, not the seed, explains "3 blockers instead of 5" (D-F128). On the stand-in each page has its own memory, so it never showed | **critical for I1** | `workspace.spec.ts` tests at lines 60, 97, 109 accept; config line 14 | real-API mode: `test.describe.configure({ mode: "serial" })` + reset to the canned state before each mutating test (owner passcode, local target only); keep parallel on the stand-in (T1 harness + T2 spec) | workspace.spec 22/22 on the real API, twice in a row |
| **H2** | **Hero needs an empty SHP-118, workspace needs the canned one** | high | D-F128; `hero.spec` starts at the drop zone | `demo.reset` gets a state: `canned` (default) or `empty` (hero); hero.spec calls `empty` (T1 API + T2 spec) | hero.spec passes on the real pipeline (F-42 can flip) |
| **H3** | **Undo is not real on the API**: the UI restores the previous fact version, but the finding stays "accepted", so the blocker never returns; only `factKeys[0]` is restored (A3 has two) | high (visible in the demo) | `FindingsTab.tsx` 65–75 | backend: `POST /findings/{id}/decision {decision:"reopen"}` (or `undo`) that restores every fact the decision wrote and reopens the finding + re-check; UI calls it (T1 + T2) | accept → undo → blocker count back, cell red again |
| **H4** | **`/embed` webhook log is static text** | medium (judge path) | T2 §7 | poll `GET /api/v1/webhooks/deliveries?limit=20` (T2) | log fills after an accept |
| **H5** | **Hydration mismatch on `/`**: `LiveGuard` writes `data-paused` on sections before React hydrates (dev overlay "1 Issue" on every landing screenshot) | low, but visible in dev and a red flag in review | console capture | set the attribute after mount, or `suppressHydrationWarning` on the section wrapper (T2) | no hydration error on `/` |
| **H6** | **axe serious violations on the real API run**: `label-content-name-mismatch` on `cell-lines[n].hs_code-PL` buttons; `color-contrast` on an `ins` element and on landing chips | medium (NFR-06) | T1 e2e 13 Dec | aria-label must contain the visible text; contrast tokens (T2) | a11y.spec green on the real API |
| **H7** | **Stand-in still in the tree**; stand-in numbers differ from the real ones (stand-in readiness ₹1,22,300 vs real panel ₹1,05,237) | medium | `src/lib/ui/canned/**` | delete after I1/I2 green (T2) | no `canned` import left; specs run only on the real API |
| **H8** | **Proof strip 3 of 4 "pending"** on the landing and /proof | high for judging | reports `pending` | T1 writes the reports with the field names in `src/lib/ui/reports.ts`: findings (my `eval:findings` is real), latency (real, PGlite), extraction (oracle → stays pending until H-5; say so) | `check:proof` green with findings + latency figures shown |
| **H9** | Generated documents in matrix / inbox (= G9) | medium | – | T1 | – |
| **H10** | Lighthouse, impeccable, bundle size, landing CPU on the production build, dark review of /trust /proof, 21st licence | P12 | T2 §9 | T2 | – |

### B3. UI quality review (T1's eye, against LANDING-SPEC and the design skills)

**App (host shell): good.** Dense, calm, coherent; verdict language consistent; "why" lines and related checks read well; drawer evidence box works. Polish items: raw decimals in actions ("Accept: 3.4", "Accept: 1840" in the panel) should use the printed format; the pack page empty state is a large blank area while blocked (could show the 10 kinds greyed with what each waits for).

**Landing: the weakest surface** (owner's view confirmed):
- **Mostly static.** Spec'd motion was simplified: §3 problem was "scroll-stacking cards" (gsap) and is a static 3×3 grid; §6 sits was "animated beam" and is two lines with a dot; §7 stages was a "scroll timeline" with a line per stage and is a 7-dot rail with one small card ("Setup: Learns your masters once.").
- **Thin and empty.** Many sections are a headline + one small widget in a 1440 frame with large blank areas (confirm, stages, FAQ, proof). `section-reads` (the marquee) is 75 px.
- **Proof strip mostly "pending"** (H8): the "Measured, not claimed" section currently says "Not measured yet" three times.
- **Judge carousel**: chip order rotates (3, 4, 5, 6, 1, 2), the black left half is mostly empty, and on 390 px the card shows "step 6 of 6" while chip 1 is selected and its text is clipped.
- **Hero**: strong headline; the ASCII band is large and decorative, and the live pipeline (the real product moment) starts below the fold at 1440.
- **Final CTA**: shipment chips sit on top of busy ASCII art (legibility).
- **Performance**: landing 29–34 % main thread in dev (T2), must be re-measured on the production build before adding motion.

What "highest quality" needs here (for Part C): real motion where the spec asked for it (scroll-stacking problem cards, animated beam for sits, scroll timeline for stages, live verdict console), sections that each show a real product moment with real data (SDK), tighter vertical rhythm, the proof strip filled with real numbers, and a performance budget so motion stays smooth.

## Part B2 · Test harness (cross-lane)
- `tests/e2e/global-setup.ts` (T1) resets the target database on every run (= G5); T3 avoided it with its own config. Fix: opt-in `E2E_RESET=1`, local targets only, with a state (`canned` / `empty`).
- Two terminals running Playwright at once share `test-results/` and the dev database; `E2E_OUT` / `E2E_PORT` exist now (T1), and the rule is one run at a time on a shared database.
- Passcode in traces: T2 deleted the copies; T1's harness now loads it from `.env` and never prints it; traces should be `retain-on-failure` only (as now) and kept out of shared folders.

## Part C · Fix, integrate, revamp (plan of record, 13 Dec, owner-directed)

### C0. Ground rules for this plan
- **Owner's latest message wins** (AGENTS.md order): the landing gets real motion and hover interaction in every section, storytelling like Bunker / Turnstile / Qorescope, 21st.dev components, a better nav, and a revamped app shell. This overrides DESIGN-SYSTEM §1.1 rule 10 ("nothing moves on its own") **for the landing only**; it is recorded as a decision when built. Kept: no purple, no gradients/glows/blobs, verdict colours carry meaning only, banned words, no fake data (`DataTag`, proof only from reports), reduced-motion respected (every animation has a still state), keyboard and contrast (WCAG 2.2 AA).
- **Reference bar = our own shipped products**: Bunker (bunker-delta-two.vercel.app), Turnstile (turnstile-seven.vercel.app), Qorescope (qorescope.vercel.app); code in `~/bunker`, `~/turnstile`, `~/qorescope`. Same landing grammar (LandingHero + pipeline, Frame, HowItWorks, JudgePath, FinalCta). Rule (memory `feedback-visual-fidelity`): port the real pattern from those repos, then screenshot ours next to theirs before calling a section done.
- **Performance budget for the landing** (measured on the production build): main thread ≤ 15 % busy while idle in view, no long task > 50 ms on scroll, LCP ≤ 2.5 s, CLS ≤ 0.05; every loop stops off screen and under reduced motion.
- **Components**: 21st.dev patterns, re-tokened. Cached now (`~/.cache/21st-library`): 44650 scroll-stacking cards, 34961 animated beam, 35029 scroll timeline, 43183 container crane, 8205 order status tracker, 21515 number ticker, 35089 stats band, 2075 command palette, 10466 feature carousel, 29318 agent activity, 47715 interval timeline. **Wanted (need fresh keys; all 7 keys are at 0/2 today):** 11603 Globe Flights or 46905 Globe Traffic (trade routes India → London / Hamburg / Tokyo), 39529 Interactive Grid and 35180 Spotlight (hero hover), 46718 Text Scroll Reveal, 47373 / 26645 Bento Grid, 29741 Motion Grid. Without keys: rebuild from the pattern (motion/react), same look.
- **Order of work**: W0 → W1 → W2 → W3 → W4 → W5. Each item ends with its "done when" run green and a LANE-NOTES / BUILD-PLAN entry. One browser run at a time on the shared dev DB.

### C1. W0 · Safety and test harness (T1, first)
| # | Item | Done when |
|---|---|---|
| W0.1 | `demo.reset` covers every table that points at what it deletes (G3); reset gets `state: canned | empty` (H2) | reset after a full hero run (pack, handoff action, call simulate, webhook) returns fresh-seed counts; `state=empty` leaves SHP-118 with no documents |
| W0.2 | e2e reset is opt-in (`E2E_RESET=1`), local targets only, with a state (G5) | a default run changes nothing in the dev DB |
| W0.3 | real-API specs run serially with a reset before each mutating test (H1); stand-in keeps parallel | workspace.spec 22/22 on the real API twice in a row |
| W0.4 | typecheck 0 (G10); hydration fix in `LiveGuard` (H5) | `pnpm typecheck` 0; no hydration error on `/` |

### C2. W1 · Backend integration (T1)
| # | Item | Done when |
|---|---|---|
| W1.1 | **Job clock** (G1): `kickJobs` waits out short delays (≤ 5 s) in its after-response run; the workspace's presence beat calls the runner same-origin every ~20 s; document both | production build: upload one file, Go/No-Go within ~10 s with nothing else open; ladder email at +2 min with the page open |
| W1.2 | **Engines wired** (G2): end of `runCheck` → `customs.assess` + `dispatcher.evaluate`; `document.read` → `archivist.index`; CHK read → `checkChaChecklist` | `cha_back` → CHA-001 + SCH-001 + pending `send_cha_corrections`; SHP-119 gets SCH/HSC; `/search` finds a word from a new doc; F-31 flips |
| W1.3 | `shipment.go` / `shipment.no_go` events (G6); events `last_seq` newest (G7); deadline codes (G8); generated docs out of matrix/inbox/snapshot (G9); status back from `pack_ready` on a new blocker (G15) | contract + unit tests; webhook demo sink receives go/no_go |
| W1.4 | **Real undo** (H3): `POST /findings/{id}/decision {decision:"reopen"}` restores every fact the decision wrote, reopens the finding, re-checks | accept → reopen → blocker back, cell red again (API + flow test) |
| W1.5 | **Reports for /proof** (H8): `eval:findings`, `eval:latency` write the shapes in `src/lib/ui/reports.ts`; extraction stays honestly `pending` (oracle) until H-5 | `BASE_URL=… pnpm check:proof` green, landing proof strip shows findings + latency |
| W1.6 | SHP-119 HS → `84714110` across fixtures/golden/seed/history (G12); bands file read without whole-project tracing (G13) | `fixtures:make --check`, both evals unchanged; build has no tracing warning |

### C3. W2 · Security (owner decision S1 first)
Keyless non-browser callers read-only; costly or destructive actions (demo.send, demo.reset, jobs/run, mailroom/poll, pack, decisions?) need the owner passcode or same-origin + rate limit; venue-safe rate limit (G11). Done when: curl without headers cannot write; a browser can; tests in `tests/unit/platform`.

### C4. W3 · Integration I1/I2 on the real API + app polish
1. Real-API runs, one at a time: register, workspace, hero (empty state), ask, first-use, a11y, landing, panel; fix every failure at its owner.
2. Delete the stand-in (`src/lib/ui/canned/**`, the `NEXT_PUBLIC_NQ_SOURCE` switch) only after (1) is green; flip F-42 when hero passes on the real pipeline.
3. a11y fixes (H6), `/embed` webhook log (H4).
4. **App shell polish** (owner screenshot of `/app/inbox`, dark): one active-tab style in the header (today "Inbox" is boxed and "Deadline radar" filled), one page-header component and one content width on every app page, a type scale with fewer sizes (sans for UI, mono only for codes and counts), consistent card padding, the tour bar must not cover content, dark-mode contrast pass; raw decimals in actions printed in the document's format; pack page shows the 10 kinds greyed while blocked. Method: `charles-unslop` audit → `charles-design-laws` → `impeccable` detect → fix → screenshots light/dark × 1440/390 of every app route next to the Bunker app pages.
5. **Nav**: site header "Demo" opens a panel with every demo surface one click away (judge tour, live desk SHP-118, inbox, pack, ask, radar, masters, embed panel, phone approval); a persistent "Open the live desk" next to the tour CTA; `Cmd/Ctrl + K` command palette (21st 2075) on site and app to jump to any demo page or shipment; app header gets a clear way back to the site and the tour.

### C5. W4 · Landing revamp (story arc: the problem → how it works → where it sits → proof → use it)
Every section: one real product moment, animated on entry with a still state for reduced motion, hover interaction, real data through the SDK or report files, `data-testid="section-<id>"` kept (landing.spec), copy from LANDING-SPEC unless improved.
| § | Section | Today | Revamp |
|---|---|---|---|
| 1 | hero | headline + large ASCII port band; live pipeline below the fold | headline + the live pipeline **inside the first screen** (as Bunker/Turnstile/Qorescope); hover: cursor-reactive grid / spotlight behind (21st 39529 / 35180), the document icons light up and send a packet along their line, the centre card cycles three real questions with live readiness from `GET /shipments/SHP-118`; ASCII crane moves to a smaller supporting role or out |
| 2 | reads | 75 px marquee | two-row marquee of real formats with file-type glyphs, pause on hover, edge fade (no blur) |
| 3 | problem | static 3×3 grid | **scroll-stacking cards** (44650): the nine papers stack as you scroll; on the PL card the 4,800 turns red and a beam points to the other eight saying 5,000; ends on "customs stops it" |
| 4 | how | tabbed story, three boxes | **Turnstile-style pinned scroll**: numbered steps with a progress rail on the left; on the right one product diagram that morphs per step: Read (sheet cell H14 outlined) → Check (matrix fills column by column, the signature moment) → Fix (resolver diff 4,800 → 5,000, cell turns green) → Send (pack of 10 + phone approval); Pause / Replay kept |
| 5 | confirm | verifier with mostly empty rows | rows verify one after another with a scan band and stamps; hover a row → the source snippet (bbox or cell) appears; Confirmation-of-Payee analogy stays |
| 6 | sits | static boxes, two lines | **animated beam** (34961): XportPRO stages → NiryatIQ → CHA, packets carrying "papers in", "package out", "checklist back"; hover a node → what passes there |
| 7 | routes (new) | – | **trade-route globe** (11603 / 46905, re-tokened, no glow): SHP-118 Tuticorin → Felixstowe, SHP-119 Chennai → Hamburg, SHP-120 → Tokyo (air), each arc coloured by live readiness; hover an arc → title, verdict, next deadline |
| 8 | stages | 7-dot rail + one small card | **scroll timeline** (35029): seven stages with the real line per stage from LANDING-SPEC §3 row 7 and a mini visual each |
| 9 | proof | 3 of 4 "pending" | KPI strip with number tickers (21515): planted errors caught, controls quiet, re-check p95, HS top-3 (all from reports after W1.5); extraction shows its honest "pending (oracle)" line |
| 10 | model | good chart | keep; bars grow in view, hover shows the 95 % interval and n; add an abstain example |
| 11 | developers | terminal tabs | keep the terminal; add a bento (47373 / 26645) of REST · webhooks (live delivery log) · panel (live mini embed) · MCP |
| 12 | judge | carousel with rotated chip order; broken at 390 | Bunker's "Seven stops, one story": seven cards in order, each with a direct link and a "you should see" line (Qorescope); works at 390 |
| 13 | faq | plain accordion | keep, tighten spacing; smooth height animation |
| 14 | cta | chips over ASCII art | clean ink panel, three live shipment chips with their verdict, ASCII crane (43183) as a quiet footer scene, not under text |
Method per section: port the closest pattern from `~/bunker` / `~/turnstile` / `~/qorescope` first, then the 21st component; screenshot ours next to the reference (1440 + 390, light + dark); `landing.spec` + `a11y.spec` + `check:proof` green; perf budget measured on the production build after every two sections.

### C6. W5 · P12 (T1, with owner checkpoints)
P12.1 evals final (owner OK for a live latency run) · P12.2 security skills (insecure-defaults, semgrep, sharp-edges, differential review incl. S1) · P12.3 axe + Lighthouse on the production build · P12.4 deploy (H-8 env push, Neon `main` migrate + seed, `PUBLIC_BASE_URL`, sidecar tunnel + `HS_MODEL_URL`) · P12.5 Opus final review (owner OK) · P12.6 venue fallback (offline fixtures, cloudflared, recorded video) · P12.7 rehearsal with P8.6 (one live call after "dial now?") and the demo video (playbook `~/Documents/templates/bunker-video-playbook.md`).

### C7. Inputs needed from the owner
| # | Input | Why | When |
|---|---|---|---|
| 1 | More 21st.dev keys (all 7 used today) **or** OK to rebuild the wanted components from their patterns | globe, interactive grid, spotlight, text reveal, bento | before W4 |
| 2 | S1 / Q-F24 yes or no | security before any public URL | before W2 |
| 3 | H-5 "record" (Reader, ~50 calls) and H-5b "record ask" (≤ 15), with `LLM_LIVE_CALL_CAP` | honest extraction accuracy and Ask answers | any time before P12.1 |
| 4 | H-8 "push env" + Vercel access as today | deploy | W5 |
| 5 | H-6 "dial now?" | P8.6 live call | W5 rehearsal |
| 6 | W&B Public (H-13), Q-F12 India labels, Q-F14 AMCROSS licence, Q-F20 voice, Q-F21 WhatsApp numbers | proof page and channels | before P12.5 |
| 7 | `MAIL_ALLOWLIST` includes the owner's own address; `WEBHOOK_SIGNING_SECRET` set; `HS_MODEL_MODE=sidecar` + `HS_MODEL_URL` | ladder email, signed webhooks, HS suggestions | W1/W3 |

### C8. What is left overall (phases and surfaces)
- **Phases:** P8.6 (owner-gated), P12.1–P12.7, I1/I2/I3 (connect ticks), plus this plan's W0–W4.
- **Surfaces still stand-in-verified only:** every app route (`/app`, inbox, workspace, pack, ask, radar, masters, tour) → W3; `/embed` webhook log → W3; landing proof strip → W1.5; all landing sections → W4.
