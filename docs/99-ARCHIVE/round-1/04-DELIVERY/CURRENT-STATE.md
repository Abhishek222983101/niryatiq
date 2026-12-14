---
doc: current-state
last_updated: 2026-11-30
---
# Current state (honest)
Live: https://niryatiq-six.vercel.app · Repo: github.com/Abhishek222983101/niryatiq (private)

| Area | State | Evidence |
|---|---|---|
| Start screen, HS step, clarifying question | Real | e2e W1, "vague product" |
| HS classification | Real. AI (Groq gpt-oss-120b) over keyword candidates; 30 recorded answers; live calls in production behind guards; keyword fallback | Golden 25/25 top-1 (recorded answers) [OBSERVED] |
| Rules engine: documents, flags, policy | Real, 20 rules, 2 corridors exact | Golden tests |
| Incentives | Engine real; **all rates illustrative** (`verified:false`) except the UK CETA 12%→0% row | OPEN-QUESTIONS Q-05 |
| Readiness pack stream + stamps + score + ticks (saved in browser) | Real | e2e |
| Download pack JSON | Real | manual |
| Prompt-injection screen, rate limit | Real in production | live curl: injection refused |
| HS coverage | Only Ch. 61 (6104/6105/6109/6110), 62 (6205/6206), 73 (7318). Products outside get the nearest covered code or "couldn't match" | Q-06 |
| Document check (P5), Copilot (P6) | Not built | — |
| Landing page + dark site + paper pack | Real, 24 e2e (desktop + mobile, axe) green on production | `docs/screens/p4r/` |
