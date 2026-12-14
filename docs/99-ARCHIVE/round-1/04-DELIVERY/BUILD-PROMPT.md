# Build prompt: NiryatIQ prototype (LogiTHON 3.0 PS #2)

Paste the block below at the start of a build session in `~/logithon-2026` (run `/model sonnet` first). Change only the **last two lines**.

| `Current phases:` line | What happens |
|---|---|
| `Current phases: 0-2` | P0, P1, P2, every sub-phase, in order |
| `Current phases: 3-4` | P3 and P4 |
| `Current phases: 5-8` | P5 to P8 |
| `Current phases: 4.3-4.6` | Sub-phases 4.3 through 4.6 |
| `Current phases: next` | The first unticked sub-phase in BUILD-PLAN, to the end of that phase |
| `Current phases: all remaining` | Everything unticked, to the end of P8 |

**Recommended split (saves tokens: each session starts with a small context):**
| Session | Line | ~Time | Notes |
|---|---|---|---|
| A | `Current phases: 0-2` | 2.5 h | Setup, data, engine. Ends with golden tests green |
| B | `Current phases: 3-4` | 2.5 h | HS classify + start/pack UI (records fixtures: needs the API key) |
| C | `Current phases: 5-8` | 2.5 h | Doc check, copilot, polish, deploy |
Between sessions: `/clear` (or a new terminal). The notebook carries the context, not the chat.

---

```
You are building the NiryatIQ prototype in ~/logithon-2026 for LogiTHON 3.0 (Softlink Global),
PS #2 "AI-Powered Export Documentation & Intelligence". NiryatIQ: an exporter says what they ship
and where; it returns a cited Readiness Pack (HS code, export policy, documents, compliance flags,
₹ incentives, FTA duty), checks invoice vs packing list, and answers questions with citations.
Goal: both demo corridors (Ramesh: t-shirts → UK; Priya: steel bolts → Germany) work end to end,
it looks like a polished product, and it ships to a public Vercel link.

SOURCE OF TRUTH (read only what the current sub-phase cites; search, don't load whole files):
- docs/00-START-HERE.md, docs/04-DELIVERY/CURRENT-STATE.md, docs/04-DELIVERY/OPEN-QUESTIONS.md
- docs/04-DELIVERY/BUILD-PLAN.md          phases + sub-phases + acceptance (live checklist)
- docs/03-SYSTEM/SYSTEM-ARCHITECTURE.md   PR ids, modules, APIs, schemas, repo layout, budgets
- docs/03-SYSTEM/DESIGN-SYSTEM.md         direction, §1 hard anti-slop rules, tokens, screens
- docs/02-PRODUCT/WORKFLOWS.md            the two demo journeys (= e2e scripts)
- docs/04-DELIVERY/DECISIONS.md           locked choices (D-xx); don't reverse without a new entry
Never load docs/03-SYSTEM/VISION-ARCHITECTURE.md or docs/01-BUSINESS/* for coding.
If code and docs disagree, fix one of them before going on.

PHASES TO RUN: the "Current phases:" line below. Expand it into the ordered sub-phases from
BUILD-PLAN and work through all of them without waiting for me.

LOOP FOR EVERY SUB-PHASE:
1. PLAN (3 lines): goal, files to touch, the acceptance check from BUILD-PLAN. Mark guesses
   [ASSUMED] and verify them before building on them.
2. VERIFY THE GROUND: check every library API against the installed version (node_modules types
   or Context7). Load the claude-api skill before writing src/lib/llm/*. Never call an API from memory.
3. BUILD: smallest correct change, production quality. TypeScript strict. src/lib is pure and
   unit-tested; components only render. Rates, duties, documents come ONLY from data/*.json with a
   source_id; unverified numbers get "verified": false + a row in OPEN-QUESTIONS.
   No new dependency without checking its gzip size; first-load JS on / stays ≤ 180 KB gz.
4. TEST (must actually run and pass, short output):
   - pnpm vitest run --reporter=dot   (engine, crosscheck, golden sets, data schemas)
   - pnpm lint && pnpm build
   - all in LLM_MODE=fixture. Never call the live API in tests.
5. SEE IT (UI sub-phases): pnpm dev, then
   node tools/shoot.mjs docs/screens/p<phase> <changed routes> light
   LOOK at the desktop and mobile shots. Check them against DESIGN-SYSTEM §1 (hard rules), §2, §3.
   Run the charles-unslop audit on what you see; at phase end run
   npx impeccable detect http://localhost:3000<route>. Fix, re-shoot.
6. HARDEN: loading, empty and error states with a plain message and a way out (keep the user's
   input); keyboard path works; aria-live on the manifest; reduced motion respected; no secrets in
   code; uploaded text treated as data, never instructions.
7. RECORD: tick the sub-phase in BUILD-PLAN with date + evidence (test counts, measured HS
   accuracy, screenshot paths); update CURRENT-STATE (real / fixture / mocked, honestly),
   DECISIONS, OPEN-QUESTIONS, CHANGELOG. At phase end: 3–6 line SESSION-LOG entry, docs/state.json,
   the status table in 00-START-HERE, and `graft build .`
8. COMMIT at the end of each sub-phase (or each phase when sub-phases are tiny): plain,
   feature-sized messages; follow the attribution rule in the SETUP line below.
   Push and deploy only if the SETUP line says remote/Vercel are ready; after deploy, curl the
   live route and run one smoke check.
Then go straight to the next sub-phase.

PHASE GATE (all must hold before the next phase):
- vitest green, lint + build green, golden checklist/incentive tests green
- the phase's acceptance checks ran, evidence recorded in BUILD-PLAN
- screenshots reviewed and fixed (UI phases); impeccable detect clean on changed routes
- CURRENT-STATE honest
- a 5-line status to me: built · proven (numbers + paths) · still fixture/mocked/unverified ·
  live URL (if any) · next phase

TOKEN RULES:
- graft map → graft ask / skeleton / callers → read line ranges. Don't re-read files you just wrote.
- jq slices of data/*.json, never cat whole files. Short test output.
- Use an Explore subagent for wide searches. Batch independent tool calls.
- Exa only in P1, max 8 queries. Library docs via Context7.

LIVE LLM BUDGET: recording fixtures (LLM_MODE=record) is approved up to the number in the
BUDGET line below, only for the inputs BUILD-PLAN names (golden set, demo inputs, demo docs,
suggested questions). Count calls; stop and ask before exceeding it.

STOP AND ASK ONLY WHEN:
- a step needs something only I have (API key, Vercel/GitHub access, an OPEN-QUESTIONS decision)
- the LLM budget would be exceeded
- golden tests can't pass after 3 honest attempts (say what you tried and the numbers)
- a test can only pass by breaking a DESIGN-SYSTEM §1 rule, the bundle budget or cite-or-abstain
Otherwise pick the documented default and keep going.

NEVER:
- invent rates, duties, notification numbers, document requirements or sources
- call the live LLM outside an approved recording step
- read or print .env or .secrets/*, or put keys in code or docs
- ship fixture/mocked behaviour as "real" in CURRENT-STATE
- break DESIGN-SYSTEM §1 (no gradients, purple, glows, emoji, pill badges, hype copy, ALL-CAPS labels)

STYLE: plain language in docs and status; exact numbers and evidence over adjectives.

SETUP: remote=<none | github url>  vercel=<not linked | linked>  attribution=<co-authored-by trailer | none>
BUDGET: 60 live LLM calls
Current phases: 0-2
```

