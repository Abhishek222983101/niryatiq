---
doc: api
purpose: The public integration surface (REST v1, webhooks, panel, MCP, Exchange package) plus internal and channel routes. The host shell is a client of exactly this.
status: active (finale)
owner: Abhishek
last_updated: 2026-12-12
reads_with: [CANON.md, SPEC.md, DATA-MODEL.md]
---
# NiryatIQ: API and integration surface

> Pitch line, and it must stay true: "Our XportPRO-style screen talks only to the API you see at /docs. Plugging into the real XportPRO is an API key and a base URL." [DECISION D-F03]

## 1. Basics
- Base: `${PUBLIC_BASE_URL}/api/v1`. JSON in and out (uploads are multipart). OpenAPI 3.1 at `/openapi.json`, generated from the zod schemas in `src/lib/platform/schemas.ts` (zod 4 `z.toJSONSchema`) [VERIFY in P10.1]. Docs portal at `/docs`.
- **Auth.** `Authorization: Bearer <key>`. Secret keys `sk_…` (server to server; scopes per DATA-MODEL §4). Publishable keys `pk_…` (browser panel; one org; CORS limited to `allowed_origins`). Same-origin requests from the host shell are the demo `clerk` principal; owner-only actions also need header `X-Demo-Passcode` (or the `nq_owner` cookie set after entering it once). Resolver: `src/lib/platform/auth.ts`.
- **Errors.** `{ "error": { "code": "E_BLOCKERS_OPEN", "message": "Fix the blockers first", "details": {…} } }`, codes and statuses in SPEC §13.
- **Pagination.** `?limit=` (≤ 100) `&cursor=` → `{ "data": [...], "next_cursor": "…" | null }`.
- **Idempotency.** Every POST accepts `Idempotency-Key`; same key + same body → same response for 24 h; same key + different body → 409 `E_IDEMPOTENCY_CONFLICT`.
- **Rate limits.** 60 req/min per key (public demo: per IP); headers `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`.
- **Versioning.** Path version `v1`; additive changes only within v1.

## 2. REST v1 endpoints

