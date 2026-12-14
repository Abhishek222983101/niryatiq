---
doc: integrations
purpose: Every external service: what for, limits, credentials owner, setup, failure behaviour, cost, docs ID.
status: active (finale)
owner: Abhishek
last_updated: 2026-12-12
reads_with: [CANON.md §9, TRD.md, ../07-FINALE/13-BUILD-INPUTS.md]
---
# NiryatIQ: integrations

Credentials: values only in `.env` (local) and Vercel env (prod); names in `.env.example` and CANON §9. The owner's existing files `~/.config/voight/{groq,twilio,mail}.env` hold the values; the owner copies them (H-2…H-4). Agents print variable **names** only.

| Service | Purpose | Limits that shape the design | Credential owner | Failure → behaviour | Cost | Docs (Context7) |
|---|---|---|---|---|---|---|
| **Groq** | LLM: extraction (gpt-oss-120b), vision (qwen3.8-27b), classifier fallback (gpt-oss-20b), Ask | Free tier per key: 8,000 TPM, 1,000 RPM (measured 12 Dec); image ≈ 2,048 tokens; ≤ 3 images/request | Owner (2 keys) | Budgeter queues; fixture mode in tests and as venue fallback; deterministic extractors still fill what they can | Free (Developer tier optional, H-9) | `/groq/groq-typescript` |
| **Twilio Voice** | The approval call | ~$0.09/call (mobile $0.0496/min + speech $0.02 + neural TTS); total cap 15 live calls; public URL needed for webhooks | Owner (firm account, Full) | `CALL_DRY_RUN=1` default; caps → email instead (`E_CALL_CAP`); "Simulate answer" on screen | ≈ $1.35 max | `/twilio/twilio-node`, `/websites/twilio` |
| **Twilio WhatsApp (sandbox)** | Photo intake from the phone (P1) | Sandbox: joined numbers only, 24 h session | Owner | Upload fallback | free sandbox | `/websites/twilio` |
| **Gmail (IMAP + SMTP)** | Exporter inbox `+niryatiq`; demo CHA inbox `+cha`; demo buyer inbox `+buyer` | App password; Gmail sending limits (far above demo); plus-addressing delivers to one mailbox | Owner (d3coy demo inbox) | Upload fallback; send refused outside `MAIL_ALLOWLIST` | free | `/websites/imapflow`, `/nodemailer/nodemailer-homepage` |
| **Neon Postgres** | Everything persistent | Free plan storage 0.5 GB/project [VERIFY]; compute auto-suspends (first query ~0.5–1 s cold) | Owner account (Neon MCP connected) | Retry once on cold start; workspace shows a skeleton | free | `/neondatabase/serverless`, `/drizzle-team/drizzle-orm-docs` |
| **Vercel** | Hosting `niryatiqai.vercel.app` (project linked) | Function duration and plan limits [VERIFY plan in P0.4]; Hobby cron is daily only → no cron, polling instead; 250 MB function size | Owner (`npx vercel whoami` ok) | Local `pnpm dev` + cloudflared as the venue fallback | free / plan as is | `/vercel/next.js` |
| **HS model sidecar** (ours) | `niryat-hs-v1` inference + embeddings | Runs on the laptop (RTX 5050 / CPU), reached from Vercel by a cloudflared quick tunnel; URL set in `orgs.settings.hsModelUrl` (no redeploy) or `HS_MODEL_URL` | Us | 2.5 s timeout → fallback rules + LLM, labelled | free | ML-PIPELINE.md |
| **cloudflared** | Tunnel the sidecar (and the whole app if Vercel fails) | Quick tunnels get a random URL each run | Us (installed) | Fallback above | free | – |
| **UN Comtrade** (P1/P2) | Unit-value bands for PRC-004 | Free key 500 calls/day; public preview 500 rows/call no key | Owner (H-10, optional) | Rule off; history-only band | free | Exa research only |
| **21st.dev** (dev time only) | Component sources | 14 retrievals/day across 7 keys; 12 used on 12 Dec | Owner keys via `21st-pool` | Use the local library `~/.cache/21st-library/` | free | skill `21st-pool` |
| **Exa** (dev time only) | Source verification passes (≤ 8 queries per phase) | – | Owner | – | – | – |

## Setup notes per service

### Groq
1. `.env`: `GROQ_API_KEY`, `GROQ_API_KEY_2`, `LLM_MODE=fixture`.
2. Recording fixtures (H-5): `LLM_MODE=record pnpm fixtures:record` once per fixture set, after the owner says yes. Then commit `data/fixtures/llm/*`.
3. Production `LLM_MODE=live` with the passcode gate on public uploads (recorded answers are tried first for fixture documents).

### Twilio Voice
1. `.env`: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_CALLER_ID`, `CALL_TO`, `CALLS_ENABLED=0`, `CALL_DRY_RUN=1`, `CALL_DAILY_CAP=6`, `CALL_TOTAL_CAP=15`, `PUBLIC_BASE_URL`.
2. No console configuration needed for outbound calls (TwiML URL is passed per call). Webhook signature validation needs the exact public URL → always build it from `PUBLIC_BASE_URL`.
3. First live call only after: dry-run script reviewed by the owner, then "dial now?" → yes (H-6). Every later live call: the same question.

### Gmail
1. Reuse the d3coy demo inbox (`IMAP_HOST=imap.gmail.com`, `IMAP_USER`, `IMAP_APP_PASSWORD`, `IMAP_FOLDER=INBOX`); `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`.
2. `MAIL_ALLOWLIST` = `<user>+cha@gmail.com,<user>+buyer@gmail.com,<user>+niryatiq@gmail.com` (+ the owner's own address if wanted).
3. Demo sends use `pnpm demo:send <step>` (or the owner panel) to post fixture emails into `+niryatiq` with header `X-NQ-Party`.

### Neon
1. Owner says go (H-1) → create project `niryatiq` (aws-ap-southeast-1) via the Neon MCP, branches `dev` and later `seed`.
2. `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` into `.env` and Vercel (prod uses `main`).
3. `pnpm db:migrate && pnpm db:seed`.

### Vercel
1. Project already linked (`.vercel/project.json` → `niryatiq`). Env vars: everything in CANON §9 except dev-only ones; set by the owner or by `npx vercel env add` with the owner's go (H-8).
2. Deploy: `npx vercel --prod` from `main` only after the phase gate is green. No git push needed for deploys.

### HS sidecar
1. `cd ml && uv sync` (torch CUDA wheel ~2.5 GB, H-11), train (ML-PIPELINE §4), `uv run uvicorn serve.app:app --port 8008`.
2. `cloudflared tunnel --url http://localhost:8008` → copy the `https://…trycloudflare.com` URL into Masters → Settings → "HS model URL" (stored in `orgs.settings`). Requests carry `Authorization: Bearer HS_SIDECAR_TOKEN` (D-F41). URL precedence: `orgs.settings.hsModelUrl` → `HS_MODEL_URL` → fallback.
