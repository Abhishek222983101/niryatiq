---
title: XportPRO in ten commands
group: Start
order: 2
summary: Copy, paste, run. How XportPRO plugs NiryatIQ into its own flow, one terminal command at a time.
---

XportPRO already holds the exporter's shipments. NiryatIQ adds the part it does not have: it reads every paper, checks them against each other, and says Go or No-Go with the reason. This page walks the whole integration in a terminal. Every command runs against the live service; copy each block as it is.

You need `curl` and `jq`. The account owner gives you a secret key (`sk_…`, see the [Quickstart](/docs/quickstart)).

## 1. Point the terminal at NiryatIQ

```bash title="Once per terminal"
export NQ=https://niryatiqai.vercel.app/api/v1
export KEY=sk_your_key_here
```

Every command below prints the error in plain words if something is wrong (`E_AUTH` means the key is missing or wrong: run step 1 again in this terminal).

## 2. Check the key works

```bash title="Who am I"
curl -s $NQ/session -H "Authorization: Bearer $KEY" | jq '.error // .data'
```

You get the role the key acts as. A wrong key answers `E_AUTH`, never data.

## 3. The shipment register XportPRO would show

```bash title="Every live shipment with its verdict"
curl -s $NQ/shipments -H "Authorization: Bearer $KEY" \
  | jq '.error // (.data[] | {ref, title, verdict: .readiness.verdict, blockers: (.readiness.blockers | length)})'
```

This is the column XportPRO adds to its own shipment list: Go, No-Go or still checking, and how many problems stand in the way.

## 4. Why is a shipment blocked?

```bash title="Readiness of one shipment"
curl -s $NQ/shipments/SHP-118 -H "Authorization: Bearer $KEY" \
  | jq '.error // (.readiness | {verdict, inrAtRisk, nextDeadline: .nextDeadline.code, blockers: [.blockers[]?.message]})'
```

Each blocker is a sentence a person can act on, with the money at risk (an estimate until `inrVerified` is true) and the next cut-off. Once every blocker is fixed the list is empty and the verdict is `go`.

## 5. The problems, with the fix for each

```bash title="Open findings"
curl -s "$NQ/shipments/SHP-118/findings?status=open" -H "Authorization: Bearer $KEY" \
  | jq '.error // (.data[] | {ruleId, severity, status, message})'
```

## 6. Send a document in from XportPRO

:::steps
XportPRO already receives papers: the buyer's order, the supplier's bill. It forwards each one as it arrives.
`shipment=` files it straight to that shipment; leave it out and NiryatIQ files it by itself (PO number, invoice number, buyer).
The answer comes back at once with `status: received`; reading and checking follow in seconds.
:::

```bash title="Upload a file (here: the sample invoice of SHP-120)"
curl -s $NQ/documents -H "Authorization: Bearer $KEY" \
  -H "Idempotency-Key: xportpro-demo-$(date +%s)" \
  -F file=@$HOME/logithon-2026/data/fixtures/shipments/SHP-120/02-ci.pdf -F shipment=SHP-120 | jq '.error // (.data[] | {fileName, status, shipmentRef})'
```

## 7. Ask the history in plain words

```bash title="A question, an answer, and the query behind it"
curl -s -X POST $NQ/ask -H "Authorization: Bearer $KEY" -H "content-type: application/json" \
  -d '{"question":"which countries do we ship to"}' | jq '.error // (.data | {answer, sql})'
```

## 8. Events pushed back to XportPRO

XportPRO registers one URL (owner only, done once). After that every change is pushed to it, signed, so XportPRO never has to poll.

```bash title="What was delivered to XportPRO's webhook"
curl -s "$NQ/webhooks/deliveries?limit=5" -H "Authorization: Bearer $KEY" \
  | jq '.error // (.data[] | {event: .eventType, status, at})'
```

Go, No-Go, a decided finding, an approval on the phone, the pack, the handoff: each arrives as an event. How to verify the signature is on [Webhooks](/docs/webhooks).

## 9. XportPRO's own AI assistant asks NiryatIQ (MCP)

```bash title="Which tools the assistant gets"
curl -s https://niryatiqai.vercel.app/api/mcp -H "Authorization: Bearer $KEY" \
  -H "content-type: application/json" -H "accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | sed 's/^data: //' | grep '^{' | jq '.error // [.result.tools[].name]'
```

```bash title="Is SHP-118 ready to ship?"
curl -s https://niryatiqai.vercel.app/api/mcp -H "Authorization: Bearer $KEY" \
  -H "content-type: application/json" -H "accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"get_shipment_status","arguments":{"ref":"SHP-118"}}}' \
  | sed 's/^data: //' | grep '^{' | jq -r '.result.content[0].text' | jq '{ref, status, verdict: .readiness.verdict, blockers: [.readiness.blockers[]?.message]}'
```

> [!WARN]
> The MCP tools only read. An assistant can ask and explain; approving and sending stay with a person, in the app or on the call.

## 10. The panel inside XportPRO's screen

```html title="One script tag in XportPRO's shipment page"
<script src="https://niryatiqai.vercel.app/panel.js" defer></script>
<niryatiq-panel shipment="SHP-118" key="pk_your_publishable_key" api="https://niryatiqai.vercel.app/api/v1"></niryatiq-panel>
```

See it running inside a stand-in ERP at [/embed](/embed): the panel in their screen, and the webhook log underneath.

## The flow, end to end

| XportPRO does | NiryatIQ answers |
|---|---|
| Forwards each paper as it arrives (step 6) | Reads it, files it, checks every fact against every paper |
| Shows the verdict in its register (step 3) | Go / No-Go, blockers, money at risk, next cut-off |
| Opens the panel on a shipment (step 10) | Fix it in one click; the papers are written from one verified record |
| Listens on its webhook (step 8) | Every change, signed, the moment it happens |
| Lets its assistant ask (step 9) | Status, findings, search and history, read-only |
