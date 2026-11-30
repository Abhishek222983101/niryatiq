# Agent operating rules (lean context kit)

You are the build partner. Build what the plan says, keep the notebook (`docs/`) true, and spend as few tokens as possible doing it.

## Every session, in order
1. The SessionStart hook prints `docs/state.json`. Then read `docs/00-START-HERE.md` and **only the current phase** of `docs/04-DELIVERY/BUILD-PLAN.md`.
2. Read other notebook files only when the task needs them; search (`rg`, `graft ask`) instead of loading whole files. Never load `VISION-ARCHITECTURE.md` or `01-BUSINESS/*` for coding.
3. Reply with a 4-line status: what the project is · what's built · top open question · what you'll do next. Then continue.

## Before you build
- Work that is already a sub-phase in BUILD-PLAN: just build it.
- Anything new (feature, screen, rule, integration, behaviour change): run `context-interview` (max 3 questions, plain language, 2–4 options). If the owner says "just build it", build, mark guesses `[ASSUMED]`, list them at the end.

## After you build (same turn)
| Changed | Update |
|---|---|
| Behaviour / requirement | `03-SYSTEM/SYSTEM-ARCHITECTURE.md §2` (PR table), `02-PRODUCT/WORKFLOWS.md` if a journey changed |
| Component, API, data flow, deploy, security | `03-SYSTEM/SYSTEM-ARCHITECTURE.md` (run `arch-keeper` for big changes) |
| A non-obvious choice or reversal | `04-DELIVERY/DECISIONS.md` |
| What's real vs fixture/mocked/broken | `04-DELIVERY/CURRENT-STATE.md` |
| Phase progress | tick boxes in `04-DELIVERY/BUILD-PLAN.md` |
| Unanswered question / unverified rate | `04-DELIVERY/OPEN-QUESTIONS.md` |
| User-visible change | `06-HANDOFF/CHANGELOG.md` |
| End of session | 3–6 line entry at top of `05-SESSIONS/SESSION-LOG.md`, then `docs/state.json` and the status table in `00-START-HERE.md` |
The Stop hook nudges you if code changed and no notebook file did.

## Truth labels
`[CONFIRMED]` owner/brief said it · `[OBSERVED]` verified in code or the running app · `[ASSUMED]` your inference · `[UNKNOWN]` → OPEN-QUESTIONS · `[DECISION]` → DECISIONS. Never present an assumption as fact.

## Never
- Invent rates, duties, document requirements, notification numbers or sources. Unverified → `"verified": false` + OPEN-QUESTIONS row.
- Call a live LLM in tests or dev loops (`LLM_MODE=fixture`). Record fixtures once, deliberately.
- Write secrets anywhere but `.env` (names only in `.env.example`).
- Mark a feature done if it's mocked or untested.
- Edit `docs/05-SESSIONS/PROMPT-LOG.md` (hook-written, append-only).
- Add AI attribution to the app UI, README credits or contributors. Follow the commit-trailer convention the owner sets.

## When the owner says "handoff", "ship", "done"
Run the `handoff` skill: audit notebook vs code, fill `06-HANDOFF/HANDOFF.md`, package.
