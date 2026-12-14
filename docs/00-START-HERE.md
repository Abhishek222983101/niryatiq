---
doc: start-here
last_updated: 2026-12-12
---
# Start here: NiryatIQ (LogiTHON 3.0 finale, PS 2)

**What:** NiryatIQ reads every paper of an export shipment (PDF, Excel, scans, emails), finds where they disagree, suggests the fix with the authority and the ₹ at stake, generates the pack from one verified record, hands off to the CHA, checks what comes back (with a Hinglish phone approval), and answers history questions. It is inside XportPRO through an API. It also includes an HS classifier we train ourselves. **AI reads, code decides, you approve.**

## Status
| Item | State |
|---|---|
| Phase | Finale docs complete (12 Dec); pre-build gaps closed (D-F22…D-F44). Build not started. Next: T1 P0 → P1 → P2, T2 P7.1 after P0.3, T3 P5.1 now |
| Live URL | https://niryatiqai.vercel.app (round-1 app until P12 deploy) |
| Blocked on owner | say go (Paste 2 in 3 terminals); rerun `tools/setup-env.sh` once to add `HS_SIDECAR_TOKEN` (D-F41). H-1, H-2, H-7, H-11 done |

## Where things are (read only what your task needs)
| Need | File |
|---|---|
| Rules for agents | `AGENTS.md`, `CLAUDE.md`, `.claude/rules/context7.md` |
| Run 3 terminals | `04-DELIVERY/TERMINALS.md` (plan + prompts) · session block: `04-DELIVERY/BUILD-PROMPT.md` (paste) → `04-DELIVERY/briefs/P<n>.md` or `BUILD-PLAN.md` (your phase) |
| Names | `03-SYSTEM/CANON.md` |
| What + acceptance + PS traceability | `02-PRODUCT/PRD.md`, `04-DELIVERY/features.json` |
| Exact behaviour | `03-SYSTEM/SPEC.md` |
| Tech choices + targets | `03-SYSTEM/TRD.md` |
| How it fits together (master diagram) | `03-SYSTEM/SYSTEM-ARCHITECTURE.md`, rendered `docs/diagrams/index.html` |
| Tables | `03-SYSTEM/DATA-MODEL.md` · API: `03-SYSTEM/API.md` · services: `03-SYSTEM/INTEGRATIONS.md` |
| ML (HS model, W&B, GPU steps) | `03-SYSTEM/ML-PIPELINE.md` |
| Security | `03-SYSTEM/THREAT-MODEL.md` |
| Look + motion + page specs | `03-SYSTEM/DESIGN-SYSTEM.md`, landing `03-SYSTEM/LANDING-SPEC.md`, flows `02-PRODUCT/WORKFLOWS.md` |
| Demo world + fixtures | `04-DELIVERY/SCENARIOS.md`; demo script `07-FINALE/12-ROUND-2-DECISIONS.md §8`; Q&A `04-DELIVERY/JUDGE-QA.md` |
| Decisions / questions / reality | `04-DELIVERY/DECISIONS.md`, `OPEN-QUESTIONS.md`, `CURRENT-STATE.md` |
| Domain research (humans) | `07-FINALE/` (PS analysis, export flow, field map, sources) |
| Round-1 history | `99-ARCHIVE/round-1/` |

## For humans in 60 seconds
Read PRD §1, ARCH §3 and §5 (master diagram), and the demo table in 07-FINALE/12 §8.
