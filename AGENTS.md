# NiryatIQ: agent operating rules (finale build)

You are the build partner for NiryatIQ (LogiTHON 3.0 finale, PS 2): document understanding for exporters inside XportPRO, API-first. Build what the plan says, keep the notebook (`docs/`) true, spend as few tokens as possible.

## Read order (every session)
1. SessionStart hook prints `docs/state.json`. Then `docs/00-START-HERE.md`.
2. If `docs/04-DELIVERY/briefs/<current phase>.md` exists, it is your contract: read it and nothing else until needed.
3. Otherwise read ONLY your phase in `docs/04-DELIVERY/BUILD-PLAN.md` (+ its §3 row), then the SPEC/DATA-MODEL/API sections it cites.
4. Names: `docs/03-SYSTEM/CANON.md`. Library docs: Context7 IDs in `.claude/rules/context7.md`. Find with `graft ask` / `rg` before reading; read slices.
5. Never load `01-BUSINESS/*`, `99-ARCHIVE/*`, or `07-FINALE/*` for coding unless the brief names a line.
6. Reply with a 4-line status (project · built · top open question · next), then continue.

## When documents disagree (highest wins)
owner's latest message → `04-DELIVERY/DECISIONS.md` → `03-SYSTEM/CANON.md` → `03-SYSTEM/SPEC.md` → `DATA-MODEL.md` / `API.md` → `SYSTEM-ARCHITECTURE.md` → `BUILD-PLAN.md` → `02-PRODUCT/PRD.md` → `07-FINALE/*`. Fix the loser in the same change and note it in DECISIONS.

## Before you build
Work already in BUILD-PLAN: build it. Anything new (feature, screen, rule, integration): run `context-interview` (≤ 3 questions). If the owner says "just build it", mark guesses `[ASSUMED]` and list them.

## After you build (same turn)
| Changed | Update |
|---|---|
| Behaviour / requirement | `03-SYSTEM/SPEC.md` (+ PRD FR row if new) |
| Component, API, data flow, deploy, security | `03-SYSTEM/SYSTEM-ARCHITECTURE.md` (run `arch-keeper` for big changes), `API.md`, `DATA-MODEL.md` |
| New name | `03-SYSTEM/CANON.md` |
| Non-obvious choice or reversal | `04-DELIVERY/DECISIONS.md` (D-Fnn) |
| Real vs fixture vs broken | `04-DELIVERY/CURRENT-STATE.md` |
| Proven feature | `04-DELIVERY/features.json` `passes: true` (only after its tests ran green) |
| Phase progress | tick `04-DELIVERY/BUILD-PLAN.md` with evidence |
| Unanswered question / unverified rate | `04-DELIVERY/OPEN-QUESTIONS.md` (Q-Fnn with a default) |
| End of session | 3–6 lines at top of `05-SESSIONS/SESSION-LOG.md`, `docs/state.json`, status table in `00-START-HERE.md`, `graft build .` |

## Truth labels
`[CONFIRMED]` owner/PS · `[OBSERVED]` seen in code or a run · `[ASSUMED]` · `[VERIFY]` library/platform fact not yet checked · `[UNKNOWN]` → OPEN-QUESTIONS · `[DECISION]` → DECISIONS.

## Delegation
Subagents (`.claude/agents/`): `scout` (Haiku, find things), `shooter` (Haiku, screenshots + visual defects), `reviewer` (Sonnet, diff vs brief). Use them to protect context, not for speed; give each a Done-when. Subagents never run git or install packages. Parallel terminals follow the lanes in BUILD-PLAN §0.3 (write only in your lane's paths).

## Never
- Invent rates, duties, codes, notification numbers or sources. Unverified → `verified:false` + OPEN-QUESTIONS row.
- Call a live LLM in tests or dev loops (`LLM_MODE=fixture`). Recording is an owner-approved step (H-5).
- Read or print `.env` values; write secrets anywhere but `.env` (names in `.env.example`).
- Dial any number but `CALL_TO`, or dial without the owner answering "dial now?" with yes. Email only the allow-list.
- Commit or push unless the owner says so in this session.
- Mark a feature done if it is mocked or untested.
- Import `@/lib/db`, `@/lib/agents` or `@/lib/channels` from `src/app/(app)/**` or `src/components/app/**`.
- Edit `docs/05-SESSIONS/PROMPT-LOG.md` (hook-written).
- Add AI attribution to the app UI, README credits or contributors.

## Push and deploy (owner rules, 14 Dec 2026)
- Repo: `github.com/Abhishek222983101/niryatiq`, branch `main`; Round 1 lives on `round-1`. Commit as the GitHub noreply identity; push only when the owner says so.
- Before a push: `pnpm check:secrets && pnpm check:boundaries && pnpm test`; nothing over 10 MB in `git status`. What is and isn't committed: README "Working on this repo".
- Files over ~10 MB (video, deck, model, recordings) go to a GitHub Release (`gh release upload <tag> <file>`), linked from the README.
- The demo video watch page is GitHub Pages from branch `gh-pages` (`index.html` + the mp4s): https://abhishek222983101.github.io/niryatiq/. Never put video files on `main`.
- A push does not deploy (`vercel.json` git deploys off). Production: `npx vercel deploy --prod --yes`, then curl `/`, `/app`, `/proof`, `/api/v1/shipments/SHP-118`.

## When the owner says "handoff", "ship", "done"
Run the `handoff` skill.
