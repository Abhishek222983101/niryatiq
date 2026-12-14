# T2 understanding (surface / UI), 12 Dec, before H+0

## What NiryatIQ is and what T2 builds
NiryatIQ reads every paper of an export shipment (PO email, CI PDF, messy PL Excel, supplier photo, LC, SI, GST invoice, CHA checklist).
It lines the facts up against one truth record and gives each a verdict: Match, Close match, No match or Unavailable, with evidence on the source.
It suggests the fix with its authority and the ₹ at stake, generates the pack only on Go, hands off to the CHA, checks what comes back, and gets one action approved on a Hinglish call.
It is API-first: the host shell, `<niryatiq-panel>`, webhooks and MCP all use one REST API. AI reads, code decides, you approve.
T2 builds everything a person sees: the host shell `/app/**` (register, inbox, workspace, pack, ask, radar, masters), the `/embed` page shell, the landing `/`, `/proof`, `/trust` and `/docs` pages.
The UI talks to the API only through `@/lib/sdk`. It never imports db, agents or channels.
Every number on screen comes from the API or a report file, with a `DataTag`. DESIGN-SYSTEM §1 is a hard rule.
My paths: `src/app/{(site),(app),embed}/**`, `src/components/**`, `src/content/**`, `src/lib/ui/**`, `tests/e2e/**`, `docs/screens/**`. Dev server on :3001.

## My sub-phases, in order, with their Done-when (copied)
1. P7.1 (needs P0.3): "`/app` renders the shell; `pnpm check:boundaries` ok; screens `docs/screens/p7/`."
2. P7.2 (needs P1.6): "e2e `register.spec.ts` (3 live shipments + history toggle 40)."
3. P7.3: "dropping the 8 hero files shows desk rows and readiness turning No-Go (fixture mode) — `hero.spec.ts` part 1."
4. P7.4: "clicking the PL gross cell highlights `H14`; clicking CI gross highlights the PDF box (AC-02, FR-43)."
5. P7.5: "`hero.spec.ts` part 2: accept 5 → Go within 2 s each (NFR-01)."
6. P7.6: "`hero.spec.ts` part 3 (dry-run call → approved)."
7. P7.7: "e2e `ask.spec.ts`, `first-use.spec.ts` (tour)."
8. P11.1: "L-05, L-06." · P11.2–P11.4: each needs `shooter` at 390 + 1440 and `REDUCED=1` (no separate command).
9. P11.5: "`pnpm check:proof` green (L-02); credits present (L-12)." Phase done: LANDING-SPEC L-01…L-12 all ✅.

## What I need from T1 / T3 (file → earliest)
- T1 P0.2 `src/app/(app)` archived, `tsconfig` excludes `archive` → H+1 · P0.3 deps (gsap, motion) + scripts `check:boundaries`, `e2e`, `check:proof` → ≈H+1
- T1 P1.3 `src/lib/platform/schemas.ts` + `src/lib/sdk/client.ts` (`nq.*`) → ≈H+2 · P1.4 501 stubs for every route → ≈H+2:15
- T1 P1.5 `GET /shipments`, `/{ref}`, `/facts`, `/matrix`, `/findings`, `/events` + seed of 3 shipments → ≈H+2:30 · P1.6 `tests/contract/pending.json`, `tools/check-connect.mjs` (the gate) → ≈H+2:30
- T1 P2 `data/fixtures/shipments/SHP-118/01…08` (files to drop) + `data/golden/**` → ≈H+4 · P2.4 `data/seed/history.json` (40 rows) → ≈H+4
- T1 P3.4 `POST /documents`, `GET /documents/{id}` (observations + evidence), `/pages/{n}.png` → ≈H+6 · P4.5 `POST /findings/{id}/decision` → ≈H+9 · P3.5/P12.1 `evals/reports/*.json` → H+6 / H+17:30
- T3 P5.4 `ml/reports/hs-v1.json` → ≈H+7 · P6 `POST/GET /shipments/{ref}/pack`, `/exchange` → ≈H+12 · P8 `GET /actions`, `/actions/{id}/approve|reject`, `/calls/{actionId}/simulate`, deadlines/radar → ≈H+14
- T3 P9 `POST /ask`, `GET /search` → ≈H+15 · P10 `public/panel.js`, `GET /webhooks`, `/openapi.json`, `/llms.txt` → ≈H+17

