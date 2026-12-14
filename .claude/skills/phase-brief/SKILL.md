---
name: phase-brief
description: Use when starting a build phase, when the owner says "brief P<n>", or before handing a phase from Opus to Sonnet. Writes docs/04-DELIVERY/briefs/P<n>.md, a self-contained phase contract (inputs, do-not-load, steps, outputs, Done when) so a fresh Sonnet session can build the phase with zero chat history.
---
# phase-brief

Goal: one file a cold session can build from. Target 1.5–4k tokens. Copy facts, do not paraphrase them loosely.

## Steps
1. Read `docs/state.json`, then ONLY the phase section of `docs/04-DELIVERY/BUILD-PLAN.md` and its row in BUILD-PLAN §3 (implementation map).
2. Follow each "Read first" reference in that phase and copy only the exact lines needed (schema columns, rule IDs, route names, env names, copy text) into the brief. Cite `doc §n` next to each copied block.
3. Pull the Context7 IDs the phase needs from `.claude/rules/context7.md`.
4. Write `docs/04-DELIVERY/briefs/P<n>.md` with exactly these headings:
   - `# P<n> · <title>` + one-line goal + `Model:` + `Difficulty:` + `Depends on:`
   - `## Inputs (read only these)` (paths with §)
   - `## Do NOT load` (always: 01-BUSINESS/*, 99-ARCHIVE/*, 07-FINALE/* except named lines, other phases)
   - `## Facts you need` (copied blocks: tables, types, names)
   - `## Steps` (numbered, one sub-phase per group, each with files and function names)
   - `## Outputs` (files, tests, screenshots `docs/screens/p<n>/`, evidence ids)
   - `## Done when` (fenced, runnable commands with expected results; features.json ids that flip to passes:true)
   - `## Stop and ask the owner if` (from BUILD-PROMPT STOP list, plus phase-specific)
   - `## Escalate to Opus if` (two failed attempts on the same error; any change to SPEC rules, DATA-MODEL tables or API contracts)
5. Update `docs/state.json` → `current_focus: "P<n>"`, `brief: "docs/04-DELIVERY/briefs/P<n>.md"`.
6. Tell the owner: "Brief ready. Start a fresh session: `claude --model sonnet`, then paste BUILD-PROMPT with `Current phases: P<n>`."

Done when: the brief exists, every Done-when line is a command, and nothing in it says "see chat" or relies on this conversation.
