---
doc: terminals
purpose: How to run the build in 3 parallel terminals without mismatches: who owns what, the contracts that bind them, the context-load prompt, the handoff and connect protocol, and the exact prompts to paste.
last_updated: 2026-12-12 (gap closure D-F22…D-F44)
reads_with: [BUILD-PROMPT.md, BUILD-PLAN.md §0.3, ../03-SYSTEM/CANON.md]
---
# Running the build in 3 terminals

## 1. Why this split (and not P0–4 / P5–8 / P9–12 in a row)
Phases in a row would leave T2 with ~20 h of work (ML + clerk + UI + voice) and T3 waiting for everything. Split by **what depends on what** instead:

| Terminal | Owns | Phases | Rough load | Starts |
|---|---|---|---|---|
| **T1 orchestrator** (`ROLE: t1`) | the spine: data, queue, reading, checking, then connects everything | P0 → P1 → P2 → P3 → P4, then **I1, I2, I3**, then P12 | ~10 h + integrations | now |
| **T2 surface** (`ROLE: t2`) | everything a person sees | P7 workspace UI, P11 landing + proof | ~11 h | after P0.3 (≈ H+1) |
| **T3 engines** (`ROLE: t3`) | ML on the GPU, customs, clerk, dispatcher + voice, archivist, platform (API surface, panel, MCP) | P5, P6, P8, P9, P10 | ~11 h | ML now; the rest after P4 contracts (≈ H+3) |

T1 is the only terminal that installs packages and runs git. T2 and T3 never touch each other's folders.

## 2. Ownership (hard rule: write only in your own paths)
Exact path lists are in the `ROLE:` table of `BUILD-PROMPT.md` (every file and route folder now has one owner, D-F23). Shared things and who changes them:
| Shared thing | Owner | Others do |
|---|---|---|
| `package.json`, lockfile, configs | T1 | ask in LANE-NOTES (P0.3 installs everything up front, so this should be rare) |
| `src/lib/core/types.ts`, `canon/*`, `platform/schemas.ts`, DB schema | T1 | read; request change in LANE-NOTES; T1 answers within the sub-phase |
| Job orchestrator | T1 | T3 adds handlers only in its own `agents/<x>/register.ts` (stubs exist after P1.4) |
| API route files | by folder (see table) | never edit another folder's route |
| Docs: CANON, SPEC, API, DATA-MODEL | T1 edits; others propose in LANE-NOTES | – |
| BUILD-PLAN ticks, features.json | each terminal ticks only its own sub-phases; T1 merges at integration | – |

