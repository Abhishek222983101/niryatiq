# Session log

## 2026-12-13 night — T1: blockers that came back, undo, Ask
- Found why fixed blockers reappeared: canned seed's finding keys did not match the examiner's, so every re-check replaced all five (D-F145). Fixed + guard test; undo applies server readiness.
- Ask answers the owner's real questions (countries, buyers, months, revenue, RoDTEP/RoSCTL by HS chapter); table shows names and money. Deployed; live answers checked.
- Unit 923/923. Full e2e on the isolated Neon branch rerun after the fixes (result in CURRENT-STATE).

## 2026-12-13 late evening — T1: architecture page, scroll fixes, hero end to end
- `/architecture` live container yard + `system.pulse`; desk/matrix without nested scrolls; `useLive.mutate` race fix; money-as-string format fix; CHA named on approval cards; "Answer by phone" (`calls.ring`); size-check routes refreshed.
- Whole unit suite 920/920; e2e full run 153 pass / 5 fail → fixes for all 5 (a11y target size on /proof, evidence-box timing, action order, phone step); rerun pending at time of writing.
- Decisions D-F141–D-F143. Open: H-5 recording (owner), H-6 dial (owner), P12.3 Lighthouse, P12.5 review, P12.7 rehearsal, I3 on live (needs owner OK: resets demo data).

## 2026-12-13 evening — T1: product-level restyle, PS coverage report, deploy, P12 pass
- Landing: stepped stories for problem + confirm (StoryFrame), line-drawn port header, cobalt/charcoal palette (AA-checked), switchable HS chart, API-session terminal CTA with copy; Geist + Geist Mono (D-F139, D-F140).
- App: numbered pill nav with Live desk, serif page headers, journey strip on the desk, short blocker names, quiet matrix, grouped radar timeline, masters cards, compact document rows; 21st Glowing Effect + Border Beam adapted (credited).
- PS coverage: `pnpm eval:coverage` runs the tests mapped to each of 32 PS lines (R0–R20, E1–E7) → /proof#coverage + landing strip. F-10/F-12/F-19/F-33 signed off; new FR-12 test (parties distinct).
- Fixes: Ask cache + superlative clarify, hero demo clock on reset, pack DTO valueCheck, canned evidence grounded at seed, reduced-motion tabs, axe contrast, drawer focus return.
- Deploy: env pushed, prod live on niryatiqai.vercel.app (shares the seeded dev branch). Open: H-5 recording (extraction report), P8.6 call (owner), F-03/F-08 cut, P12.6 venue fallback, P12.7 rehearsal.

