# T3 session handoff: everything T3 did, what is open, and how to integrate it (13 Dec 2026, ~04:30 IST)

**Who this is for:** the orchestrator (T1) and anyone finishing NiryatIQ end to end.
**Read with:** `handoff/T3-P5-P6.md` (ML, customs desk, Clerk, full detail) and `handoff/T3-P8-P10.md` (dispatcher, archivist, platform, runbooks). This file is the index and the single list of what is still open. Nothing here was committed; no git command was run.

---

## 1. Brief

T3 (engines + ML + platform) built five phases: **P5** (HS classifier `niryat-hs-v1`, sidecar, customs desk, price bands), **P6** (Clerk: gate, 10 documents, Exchange package, handoff), **P8** (deadlines, actions, email out, CHA back-check, escalation ladder, voice in dry-run, WhatsApp in), **P9** (index, hybrid search, Ask, history pre-fill, anomaly) and **P10** (keys, rate limit, idempotency, CORS, OpenAPI 3.1, signed webhooks, `<niryatiq-panel>`, MCP, docs, `/llms.txt`).

Everything is unit- and contract-tested, and the T3 surface was checked live in a browser against the running app and the real dev database. **One subphase is deliberately not done:** P8.6, the first live phone call, which waits for the owner's "dial now?" (H-6). **One security problem must be fixed before any public deploy** (§6, item S1). Everything that only the owner or T1 can do is listed in §6 with the exact action.

## 2. Verified state (final runs, 13 Dec)

| Check | Result |
|---|---|
| Full `vitest` | **1,129 passed, 72 files** (last full run before the final tool and notebook edits; those do not touch vitest) |
| Contract (`tests/contract`) | **50 endpoints built, 0 pending; 13 job kinds handled, 0 pending** |
| `tsc --noEmit` | **1 error, not T3's:** duplicate function in `tools/record-translate.ts` |
| ESLint on T3 paths | clean |
| `check:boundaries`, `check:secrets` | ok |
| `pnpm check:platform` | green (OpenAPI valid, 7 docs pages, `/llms.txt`, MCP lists 4, panel in Chrome); 7 of 8 runs green, one unexplained failure at the panel step, not reproduced in 12 later runs |
| Live Playwright, T3 config (`tests/e2e/t3.playwright.config.ts`, BASE_URL :3000) | **49 passed, 3 skipped by design** (ask budget; `/embed` block waiting for T2), desktop + mobile |
| Ask on the live dev database | the 5 seeded questions equal `data/seed/expected-answers.json` (5/5) |
| Voice preflight with a tunnel URL | all checks pass; nothing dialled |
| HS sidecar | running on 127.0.0.1:8008, `/health` → `niryat-hs-v1` |

Per-file T3 test counts: dispatcher (deadlines 12, email-out 11, actions 12, cha 9, ladder 15, voice 49, voice-routes 6, whatsapp 9, routes 9, radar-legacy 2), archivist (search 16, ask 18, history 12), platform (platform 14, upload-idempotency 5, auth 10, openapi 7, webhooks 14, mcp 8), customs 38, clerk (see T3-P5-P6), panel e2e 7.

## 3. All phases and subphases (71)

Ticks for T1/T2 phases come from `BUILD-PLAN.md`; T3 re-verified only its own (P5, P6, P8–P10). **The phase header counts in BUILD-PLAN are stale** (P0 1/5, P1 2/5, P2 3/5, P6 3/5, P7 4/5, P12 3/5 disagree with their own subphase lines); the subphase lines are the record.

