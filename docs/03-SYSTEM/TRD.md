---
doc: trd
purpose: Technical requirements: platforms, stack constraints, non-functional targets, environments, delivery gates and the key trade-offs. "How" lives in SYSTEM-ARCHITECTURE; "what exactly" lives in SPEC.
status: active (finale)
owner: Abhishek
last_updated: 2026-12-12
reads_with: [SYSTEM-ARCHITECTURE.md, SPEC.md, INTEGRATIONS.md]
---
# NiryatIQ: technical requirements

## 1. Platforms
| Surface | Requirement |
|---|---|
| Web app (host shell, landing, docs) | Evergreen Chrome / Edge / Safari / Firefox; layouts verified at 390 and 1440 px; light theme required, dark theme kept working (round-1 toggle) |
| Phone | Owner receives a normal voice call (any Indian mobile); WhatsApp sandbox for photo intake (P1) |
| Embeds | `<niryatiq-panel>` works on any HTTPS page with a publishable key (no framework required on the host) |
| Agents | MCP over Streamable HTTP (read-only) |
| ML | Python 3.12 + uv on the presenter laptop (Linux, RTX 5050 8 GB; CPU fallback) |

## 2. Stack constraints (must)
- **TR-01** One Next.js 16 app (App Router, route handlers, React 19, TypeScript strict) deployed to the linked Vercel project. No second web backend.
- **TR-02** Postgres on Neon is the only system of record; Drizzle schema + reviewed SQL migrations; no data in JSON files except seed, rules, rates and fixtures.
- **TR-03** All long work runs as jobs < 25 s each (SPEC §1); no request waits on an LLM for more than 10 s (uploads return 202).
- **TR-04** Every library call is checked against Context7 (IDs in `.claude/rules/context7.md`) or the installed `.d.ts`; unknowns are marked `[VERIFY]`.
- **TR-05** `LLM_MODE=fixture` for all tests and dev loops; recording is an owner-approved step.
- **TR-06** No secrets outside `.env` / Vercel env; `.env.example` lists names; client bundles contain no secrets (`pnpm check:secrets`).
- **TR-07** Host shell code imports only `@/lib/sdk` for data (`pnpm check:boundaries`).
- **TR-08** Package manager pnpm 10 (lockfile committed); Node 20+.

## 3. Authentication and roles
Demo org, roles owner / clerk / viewer; API keys (secret, publishable) with scopes; same-origin anonymous = clerk; owner-only and money-spending actions need `DEMO_LIVE_PASSCODE`. Matrix: DATA-MODEL §4. Implementation: `src/lib/platform/auth.ts`.

## 4. External services
Groq, Twilio Voice + WhatsApp, Gmail IMAP/SMTP, Neon, Vercel, our HS sidecar via cloudflared, UN Comtrade (optional). Limits, owners, failure behaviour: INTEGRATIONS.md.

## 5. Non-functional targets
| Id | Area | Target | How measured |
|---|---|---|---|
| NFR-01 | Latency: decision → verdicts | ≤ 2 s p95 | e2e timer in `hero.spec.ts` |
| NFR-02 | Latency: hero email → findings | ≤ 60 s p50 live, ≤ 5 s fixture | `pnpm eval:latency` |
| NFR-03 | UI feedback | ≤ 400 ms for every click (optimistic state) | manual + Playwright traces |
| NFR-04 | Landing LCP | ≤ 2.0 s (Lighthouse mobile) | P12 Lighthouse |
| NFR-05 | JS budget | ≤ 180 KB gz landing, ≤ 250 KB workspace | `tools/size-check.mjs` |
| NFR-06 | Accessibility | WCAG 2.2 AA: axe 0 serious/critical on every route; keyboard path for the whole hero flow; reduced motion respected | `@axe-core/playwright` in e2e |
| NFR-07 | Extraction quality | ≥ 95 % digital fields, ≥ 85 % scan fields, ≥ 98 % grounded | `pnpm eval:extract` |
| NFR-08 | Findings quality | 100 % planted recall, ≤ 1 warning on controls | `pnpm eval:findings` |
| NFR-09 | Reliability | no job lost: crash → reclaim after 60 s; idempotent handlers | `core/jobs.test.ts` |
| NFR-10 | Security | THREAT-MODEL controls tested; 0 secrets in repo or bundle | `pnpm check:secrets`, unit tests |
| NFR-11 | Cost | ≤ 15 live calls total; Groq free tier; no paid plan required | caps in code + `calls` table |
| NFR-12 | Offline demo | full hero flow with venue Wi-Fi off (fixtures + local `pnpm start`), except the live call | rehearsal checklist P12 |
| NFR-13 | Test coverage | every FR has ≥ 1 named test (PRD §9); unit suite < 60 s | `pnpm test` |

## 6. Environments and delivery
| Env | Where | DB | LLM_MODE | Calls |
|---|---|---|---|---|
| dev | laptop `pnpm dev` + `pnpm worker` | Neon `dev` (or PGlite for tests) | fixture | dry-run |
| test | Vitest + Playwright | PGlite / Neon `dev` | fixture | dry-run |
| prod (demo) | Vercel `niryatiqai.vercel.app` | Neon `main` | live (recorded answers first) | enabled only during the demo window, caps on |
| venue fallback | laptop `pnpm build && pnpm start` + cloudflared | Neon `main` | fixture | dry-run or live via tunnel |

**Phase gate (every phase, before ticking BUILD-PLAN and before any deploy):** `pnpm typecheck && pnpm lint && pnpm test` green · the phase's acceptance commands green · screenshots looked at (UI phases) · `pnpm check:secrets` · `node tools/check-docs.mjs` · `graft build .` · notebook updated (AGENTS table). No CI service is required; the gate is local and recorded in CURRENT-STATE. Commits only when the owner says so; deploy with `npx vercel --prod` after a green gate.

## 7. Key technical decisions and trade-offs
| Decision | Reason | Alternative (why not) | Id |
|---|---|---|---|
| API-first; host shell is an API client | Real integration path into XportPRO; judges can't dismiss it | mock-only UI (every team will show one) | D-F03 |
| Postgres job queue | durable, no extra vendor, works on serverless | Inngest / QStash (accounts), in-request work (timeouts) | D-F06 |
| Polling for live updates | plan-agnostic, simple | SSE (function duration on serverless) | D-F07 |
| LLM cites token ids; we compute boxes | evidence is verifiable; injection can't invent values | trusting model coordinates | D-F08 |
| bytea blobs in Postgres | one store, transactional, branchable for reset; demo scale | object storage (another setup step) | D-F09 |
| Rules in code + data, no LLM judging | deterministic, testable, explainable | LLM compares documents (hallucination) | D-03 (round 1) |
| HS model as a laptop sidecar via tunnel | training + inference on our GPU, honest metrics | ONNX in Vercel functions (size limit; stretch only) | D-F13 |
| Keyword intent for phone approval | an approval must not depend on a model's guess | LLM intent | D-F14 |
| Groq free tier, 2 keys, budgeter | owner's keys, fast; measured limits | paid providers | D-08 (round 1) |
