---
doc: current-state
purpose: What is real vs fixture vs missing, right now. Updated at the end of every sub-phase.
last_updated: 2026-12-13
---
# Current state (finale), 13 Dec 2026 evening (T1, after T2 and T3 handed off)

| Area | State | Evidence |
|---|---|---|
| Live architecture | ✅ `/architecture`: isometric container yard; each module lights from real `GET /system/pulse` (jobs + audit), labelled replay of the last real run when idle; per-module unit counts from `ps-coverage.json.modules` (D-F141) | screenshots 13 Dec; route 200 |
| Answer by phone | ✅ "Answer by phone" on the CHA-corrections card → `POST /calls/{id}/ring` (same guards; dry run unless CALL_DRY_RUN=0 + CALLS_ENABLED=1). Live call not placed yet: needs owner "dial now? yes" (H-6) (D-F143) | hero part 3 |
| Desk + matrix scrolling | ✅ no nested scroll areas: desk shows newest 5 steps; matrix fits width with a "Compare" paper picker, sticky header (D-F141) | screenshots |
| Pipeline end to end | ✅ real: mailroom → reader → examiner (+ CHA checklist) → customs.assess → dispatcher.evaluate → archivist.index; hand-off locks every fact (D-F130); CHA back gives CHA-001 + SCH-001 + one pending correction | `tests/contract/flow.test.ts` 11/11 |
| Unit + contract suite | ✅ 73 files, 1138 tests | `pnpm vitest run` |
| Evals | ✅ findings 7/7 planted, 0 false alarms on 3 controls; re-check p95 24 ms (PGlite, 30 runs); 🟡 extraction pipeline-proven only (oracle answers) until H-5 recording | `evals/reports/*.json`, `pnpm check:proof` 123 numbers match |
| PS coverage | ✅ `pnpm eval:coverage`: 24 PS lines mapped to 42 test files, all tests run green; status per line on /proof#coverage (D-F140). Open: F-03 WhatsApp + F-08 dual OCR/vision (cut), F-30 live call (owner), extraction accuracy on real answers (H-5) | `evals/reports/ps-coverage.json` |
| Landing | ✅ revamped (D-F133, D-F139): cobalt/charcoal palette, 12 sections, scroll-driven how-it-works, stage picker, six "you should see" stops | `tests/e2e/landing.spec.ts` 41 passed (desktop + mobile) |
| Ask | ✅ repeated questions cached 2 min and not counted against the limit (the hero repeats one) | `tests/unit/archivist/ask.test.ts` |
| Deploy | ✅ 13 Dec: niryatiqai.vercel.app serves the finale build; 31 env names pushed (D-F135); prod shares the seeded Neon dev branch, reset to canned after any test run | `curl` 200 on /, /app, /proof, /api/v1/shipments/SHP-118 |
| Security (P12.2) | ✅ secrets + boundaries clean; 1 moderate transitive advisory accepted (D-F140) | `pnpm check:secrets`, `pnpm audit --prod` |

## Earlier (13 Dec ~04:00)


