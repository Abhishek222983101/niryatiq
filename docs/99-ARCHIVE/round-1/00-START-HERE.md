---
doc: start-here
status: filled
last_updated: 2026-11-30
---

# NiryatIQ: start here
> **LogiTHON 3.0 (Softlink Global) · PS #2 AI-Powered Export Documentation & Intelligence.** 24-h hackathon 12–13 Dec 2026, Atharva University, Mumbai. Team of up to 4.
> **NiryatIQ:** tell it what you ship and where → every document, compliance rule and rupee of incentive for that shipment, each with its official source.

## Read in this order (read only what the task needs)
| File | Holds | Read when |
|---|---|---|
| `04-DELIVERY/BUILD-PLAN.md` | Prototype phases + sub-phases, live checklist, token rules | Every build session (only the current phase) |
| `03-SYSTEM/SYSTEM-ARCHITECTURE.md` | **Prototype** architecture: what we build now | While building |
| `03-SYSTEM/DESIGN-SYSTEM.md` | Direction, anti-slop rules, tokens, screens | Any UI work |
| `04-DELIVERY/CURRENT-STATE.md` | What works right now, real vs fixture | Before a demo |
| `04-DELIVERY/OPEN-QUESTIONS.md` · `DECISIONS.md` | Unknowns · locked choices | Start of session · before reversing anything |
| `02-PRODUCT/PRD.md` · `WORKFLOWS.md` | Requirement IDs · the 2 demo journeys | Before changing a feature |
| `03-SYSTEM/VISION-ARCHITECTURE.md` | Full production design (for deck/judges) — long, don't load for coding | Pitch work only |
| `01-BUSINESS/PITCH-PPT-CONTENT.md` · `VIDEO-SCRIPT.md` · `HACKATHON-PLAN.md` | Deck, video, event plan | Pitch work only |

## Current state
| | |
|---|---|
| Stage | P0–P4 built: start screen, HS classification, streamed readiness pack |
| Next | P5 document check |
| Blocking questions | none for the prototype; LogiTHON round-1 rules still unconfirmed (OPEN-QUESTIONS Q-01) |
| Live link | https://niryatiq-six.vercel.app |

## Hard rules
1. LLMs for language, rules for law: rates, duties and documents come only from `data/`.
2. Cite or abstain: no source, no line.
3. `LLM_MODE=fixture` in dev and tests; live calls only to record fixtures or demo.
4. Nothing is called done if it is mocked; `CURRENT-STATE.md` stays honest; unverified rates are labelled.
5. Design rules in DESIGN-SYSTEM §1 are hard rules.

## Truth labels
`[CONFIRMED]` from the brief or team · `[OBSERVED]` seen in code/app · `[ASSUMED]` needs confirming · `[UNKNOWN]` open question · `[DECISION]` see DECISIONS.md