## 3. The anti-mismatch system (this is what keeps the connection clean)
1. **Contract pack first.** T1's P1.2–P1.4 produce: core types, zod schemas for every API shape, the typed SDK, OpenAPI, a stub for every module and route (`501 E_NOT_BUILT`), and **golden fixtures** (P2). T2 and T3 build against these, never against guesses. Until P1 is ticked, T2 only does P7.1 (tokens, kit port, shell) and T3 only does ML.
2. **Contract tests** in `tests/contract/` (T1 owns): for every API endpoint, a test that calls it through the SDK and checks the zod response schema; for every job kind, a test that enqueues it and checks the handler is registered and returns the declared result type. A route is *pending* while its file still exports `notBuilt("<id>")` (computed from the files, nothing to edit by hand; `pnpm contract` prints the pending list per owner). To build an endpoint: replace `notBuilt` with `route(...)` **and add an entry for it** in `tests/contract/examples.t1.ts` (T1) or `examples.t3.ts` (T3, that file is T3's), or the contract test fails. **A terminal may not tick a sub-phase while its endpoints are still pending.** Exception for T2 (D-F25): P7 has a "UI ✅" tick (canned seed / built endpoints; unbuilt mutations show `E_NOT_BUILT` and are logged `WAITING:`) and a "Connect ✅" tick that T1 gives at I1/I2 under the full rule.
3. **Assumption log.** Anything a terminal assumes about another's output goes in `docs/04-DELIVERY/LANE-NOTES.md` as `ASSUME:` with the file it relies on. T1 verifies each `ASSUME:` at integration; unverified ones block the connect.
4. **Fixtures, not imagination.** T2 builds screens from the canned SHP-118 state served by the real read endpoints: T1's P2.5 writes `data/seed/canned/SHP-118.json` and `pnpm db:seed --canned` loads it on `dev` (≈H+4), so `GET /api/v1/shipments/SHP-118` returns a No-Go with 5 blockers (D-F24). P1.5 alone seeds SHP-118 empty. T3 builds clerk/dispatcher against the golden facts `data/golden/**`.
5. **Ready-to-connect report.** When a terminal finishes its range it writes `docs/04-DELIVERY/handoff/T<n>-<range>.md` using the template below and runs `pnpm check:connect` (T1 builds it in P1: runs typecheck, unit + contract tests, import boundaries, secrets and the docs check, and prints what is still pending per owner). It does not check file ownership (there is no git yet): T1 does that by eye at I1 with `ls -lt` on each role's paths.
6. **Integration is a phase, not a hope.** T1 runs I1 (UI ⇄ API), I2 (full hero incl. pack, call, HS), I3 (deployed). Each has a Done-when. No terminal's work counts as done until its part of I1/I2 is green.
7. **Freeze windows.** Contract changes (types, schemas, API shapes) after P1 need a LANE-NOTES entry `CONTRACT-CHANGE:` and T1's OK; T1 posts the change and both others rerun `pnpm check:connect`.

### Handoff template (`handoff/T<n>-<range>.md`)
```
# T<n> handoff: <phases>  (date, clock H+hh:mm)
Built: <sub-phases ticked, with evidence paths>
Interfaces I provide: <function/route/job kind → file → shape>   (copy from the code, not memory)
Interfaces I consume: <what I call from other terminals → file → how I verified it exists>
Assumptions (ASSUME: lines in LANE-NOTES): <list, each verified Y/N>
Not done / mocked / fixture-only: <honest list>
Run it: <exact commands>; tests: <counts>; contract pending removed: <ids>
Known risks at connect: <list>
```

### Connect checklist (T1 runs at every integration step)
`pnpm install --frozen-lockfile` · `pnpm typecheck` · `pnpm vitest run --reporter=dot` · `pnpm contract` (all green, `pending.json` only holds what is still genuinely unbuilt) · every `ASSUME:` verified · `pnpm e2e tests/e2e/hero.spec.ts` (the parts that exist) · screenshots of the main routes · no file outside any role's paths changed.

## 4. Schedule (clock = hours since you say go)
| H+ | T1 | T2 | T3 |
|---|---|---|---|
| 0 | P0 (needs H-1/H-2: **done**) | wait | **P5.1–P5.2** (data + baselines; CUDA env is ready) |
| 1 | P1 → **contract pack ready at ≈ H+2:30** | P7.1 tokens, kit port, shell | P5.2 baselines |
| 2:30 | P2 fixtures → P3 | **P7.2–P7.4** on stub API + fixtures | P5.3 fine-tune 🔥 (after "fans max") |
| 5 | P3 → H-5 "record" → P4 | P7.5–P7.7 (UI ✅ on canned) | P5.4–P5.5 eval + sidecar → **P6 clerk on golden facts** (real run after P4, D-F43) |
| 9 | P4 done → **I1** | P11 landing | P6 → P8 dispatcher + voice |
| 12 | P12 prep, fix lane-notes | P11 → /proof | P9 archivist → P10 platform |
| 14 | **I2** full hero | polish, shoot | handoff T3 |
| 17 | P12, **I3** deploy | – | – |
| 18 | freeze | | |

## 5. Prompts
Each terminal gets **two pastes**, in order. Start: `cd ~/logithon-2026 && claude --model sonnet`.

### 5.1 Paste 1: CONTEXT LOAD (read-only, same text for all three; change the first line only)
```
TERMINAL: <T1 | T2 | T3>   (T1 = orchestrator/core, T2 = surface/UI, T3 = engines+ML+platform)

This is a context-load pass. Do NOT write code, install anything or edit any file except the one understanding file named at the end.
Goal: become able to build my part without asking and without clashing with the other two terminals.

Read, in this order (use graft/rg for search; read whole short docs, slices of long ones):
1. AGENTS.md, CLAUDE.md, docs/state.json, docs/00-START-HERE.md
2. docs/04-DELIVERY/TERMINALS.md (all) and docs/04-DELIVERY/BUILD-PROMPT.md (the ROLE table + the loop)
3. docs/03-SYSTEM/CANON.md (all), docs/03-SYSTEM/SYSTEM-ARCHITECTURE.md §0–§8 (+ the master diagram docs/diagrams/00-master.png)
4. docs/04-DELIVERY/BUILD-PLAN.md: §0 (all) and ONLY the phases my terminal owns + the integration steps
5. Per terminal:
   T1: SPEC §1–§6, DATA-MODEL (all), API (all), SCENARIOS (all), THREAT-MODEL, TRD
   T2: DESIGN-SYSTEM (all), LANDING-SPEC (all), WORKFLOWS (all), API §2 + §8, PRD §5 + §7, SCENARIOS §2
   T3: ML-PIPELINE (all), SPEC §7–§10, API §2.1 + §3–§7, INTEGRATIONS (all), THREAT-MODEL, DATA-MODEL §3–§4
6. docs/04-DELIVERY/DECISIONS.md, OPEN-QUESTIONS.md, CURRENT-STATE.md, LANE-NOTES.md

Then write docs/04-DELIVERY/handoff/<T1|T2|T3>-understanding.md (max 70 lines) with:
- What NiryatIQ is and what my terminal builds, in my own words (8 lines)
- My sub-phases in order, each with its Done-when command (copied, not paraphrased)
- What I depend on from the other terminals, file by file, and the earliest moment it exists
- What the others will depend on from me (the interfaces I will provide, with exact names from CANON)
- Every place where the docs are unclear, contradict each other, or where I would have to guess (numbered; give the doc + line)
- Risks that could break the connection step, and how I will test against them early
- My first 5 actions
Do not start building. End with: "Context loaded. Waiting for the build prompt."
```

### 5.2 Paste 2: BUILD (the whole block from `BUILD-PROMPT.md`; set the last four lines)
| Terminal | Last four lines |
|---|---|
| **T1, session 1** | `SETUP: git=none push=no deploy=no` / `BUDGET: 0` / `ROLE: t1` / `Current phases: P0-P2` |
| T1, session 2 | `ROLE: t1` · `Current phases: P3-P4, I1` · `BUDGET: 60` once you are ready for "record" |
| T1, session 3 | `Current phases: I2, P12, I3` (after T2 and T3 handoffs exist) |
| **T2, session 1** | `ROLE: t2` · `Current phases: P7.1` (start after P0.3 is ticked), then `P7.2-P7.7` once P1 is ticked, then `P11` |
| **T3, session 1** | `ROLE: t3` · `Current phases: P5.1-P5.5` (ML starts now) |
| T3, session 2 | `ROLE: t3` · `Current phases: P5.6, P6, P8` (after P4 is ticked) |
| T3, session 3 | `ROLE: t3` · `Current phases: P9-P10` |

If you prefer one long session per terminal, write the whole range (`P7`, or `all remaining`); the agent still waits for its dependencies by checking the BUILD-PLAN ticks, and writes `WAITING:` in LANE-NOTES instead of guessing.

### 5.3 Paste 3: CONNECT (T1 only, at I1 / I2)
```
ROLE: t1. Integration pass <I1 | I2>. Do not build new features.
1. Read docs/04-DELIVERY/handoff/*.md (T2, T3 handoffs) and every open ASSUME:/CONTRACT-CHANGE: line in LANE-NOTES.md.
2. Verify each ASSUME: against the code (file + line). Mark Y/N in LANE-NOTES. For each N: fix the producing side if it is
   in my paths, else write a precise request to the owner terminal and continue with the rest.
3. Run the connect checklist in TERMINALS.md §3 and the Done-when of <I1 | I2> from BUILD-PLAN.
4. For every failure: root-cause, smallest fix inside my paths, add a contract or e2e test that would have caught it.
5. Screenshots of the main routes; look at them. Update BUILD-PLAN, CURRENT-STATE, BUILD-JOURNAL.
6. Report: connected (what runs end to end) · broken (with owner) · assumed-and-unverified · next.
```

## 6. Your part
Paste 1 in all three terminals (it makes each read everything and write down what it understood plus every doubt). Read the three `understanding.md` files (or just paste me the "unclear" sections), I fix the docs, then paste 2.

## 7. Pick-your-phases prompt (universal; works for any terminal and any range)
Fill the three `<…>` slots. Valid phases per role are in §8; the agent refuses phases outside its role and waits (writes `WAITING:` in LANE-NOTES) when a dependency isn't ticked yet.
```
Open docs/04-DELIVERY/BUILD-PROMPT.md and follow its code block as your operating prompt, exactly, with these last four lines:
SETUP: git=none push=no deploy=no
BUDGET: <0 | 60 when H-5 "record" is allowed>
ROLE: <t1 | t2 | t3>
Current phases: <e.g. P5.1-P5.5 | P6 | P5.6, P6 | P7.2-P7.4 | next | all remaining>
Guards: (1) if any listed phase is not in my role's list (TERMINALS.md §8), stop and tell me. (2) For each phase, check its "Needs" in TERMINALS.md §8 against the BUILD-PLAN ticks; if not met, write "WAITING: <what>" in LANE-NOTES, work on any other listed phase that is ready, and tell me. (3) Run only the phases I listed, then stop with the 5-line status and write handoff/T<n>-<range>.md.
```

## 8. Phase map (who, what, needs)
| Phase | Terminal | Difficulty | Needs before it can start |
|---|---|---|---|
| P0 Bootstrap | T1 | ⬜ 1 | nothing (H-1, H-2 done) |
| P1 Data spine + contract pack (P1.6 = gate) | T1 | 🟩 2 | P0 |
| P2 Fixtures factory (P2.5 = canned SHP-118 for T2) | T1 | 🟨 3 | P0.3 (P2.5 also needs P1.5) |
| P3 Mailroom + Reader | T1 | 🟥 5 | P1, P2 |
| P4 Examiner | T1 | 🟥 5 | P3 |
| I1 / I2 / I3 Integration | T1 | 🟨 3 | I1: P4 + P7.5 · I2: P5.5, P6, P7.6, P8 · I3: P12.4 |
| P12 Harden + demo | T1 | 🟨 3 | all |
| P7.1 UI tokens, kit, shell | T2 | 🟧 4 | P0.3 |
| P7.2–P7.7 Workspace UI | T2 | 🟧 4 | P1.6 (S4 work from P2.5; UI ✅ per D-F25, Connect ✅ at I1/I2) |
| P11 Landing + proof | T2 | 🟨 3 | P7.1 (the /proof numbers need reports from P5.4 and P12.1, shown as "pending" until they exist) |
| P5.1–P5.5 ML + sidecar 🔥 | T3 | 🟧 4 | P0.3 only for the repo; ML itself needs nothing (CUDA env + data are ready) |
| P5.6 Customs desk integration | T3 | 🟧 4 | P1.6 + P5.5 |
| P5.7 Price bands | T3 | 🟨 3 | P5.1 |
| P6 Clerk | T3 | 🟨 3 | P1.6 + P2.3 golden facts (P4 for the real run, D-F43) |
| P8 Dispatcher + voice | T3 | 🟧 4 | P1.6 + P6 |
| P9 Archivist | T3 | 🟨 3 | P1.6 + P2.4 |
| P10 Platform (API keys, webhooks, panel, MCP, docs) | T3 | 🟨 3 | P1.6 (P10.3 needs T2's /embed shell from P11.5; T2 can ship it early on request in LANE-NOTES) |
