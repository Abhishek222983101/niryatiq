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
