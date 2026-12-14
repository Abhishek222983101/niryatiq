---
title: API reference
group: Reference
order: 2
summary: Every endpoint, its request and its response.
---

Base URL: `https://niryatiqai.vercel.app/api/v1`. JSON in and out; uploads are `multipart/form-data`. The full machine-readable description is [`openapi.json`](/openapi.json) (OpenAPI 3.1, generated from the same schemas the server validates with).

## Authentication

Send `Authorization: Bearer <key>`.

| Key | For | Can do |
|---|---|---|
| `sk_…` secret | your server | the scopes it was given (`shipments:read`, `documents:write`, `findings:write`, `pack:write`, `actions:approve`, `webhooks:write`, `owner`) |
| `pk_…` publishable | a browser | read, and accept or dismiss suggestions. It can never approve an outbound action. Limited to the sites listed on the key |

Approving an action that sends something to the outside world (an email, a phone call) needs a **secret** key with the `actions:approve` scope, which you give only to the owner's own system. A publishable key can never approve, and MCP cannot approve. Taking a phone approval (`calls.simulate`) also needs the owner and the demo passcode.

## Limits and retries

- **Rate limit:** 60 requests a minute per key. Every response carries `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` (seconds). Over the limit you get `429 E_RATE_LIMIT` and `Retry-After`.
- **Idempotency:** a POST with `Idempotency-Key: <1-80 characters>` runs once. Same key and same request within 24 hours returns the first answer with the header `Idempotent-Replay: true`. Same key and a different request is `409 E_IDEMPOTENCY_CONFLICT`. Only successful answers are kept, so after an error you can fix the request and reuse the key.
- **CORS:** requests with a publishable key are answered for the sites on the key (`Access-Control-Allow-Origin` is the calling site, never `*`, never with credentials).

## Shapes

A single object comes back as `{ "data": {…} }`, a list as `{ "data": […] }`, an error as:

```json title="Error"
{ "error": { "code": "E_VALIDATION", "message": "Some fields are missing or wrong.", "details": { "issues": [] } } }
```

The codes are on the [errors page](/docs/errors).

## Shipments and the truth record

| Request | Access | What it does |
|---|---|---|
| `GET /shipments` | read | The register |
| `POST /shipments` | documents:write | Start a shipment: `{ "title": "5,000 T-shirts to London" }` |
| `GET /shipments/{ref}` | read | One shipment and its `readiness` (Go / No-Go, blockers, money at risk, next deadline) |
| `GET /shipments/{ref}/facts` | read | Every fact we hold, with its status (`proposed`, `verified`, `locked`) and who said so |
| `GET /shipments/{ref}/facts/{key}/versions` | read | The history of one fact |
| `POST /shipments/{ref}/facts/{key}/restore` | findings:write | Bring back an earlier value (as a new version) |
| `GET /shipments/{ref}/matrix` | read | Each field across each document |
| `GET /shipments/{ref}/findings?status=open` | read | The checks that found something |
| `POST /findings/{id}/decision` | findings:write | `{ "decision": "accept" \| "override" \| "dismiss", "value"?, "reason"? }` |
| `GET /shipments/{ref}/events?after=<seq>` | read | The timeline; poll with the last `seq` you saw |

## Documents

| Request | Access | What it does |
|---|---|---|
| `GET /documents` | read | The inbox. Filters: `unfiled=1`, `shipment`, `status` |
| `POST /documents` | documents:write | Upload (`file`, optional `shipment`). PDF, Excel, images and `.eml` up to 10 MB |
| `POST /documents/email` | documents:write | A raw email (`message/rfc822`) |
| `GET /documents/{id}` | read | Status, type, what we read from it |
| `GET /documents/{id}/file` | read | The original bytes |
| `GET /documents/{id}/pages/1.png` | read | A page image |
| `GET /documents/{id}/text` | read | The text and positions behind each value, for showing evidence |
| `POST /documents/{id}/type` | documents:write | Confirm the type when we were unsure |
| `POST /documents/{id}/filing` | documents:write | File it to a shipment |

## Pack, handoff and actions

| Request | Access | What it does |
|---|---|---|
| `POST /shipments/{ref}/pack` | pack:write | Generate the documents. `409 E_BLOCKERS_OPEN` while blockers remain |
| `GET /shipments/{ref}/pack` | read | The generated documents |
| `POST /shipments/{ref}/exchange` | pack:write | Build the [Exchange package](/docs/exchange) for the customs broker |
| `GET /shipments/{ref}/exchange` | read | The latest package |
| `GET /actions` | read | Waiting approvals |
| `POST /actions/{id}/approve` | actions:approve | `{ "channel": "app" \| "api" }`. Runs the action; a second approval is `409 E_ACTION_USED` |
| `POST /actions/{id}/reject` | actions:approve | `{ "reason"? }` |

## Deadlines, search and questions

| Request | Access | What it does |
|---|---|---|
| `GET /shipments/{ref}/deadlines` | read | SI cut-off, LC dates, supplier payment, RoDTEP end, realisation: due time, source and state |
| `GET /radar` | read | The same for every live shipment, soonest first |
| `GET /search?q=…&buyer=&country=&hs=&from=&to=&rule=` | read | Search documents, findings and past shipments. Filters are exact; each hit says how it matched (`keyword`, `fuzzy`, `semantic`) |
| `POST /ask` | read | `{ "question": "How many shipments did we send to Japan last year?" }` returns `{ "data": { query, rows, answer, sql } }`, or `{ "data": { clarify, options } }` when it needs to know which buyer you mean |
| `POST /hs/suggest` | read | `{ "description": "men's cotton knitted crew neck t-shirt" }` returns ranked HS codes with probabilities, or says it is not sure |

## Webhooks

`GET /webhooks`, `POST /webhooks`, `POST /webhooks/{id}/test` (owner) and `GET /webhooks/deliveries` (read). See [Webhooks](/docs/webhooks).
