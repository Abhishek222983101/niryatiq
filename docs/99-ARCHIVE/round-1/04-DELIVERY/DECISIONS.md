---
doc: decisions
last_updated: 2026-11-30
---
# Decisions
| ID | Date | Decision | Why | Alternatives |
|---|---|---|---|---|
| D-01 | 30 Nov | Prototype = one Next.js app (UI + API), no DB, data as JSON | Ships in hours, one deploy | FastAPI + Postgres (vision) |
| D-02 | 30 Nov | BM25 (MiniSearch) instead of vectors | No infra; regulatory text is token-exact | bge-m3 + pgvector (vision) |
| D-03 | 30 Nov | Rules as json-logic JSON evaluated in TS | Rules are data; testable | LLM-only reasoning (rejected: hallucination) |
| D-04 | 30 Nov | `LLM_MODE=fixture` default; fixtures in git | No wasted credits; demo works offline | Live always |
| D-05 | 30 Nov | Anthropic SDK, Haiku 5.5 + Sonnet 5.5 | Structured output quality; one provider | Multi-provider router (vision) |
| D-06 | 30 Nov | Design: warm paper + ink + one saffron accent, IBM Plex | Customs-paper world; anti-slop rules | Navy/teal dark UI |
| D-07 | 30 Nov | Deck uses Quasar 5.0 template structure (Slide 0 + 5) until LogiTHON confirms | Only template provided | — |
| D-08 | 30 Nov | LLM = Groq: `openai/gpt-oss-120b` (classify), `llama-prompt-guard-2-86m` (injection screen). Replaces D-05 | Owner's key; fast; strict JSON-schema output | Anthropic |
| D-09 | 30 Nov | No shadcn CLI; small hand-built components on our tokens + Radix Popover | Fewer deps, no stock look, faster | shadcn init |
| D-10 | 30 Nov | Pack summary is a template filled from engine output | Cannot state anything the rules didn't; instant; free | LLM summary |
| D-11 | 30 Nov | Production runs `LLM_MODE=live`: recorded answer first, else live call behind prompt-guard, 12 calls/IP/10 min, 300/day cap, 300-char input cap, model may only pick codes from search candidates; on any failure falls back to keyword search | Judges can type any product; key can't be drained or hijacked | Fixture-only public demo |
| D-12 | 30 Nov | Commits carry the Co-Authored-By trailer (default; owner did not set a convention) | Transparency | No trailer — owner can change |
| D-13 | 30 Nov | Design revamp after owner review: dark navy site + paper readiness pack (`.paper` token scope), Geist + IBM Plex Mono, shadcn (Base UI) + Magic UI, landing page at `/`, app at `/start`. Supersedes D-06 | Owner: first build looked unfinished; needed a real landing | Light-only paper UI |
| D-14 | 30 Nov | Hero uses an SVG dotted world map (dotted-map) with India → destination routes instead of the WebGL cobe globe | Globe rendered as a blank disc without GPU; SVG renders everywhere | cobe globe |
| D-15 | 30 Nov | Landing footer = 21st.dev Halftone Wordmark Footer reused from the team's Paradigm build | Owner asked for it | — |
| D-16 | 30 Nov | Light neutral product UI (white, near-black, black primary; green = cleared/money, red = risk). Supersedes D-13 colours | Owner: cream/gold read as generic; wanted product-level SaaS | Dark navy |
| D-17 | 30 Nov | Hero = 21st.dev "RevOps Pipeline Hero" (wrapcoders, id 47782) fed with our inputs → classify → pack → hand-off | Shows the product's real flow in the first screen | Dotted map hero |
| D-18 | 30 Nov | App routes in an `(app)` group with our own sidebar shell; 21st "Dashboard Shell" (43212) not used: its helper file isn't served by the CLI | Ships today without another download | 21st shell |
