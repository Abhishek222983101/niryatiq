@AGENTS.md

# Claude Code specifics

## Token budget rules (company account — be frugal)
- **Models:** build with Sonnet (`claude --model sonnet`, effort medium; high for P3/P4). Opus only for: P3.2 contract review, P4 design + diff review, P12 final review, and hard debugging after two failed Sonnet attempts. Opus → Sonnet handoff = `phase-brief` skill writes `docs/04-DELIVERY/briefs/P<n>.md`, then a fresh Sonnet session pastes `docs/04-DELIVERY/BUILD-PROMPT.md`. Searches → `scout` agent; screenshots → `shooter`; sub-phase review → `reviewer`.
- **Find, then read slices.** New session on code: `graft map` (token-budgeted orientation). Then `graft ask "<q>"`, `graft skeleton <file>`, `graft callers <symbol>`, `rg -n` → then Read with offset/limit. Never Read a whole file over ~300 lines without reason. Run `graft build .` after each phase.
- **Don't re-read** a file you just wrote or edited. Don't cat big JSON in `data/`; use `jq` for the slice you need.
- **Library docs:** Context7 MCP first, IDs pinned in `.claude/rules/context7.md` (skip resolve). Exa only for domain-source checks, max 8 queries per phase.
- **One phase per session.** At phase end: tick BUILD-PLAN, update CURRENT-STATE + SESSION-LOG + state.json, then `/compact`.
- **Batch independent tool calls** in one message. Prefer one `Bash` with `&&` over many small calls.
- **Test output:** run `pnpm vitest run --reporter=dot` (short); show full output only for failures.
- **Screenshots:** only routes you changed, via `node tools/shoot.mjs docs/screens/<phase> <routes> light`. Look at them, don't describe them at length.
- **No live LLM:** `LLM_MODE=fixture`. Recording fixtures (`LLM_MODE=record`) is a deliberate step the owner approves.
- Impeccable runs on demand (`npx impeccable detect <url>`), not as an every-edit hook.

## Skills in `.claude/skills/` (use when the task matches)
Build: `phase-brief` (write a phase contract for Sonnet).
Notebook: `start-here`, `context-interview`, `deep-dive`, `doc-sync`, `arch-keeper`, `handoff`, `status`.
Design: `frontend-design` (direction first), `charles-design-laws`, `charles-unslop` (audit tells), `charles-ux-animation` (motion + UX laws), `charles-polish`, `impeccable`, `hallmark` (second opinion only), `diagram-design` (architecture diagrams for docs/deck).
User-level: `claude-api` (load before writing `src/lib/llm/*`), `exa` (research), `dataviz` (any chart).
shadcn MCP is in `.mcp.json`; restyle everything to our tokens, never ship the stock look.

## UI work
Read `docs/03-SYSTEM/DESIGN-SYSTEM.md §0–§1` before any UI change; §1 rules are hard rules. Screenshot every changed route and look at it before calling it done.

## UX laws (apply when designing or revising UI)
Hick (one purpose per screen, fewer choices, recommend) · Fitts (big, near targets; submit near the last input) · Jakob (familiar patterns) · Proximity · Miller (chunk) · Doherty (feedback < 400 ms) · Von Restorff (one primary action) · Serial position (essentials first and last) · Peak-end (clear completion) · Zeigarnik / goal-gradient (visible progress) · Prägnanz (simplest structure) · sensible defaults · Postel (accept messy input, prevent errors) · recoverable errors (keep work, plain message, retry) · Similarity · Uniform connectedness · Parkinson (fewer steps) · Tesler (reveal complexity gradually).
Order: primary goal → shortest path → obvious next action → remove distractions → immediate feedback → prevent errors → preserve work → confirm completion.