| Method + path | Scope | Purpose | Request → Response (shapes in schemas.ts) |
|---|---|---|---|
| `GET /shipments` | shipments:read | Register | `?status&q&stage&history=0\|1` → `Shipment[]` with readiness; `history=1` returns only the 40 seeded past shipments (`is_history`), default `0` excludes them (D-F29) |
| `POST /shipments` | documents:write | New shipment | `{ title, buyerPartyId? }` → `Shipment` |
| `GET /shipments/{ref}` | shipments:read | One shipment + readiness | → `{ shipment, readiness: { verdict:'go'\|'no_go'\|'checking', blockers: { findingId, ruleId, message }[], warnings: number, inrAtRisk: number, inrVerified: boolean, nextDeadline: { code, dueAt } \| null } }` |
| `GET /shipments/{ref}/facts` | shipments:read | Truth record | → `Fact[]` (`key, value, status, authority, evidence`) |
| `GET /shipments/{ref}/matrix` | shipments:read | Truth matrix | → `{ facts: string[], truth: { [factKey]: { value, status } }, documents: DocSummary[], cells: { [factKey]: { [docId]: { verdict, raw, value, observationId, after?: { value, verdict: 'match', reason: 'regenerates'\|'source_differs' } } } } }` (`after` per D-F36) |
| `GET /shipments/{ref}/findings` | shipments:read | Findings + suggestions | `?status=open` → `Finding[]` (each with `suggestion`) |
| `POST /findings/{id}/decision` | findings:write | Accept / override / dismiss | `{ decision:'accept'\|'override'\|'dismiss', value?, reason? }` → `{ finding, changedFacts, verdicts }` (SPEC §6.4) |
| `POST /documents` | documents:write | Upload | multipart `file[]`, `shipment?` → `Document[]` (status `received`, jobs queued) |
| `POST /documents/email` | documents:write | Ingest a raw email | `message/rfc822` body → `Document[]` (body + attachments) |
| `GET /documents/{id}` | shipments:read | Meta, status, observations | → `{ document, observations }` |
| `GET /documents/{id}/file` | shipments:read | Original bytes | → file (Content-Disposition inline) |
| `GET /documents/{id}/pages/{n}.png` | shipments:read | Page image for the evidence viewer | → PNG (cached, `immutable`) |
| `GET /shipments/{ref}/events` | shipments:read | Timeline / live updates | `?after=<seq>` → `AuditEvent[]` (poll every 1.5 s; ETag) |
| `POST /shipments/{ref}/pack` | pack:write | Generate the pack | → 202 `{ jobId }` or 409 `E_BLOCKERS_OPEN` + blockers |
| `GET /shipments/{ref}/pack` | shipments:read | Generated documents | → `GeneratedDocument[]` (+ `needsRegen`) |
| `POST /shipments/{ref}/exchange` | pack:write | Build the Exchange package | → 202 `{ jobId }` |
| `GET /shipments/{ref}/exchange` | shipments:read | Latest package | → `{ manifest, downloadUrl }` |
| `GET /actions` | shipments:read | Pending approvals | `?status=pending&shipment` → `Action[]` |
| `POST /actions/{id}/approve` | actions:approve | Approve one action | `{ channel:'app'|'api' }` → `{ action, executed }` |
| `POST /actions/{id}/reject` | actions:approve | Reject | `{ reason? }` → `{ action }` |
| `GET /shipments/{ref}/deadlines` · `GET /radar` | shipments:read | Deadlines | → `Deadline[]` |
| `GET /search` | shipments:read | Repository search | `?q&buyer&country&hs&from&to&rule` → `SearchHit[]` |
| `POST /ask` | shipments:read | History question | `{ question }` → `{ query: AskQuery, rows, answer, sql: string /* shown */ }` |
| `POST /hs/suggest` | shipments:read | HS suggestion | `{ description }` → sidecar item or fallback (SPEC §7.1) |
| `GET /webhooks` · `POST /webhooks` · `POST /webhooks/{id}/test` | owner | Endpoints | `{ url, events[] }` |
| `POST /calls/{actionId}/simulate` | owner (dry-run only) | Stand-in answer | `{ answer: '1'\|'2'\|string }` → same path as a real Gather |
| `POST /calls/{actionId}/ring` | owner+passcode | T1 · P12 | "Answer by phone" on the approval card | → `{ result }`; the ladder's voice step now, same guards (CALL_TO only, calls on, caps, dry run) (D-F143) |
| `POST /demo/send` | owner + passcode | Send a fixture email to the inbox | `{ step: 'po'\|'docs'\|'cha_back'\|'b'\|'c' }` → `{ messageId }` |
| `POST /demo/reset` | owner + passcode | Restore seed state | → `{ ok }` |

**Response conventions (built in P1, `src/lib/platform/schemas.ts` is the contract):** lists are `{ "data": [...] }`, paged lists add `"next_cursor"`, single items are `{ "data": {...} }`; `GET /shipments/{ref}` returns `{ shipment, readiness }` (no wrapper); `GET /shipments/{ref}/matrix` returns the matrix itself; `GET …/events` returns `{ data, last_seq }`; `GET …/pack` returns `{ data: { documents, needsRegen, factsHash } }`. `GET /shipments` cursor is an opaque offset. Stub routes answer `501 E_NOT_BUILT`. Binary routes (`/file`, `/pages/{n}`) take `n` as `1.png`.