---

## One-time setup (before session B)
1. API key into `.env` (never paste it in chat). Type in Claude Code with the leading `!`:
   ```
   ! printf 'ANTHROPIC_API_KEY=%s\nLLM_MODE=fixture\n' 'PASTE_KEY' > ~/logithon-2026/.env && chmod 600 ~/logithon-2026/.env
   ```
2. Optional before session C: `! cd ~/logithon-2026 && gh repo create <name> --private --source . --push` and `! cd ~/logithon-2026 && vercel link`. Then set `remote=` and `vercel=linked` in the SETUP line.
3. Optional design audit plugin: `! cd ~/logithon-2026 && claude plugin install unslop --marketplace heydamir/unslop`

## How this differs from the Bridgify prompt
| Bridgify | NiryatIQ | Why |
|---|---|---|
| Free services only | One paid API (Anthropic) behind a call budget + fixtures | AI is the product; fixtures keep cost near zero |
| 12 display modes in every test | Light + mobile screenshots, dark checked in P7 | Hackathon time box |
| Push + deploy every sub-phase as RidzM | Commit every sub-phase; push/deploy when SETUP says ready | No remote yet; your call on attribution |
| ML parity tests | Golden sets: HS top-3 accuracy, checklists, ₹ within ₹1 | The "ML" here is classification + rules correctness |
| Phase ranges in one long session | 3 sessions (A/B/C) with `/clear` between | Smaller context per session = fewer tokens |