| Phase | Lane | Done | Open subphases |
|---|---|---|---|
| P0 Bootstrap | T1 | 5/5 | – |
| P1 Data spine | T1 | 6/6 | – |
| P2 Fixtures | T1 | 5/5 | – |
| P3 Mailroom + Reader | T1 | 5/5 | – |
| P4 Examiner | T1 | 5/5 | – |
| P5 Customs desk + ML | T3 | 7/7 | (B3 baseline inside P5.2 not recorded, owner decision) |
| P6 Clerk | T3 | 4/4 | – |
| P7 Workspace UI | T2 | 7/7 | – |
| P8 Dispatcher, channels, voice | T3 | 6/7 | **P8.6 first live call** |
| P9 Archivist | T3 | 3/3 | – |
| P10 Platform | T3 | 5/5 | (panel mount on `/embed` is T2's one line) |
| P11 Landing, proof, trust | T2 | 5/5 | – |
| P12 Harden, deploy, rehearse | T1 (+T2) | 0/7 | **P12.1–P12.7** |
| **Total** | | **63/71** | 8 |

T3 subphases in one line each: P5.1 data ✅ · P5.2 baselines ✅ (B3 ⬜) · P5.3 fine-tune ✅ · P5.4 eval + model card ✅ · P5.5 sidecar ✅ · P5.6 customs desk ✅ · P5.7 price bands ✅ · P6.1 gate ✅ · P6.2 10 templates ✅ · P6.3 Exchange ✅ · P6.4 handoff ✅ · P8.1 deadlines + radar ✅ · P8.2 actions + email out ✅ · P8.3 CHA back-check ✅ · P8.4 ladder ✅ · P8.5 voice dry-run ✅ · **P8.6 live call ⬜** · P8.7 WhatsApp in ✅ · P9.1 index + search ✅ · P9.2 Ask ✅ · P9.3 history + anomaly ✅ · P10.1 keys/idempotency/OpenAPI ✅ · P10.2 webhooks ✅ · P10.3 panel ✅ · P10.4 MCP ✅ · P10.5 docs + llms.txt ✅.

Features (`features.json`) T3 flipped true only after green tests: F-20…F-26, F-28, F-29, F-32, F-34…F-40. **Left false on purpose:** F-27 (handoff sheet → approve → send: executor exists and is unit-tested, not yet run through the UI), F-30 (phone approval proven only with simulated answers until P8.6), F-31 (CHA back-check is not called by T1's reader yet), F-33 (T1's).

## 4. What T3 built (where to look)

| Area | Code | Routes / jobs |
|---|---|---|
| ML | `ml/` (scripts 01–07, `serve/app.py`, reports, `MODEL-CARD.md`, artifacts `hs-v1`) | sidecar `/health`, `/v1/classify`, `/v1/embed` (bearer `HS_SIDECAR_TOKEN`) |
| Customs desk | `src/lib/agents/customs/*` | `POST /hs/suggest`; job `customs.assess` (also runs history pre-fill + anomaly) |
| Clerk | `src/lib/agents/clerk/*`, `schemas/exchange.v1.json` | `pack.*`, `exchange.*`; jobs `clerk.generate`, `clerk.exchange` |
| Dispatcher | `src/lib/agents/dispatcher/*`, `agents/examiner/cha.ts` | `deadlines.get`, `radar.get`, `actions.*`, `calls.simulate`; jobs `dispatcher.evaluate`, `dispatcher.notify` |
| Channels | `src/lib/channels/{email-out,email-templates,voice,voice-script,voice-http,whatsapp}.ts` | `/api/voice/{twiml,gather}/[actionId]`, `/api/voice/status`, `/api/whatsapp/inbound` |
| Archivist | `src/lib/agents/archivist/*` | `search.get`, `ask.post`; job `archivist.index` |
| Platform | `src/lib/platform/{route,auth,keys,ratelimit,idempotency,openapi,webhooks,mcp,llms,factview,findings-out,register}.ts`, `src/proxy.ts` | `webhooks.*`, `/openapi.json`, `/llms.txt`, `/api/mcp`; job `webhook.deliver` |
| Panel + docs | `src/panel/niryatiq-panel.ts` → `public/panel.js` (3.2 KB gz); `src/content/docs/*.md` (7 pages) | `/panel.js`, `/docs/*` (T2's renderer) |
| Tools | `tools/{create-key,check-platform.mjs,check-platform,build-panel.mjs,voice-preflight,dial-once,check-pack,gen-exchange-schema}.ts` | `pnpm check:platform`, `pnpm build:panel` |
| Tests | `tests/unit/{customs,clerk,dispatcher,archivist,platform}`, `tests/contract/examples.t3.ts`, `tests/e2e/{panel,t3-surface}.spec.ts`, `tests/e2e/t3.playwright.config.ts` | |

Shared-file changes other lanes must know: `route.ts` now does rate limiting (60/min per key, 600/min per IP keyless), `Idempotency-Key` on every POST (uploads hashed by content), CORS for `pk_` keys, and passes `raw` (exact body) to handlers. `src/proxy.ts` answers CORS preflight for `/api/v1/*` only; Next allows one proxy file, so merge into it.

## 5. Integration: what the orchestrator must wire (nothing else is blocked)

| # | Hook | Where | Done when |
|---|---|---|---|
| I-1 | `examiner.check` enqueues `customs.assess` and `dispatcher.evaluate` after any fact change | T1 pipeline | a new fact on SHP-119 produces HSC/SCH findings and a deadline sync |
| I-2 | Reader enqueues `archivist.index { orgId, shipmentId }` after a document is read, a finding changes, a shipment closes | T1 reader | `/search?q=<word from a new doc>` finds it |
| I-3 | A read **CHK** calls `checkChaChecklist(db, { orgId, shipmentId, documentId })` and is excluded from cross-document rules | T1 reader/examiner | `09-chk.pdf` → CHA-001 + SCH-001 + one pending `send_cha_corrections` (then flip F-31) |
| I-4 | A clock for future-dated jobs: call `POST /api/internal/jobs/run` about once a minute | T1 (cron, GitHub Actions or the shell's presence beat) | the ladder advances on an idle page (email at +2 min) |
| I-5 | Emit `shipment.go` / `shipment.no_go` on verdict change (docs say they are not sent yet) | T1 `core/events` | a webhook subscriber receives them (Q-F23) |
| I-6 | `computeReadiness` next deadline: filter to the six deadline codes or map `LEGACY_CODES` | T1 `db/repo/shipments.ts` | readiness never shows `DLN-001` |
| I-7 | Canned fixture writes `DLN-001/002` as deadline codes; write `si_cutoff` / `lc_presentation` | T1 `tools/fixtures/canned.ts` | radar mapping becomes unnecessary |
| I-8 | Events `last_seq`: return the newest seq when the page is empty or unlimited | T1 events route | a client asking `after=0&limit=1` gets the newest |
| I-9 | Mount the panel on `/embed`: `<script src="/panel.js" defer>` + `<niryatiq-panel shipment="SHP-118" api="/api/v1">` in `#niryatiq-slot`; then un-skip the `/embed` block in `tests/e2e/panel.spec.ts` | T2 | panel visible on `/embed`, delivery log fills |
| I-10 | Matrix and inbox leave out `channel='generated'` documents; SHP-119 HS must be `84714110` | T1 | |
| I-11 | Playwright `global-setup.ts` POSTs `/api/v1/demo/reset` before every run against whatever server it targets; gate it (e.g. `E2E_RESET=1`). T3's runs between ~03:12 and 03:30 probably reset the shared dev DB several times | T1 | no browser run resets a shared database by default |
| I-12 | Fix `tools/record-translate.ts` duplicate function (typecheck) | T1/T2 | `tsc` 0 errors |
| I-13 | Config: `.env` needs `HS_MODEL_MODE=sidecar` (it is `off`), `HS_MODEL_URL`, `WEBHOOK_SIGNING_SECRET`, `MAIL_ALLOWLIST` incl. the owner's own address; Vercel needs `PUBLIC_BASE_URL`, `HS_MODEL_URL` (+ tunnel to :8008), and every CANON §9 name (H-8) | T1 / owner | preflight + `check:connect` green |

## 6. Open items (the single list)

| # | Item | State | Exact next action | Who |
|---|---|---|---|---|
| **S1** | **Anonymous clerk writes** (security) | keyless non-browser requests get clerk write scopes; seen live through a tunnel, tunnel stopped | owner says yes to Q-F24 → T3/T1 change `isSameOriginish` so no-key non-browser calls are read-only; add tests; **before P12.4** | owner → T3/T1 |
| 1 | P8.6 first live call | prepared: `tools/voice-preflight.ts` (all PASS with a tunnel URL), `tools/dial-once.ts` (refuses without `--confirm-dial`) | needs (a) one pending action on the dev DB (none exist), (b) the tunnel only for the call, (c) owner's "dial now?" yes. Runbook: `T3-P8-P10.md` §P8.6. Fix S1 first or keep the tunnel open only for the minutes of the call | owner + orchestrator |
| 2 | B3 Groq baseline | not recorded | owner: skip (recommended; uses the free daily Groq allowance, ~200 calls) or "record b3" on 50 items | owner |
| 3 | W&B project public (H-13) | private | W&B → left nav **Project** → Overview → **Edit** (top right) → **Project visibility** → **Public** → Save; check signed out. If Public is missing: project is Restricted (set Team first) or a team admin enabled "Make all future team projects private" | owner |
| 4 | India hand-set labels (Q-F12) | 150/150 codes valid, max Jaccard 0.46 | expert check of 20 sampled rows; **H020** and **H048** look doubtful (sample table in chat log / rerun the sampler) | owner / domain reviewer |
| 5 | AMCROSS licence (Q-F14) | open | read the AMCROSS "Protoware" service terms: is training on it and shipping the model allowed? | owner |
| 6 | Ask LLM fixtures (H-5b) | not recorded; the rules reader answers all 5 seeded questions | owner says "record ask" (≤ 15 calls) | owner |
| 7 | Real channel sends | WhatsApp sandbox photo, SMTP mail: tested with fakes only | after credentials + tunnel; then flip remaining features | owner + orchestrator |
| 8 | P12.1–P12.7 | not started | T1: evals (owner OK for live latency), security skills (include S1), axe + Lighthouse, `next build` + deploy (H-8, Neon `main` migrate + seed), Opus review, venue fallback (cloudflared installed), rehearsal (H-15, needs P8.6) | T1 |
| 9 | Notebook headers | stale phase counts | recount from subphase lines | T1 |
| 10 | Panel step flake | 1 unexplained failure in 13 runs | watch it; rerun with `--repeat-each=5` if it recurs | anyone |

## 7. Incidents and corrections (honest record)

- **Demo resets:** the shared Playwright config's global setup reset the dev DB before T3's live runs (~03:12–03:30). T3 now uses its own config without it. Anything other lanes created in that window is gone.
- **Tunnel exposure:** a cloudflared tunnel to a T3 dev server (port 3002) was open for a few minutes; anonymous reads worked (S1). Stopped and confirmed (tunnel 530, nothing on 3002).
- **Numbers corrected in the notebook:** search tests 16 (not 22), `platform.test.ts` 14 (not 17), job kinds 13 (not 14), contract 50/0 (not 46/4).
- **Bugs fixed in the verification pass:** radar showed `DLN-001/002` as duplicate deadlines; uploads ignored `Idempotency-Key`; panel baseline used the oldest event, duplicated its box on move, had no initial "Loading…"; `HS_MODEL_MODE=off` silently disabled search embeddings (own `EMBED_MODE` now); docs said approvals are owner-only (they need the `actions:approve` scope), listed unsent events, called upload answers "tickets", missed `--env-file` in the key command.
- **In-flight failures from other lanes** seen during the pass and passing at the end: `tests/unit/examiner/decision.test.ts` (edited 02:53), `tools/seed/canned.ts` sha collision (edited 03:02).
- **Not run:** production `next build` (owner stopped it).

## 8. Running processes

| Process | Started by | Note |
|---|---|---|
| HS sidecar `uvicorn serve.app:app` 127.0.0.1:8008 (PIDs 1715588/1715675) | T3 | needed for HS suggestions and search embeddings; stop with `kill 1715588` |
| `watch -n 1 nvidia-smi` ×2 | owner | GPU idle (no ML work is left on the GPU) |
| `next dev` on :3000, :3001, :3004, :3005 | other lanes | not T3's |

## 9. Rules carried forward (do not break)

Dial only `CALL_TO`, only after the owner answers "dial now?" with yes; calls stay dry-run by default. Email only `MAIL_ALLOWLIST`. No live LLM calls in tests (`LLM_MODE=fixture`); recording is owner-approved. Never print or commit `.env` values; the W&B key pasted in chat should be rotated. No commit or push unless the owner says so. Never invent rates or codes (`verified:false` + OPEN-QUESTIONS). Never mark a feature done if mocked or untested. Live checks against the shared dev DB stay read-only (D-F124).

## 10. Index

Decisions T3: D-F77…D-F93 (P5/P6), D-F113…D-F124 (P8–P10 + verification). Questions T3: Q-F15, Q-F16, Q-F20…Q-F24. Lane notes from T3: `LANE-NOTES.md` rows dated 13 Dec 03:20, 03:40, 04:10, 04:30 (plus 14:00 rows of the first handoff). Handoffs: `T3-understanding.md`, `T3-P5-P6.md`, `T3-P8-P10.md`, this file.

---

## 11. Prompt for the orchestrator (paste as is)

```text
You are the NiryatIQ orchestrator (T1) taking over T3's finished work. Repo ~/logithon-2026; the notebook in docs/ is the plan of record (AGENTS.md conflict order applies).

READ FIRST, in order:
1. docs/04-DELIVERY/handoff/T3-SESSION-HANDOFF.md  (index, verified state, integration hooks I-1..I-13, open items S1 + 1..10)
2. docs/04-DELIVERY/handoff/T3-P8-P10.md  (interfaces, P8.6 runbook, finish list)
3. docs/04-DELIVERY/handoff/T3-P5-P6.md  (ML, customs desk, Clerk)
4. docs/04-DELIVERY/LANE-NOTES.md rows from T3 dated 13 Dec (03:20, 03:40, 04:10, 04:30)
5. docs/04-DELIVERY/BUILD-PLAN.md P8–P12 and DECISIONS D-F113..D-F128, OPEN-QUESTIONS Q-F20..Q-F24

STATE: 63 of 71 subphases done. Open: P8.6 (first live call, owner-gated) and P12.1–P12.7 (yours). T3 verified: vitest 1,129 passed / 72 files, contract 50 built 0 pending 13 job kinds, live Playwright (tests/e2e/t3.playwright.config.ts) 49 passed 3 skipped, Ask 5/5 on the live DB, check:platform green. tsc has 1 error in tools/record-translate.ts (not T3's).

DO, in this order, and tick BUILD-PLAN with evidence after each:
A. Ask the owner about S1 / Q-F24 (anonymous non-browser requests get clerk WRITE scopes via isSameOriginish in src/lib/platform/auth.ts). On yes: make keyless non-browser calls read-only, keep browsers working via Sec-Fetch-Site, add tests, rerun tests/contract and tests/unit/platform. Must land before any public deploy.
B. Wire integration hooks I-1..I-8 and I-10 (pipeline enqueues, CHK → checkChaChecklist, a once-a-minute call to POST /api/internal/jobs/run, shipment.go/no_go events, readiness next-deadline filter, canned DLN codes, events last_seq). Each has a "done when" in §5 of the session handoff. After I-3, flip F-31 only if its test runs green.
C. Ask T2 for I-9 (/embed panel mount), then un-skip the /embed block in tests/e2e/panel.spec.ts.
D. Fix I-11 (gate the demo reset in tests/e2e/global-setup.ts) and I-12 (typecheck error). Recount the stale phase headers in BUILD-PLAN.
E. Owner checkpoints to ask, one at a time, never assuming a yes: H-6 "dial now?" (P8.6 runbook in T3-P8-P10.md; needs one pending action and a tunnel open only for the call), H-5b "record ask", B3 skip or record (recommended skip), H-13 W&B Public (steps in §6 item 3), Q-F12 India label review (H020, H048 doubtful), Q-F14 AMCROSS licence, H-8 "push env".
F. P12.1–P12.7: evals, security pass (include S1), a11y + perf, next build + deploy (set PUBLIC_BASE_URL and HS_MODEL_URL in Vercel; tunnel to the sidecar on :8008), Opus final review, venue fallback, rehearsal.

RULES: dial only CALL_TO and only after "dial now?" = yes; email only the allow-list; LLM_MODE=fixture in tests; never print .env values; no commit/push unless the owner says so; never invent rates or codes; never mark a feature done unless its test ran green; live checks on the shared dev DB stay read-only; run browser tests that must not reset data with tests/e2e/t3.playwright.config.ts. Report every step with the command output, not a summary.
```