| Area | State | Evidence |
|---|---|---|
| Docs | ✅ complete set (CANON … TERMINALS); decisions D-F01–D-F60 | `docs/` |
| P0 bootstrap | ✅ deps, scripts, boundary + secret checks, Neon `dev` live, round-1 routes archived | `pnpm check:boundaries`, `check:secrets` |
| P1 data spine | ✅ 35 tables (Neon + PGlite), append-only audit, queue (SKIP LOCKED), single-use approvals, versioned facts, auth, 50-endpoint registry + typed SDK, 13 endpoints real | `pnpm contract`, 400+ tests |
| P2 fixtures | ✅ 32 documents (6 shipments) byte-reproducible, 33 golden labels, 40 history shipments + 5 expected Ask answers, canned hero state seeded | `pnpm fixtures:make --check`, `tests/unit/fixtures`, `tests/contract/canned.test.ts` |
| P3 Mailroom + Reader | ⬜ next (T1) | – |
| P4 Examiner | ⬜ (T1) | – |
| T2 workspace UI (P7) | 🟡 13 Dec: UI built for P7.1–P7.7 on T1's real SDK. Real and checked on live dev data: register, workspace frame, matrix, findings, events, readiness, masters, settings. Dev stand-in only (`NEXT_PUBLIC_NQ_SOURCE=canned`): documents, evidence drawer, decisions, pack, exchange, actions, call, radar, ask, search, system, demo (their endpoints answer 501 until T1/T3 build them). axe 0 serious/critical at 1440 and 390 on every route; lint clean on T2 paths. Not done: Connect ticks (T1, I1/I2); P11 | `docs/04-DELIVERY/handoff/T2-P7.md`, `docs/screens/p7/`, `tests/e2e/` |
| T2 landing, navigation and proof (P11, revamp 13 Dec) | 🟡 Landing rebuilt in the reference grammar (13 sections, framed demo, ASCII port hero, carousel judge path). Navigation regrouped (Demo, Proof, Developers, Trust, one CTA); the logo returns to `/`; app header Shipments, Inbox, Ask, Deadline radar, Masters. `/trust` and `/proof` restyled; `/docs` and `/embed` shells. Checks: landing 38, axe 38, stand-in e2e 167 + hero 1, `check:proof` ok on 93 numbers, lint and types 0 errors on T2 paths. Real: HS report numbers. Pending by design: three eval reports. Real API (:3005): workspace 8/22 pass (one worker), hero blocked by the dev DB state (D-F128). Not done: Lighthouse and `impeccable detect` (need a production build), dark review of trust and proof, 21st.dev licence check before publishing. |
| HS model `niryat-hs-v1` (T3) | ✅ trained, evaluated, served | ml/artifacts/hs-v1; `ml/reports/hs-v1.json` (valid), MODEL-CARD.md; W&B project niryatiq-hs. Real measured numbers only: test HS6 top-1/3/5 38.4 / 58.2 / 65.8 %, out of distribution 27.1 % top-1 (HSCodeComp) and 24.7 % (India hand-set, drafted by the agent, not yet team-checked). B3 (LLM) pending. |
| HS sidecar | real, local | `ml/serve/app.py` on :8008 (GPU), needs `uvicorn` + cloudflared tunnel for Vercel; refuses to start without HS_SIDECAR_TOKEN. Recorded responses used in tests. |
| Customs desk (P5.6) | real code, unit-proven; not yet driven by the pipeline | `customs.assess` registered; T1's `examiner.check` must enqueue it (I2). Rates, fx and costs are verified:false placeholders (Q-F03). e-Sanchit codes null (Q-F07). |
| Price bands (P5.7) | real data, 3 codes | UN Comtrade public preview, India exports 2022-2024; per piece for 610910 and 847141, per kg for 731815. |
| Clerk (P6) | real, unit-proven; DB form of check:pack and the UI hookup at I1/I2 | 10 documents with 0 value differences on the hero facts; Exchange package v1 (zod schema + JSON schema); handoff executor takes the email channel from P8. Generated documents are `channel generated`, `docType OTHER`. |
| Dispatcher (P8.1-P8.5, P8.7) | real, unit-proven; not yet driven by the pipeline | deadlines + radar, actions + executors, email out (allow-list), CHA back-check, ladder + presence, voice in **dry-run**, WhatsApp in. `dispatcher.evaluate` / `dispatcher.notify` registered. 123 dispatcher tests + 9 route tests. **No real call, SMS or WhatsApp was sent**; P8.6 waits for the owner (H-6). |
| Archivist (P9) | real, unit-proven; indexing needs T1's hook | `archivist.index` registered; search (FTS + trigram + vector), Ask (all 5 seeded answers equal `expected-answers.json`), history pre-fill, anomaly (inside `customs.assess`). Ask uses the rules reader until fixtures are recorded (H-5b). Embeddings only when the sidecar answers (checked live once). |
| Platform (P10) | real, unit-proven | keys, rate limit, idempotency, CORS, OpenAPI 3.1 at `/openapi.json`, signed webhooks + demo sink, `<niryatiq-panel>` (3.2 KB gzip, Chrome-tested against a mocked API), MCP at `/api/mcp` (4 read-only tools), 7 docs pages + `/llms.txt`. `pnpm check:platform` green. `/embed` mount is T2's; delayed jobs need a clock (LANE-NOTES). |
| Neon dev | seeded: masters, SHP-118/119/120, 40 history, canned SHP-118 (No-Go, 5 blockers) | `curl localhost:3000/api/v1/shipments/SHP-118` |
| Live LLM calls | none so far; `LLM_MODE=fixture` everywhere | – |
| Fixture LLM recordings | ⬜ wait for H-5 (after P3.5) | – |