## 2026-12-13 — T2: UI revamp (landing, navigation, footer, trust, proof), real-API run
- Later the same day: `/embed` mounts T3's panel; landing CPU cut (ASCII loop, pipeline and off-screen animations); judge-path contrast fixed; T3's panel test guarded (D-F127 note in LANE-NOTES). Stand-in e2e 167 pass; axe 38; landing 38; `check:proof` ok.
- Landing rebuilt on the reference grammar: ASCII port hero with the live diagram, framed live demo "Read, Check, Fix, Send" (Bunker's pattern, four ruled summary columns), verifier with a scan band, XportPRO three-node diagram at full width, stages rail, carousel judge path (21st.dev Feature Carousel pattern, D-F125), model chart at full width, footer on Bunker's layout.
- Navigation regrouped (D-F126): public header Demo / Proof / Developers / Trust plus the judge-tour CTA; app header Shipments, Inbox, Ask, Deadline radar, Masters; the logo returns to `/`. Trust and Proof restyled to the same grammar.
- Checks: landing 38 pass, a11y 38 pass, full stand-in e2e 167 pass, hero on the empty stand-in pass, `check:proof` ok (93 numbers), ESLint and typecheck 0 errors on T2 paths. Found and fixed: a passcode test that used the real code at the stand-in (D-F127), 15 lint errors in the stepper, hand-typed figures in the judge cards (check:proof caught them).
- Real API (:3005): workspace 8 pass / 13 fail (one worker); hero fails at the drop zone. The live database no longer matches the canned scenario (D-F128). Waiting on T1 to reseed (`pnpm db:seed --reset --canned`) and to provide an empty SHP-118 for the hero.
- Not done: Lighthouse and `impeccable detect` (need a production build), dark-mode review of the revamped trust and proof pages, the 21st.dev licence check before publishing.

## 2026-12-13 — T3: P8 + P9 + P10 (dispatcher, archivist, platform), verified end to end
- P8: deadlines + radar, actions and executors, email out with allow-list, CHA back-check, escalation ladder with presence, voice in **dry-run**, WhatsApp in. **No call was placed**: P8.6 waits for the owner's "dial now?" (H-6) and a public URL.
- P9: index job, hybrid search (FTS + trigram + vector, filters), Ask (the 5 seeded questions equal `expected-answers.json`, on the test DB and on the live database), history pre-fill and anomaly inside `customs.assess`.
- P10: keys, rate limit, idempotency (uploads included, D-F122), CORS (+ `src/proxy.ts`), OpenAPI 3.1 with its own validator, signed webhooks with retries and an SSRF guard, `<niryatiq-panel>` (3.2 KB gzip), MCP (4 read-only tools), 7 docs pages, `/llms.txt`, `pnpm check:platform`.
- Found and fixed in the verification pass: `HS_MODEL_MODE=off` silently disabled search embeddings (own `EMBED_MODE`); the radar showed `DLN-001` and `DLN-002` as duplicate deadlines (D-F123); the panel's event baseline came from the oldest event; the panel duplicated its box when moved; uploads did not honour `Idempotency-Key`; docs said approvals are owner-only (they need the `actions:approve` scope) and listed events that are not sent.
- Checks: full `vitest` 1,129 pass (72 files), `tsc` 0, ESLint clean on T3 paths, `check:boundaries` and `check:secrets` ok, `check:platform` green, contract 50 built / 0 pending / 13 job kinds, live Playwright 34 pass (desktop and mobile, 2 skipped by design), panel tested in Chrome against the real API.
- Not run: the production `next build` (asked; the command was stopped by the owner). Not done: P8.6 live call (waits for H-6). Decisions D-F113…D-F124, questions Q-F20…Q-F23. Handoff: `04-DELIVERY/handoff/T3-P8-P10.md`. Next: I1/I2 hooks and the timing notes in LANE-NOTES.

## 2026-12-13 — T2: P11 landing, proof, trust, docs, embed
- Built all 13 landing sections (hero on the live API, marquee, stacking papers, Read/Check/Fix/Send story, confirm rows, XportPRO beam, scroll timeline, proof strip, HS model chart, developer terminal, judge path, FAQ, CTA), `/proof` (+ model card), `/trust`, `/docs` + `/docs/[slug]`, `/embed` shell, header, footer and credits. Archived the round-1 landing leftovers to `docs/99-ARCHIVE/round1-landing/`.
- `tools/check-proof.mjs` replaces the stub: every `data-proof` number is resolved in its report file; pending reports must show no figure; stray percentages fail. Mutation-tested (changed text, changed raw value, typed-in number, site down).
- Checks: typecheck clean for T2 paths, ESLint 0 errors on T2 paths, `check:boundaries` ok, axe 0 serious/critical on 7 site routes at 1440 and 390, landing spec 40/40, full e2e 117 pass + hero journey pass. PackPage now follows T3's 10 document kinds.
- Found: production `next build` fails in API code (exceljs/@aws-sdk, @napi-rs/canvas), logged for T1/T3 in LANE-NOTES. Handoff: `04-DELIVERY/handoff/T2-P11.md`. Next: Connect ticks, Lighthouse and `impeccable detect` once a build works.

## 2026-12-13 — T3: P5.1–P5.7 + P6.1–P6.4 (ML, customs desk, Clerk)
- ML: data build (AMCROSS + Kaggle + ATLAS + nomenclature, time split), baselines B0-B2, M1 fine-tune (6 min on the RTX 5050), calibrated head, report + model card + sidecar, price bands from UN Comtrade. Everything logged to W&B `niryatiq-hs` (15 runs, stale ones tagged). Test HS6 top-1/3/5 38.4 / 58.2 / 65.8 %; India hand-set not ahead of the baselines (reported). B3 pending.
- App: `agents/customs` (hs, schemes, estimate, declarations, e-Sanchit, price, assess) and `agents/clerk` (gate, 10 templates, value check, exchange + schema, handoff); routes hs.suggest / pack / exchange; findings writer for T3 producers. 77 unit tests; whole suite 632 pass, 3 contract tests wait on a 3-line harness patch (LANE-NOTES). Found and fixed on the way: two data-cleaning bugs, a decision-id collision (my D-F45..49 → D-F89..93), a document-vs-record gap caught by the value check.
- Decisions D-F77…D-F93, questions Q-F15/Q-F16 (+ Q-F05/12/14 updated). Handoff: `04-DELIVERY/handoff/T3-P5-P6.md`. Next: P8 (dispatcher, voice, email), P9, P10.

## 2026-12-13 — T2: P7.1–P7.7 host shell (code)
- Built the whole host shell: tokens, ported kit, shell and stage spine; register and inbox; workspace (readiness card, live desk, drop zone, matrix, evidence drawer, findings with resolver); pack and handoff, approval cards, phone mirror, radar; Ask and search; masters (7 tabs); 7-step tour and page guides. All through T1's typed SDK behind `src/lib/ui/sdk-adapter.ts`; a dev stand-in (`src/lib/ui/canned`) covers endpoints that are not built yet.
- Checked against T1's live dev data (register, workspace, matrix, 38 events, 5 findings). Found contract gaps (destination, message body, value check): LANE-NOTES. axe: 0 serious/critical on every route at 1440 and 390; lint clean on T2 paths; `check:boundaries` ok.
- Decisions D-F70…D-F76. Next: T1/T3 build the 501 endpoints, Connect ticks at I1/I2; P11 (landing, /proof, /trust, /embed shell).

## 2026-12-13 (small hours) — T1: P0 + P1 + P2 done
- P0: deps (drizzle, neon, groq, twilio, imapflow, exceljs, react-pdf, tesseract, sharp, mcp-handler…), 19 scripts, boundary + secret checks, Neon project + dev branch, round-1 routes archived. P1: 35-table schema, queue, approvals, facts, audit, auth, 50-endpoint registry, typed SDK, 13 real routes, contract gate (`pnpm contract`, `pnpm check:connect`). P2: 32 reproducible fixture documents, golden labels, 40 history shipments, canned hero state.
- Found and fixed: drizzle `jsonb` double-parse (D-F49), unthrottled passcode header, `%` in URLs → 500, body-size check order, hero net weight vs WGT-001 (D-F57), over-strict required-field lists (D-F58).
- Next: P3 (Mailroom + Reader), then P4 (Examiner), I1.

## 2026-12-12 (23:50) — T2 context load + pre-build gap closure (no code)
- T2 context load wrote `04-DELIVERY/handoff/T2-understanding.md` (20 gaps). Owner asked to close every gap from the docs before building.
- DECISIONS D-F22…D-F44: roles t1/t2/t3 only (P2 → T1), every file/route has one owner (BUILD-PROMPT ROLE table), canned SHP-118 seed for UI work (P2.5), P7 two-step ticks (UI ✅ / Connect ✅), evidence rendering contract, report placeholders + shapes, per-terminal dev servers, auth stub signature, rule ownership, `webhook.deliver`, `HS_SIDECAR_TOKEN`.
- API.md §2.1 adds 15 host-shell endpoints; SPEC §12.1 report shapes, §13 `E_NOT_BUILT`/`E_PASSCODE`; DESIGN-SYSTEM §10 test-id contract; BUILD-PLAN lanes → T1/T2/T3, gantt redrawn; PRD AC-06/AC-14, LANDING-SPEC H14 + CTA, WORKFLOWS endpoints; Q-F11…Q-F14.
- Next: T1 and T3 acknowledge the LANE-NOTES note; owner pastes the build prompt.

## 2026-12-12 (late night) — finale doc set + agent setup (no code)
- Wrote the finale notebook: CANON, PRD (PS verbatim + EARS + traceability), SPEC, TRD, SYSTEM-ARCHITECTURE (18 mermaid diagrams, rendered `docs/diagrams/index.html` + `00-master.png`), DATA-MODEL, API, INTEGRATIONS, ML-PIPELINE (GPU map + W&B), THREAT-MODEL, DESIGN-SYSTEM, LANDING-SPEC, WORKFLOWS, SCENARIOS, BUILD-PLAN (P0–P12, lanes A/B/C, difficulty, owner checkpoints), BUILD-PROMPT, features.json (F-01–F-45), JUDGE-QA; DECISIONS D-F01–F17; OPEN-QUESTIONS Q-F01–F10.
- Round-1 docs archived to `docs/99-ARCHIVE/round-1/`. AGENTS.md rewritten (read order, conflict hierarchy, delegation); CLAUDE.md model policy updated.
- Agent setup: `.mcp.json` + context7 + playwright; `.claude/agents/{scout,reviewer,shooter}.md`; `.claude/rules/context7.md` (28 pinned IDs); skill `phase-brief`; allow-list extended (owner approved); `tools/shoot.mjs` now 1440 + 390; `tools/export-mmd.mjs`, `tools/shoot-diagrams.mjs`.
- W&B key stored in `.env` (WANDB_API_KEY, WANDB_PROJECT). Next: owner H-1…H-4, H-11, then P0 + P1 (lane A), P2 (lane B), P5.1 (lane C).

## 2026-12-12 (night) — Xport-Pro guide + round-2 answers (no code)
- Read the teammate's Xport-Pro lifecycle guide (12 Dec; first mistaken for organiser material, corrected) → `07-FINALE/11-XPORTPRO-GUIDE.md`: AI-supplement table adopted as our stage spine; 8 out-of-date statements (MEIS, RCMC, AD code per port, 12-month claim, etc.) with sources.
- Answered the owner's 9 questions → `07-FINALE/12-ROUND-2-DECISIONS.md` (PROPOSED): keep Ramesh hero + guide's own Germany example + Japan history; UPI/Confirmation-of-Payee rule; AI Workbench overlap; call approves one action only; API-first integration (REST/OpenAPI, webhooks, `<niryatiq-panel>`, MCP, Exchange package); no BoxyAI imitation; 4–5 min demo.
- Fetched 12 21st.dev components (wishlist `21st-wishlist.txt`). Next: owner reviews 12 §9, then documentation/build plan.

## 2026-12-12 — Finale PS 2 deep dive (no code)
- Read finale PS 2 (`~/Downloads/Problem statements 1-2.docx`) and the friend's research (`~/Downloads/CLAUDE.md`); about 40 Exa sources on customs, GST, schemes, CoO, LC, document AI, XportPRO and Softlink.
- Wrote `docs/07-FINALE/` 01–08: PS diff, export flow, document field map, ecosystem, glossary, friend review (scored), metrics, sources.
- Key facts: XportPRO = Astrum Labs, a Softlink group company; AI Workbench (2 Dec 2026) already flags discrepancies on the CHA side, so we position exporter-side and pre-handoff; RoDTEP to 31 Dec 2026, LEO date decides the rate (Circ. 55/2026); FEMA realisation 15 months.
- Evening: added 09 (PS line by line, R0–R20 / E1–E7 checklist) and 10 (solution concept DRAFT: thesis, ambition knobs, desk roles, showy-fit test, hero demo, tech). Corrected FEMA realisation to **9 months** (FEMA 23(R)/2026-RB from 1 Oct 2026); the 15-month figure was superseded.
- Next: the owner reviews 10 §13 decisions; no code until go.

## 2026-11-30 — P5–P8 closed
- Built: document check (P5), cited ask-the-rules (P6), Hindi voice + translation, bilingual summary + read-aloud, rule-change alerts, 404/error pages, favicon, how-to panels on every page, README.
- Evidence: 42 unit, 62 e2e (local and production), axe WCAG AA clean light+dark on 11 routes, no horizontal overflow, first-load JS 316-359 KB gz (tools/size-check.mjs), mobile LCP 1.2-2.5 s except pack page (streams by design).
- Decisions: D-19 own DropZone (Upload Stack unusable); D-20 Meridian look, Instrument Serif, light default; citations as a required field; Hindi input translated to English before search.
- Still true: some incentive rates illustrative (Q-05); 18 lines/2 corridors (Q-06); HS descriptions unverified (Q-07). Pitch video not recorded.

## 2026-11-30 (build)
- Owner: "finish phase 1 to 4 end to end", use Groq key, deploy to own GitHub + Vercel, Playwright everything.
- Built P0–P4; deployed; 22 unit + 22 e2e (desktop+mobile, axe) green locally and on production.
- Decisions D-08–D-12. Open: Q-05 rates, Q-06 coverage, Q-07 descriptions.
- Next: P5 document check, P6 copilot, P7 polish (dark mode, impeccable pass).

## 2026-11-30
- Wrote vision architecture, deck content, video script, hackathon plan.
- Set up repo kit (AGENTS/CLAUDE, hooks, skills, notebook), prototype architecture, design system, build plan.
- Next: P0.