## What T1 / T3 depend on from me (CANON names)
- Routes (CANON §7): `/` `/proof` `/trust` `/docs` `/docs/[slug]` `/app` `/app/inbox` `/app/s/[ref]` `/app/s/[ref]/pack` `/app/ask` `/app/radar` `/app/masters` `/embed`.
- `/embed` page shell ("Acme ERP" + panel slot + webhook log) for T3 P10.3. The e2e specs T1 runs at I1 and I2: `tests/e2e/hero.spec.ts` parts 1–3, `register.spec.ts`, `ask.spec.ts`, `first-use.spec.ts`.
- Verdict labels Match · Close match · No match · Unavailable. Tokens `--v-match|close|mismatch|unavailable(-soft)`, `--sev-blocker|warning|info`, `--live`. `useLive(url, ms)` in `src/lib/ui/live.ts`.
- Components named in DESIGN-SYSTEM §6, for example `TruthMatrix`, `EvidenceDrawer`, `PhoneMirror`, `ReadinessCard`. URL state `?tab=&focus=&doc=` and the keys j/k/a/e//Esc.

## Unclear, contradicting or a guess (all closed 12 Dec: DECISIONS D-F22…D-F44, Q-F11, Q-F13)
Map: 1→D-F22 · 2→D-F22 · 3→D-F24 · 4→D-F25 · 5→D-F26 · 6→D-F27 · 7→D-F28 · 8→D-F29 (API §2.1) · 9,10,11,12→D-F23/D-F38 · 13→D-F30 · 14→D-F33 · 15→D-F32/Q-F13 · 16→D-F34 · 17→D-F35 · 18→D-F36 · 19→Q-F11 · 20→D-F43.
1. P2 owner: BUILD-PLAN.md:141 and :66 put P2 and `data/{fixtures,golden,seed}` in "Lane B", and :146 says "B writes the JSON". TERMINALS.md:14 and BUILD-PROMPT.md:14 give them to T1. I assume T1.
2. Old role names: BUILD-PROMPT.md:31-36 (main/ui/ml, ui runs P2), DECISIONS.md:49 D-F20, LANE-NOTES.md:3 and BUILD-PLAN.md:236 "ROLE main". These are superseded by t1/t2/t3.
3. TERMINALS.md:35 says the stub returns a canned No-Go for SHP-118 once P1.5 seeds it. BUILD-PLAN.md:137 says P1.5 seeds SHP-118 "empty". What do I build S4 against before P4?
4. The P7.3, P7.5 and P7.6 Done-whens need T1 P3/P4 and T3 P6/P8 running for real. TERMINALS.md:33 bans ticking while my endpoints are in `pending.json`. So I can't tick P7.3+ before I1/I2. Do we split it into "UI done on canned data" and "green at I1/I2"?
5. Hero file count: BUILD-PLAN.md:188 says 8 files, PRD.md:164 (AC-14) says 6, PRD.md:154 (AC-04) lists 7 documents, and SCENARIOS.md:45-52 lists 01–08. I assume 8.
6. Evidence cell: LANDING-SPEC.md:48 shows "cell H48". PRD.md:152, BUILD-PLAN.md:189 and SCENARIOS.md:47 say H14. I assume H14 everywhere.
7. Tour: WORKFLOWS.md:88 starts at `/app?tour=1` with 7 steps from the register. LANDING-SPEC.md:36 starts at `/app/s/SHP-118?tour=1`, and :55 has 6 JudgePath cards.
8. No API endpoint for these screen needs (the API.md:22-53 list): inbox `GET /documents?unfiled` + messages and CHA/buyer panes (WORKFLOWS.md:19), the type-confirm chip (:60), masters/settings/system (:24), the 40-row history toggle (DESIGN-SYSTEM.md:130), presence heartbeat (:134), call captions/`call_events` (:121), the passcode cookie (API.md:15), "Use the demo documents" (WORKFLOWS.md:79), fact "Restore v1" (:53).
9. Route folders that no lane owns (BUILD-PROMPT.md:14,16): `api/v1/{demo,radar,masters,messages}`. `shipments/{ref}/pack|exchange|deadlines` sit in T1's folder but are T3 features.
10. `src/content/**` is mine (BUILD-PROMPT.md:15), but P10.5 has T3 writing `src/content/docs/*.md` (BUILD-PLAN.md:217). Who writes the docs markdown?
11. `tests/e2e/panel.spec.ts` is in my path but is T3's Done-when (BUILD-PLAN.md:215). Who writes it?
12. `src/app/globals.css` and the root `src/app/layout.tsx` are in no lane (BUILD-PROMPT.md:15). P7.1 must add tokens there (DESIGN-SYSTEM.md:53) and LANDING-SPEC.md:27 merges utilities into it. I assume T2 owns both.
13. /proof and landing §8/§9 import `evals/reports/*.json` and `ml/reports/hs-v1.json` at build time (LANDING-SPEC.md:52-53). Those files are missing until P5.4/P12.1, so a static import breaks the build. TERMINALS.md:151 wants "pending" shown. The exact file names and JSON shape are not in my read list.
14. `check:boundaries` (BUILD-PLAN.md:186): P0.3 adds the script name, but no phase builds the tool.
15. Ports: BUILD-PROMPT.md:90 puts t2 on :3001. `tools/shoot.mjs:5` defaults to :3000 (needs `BASE_URL`). `playwright.config.ts:3` uses :3100 with `pnpm start`, which needs a build. Three `next dev` in one folder share `.next` [VERIFY Next 16 lock].
16. Stale decisions: DECISIONS.md:20 D-13 (Geist, dark navy) vs DESIGN-SYSTEM.md:65 Allo (globals.css:148 uses Allo, so I keep it). :16 D-09 "no shadcn CLI" vs CLAUDE.md shadcn MCP. :23 D-16 "green = money" vs DESIGN-SYSTEM.md:37.
17. DataTag kind: LANDING-SPEC.md:22 says `unverified`, DESIGN-SYSTEM.md:43 says `verified:false`. I assume the code is `unverified` and the label is "verified:false".
18. AC-06 "CI cell turns match after regeneration preview" (PRD.md:156): no screen spec says what a regeneration preview looks like.
19. Footer "GitHub repo" (LANDING-SPEC.md:38): is the repo public, and what is its URL?
20. state.json `blocked_on_owner` "go Neon" and 00-START-HERE status disagree with TERMINALS.md:58 and DECISIONS.md:48 D-F19, which say H-1/H-2 are done.