## Real vs canned right now
- **Real:** database, queue, approvals, facts, audit, auth, 13 API endpoints, SDK, fixtures, golden labels, history data.
- **Canned (labelled):** SHP-118's observations, verdicts, findings and ₹ impacts. They are derived from golden labels by `tools/fixtures/canned.ts`, not read from the documents. Impacts use ASSUMED constants (`verified:false`). PDF/image evidence boxes are empty until P3.1.
- **Stubs (501 E_NOT_BUILT):** 37 endpoints, 13 job kinds (`pnpm contract` lists them per owner).

## Known gaps and decisions worth knowing
- Script CSP for pages is deferred to P12 (needs nonces).
- `glob` moderate advisory under `exceljs>archiver` accepted (D-F47).
- Vercel bundling of tesseract worker + `@napi-rs/canvas` is unverified until the first preview deploy (D-F46).
- P4 must encode: air shipments skip `ship.load`/`ship.vessel`; `comp.lut_ref` required only for LUT (D-F58).

## P3 + P4 (T1, 13 Dec afternoon)

| Area | State | Evidence / what is NOT real |
|---|---|---|
| Parsers (PDF, XLSX, e-mail, photo OCR) | ✅ real | `tests/unit/reader`; photo parse verified inside a route on `next build && next start` |
| Reader (deterministic + grounding + confidence) | ✅ real | strict grounding tests; **model answers are oracle fixtures** (from golden labels), so `eval:extract` 661/661 proves the pipeline, not accuracy: report stays `pending` until H-5 |
| LLM client (Groq, strict schema, budget, cap) | ✅ built, fail-closed | fixture mode only so far; **no live call has been made** (BUDGET 0). Image + json_schema on qwen is [VERIFY] at H-5 |
| Mailroom (intake, split, classify, file) | ✅ real | `tests/unit/mailroom` (31); a real demo e-mail was sent to the owner's allow-listed inbox, polled over read-only IMAP and filed to SHP-118 |
| Documents / messages / demo / poll API | ✅ 14 endpoints + `/api/internal/mailroom/poll` | contract suite 144 green; `demo.reset` still 501 (P12.4) |
| Examiner (align, verdicts, 22 rules, resolver, impact) | ✅ real, deterministic | `tests/unit/examiner` (68); `pnpm eval:findings` 7/7 planted, controls clean, hero exactly 5 blockers |
| Decisions + re-check | ✅ real | PGlite p95 < 500 ms; ~1.5 s per re-check to remote Neon |
| Impact numbers (₹, days) | ⚠️ illustrative | every constant `verified:false`; the card prints the basis |
| Truth record `comp.igst_mode` | ⚠️ assumed LUT, proposed | Q-F18 |
| `next build` | ✅ passes | D-F111 |
| Neon dev DB | re-seeded with canned SHP-118; the Examiner has run on it once (5 blockers) | |
| Open for others | T3: `check:secrets` flags `tests/unit/dispatcher/voice.test.ts:18` (Twilio-SID-shaped literal) and `whatsapp.test.ts:32` (a value that matches `.env`): use obvious placeholders | LANE-NOTES |

