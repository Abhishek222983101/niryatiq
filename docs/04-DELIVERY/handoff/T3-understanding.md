# T3 understanding (engines + ML + platform) · 12 Dec 2026 · context load, nothing built
> Update 12 Dec 23:56: every item in §5 is now answered in DECISIONS D-F22…D-F44 and D-F89…D-F93 (ownership, auth stub, producers, seams, fixtures, URLs, ML shapes). Read those before building.
## 1. What NiryatIQ is, and what T3 builds
NiryatIQ reads every paper of an export shipment (PO email, CI PDF, messy PL Excel, supplier photo, LC, booking, CHA checklist) into observations with evidence and keeps one truth record per shipment.
Code, not the LLM, compares facts across documents (Match / Close match / No match / Unavailable), runs rules, and suggests fixes with the authority and the ₹ at stake. A human approves every outside action.
It is API-first: our /app host shell, `<niryatiq-panel>`, webhooks and MCP all use the same REST v1, which shows XportPRO could plug it in the same way.
T1 builds the spine (DB, queue, Mailroom, Reader, Examiner) and runs integration. T2 builds everything people see.
T3 builds the engines downstream of the Examiner: our own HS classifier `niryat-hs-v1` (GPU fine-tune, W&B, honest time-split report, FastAPI sidecar on :8008), the Customs desk (HS, schemes, SB declarations, e-Sanchit).
T3 also builds the Clerk (gated pack, 9 templates, Exchange zip), the Dispatcher (deadlines, ladder, actions, email out, Hinglish voice approval, WhatsApp in), the Archivist (search, Ask, history, anomaly), and the platform (auth/keys, idempotency, rate limit, OpenAPI, webhooks, panel.js, MCP, docs).
It writes only in its own paths (BUILD-PROMPT.md:16), installs no JS dependencies, and runs no git. `uv` is allowed only inside `ml/`.
## 2. My sub-phases, in order, with Done-when copied from BUILD-PLAN
- P5.1 Env + data: `uv run --env-file ../.env scripts/02_build.py` prints counts; W&B run `data-build` visible; `data/hs/itchs8.json` written (for HSC-002).
- P5.2 Baselines: W&B runs `baseline-b*` with top-k metrics on val.
- P5.3 Fine-tune M1 🔥 (after H-12 "fans max"): W&B `train-m1` shows the loss curve + GPU panel; `head-m1` logs τ; artifacts saved.
- P5.4 Eval: report validates against the schema in ML-PIPELINE §5 and M1 ≥ B1 on the time split (if not: report it honestly, keep the better model as `hs-v1`, DECISIONS row).
- P5.5 Sidecar: `curl -s -H "Authorization: Bearer $INTERNAL_SECRET" localhost:8008/v1/classify -d '{"texts":["men cotton knitted t-shirt"],"k":3}' -H 'content-type: application/json' | jq '.items[0].hs6[0].code'` → `"610910"`. Then 👤 H-13.
- P5.7 Price bands: no command given (see Q10). Output: `data/comtrade/bands.json`, `ml/reports/price-v1.json`, W&B `price-v1`.
- P5.6 Customs desk: `customs/*.test.ts` green (recorded sidecar responses; fallback path; ch. 61 → RoSCTL; 8471 → RoDTEP + DBK; SCH-003 on SHP-119).
- P6.1 `gate.test.ts` · P6.2 `pnpm check:pack SHP-118` (after accepting all hero suggestions in a test DB) → `0 differences` · P6.3 `exchange.test.ts`: schema valid, every hash matches, every SB field has evidence · P6.4 `handoff.test.ts`.
- P8.1 `deadlines.test.ts` (fake clock; demo clock offset) · P8.2 `email-out.test.ts` (non-allow-listed → `E_NOT_ALLOWED_RECIPIENT`); manual: correction email lands in `+cha` · P8.3 `cha.test.ts`: `09-chk.pdf` → CHA-001 ×1 (UQC) + SCH-001 + action created · P8.4 `ladder.test.ts` (fake clock: in_app → email +2 min → voice +4 min; presence stops; caps → email only).
- P8.5 `voice.test.ts`: TwiML snapshot (Gather dtmf+speech hi-IN), bad signature → 403, replay → `E_ACTION_USED`, expired → `E_ACTION_EXPIRED`, intents table · P8.6 (H-6 "dial now?"): `calls` row completed, approval with speech text, finding resolved, email in `+cha` · P8.7: sandbox photo → document on SHP-118.
- P9.1 `search.test.ts` (PGlite FTS + trigram; filters) · P9.2 `ask.test.ts`: the 3 example questions → rows equal `data/seed/expected-answers.json`; hostile question → refused/validated · P9.3 `history.test.ts` (Thames pcs/carton 50 proposed; WGT-004 on an outlier; PRC-004 with bands when present).
- P10.1 `auth.test.ts`, `openapi.test.ts` (OpenAPI 3.1 validator passes) · P10.2 `webhooks.test.ts` · P10.3 `pnpm build:panel` < 30 KB gz; `panel.spec.ts` on `/embed` accepts a suggestion and the workspace shows it · P10.4 `tools/list` returns 4; `get_shipment_status` returns readiness · P10.5 `pnpm check:platform` green.
## 3. What I need from T1 / T2, and the earliest each exists (TERMINALS §4 clock)
- Nothing for P5.1–P5.5 and P5.7. The CUDA env is checked [OBSERVED]: torch 2.11.0+cu128 sees the RTX 5050 (8 GB); sentence-transformers 6.3.0, wandb 0.31.3 and sklearn 1.10.0 are installed. Kaggle CSV: 11,137 rows, 2020-01-02 → 2025-12-31, 1,708 HS6. The `.env` holds the names `WANDB_API_KEY`, `WANDB_PROJECT` and `INTERNAL_SECRET`.
- T1 P1.2 (≈H+2) `core/{ids,types,errors,clock,money}.ts`, `canon/fields.ts`, `canon/normalise/hs.ts`. P1.3: `platform/schemas.ts`, `sdk/client.ts`. P1.4: stubs `agents/{customs,clerk,dispatcher,archivist}/{index,register}.ts` (`registerHandlers(reg)`), `channels/{email-out,voice,whatsapp}.ts`, `platform/*.ts`, 501 routes, `core/{jobs,events,approvals}.ts`, `pipeline/orchestrator.ts`.
- T1 P1.5 `db/repo/*.ts`, seed · P1.6 (≈H+2:30, my gate for everything outside `ml/`): `tests/contract/pending.json`, `tools/check-connect.mjs`, `pnpm contract`.
- T1 P2.2/P2.3/P2.4 (≈H+2:30–3): `data/fixtures/shipments/SHP-118/09-chk.pdf` (P8.3), `data/golden/**` (P6), `data/seed/history.json` + `expected-answers.json` (P9).
- T1 P3 (≈H+6): `llm/` client + fixtures (Ask, HS fallback), Reader for the real CHK read. P4 (≈H+9): findings, suggestions, resolver, `data/rules/finale-rules.json` (gate, HSC-003, CHA back-check).
- T1 tools: `pnpm check:pack`, `check:platform` and `build:panel` scripts, plus a Vercel preview URL for P8.6. T2 P10.3 needs the `/embed` page shell (P7/P11, ≈H+12).
## 4. What T1 / T2 need from me (CANON names)
- Job handlers via `registerHandlers(reg)`: `customs.assess`, `clerk.generate`, `clerk.exchange`, `dispatcher.evaluate`, `dispatcher.notify`, `archivist.index` (+ `webhook.deliver`, see Q8).
- Sidecar `niryat-hs-v1`: `GET /health`, `POST /v1/classify` (SPEC §7.1 shape), `POST /v1/embed` (384-d). Env `HS_MODEL_URL`, `HS_MODEL_MODE`. Data `data/hs/itchs8.json` (T1's HSC-002), `data/comtrade/bands.json` (PRC-004).
- For T2's /proof: `ml/reports/{hs-v1.json,MODEL-CARD.md,price-v1.json,env.json}`.
- Routes: `/api/v1/{hs/suggest, actions, actions/{id}/approve|reject, calls/{actionId}/simulate, ask, search, webhooks, keys}`, `/api/voice/{twiml,gather}/[actionId]`, `/api/voice/status`, `/api/whatsapp/inbound`, `/api/mcp` (4 tools), `/openapi.json`, `/llms.txt`.
- `platform/auth.ts` principal resolver used by every route. `public/panel.js` with `<niryatiq-panel>` and events `niryatiq:decision` / `niryatiq:verdict`. `gen_kind` docs and `exchange-<ref>-v<n>.zip`. Action types `send_cha_corrections`, `handoff_exchange`, `send_ship_advice`. Error codes `E_ACTION_USED`, `E_ACTION_EXPIRED`, `E_NOT_ALLOWED_RECIPIENT`, `E_CALL_CAP`, `E_BLOCKERS_OPEN`.
## 5. Unclear, contradictory or forcing a guess
1. Route ownership: `/shipments/{ref}/pack`, `/exchange` and `/deadlines` (API.md:39-42,46) sit under T1's `api/v1/shipments/**` (BUILD-PROMPT.md:14), but P6.1, P6.3 and P8.1 are mine. T3's `v1/pack` and `v1/history` (BUILD-PROMPT.md:16) match no endpoint, and `/radar` (API.md:46) has no owner.
2. `schemas/exchange.v1.json` (SPEC:286, BUILD-PLAN:181) is in T1's `schemas/**`. `examiner/cha.ts` (SPEC:332, BUILD-PLAN:199) is in T1's `agents/examiner/**`, but P8.3 is mine.
3. `tools/build-panel.mjs` and `public/panel.js` (BUILD-PLAN:215, API.md:67) are in no T3 path. `src/content/docs/*.md` (BUILD-PLAN:217) is T2's `src/content/**`. `pnpm check:pack` / `check:platform` / `build:panel` are T1 scripts that my Done-whens depend on.
4. `data/rates/rates.json` (SPEC:259) is needed by P5.6 schemes but is not in my paths (BUILD-PROMPT.md:16; BUILD-PLAN:65 gives it to lane A).
5. `platform/auth.ts` is built in P10.1 (≈H+16), but every v1 handler must resolve a principal from P1 (BUILD-PROMPT.md:97). The stub's signature and who owns it until P10 are not stated.
6. Who implements HSC-001…003 and SCH-001…003: Examiner (T1) or Customs (me)? CANON:103 says "Examiner + Customs desk catalogue", and BUILD-PLAN:174 has me test SCH-003.
7. P6 start: TERMINALS:115 puts P6 at ≈H+5 after P5.5, but TERMINALS:136 and :153 say after P4 is ticked (≈H+9).
8. Job kind `webhook.deliver` (API.md:58) is missing from SPEC §1 (SPEC:22-35), and `register.ts` exists only under `agents/*`, not `platform/`.
9. Call captions poll `call_events` (SPEC:327), but API.md §2 has no calls/captions read endpoint. T2 will need one.
10. P5.7 Done-when has no command (BUILD-PLAN:175). ML-PIPELINE:57 report schema lacks `wandbUrl` (required at BUILD-PLAN:172, ML-PIPELINE:110), and "validates against the schema" has no schema file. Default: `ml/reports/hs-v1.schema.json`.
11. Data: H-7 is still marked ⬜ (BUILD-PLAN:87), but the Kaggle file is present. Kaggle ends 2025-12-31, so the test window 2025-07→2026-12 (ML-PIPELINE:39) gets 1,471 Kaggle rows, and 2026 rows come only from AMCROSS (size unknown, "Protoware" licence, ML-PIPELINE:26).
12. `ml/data/india_handset.csv`, 150 team-labelled items (ML-PIPELINE:31), does not exist. If I write labels myself, I break "never invent codes". Who writes it?
13. HS URL precedence between `orgs.settings.hsModelUrl` and `HS_MODEL_URL` (INTEGRATIONS:21) is unstated. `HS_MODEL_URL` is not in `.env` yet.
14. The sidecar bearer reuses `INTERNAL_SECRET` over a public tunnel (INTEGRATIONS:55). A leak would also open `/api/internal/*`. A separate secret would need a CANON row.
15. The MCP library is undecided (API.md:72), and the ARCH §7.2 install list has no MCP SDK or `mcp-handler`. T1 must install it in P0.3.
16. Ask (P9.2) needs recorded LLM fixtures for the 3 questions plus hostile ones. They live in T1's `data/fixtures/llm` and must be in the H-5 recording list.
17. ARCH §6.2 says the sidecar loads fine-tuned plus base bge-small (`/v1/embed` uses base, ML-PIPELINE:62), so two encoders share 8 GB with training. Fine for serving, but they must not run during P5.3.
18. BUILD-PLAN headers still say "Lane A" for P5.6, P6, P8, P9 and P10 (lines 167, 177, 195, 205, 211), and API.md has no §9 (the prompt cites §4–§9). Disk has 19 GB free, not 27 (BUILD-PLAN:88).
## 6. Connect risks and how I test against them early
- Handler or registry drift: after P1.6, write a test that `registerHandlers` registers exactly my job kinds. Run `pnpm check:connect` after every sub-phase. Import types only from `core/types.ts`, `canon/fields.ts` and `platform/schemas.ts`, never local copies.
- Sidecar shape vs SPEC §7.1: one pydantic model for the response, plus a recorded response used by the TS customs tests. Cover timeout 2.5 s + 1 retry → fallback (labelled), and bad bearer → 401.
- Tunnel latency or URL churn: measure p50 through cloudflared in P5.5, and test the `orgs.settings` URL swap without a redeploy.
- Path clashes: every cross-lane file goes to LANE-NOTES as `ASSUME:` or `WAITING:` and is never edited by me. Items 1–5 need owner/T1 answers before P6.
- Pack value drift: templates read facts by CANON key and export `factKeys`, and `check:pack` runs on golden facts as soon as P2.3 exists.
- Voice security: signature validated against the `PUBLIC_BASE_URL`-built URL, and dry-run is the default. A test greps that no `to:` comes from request data.
- GPU time: measure epoch 1 within 30 min, and cut to 1 epoch or MiniLM if it takes more than 25 min.
## 7. My first 5 actions (once the build prompt arrives, `ROLE: t3`, P5.1–P5.5)
1. `ml/pyproject.toml` pins torch 2.11.0 from the cu128 index (links from the uv cache). Then `uv sync`, check CUDA, and write `ml/reports/env.json`.
2. `scripts/01_fetch.py`: hash the Kaggle CSV and fetch HS2022 CSV, India ITC-HS CSV, ATLAS, HSCodeComp, and AMCROSS (streamed with a size cap), writing `MANIFEST.json` and stripping requester names.
3. `scripts/02_build.py`: time split, MinHash dedup, parquet, `labels.json`, `stats.json`, W&B `data-build`, `data/hs/itchs8.json`.
4. `scripts/03_baselines.py`: B0, B1, B2 to W&B. Then a 30-min timed M1 epoch-1 probe after H-12.
5. LANE-NOTES: questions 1–6, 8, 13 and 15 to T1, and 9 to T2. Draft `ml/reports/hs-v1.schema.json`.
Context loaded. Waiting for the build prompt.