## Risks at connect, and how I test early
- SDK or schema drift: import types only from `schemas.ts`, never hand-typed. Run `pnpm check:connect` and typecheck after every T1 `CONTRACT-CHANGE:`.
- Stubs return 501: every screen gets real loading, empty and error states. The e2e tests check the states, not only the happy path.
- Evidence coordinates (bbox units: PDF points vs pixels, page scale) and the sheet-cell format: write `ASSUME:` lines and test against the first real P3 document, not only canned data.
- Events polling (`?after=seq`, ETag, 304): unit-test `useLive` against the P1.5 stub as soon as it exists.
- Missing report files: the reports loader returns `pending` when a file is absent, and the build stays green without the files.
- Boundary rule: grep `src/app/(app)` and `src/components/app` for `@/lib/(db|agents|channels)` before each tick.
- Port and `.next` collisions with T1/T3 dev servers: confirm on the first `pnpm dev -p 3001`.

## First 5 actions (after the build prompt)
1. Post the LANE-NOTES questions to T1: items 3, 4, 8, 9, 10, 11, 12, 13, 14 above, each with my default.
2. Check P0.3 is ticked. Then add the `v-*`, `sev-*` and `live` tokens to `globals.css` and merge the Bunker utilities and the reduced-motion block.
3. Port the Bunker kit (`DataTag` etc.), `CornerFrame`, `DotGrid`, `Reveal`, `src/lib/ui/live.ts`, and check each source against its installed `.d.ts`.
4. Build `AppShell`, `StageSpine` and `src/app/(app)/app/layout.tsx`. Shoot `/app` at 1440 and 390 on :3001 and look at the shots.
5. Run `pnpm check:boundaries`, tick P7.1 with evidence, and draft `register.spec.ts` for P7.2 against the stub API.

Context loaded. Waiting for the build prompt.
