# T2 session handoff: P7 (host shell) + P11 (landing, proof, trust, docs, embed) + UI revamp · 13 Dec 2026

**Role:** T2, the surface terminal. It builds the UI and talks to the API only through T1's SDK.
**Status:** all P7 and P11 UI sub-phases are built and tested against the dev stand-in. Two things are open:

- **The real-API run is not green.** The UI works; the shared dev database does not match the canned scenario the specs were written for (D-F128).
- **The connect ticks (I1/I2) are T1's.** They need the reseed below.

This file supersedes nothing. Read it first. Then read `T2-P7.md` and `T2-P11.md` for the per-phase details. Messages to other terminals are in `LANE-NOTES.md`, and decisions are D-F70…D-F76 and D-F125…D-F128 in `DECISIONS.md`.

---

## 1. Executive summary

- **P7 workspace UI, P7.1–P7.7 (UI ✅).**
  - Register (now labelled "Shipments") and inbox.
  - Workspace: readiness card, live desk, drop zone, truth matrix, evidence drawer, findings with resolver.
  - Pack and handoff, phone mirror, deadline radar (now with a timeline overview), Ask, masters (7 tabs), and a 7-step tour.
  - All built on T1's typed SDK through one adapter.
- **P11 site, P11.1–P11.5 (UI ✅).**
  - Thirteen landing sections, `/proof`, `/proof/model-card`, `/trust`, `/docs` and `/docs/[slug]`, and `/embed`.
  - `/embed` now mounts T3's panel.
  - `tools/check-proof.mjs` replaced the stub and is mutation-tested.
- **Owner-directed UI revamp, same day.** Reference sites: the Bunker live site and repo, tradeonmeridian.xyz, the round-1 niryatiq-six site.
  - Landing rebuilt in that grammar: ASCII port hero, framed live demo for Read, Check, Fix, Send, and a carousel judge path built on the 21st.dev Feature Carousel pattern.
  - Footer rebuilt to Bunker's layout.
  - Navigation regrouped into Demo, Proof, Developers, Trust. The logo returns to `/`.
  - Brand colour is now signal blue.
  - Landing CPU use cut.
- **Tests on the stand-in:**
  - full e2e: 167 pass, 7 skipped by design
  - landing: 38 pass
  - axe: 38 pass
  - hero journey: pass
  - `check:proof`: ok on 93 numbers
  - ESLint and typecheck on T2 paths: 0 errors
  - `check:boundaries`: ok
- **Tests on the real API (:3005, no stand-in):**
  - `workspace.spec`: 8 pass, 13 fail, 1 skip (one worker)
  - `hero.spec`: fails at the drop zone
  - Cause: the dev database state (§8).

---

## 2. Phases and sub-phases (T2)

| Sub-phase | Status | Evidence |
|---|---|---|
| P7.1 Tokens, kit, shell | ✅ | shell and stage spine; `check:boundaries` ok |
| P7.2 Register and inbox | ✅ UI | `register.spec` (incl. passcode, D-F127) |
| P7.3 Workspace frame, readiness, live desk, drop zone | ✅ UI | `workspace.spec` on the stand-in |
| P7.4 Truth matrix and evidence drawer | ✅ UI | PL gross → `H14`; CI bbox overlay; axe clean |
| P7.5 Findings and resolver | ✅ UI | accept, override and dismiss, undo, j/k/a keys |
| P7.6 Pack, handoff, timeline, radar, phone mirror | ✅ UI | `hero.spec` passes on the empty stand-in (10 pack kinds) |
| P7.7 Ask, masters, tour | ✅ UI | `ask.spec`, `first-use.spec` |
| P11.1 Header, footer, utilities | ✅ | L-05 keyboard menus; footer on Bunker's layout |
| P11.2 Sections 1–4 | ✅ | hero, marquee, problem, how |
| P11.3 Sections 5–8 | ✅ | confirm, sits, stages, proof strip |
| P11.4 Sections 9–13 | ✅ | model, developers, judge, FAQ, CTA |
| P11.5 /proof, /trust, credits, /embed, check:proof | ✅ | `check:proof` ok; `/embed` mounts the panel |
| **I1/I2 connect ticks** | ⬜ | T1 runs them; needs the reseed in §8 |
| P12 UI share (a11y, perf, venue fallback look) | ⬜ | Lighthouse and bundle size are now possible (T1 says `next build` passes, D-F111) |

