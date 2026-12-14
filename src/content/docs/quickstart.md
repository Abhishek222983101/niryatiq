---
title: Quickstart
group: Start
order: 1
summary: Upload a document and read the findings in three requests.
---

NiryatIQ reads the documents of an export shipment, checks them against each other and against the rules, and tells you in plain words what to fix before the shipment moves. Everything the app does is available through the API below.

## 1. Get a key

Keys are made by the account owner. A **secret key** (`sk_…`) is for your server. A **publishable key** (`pk_…`) is for the browser panel and can only read and accept or dismiss suggestions.

```bash title="Create a key (run by the owner, from the repository)"
npx tsx --env-file=.env tools/create-key.ts --name "ERP" --kind secret --scopes shipments:read,documents:write,findings:write
```

`--env-file=.env` loads the database address; the key is printed once.

The key is shown once. Send it as a bearer token:

```bash
export NIRYATIQ=https://niryatiqai.vercel.app/api/v1
export KEY=sk_your_key_here
curl -s $NIRYATIQ/session -H "Authorization: Bearer $KEY"
```

## 2. Upload a document

:::steps
Send the file as `multipart/form-data` with the field name `file`. Add `shipment=SHP-118` to file it straight to a shipment; leave it out and it waits in the inbox.
The answer lists each file you sent in `data`, with its status: `received` at first, then `read` a few seconds later.
Ask for the shipment and look at its `readiness`.
:::

```bash
curl -s $NIRYATIQ/documents -H "Authorization: Bearer $KEY" \
  -H "Idempotency-Key: upload-invoice-118" \
  -F file=@invoice.pdf -F shipment=SHP-118
```

## 3. Read the verdict and the findings

```bash
curl -s $NIRYATIQ/shipments/SHP-118 -H "Authorization: Bearer $KEY"
curl -s "$NIRYATIQ/shipments/SHP-118/findings?status=open" -H "Authorization: Bearer $KEY"
```

`readiness.verdict` is `go`, `no_go` or `checking`. A `no_go` lists its `blockers`. Each finding has a plain `message`, the money at stake in `impact` (an estimate unless `verified` is true) and, when we know the fix, a `suggestion` you can accept or dismiss:

```bash
curl -s -X POST $NIRYATIQ/findings/FINDING_ID/decision -H "Authorization: Bearer $KEY" \
  -H "content-type: application/json" -d '{"decision":"accept"}'
```

> [!NOTE]
> Every POST accepts an `Idempotency-Key`. Retrying with the same key and the same body returns the first answer instead of doing the work twice.

## What next

- Get told when something changes: [Webhooks](/docs/webhooks).
- Show the verdict inside your own screens: [the embeddable panel](/docs/panel).
- Let an agent ask questions: [MCP tools](/docs/mcp).
- Every endpoint: [API reference](/docs/api) and [`openapi.json`](/openapi.json).