### 2.1 Host-shell endpoints (added 12 Dec, D-F29; same auth, errors and pagination as §1)
| Method + path | Scope | Owner · phase | Purpose | Request → Response |
|---|---|---|---|---|
| `GET /documents` | shipments:read | T1 · P3.4 | Inbox list | `?unfiled=1&shipment=<ref>&status&limit&cursor` → `DocSummary[]` (`id, fileName, docType, docTypeConfidence, status, channel, shipmentRef\|null, filing, messageId, createdAt`) |
| `POST /documents/{id}/type` | documents:write | T1 · P3.4 | Confirm type chip | `{ docType }` (CANON §3) → `Document`; re-queues `reader.parse` |
| `POST /documents/{id}/filing` | documents:write | T1 · P3.4 | File to a shipment | `{ shipment: ref }` or `{ newShipment: { title, buyerPartyId? } }` → `Document` |
| `GET /documents/{id}/text` | shipments:read | T1 · P3.1 | Evidence viewer source | → `DocText` = `{ format, pages: [{ n, widthPt?, heightPt?, widthPx?, heightPx? }], tokens?, cells?: { [sheet]: { [a1]: { v, merged? } } }, lines? }` (D-F31) |
| `GET /messages` | shipments:read | T1 · P3.4 | Inbox panes | `?mailbox=exporter\|cha\|buyer&shipment=<ref>&limit&cursor` → `Message[]` (`id, direction, mailboxRole, from, to, subject, at, documentIds`) |
| `GET /shipments/{ref}/facts/{key}/versions` | shipments:read | T1 · P4.5 | Fact history | → `FactVersion[]` (`version, value, status, changedBy, approvalId, at`) |
| `POST /shipments/{ref}/facts/{key}/restore` | findings:write | T1 · P4.5 | "Restore v1" | `{ version }` → `{ fact, verdicts }`; new version + re-check |
| `POST /shipments/{ref}/presence` | shipments:read | T1 · P1.5 | Heartbeat every 30 s from an open workspace (ladder stop, SPEC §9.2) | → 204 |
| `GET /actions/{id}/call` | shipments:read | T3 · P8.5 | Phone mirror captions | `?after=<seq>` → `{ call: Call\|null, events: CallEvent[] }` (`seq, kind, textHi, textEn, confidence, at`); poll 1 s while a call is active |
| `GET /masters/{kind}` | shipments:read | T1 · P1.5 | Masters tabs | `kind` = `org\|parties\|products\|lc\|licences` → rows (read-only, D-F44) |
| `GET /org` | any | T1 · P1.5 | Organisation name + settings | → `{ data: { id, name, settings } }` |
| `GET /org/settings` · `PATCH /org/settings` | read: any · write: owner + passcode | T1 · P1.5 | Settings tab | `{ escalationProfile, callLanguage, hsModelUrl, demoClockOffsetMin }` |
| `GET /system` | owner | T1 · I1 | System tab | → `{ jobs: { queued, running, dead, recent[] }, llm: { today, byModel }, sidecar: { mode, configured, healthy }, calls: { enabled, dryRun, usedToday, cap } }` (`sidecar.healthy` from T3's `customs.health()`) |
| `GET /system/pulse?after=<seq>` | read | T1 · P12 | Live architecture page | → `{ now, jobs: [{ id, kind, status, attempts, at, startedAt, shipmentRef }] (last 40, no payloads), events: [{ seq, type, actor, shipmentRef, at }] (org audit after `seq`, 60 first / 200 max), lastSeq }` (D-F141) |
| `GET /session` | any | T1 · P1.4 | Who am I | → `{ role, owner: boolean, demo: { clockOffsetMin, callsDryRun } }` |
| `POST /session/passcode` | any | T1 · P1.4 | Unlock owner actions | `{ passcode }` → 204 + `nq_owner` cookie (httpOnly, SameSite=Lax, 8 h) or 401 `E_PASSCODE`; 5 tries / 10 min / IP |
| `POST /demo/load` | documents:write | T1 · P3.4 | "Use the demo documents" | `{ shipment: ref }` → `Document[]` (the 8 fixture files `01`–`08` enter through the upload path; no email sent) |

Route folders: T1 writes `api/v1/{documents,messages,masters,org,system,session,demo}` and `shipments/[ref]/{presence,facts}`; T3 writes `actions/**` (incl. `[id]/call`) and the routes in BUILD-PROMPT's t3 row (D-F23).

## 3. Webhooks
- Delivery: `POST <endpoint url>` with `{ "id": "evt_…", "type": "finding.created", "created_at": "…", "data": { … } }`.
- Signature header: `NiryatIQ-Signature: t=<unix>,v1=<hex HMAC-SHA256(WEBHOOK_SIGNING_SECRET, "<t>.<raw body>")>`. Receivers reject if |now − t| > 300 s. Verification snippet in `/docs/webhooks` (Node + Python).
- Retries: job `webhook.deliver`, back-off 10 s, 1 min, 10 min, 1 h, 6 h; 2xx = ok; after 5 failures `dead`.
- Events: `document.received` · `document.read` · `finding.created` · `finding.resolved` · `shipment.no_go` · `shipment.go` · `pack.generated` · `handoff.ready` · `action.created` · `action.approved` · `action.executed`.
- `/embed` registers a demo endpoint that writes deliveries into a visible log so judges can watch events arrive: receiver `POST /api/v1/webhooks/demo-sink` (verifies the signature exactly like a customer would; public, rate-limited) and log `GET /api/v1/webhooks/deliveries?limit=20` → `WebhookDelivery[]` (T3, P10.2; T2's `/embed` page polls it).

## 4. `<niryatiq-panel>` web component
```html
<script src="https://niryatiqai.vercel.app/panel.js" defer></script>
<niryatiq-panel shipment="SHP-118" key="pk_demo_…" api="https://niryatiqai.vercel.app/api/v1"></niryatiq-panel>
```
- Built from `src/panel/` with esbuild into `public/panel.js` (`pnpm build:panel`; target < 30 KB gzip; no framework; Shadow DOM; CSS variables `--nq-*` so a host can theme it).
- Shows: Go / No-Go, blockers and warnings with plain messages, Accept / Dismiss on suggestions, "Open in NiryatIQ" link. Polls `/shipments/{ref}/events`.
- Attributes: `shipment`, `key`, `api`, `theme="light|dark"`, `compact`. Events dispatched to the host: `niryatiq:decision`, `niryatiq:verdict` (CustomEvent, `detail` = finding / readiness).

## 5. MCP server (read-only) (P1)
- Endpoint `POST /api/mcp` (Streamable HTTP), bearer secret key with `shipments:read`. Library: the official MCP TypeScript SDK or Vercel's `mcp-handler` adapter [VERIFY in P10.4 with Context7].
- Tools: `get_shipment_status({ ref })` → readiness + top findings · `list_findings({ ref, status? })` · `search_repository({ q, filters? })` · `ask_history({ question })` (same path as `/ask`).
- No write tools: approvals never go through an agent channel [DECISION D-F12].

## 6. Exchange package
Format and schema: SPEC §8.3, JSON Schema `schemas/exchange.v1.json` (published at `/docs/exchange`). Delivered as a download link in the handoff email to the CHA and via `GET /shipments/{ref}/exchange`.

## 7. Internal and channel routes (not in the public OpenAPI)
| Route | Auth | Purpose |
|---|---|---|
| `POST /api/internal/jobs/run` | `Bearer INTERNAL_SECRET` or same-origin workspace | Run up to N jobs within 25 s (SPEC §1) |
| `POST /api/internal/mailroom/poll` | same | Enqueue `mailroom.poll` (single-flight via advisory lock) |
| `POST /api/voice/twiml/[actionId]?t=` | Twilio signature + token | TwiML for the call (SPEC §9.6) |
| `POST /api/voice/gather/[actionId]?t=` | Twilio signature + token | Speech / DTMF result |
| `POST /api/voice/status` | Twilio signature | Call status callbacks |
| `POST /api/whatsapp/inbound` | Twilio signature + allow-list | Media intake (P1) |
| `GET /openapi.json` · `GET /llms.txt` · `GET /panel.js` | public | Machine-readable surface |

## 8. SDK used by the host shell
`src/lib/sdk/client.ts`: a typed `fetch` client over the same schemas (`nq.shipments.get(ref)`, `nq.findings.decide(id, body)`, …), covering §2 and §2.1. Every method returns the parsed zod type or throws `NqError { code, message, status, details }`. A `501 E_NOT_BUILT` from a stub becomes `NqError` with `code: 'E_NOT_BUILT'`, which the UI shows as a plain "Not connected yet" state, never as a crash (D-F25). Rule (FR-41, checked by `pnpm check:boundaries`): files under `src/app/(app)/**` and `src/components/app/**` may import `@/lib/sdk` and UI code only, never `@/lib/db`, `@/lib/agents`, `@/lib/channels`.
