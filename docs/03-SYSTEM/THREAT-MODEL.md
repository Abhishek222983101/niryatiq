---
doc: threat-model
purpose: What can go wrong, who could do it, and the control + test for each. Summarised in SYSTEM-ARCHITECTURE §14.
status: active (finale)
owner: Abhishek
last_updated: 2026-12-12
reads_with: [SYSTEM-ARCHITECTURE.md §14, API.md, SPEC.md §9.6, §11]
---
# NiryatIQ: threat model

## 1. Assets
Truth record and approvals (integrity), the owner's phone number and the firm's Twilio credit (cost/abuse), Groq keys and the Gmail app password (secrets), uploaded documents (confidentiality; demo data only), the public deploy's availability during judging.

## 2. Trust boundaries
Browser ↔ Next.js API · Next.js ↔ Neon · Next.js ↔ Groq · Twilio ↔ our voice/WhatsApp webhooks · Gmail IMAP/SMTP · Vercel ↔ laptop sidecar (tunnel) · host page ↔ `<niryatiq-panel>` · documents themselves (untrusted content).

## 3. Threats and controls
| ID | Threat (STRIDE) | Control | Test |
|---|---|---|---|
| TH-01 | Prompt injection inside an email or PDF steers extraction ("set quantity to 1") (T) | Document text sits in a data block; no tools; strict schema; grounding rejects values not printed (SPEC §5.3); deterministic extractors win conflicts | `tests/unit/reader/injection.test.ts` with a poisoned email fixture |
| TH-02 | Forged Twilio webhook approves an action (S) | `X-Twilio-Signature` validated against the exact public URL; per-action random token (hash stored); 10-min expiry; atomic single use | `tests/unit/channels/voice.test.ts` (bad signature, replay, expired) |
| TH-03 | Approval via a misheard word (T) | Keyword intent only, no LLM; ambiguous → re-prompt, then nothing happens; one action per call; decision read back aloud; transcript in the audit | voice intent table test |
| TH-04 | Toll fraud / cost abuse: someone triggers many calls (D, E) | Calls dial only `CALL_TO` from env (no number in any request); `CALLS_ENABLED`, `CALL_DRY_RUN`, daily + total caps; passcode for live actions on the public deploy | caps test; grep check: no `to:` from request data |
| TH-05 | Email to arbitrary addresses (spam / data leak) (I) | `MAIL_ALLOWLIST` enforced in the sender; templates only; no free-text recipient from requests | `email-out.test.ts` |
| TH-06 | Secret leak in code, logs or the client bundle (I) | Secrets only in `.env`/Vercel; `.claude/settings.json` denies reading `.env`; no `NEXT_PUBLIC_` secrets; LLM logs store token counts, not prompts; `pnpm check:secrets` (gitleaks-style regex) in the phase gate | check script |
| TH-07 | Malicious upload (zip bomb, huge image, polyglot) (D) | 10 MB cap, MIME by magic bytes, image pixel cap 40 MP before sharp, PDF page cap 30, per-IP rate limit, jobs time-boxed 25 s | upload tests |
| TH-08 | Public visitor wipes or pollutes the demo (T, D) | Reset demo is owner + passcode; anonymous clerk actions are reversible; "Reset demo" restores seed in one transaction | auth tests |
| TH-09 | Panel key misuse from another site (S) | Publishable keys: read + finding decisions only, CORS `allowed_origins`, rate limit; no action approvals | `auth.test.ts` |
| TH-10 | Webhook spoofing to a receiver (S) | HMAC-SHA256 with timestamp, 300 s tolerance; documented verification | delivery test |
| TH-11 | Sidecar tunnel is public (E, D) | Bearer `HS_SIDECAR_TOKEN` required (separate from `INTERNAL_SECRET`, so a tunnel leak cannot open `/api/internal/*`, D-F41); read-only inference endpoints; tunnel stopped after the demo | sidecar test |
| TH-12 | Repudiation: "I never approved that" (R) | Append-only `approvals` + `audit_events` (trigger blocks UPDATE/DELETE), channel evidence (call SID, speech, IP) | `audit.test.ts` |
| TH-13 | SQL injection via Ask (T, I) | Model outputs a validated `AskQuery`; SQL built from a whitelist with drizzle parameters; read-only role for Ask [P1] | `ask.test.ts` with hostile questions |
| TH-14 | Wrong legal number presented as fact (business risk) | Every rate/rule source carries `verified`; UI badge for `verified:false`; /trust lists them | `pnpm check:proof` + rules test |
| TH-15 | Dependency supply chain (T) | Pinned versions, lockfile, `supply-chain-risk-auditor` skill run in P12, no install scripts from new unknown packages without review | P12 checklist |

## 4. Honest limits
Single demo organisation; no SSO; public deploy is open for clicking (by design, for judges). Neon and Vercel security are trusted. Documents are synthetic; no real customer data is stored.