**Features:** F-41, F-43, F-44 and F-45 are `passes: true`. **F-42** ("one-screen flow from drop to verdict") stays `false` until the hero journey passes on the real pipeline at I2.

### Project snapshot (from BUILD-PLAN, for context)

| Phase | Owner | Status |
|---|---|---|
| P0, P1, P2 | T1 | ✅ |
| P3 Mailroom and Reader, P4 Examiner | T1 | ✅ 5/5 each |
| P5 Customs and ML | T3 | ✅ 7/7 (B3 LLM baseline pending, Q-F15) |
| P6 Clerk | T3 | ✅ 4/4 |
| P7 Workspace UI | T2 | ✅ UI |
| P8 Dispatcher and voice | T3 | 6/7 (P8.6 first live call waits for the owner's "dial") |
| P9 Archivist, P10 Platform | T3 | ✅ |
| P11 Landing and proof | T2 | ✅ UI |
| P12 Harden, evals, deploy, rehearse | T1 (+T2) | ⬜ 0/7 |

---

## 3. Surfaces

| Route | What | Data | Notes |
|---|---|---|---|
| `/` | 13 sections, `data-testid="section-<id>"` | hero and story read `GET /shipments/SHP-118` and `POST /ask`; proof strip and model chart read the report files | The ASCII canvas and the pipeline animation stop off-screen |
| `/proof`, `/proof/model-card` | findings, extraction, speed, HS model, how measured | `loadReports()` | HS report final; 3 eval reports pending |
| `/trust` | 4 limits, sources, `verified:false` table, credits, FAQ | `data/rates`, `data/costs.json`, `src/content/*` | |
| `/docs`, `/docs/[slug]` | T3's 7 markdown pages | `src/content/docs/*.md` | `/openapi.json`, `/llms.txt`, `/panel.js` all 200 |
| `/embed` | "Acme ERP" host page | loads `/panel.js`, mounts `<niryatiq-panel shipment="SHP-118" api="/api/v1">` | the webhook log is still static (§9) |
| `/app` | Shipments register | real SDK | "needs you" banner, history toggle |
| `/app/inbox` | mail, WhatsApp, uploads | real (documents and messages are real since P3, D-F112) | |
| `/app/s/[ref]` | workspace: matrix, findings, documents, timeline | real SDK | `?tab=`, `?doc=&obs=&fact=` open the drawer |
| `/app/s/[ref]/pack` | pack, exchange, handoff, phone | real SDK | 10 kinds; BOE_DRAFT only with an LC |
| `/app/ask`, `/app/radar`, `/app/masters` | Ask, radar timeline, 7 master tabs | real SDK | |

App header: Shipments (test id `module-register`), Inbox, Ask, Deadline radar, Masters, a labelled stage strip, owner lock, theme and tour. The logo goes to `/`.

---

## 4. How the UI layer is built (for integration)

- **Data path.** Components → `src/lib/ui/api.ts` (`nq`) → `src/lib/ui/nq.ts` → `src/lib/ui/sdk-adapter.ts` → T1's `@/lib/sdk/client` (`createClient()`, zod-parsed, `{data}`-wrapped). The adapter maps SDK shapes to view types in `src/lib/ui/types.ts`. No UI file imports `@/lib/db`, `@/lib/agents` or `@/lib/channels` (`check:boundaries`).
- **Dev stand-in.** `src/lib/ui/canned/**` runs only when `NEXT_PUBLIC_NQ_SOURCE=canned` (SHP-118 already filled) or `canned-empty` (hero start). The flag is inlined at build time, so production always uses the real API. **Delete `src/lib/ui/canned/**` after I1/I2 pass (D-F70).**
- **Live data.** `src/lib/ui/live.ts` (`useLive`, `invalidate`) polls; it slows to 30 s on a 501. Events poll `events?after=<seq>`. `deskRow` reads both the real event keys (`file`, `via`, `facts`, `message`) and the canned ones.
- **Proof rule (FR-45).**
  - Every report number is printed through `<P k raw>` (`src/components/site/Proof.tsx`) or a `data-proof` attribute.
  - `pnpm check:proof` (with `BASE_URL`) resolves each key in its report file. It requires pending reports to show no figure, and fails on any percentage outside a proof element (5 % and 95 % are allowed).
  - **Never type a result by hand on `/` or `/proof`.** The checker caught hand-typed figures in the judge cards this session.
- **Landing grammar.**
  - `src/components/landing/kit.tsx`: `Split`, `Widget`, `Panel`, `Heading`.
  - `stepper.tsx`: `useInView(ref)` plus `useStepper(durations, inView)`. The ref lives in the component; the lint rule `react-hooks/refs` forbids returning refs from the hook.
  - `LiveGuard.tsx` pauses infinite CSS animations in off-screen `[data-live]` sections.
  - `AsciiScene.tsx`: a canvas port scene at 12 fps; its loop stops off-screen.
- **Navigation.** `src/components/site/nav.ts`: DEMO_NAV, PROOF_NAV, DEV_NAV, TRUST, and CTA "Start the judge tour" → `/app?tour=1`.
- **Brand.** `--brand` is now signal blue `#1d3cff` (dark mode `#7d93ff`). Fonts are unchanged and match Bunker: Allo, Instrument Serif, IBM Plex Mono.
- **Server components.** They must import `btn` from `@/components/kit/btn`, not from the `"use client"` kit barrel. A non-component export from a client module turns into a reference, and `btn.primary` becomes undefined.
- **Next 16 `cacheComponents`.** `params` and `usePathname` / `useSearchParams` must sit inside `<Suspense>`. Site pages read reports and docs with `fs` and `/*turbopackIgnore: true*/` so tracing stays narrow.

---

## 5. What changed this session (the revamp)

- **Footer:** Bunker's layout (`360+0.26w`, plus 40 px so the "i" dot clears the status line), blue halftone wordmark, columns Demo / Proof / Developers / Project.
- **Hero:** own headline block, a faint dot field, the ASCII port band (crane, ship, containers, swell), then the live pipeline diagram (`hideCopy` prop on `pipeline-hero.tsx`).
- **Read, Check, Fix, Send:** framed `[ live example ]`, pill tabs with progress, Pause and Replay, three large visual cards with arrows, four ruled summary columns. Test ids `story-tab-*`, `story-step-*`, `story-pause`, `story-replay`.
- **Confirm:** a verifier console with a scan band, a fill bar per row, stamped verdicts, `data-state` per row.
- **Sits:** XportPRO stages → NiryatIQ → CHA at full width, with moving packets.
- **Stages:** a 7-node rail and one large card.
- **Model chart:** full width, with bars that grow in view.
- **Judge path:** a carousel built on 21st.dev Feature Carousel #10466 (D-F125, credited). ASCII scenes, no invented numbers.
- **`/trust` and `/proof`:** the same headings. Trust is four numbered limits.
- **Radar:** `RadarTimeline` overview (lanes per shipment, square-root time axis).
- **Page bodies:** Radar, Masters and Ask now align with their headers (the `lg:mx-0` drift is fixed).

---

## 6. Verification (commands and last results)

```bash
# stand-in demo server (mine), keep running for the demo
NEXT_DIST_DIR=.next-t2 NEXT_PUBLIC_NQ_SOURCE=canned pnpm exec next dev -p 3001
# empty-state server for the hero (stopped now; start when needed)
NEXT_DIST_DIR=.next-t2e NEXT_PUBLIC_NQ_SOURCE=canned-empty pnpm exec next dev -p 3004
# real-API server (stopped now)
NEXT_DIST_DIR=.next-t2r pnpm exec next dev -p 3005

E2E_SOURCE=canned BASE_URL=http://localhost:3001 pnpm exec playwright test --grep-invert hero --output <own dir>   # 167 pass
E2E_SOURCE=canned BASE_URL=http://localhost:3004 pnpm exec playwright test tests/e2e/hero.spec.ts --output <own dir> # 1 pass
BASE_URL=http://localhost:3001 pnpm check:proof                                                                      # ok, 93 numbers
pnpm exec eslint --quiet <T2 paths> ; pnpm typecheck ; pnpm check:boundaries                                          # clean
```

Rules for running e2e:

- Use `--output` to a private folder (or `E2E_OUT`), and one Playwright command at a time. Runs that share `test-results/` collide; T3 runs `t3.playwright.config.ts` in parallel.
- `E2E_SOURCE=canned` makes the UI passcode `demo`. Without it, the passcode comes from `.env` (`playwright.config.ts` loads `.env`).
- `global-setup.ts` posts `/api/v1/demo/reset` on the real route before every run.

---

## 7. Real, stand-in, broken

| Area | State |
|---|---|
| Register, workspace, matrix, findings, events, readiness, masters, documents, messages, decisions, `shipments.create`, demo load/send | real API, renders without errors when opened by hand on :3005 |
| HS model numbers on `/` and `/proof` | real (`ml/reports/hs-v1.json`, final) |
| Findings, extraction and latency reports | pending files; pages show the command, no figures |
| Panel on `/embed` | real (T3's `/panel.js`), same-origin session |
| Webhook log on `/embed` | **static text**, not wired |
| Stand-in `src/lib/ui/canned/**` | still present; delete after I1/I2 |
| Real-API e2e | **not green**, data mismatch (§8) |

---

## 8. Blocker for integration: dev DB vs canned specs (D-F128)

- After `global-setup`'s `/demo/reset`, the live SHP-118 has **3 blockers** (WGT-002, HSC-001, DOC-002). The specs expect **5** (QTY-001, WGT-002, HSC-001, PRC-001, DOC-002), and the shipment titles differ.
- `hero.spec` needs an **empty** SHP-118 at the start, and the live database has none.
- When opened by hand on :3005, the matrix, findings and readiness render with **no API errors and no console errors**.
- With six workers the specs also contend on the shared Neon database: 3 pass with six workers, 8 pass with one.
- **Fix (T1):**
  1. Make `/api/v1/demo/reset` restore the canned SHP-118 (5 blockers), or run `pnpm db:seed --reset --canned`.
  2. Add an empty-state reset for the hero (for example `/demo/reset?state=empty`), and call it from `hero.spec`.
- Then run `workspace.spec` with `--workers=1` and `hero.spec` against a server with no stand-in, and post the result in LANE-NOTES.

---

## 9. Open items, by owner

**T2 (in lane, not done):**
1. **Run the real-API specs after T1's reseed**, fix any UI gaps, then delete `src/lib/ui/canned/**` and the `NEXT_PUBLIC_NQ_SOURCE` switch in `src/lib/ui/nq.ts`.
2. **Wire the `/embed` webhook log** to `GET /api/v1/webhooks/deliveries?limit=20` (poll, print into `embed-webhook-log`).
3. **Lighthouse (L-07), `npx impeccable detect` (L-09), bundle size (NFR-05).** Now possible, since `next build` passes per T1's D-F111.
4. **Re-measure landing CPU on the production build.**
   - Development build, main thread busy: 34 % with the hero in view, 29 % at the stages section. Before the fixes: 42–46 %. App pages: 8–11 %.
   - The remaining ~20 points are native paint and composite work, not yet isolated.
5. **Dark-mode review** of the revamped `/trust` and `/proof`.
6. **21st.dev licence check** before publishing (Q-F09 default; D-F125).
7. **Report shapes.** If `evals/*` writes field names that differ from the types in `src/lib/ui/reports.ts`, change those types. `check:proof` names the mismatched key.

**T1:** the reseed and the empty-state reset (§8); I1/I2; README "UI credits" from `src/content/credits.ts`; generated documents kept out of the matrix and inbox (T3's ask); P12 evals (`eval:findings`, `eval:extract`, `eval:latency` write the three pending reports), security, deploy, rehearsal.

**T3:** keep the guard I added in `tests/e2e/t3-surface.spec.ts` (reuse the panel the page already mounts); rerun any `panel.spec` run that stopped (see §10); W&B public (H-13); B3 baseline only on the owner's "record b3".

**Owner:** "dial" for P8.6; W&B visibility; Q-F12 spot-check; Q-F14 licence; Q-F15 B3; fans back to auto after demos (the GPU is idle; no ML job is running).

---

## 10. Incidents (told to the affected terminal)

- While clearing a stuck Playwright run, my kill pattern also matched T3's `panel.spec.ts` run (`t3.playwright.config.ts`). It was alive again seconds later; T3 probably restarted it. T3 was told in LANE-NOTES.
- The passcode test (before D-F127) typed the real `.env` owner passcode into a field the stand-in rejects, so Playwright traces captured it. All local copies were deleted, and a search of `test-results/`, `docs/` and the scratchpad found none left. T3 was asked to check their own `test-results/`.
- My own processes: :3004 and :3005 are stopped. :3001 keeps running for the demo. :3000 is T1's.

---

## 11. Decisions and notes

- **T2 decisions:** D-F70 (SDK only, stand-in), D-F71 (21st as patterns), D-F72 (drawer modal under 1700 px), D-F73 (phone layout), D-F74 (copy: no "unlock"), D-F75 (footer repo link), D-F76 (deadlines touched by a blocker), D-F125 (Feature Carousel), D-F126 (navigation), D-F127 (e2e passcode per target), D-F128 (real-API blocker).
- **LANE-NOTES, T2 entries this session:**
  - the production build (since fixed by T1, D-F111)
  - docs and URLs (done by T3)
  - README credits and report shapes
  - the UI revamp and the real-API run
  - the panel on `/embed` and the guard in T3's spec
  - landing CPU
- **Screens:** `docs/screens/p7/*`, `docs/screens/p11/*`, references in `docs/screens/refs/*`.
- **Nothing is committed.** The owner commits.

---

## 12. Files T2 owns or changed (main ones)

- `src/components/app/*`: AppShell, StageSpine, RegisterPage, InboxPage, WorkspaceView, useWorkspace, TruthMatrix, EvidenceDrawer, FindingsTab, Resolver, PackPage, RadarPage, **RadarTimeline**, AskPage, MastersPage, providers, and others.
- `src/components/landing/*`: **kit, stepper, AsciiScene, LiveGuard, InView**, LandingHero, pipeline-hero (`hideCopy`), SourceMarquee, ProblemStack, HowStory, ConfirmSection, SitsBeam, StagesTimeline, ProofStrip, ModelSection, charts, DevSection, Terminal, JudgePath, Faq, FinalCta, LandingFooter, Frame (`data-live`).
- `src/components/site/*`: nav, SiteHeader, SitePageHeader, Proof.
- `src/components/kit/{index.tsx,btn.ts}`: CodeBlock is focusable.
- `src/components/docs/*`.
- `src/lib/ui/*`: adapter, live, reports, canned.
- `src/lib/docs/load.ts`.
- `src/app/(site)/**`, `src/app/embed/**`, `src/app/globals.css` (brand blue, motion keyframes, off-screen pause).
- `src/content/{faq,sources,credits}.ts`.
- `tools/check-proof.mjs`.
- `tests/e2e/{landing,a11y,register,workspace,hero,ask,first-use}.spec.ts`, `helpers.ts`; a one-line guard in T3's `t3-surface.spec.ts`.
- Archived round-1 landing files: `docs/99-ARCHIVE/round1-landing/`.

---

## Appendix: prompt for the orchestrator

See the reply in chat. The same text is below so it survives the session.

```text
You are the orchestrator for NiryatIQ (LogiTHON 3.0, PS 2) in ~/logithon-2026. Integrate T2's work (P7 host shell, P11 site, 13 Dec UI revamp) with T1 and T3 without losing anything.

Read in this order, and nothing else first:
1. docs/04-DELIVERY/handoff/T2-SESSION.md   (this handoff: status, surfaces, architecture, blockers, owners)
2. docs/04-DELIVERY/LANE-NOTES.md            (T2 entries of 13 Dec; anything still marked open)
3. docs/04-DELIVERY/DECISIONS.md             D-F70..D-F76, D-F111, D-F112, D-F125..D-F128
4. docs/04-DELIVERY/handoff/T2-P7.md and T2-P11.md (per-phase detail), T3-P5-P6.md, T3-P8-P10.md
5. docs/04-DELIVERY/CURRENT-STATE.md, BUILD-PLAN.md (P7, P11, I1, I2, P12)

Facts to rely on:
- T2 UI is done on the dev stand-in: stand-in e2e 167 pass, landing 38, axe 38, hero 1, check:proof ok (93 numbers), lint/types/boundaries clean on T2 paths.
- The UI reads the API only through T1's SDK via src/lib/ui/sdk-adapter.ts; the stand-in (src/lib/ui/canned/**) runs only with NEXT_PUBLIC_NQ_SOURCE=canned|canned-empty and must be deleted after I1/I2.
- Real-API e2e is NOT green: workspace 8/22 (one worker), hero fails at the drop zone. Cause is the dev DB, not the UI (D-F128): after /api/v1/demo/reset SHP-118 has 3 blockers, specs expect 5; hero needs an empty SHP-118.

Do, in order, and post each result in LANE-NOTES:
1. T1: make /api/v1/demo/reset restore the canned SHP-118 (5 blockers), or run `pnpm db:seed --reset --canned`; add an empty-state reset for the hero and call it from hero.spec.
2. Start a server with no stand-in (e.g. NEXT_DIST_DIR=.next-i1 pnpm exec next dev -p 3005). Run, one at a time, each with its own --output dir:
   BASE_URL=http://localhost:3005 pnpm exec playwright test tests/e2e/workspace.spec.ts --workers=1
   BASE_URL=http://localhost:3005 pnpm exec playwright test tests/e2e/hero.spec.ts
   then the full suite. Hand UI failures to T2 with the error-context snapshot; hand data/API failures to T1/T3.
3. When I1/I2 are green: T2 deletes src/lib/ui/canned/** and the switch in src/lib/ui/nq.ts; flip F-42 only after hero passes on the real pipeline.
4. Production build (passes per D-F111): T2 runs Lighthouse (L-07), `npx impeccable detect` (L-09), bundle size (NFR-05), re-measures landing CPU on the production build.
5. T2 open items: wire the /embed webhook log to GET /api/v1/webhooks/deliveries?limit=20; dark review of /trust and /proof; 21st.dev licence check (D-F125) before publishing.
6. T1: README "UI credits" from src/content/credits.ts; P12 evals write evals/reports/{findings,extraction,latency}.json with the field names in src/lib/ui/reports.ts, then `BASE_URL=... pnpm check:proof` must stay green.
7. T3: keep the guard in tests/e2e/t3-surface.spec.ts (reuse the mounted panel); rerun any panel.spec run that stopped.

Rules: never commit or push unless the owner says so; never print .env values; no live LLM; run Playwright with a private --output dir and E2E_SOURCE=canned only against the stand-in; do not kill processes by pattern (check the command line, kill by port/pid you started); owner decisions pending: "dial" (P8.6), W&B public (H-13), Q-F12, Q-F14, Q-F15 (record b3).
```
