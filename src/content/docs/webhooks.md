---
title: Webhooks
group: Reference
order: 3
summary: Events we send, and how to verify a delivery.
---

We call your server when something changes, so you do not have to poll.

## Register an endpoint

Owner only. The address must be a public `https://` URL (no private or internal addresses, no custom ports, no user name in the address). Redirects are not followed.

```bash
curl -s -X POST $NIRYATIQ/webhooks -H "Authorization: Bearer $KEY" -H "content-type: application/json" \
  -d '{"url":"https://erp.example.com/niryatiq","events":["finding.created","shipment.no_go","shipment.go"]}'
```

Use `"events": ["*"]` for everything. Send a test event with `POST /webhooks/{id}/test`; it is a normal signed delivery of type `webhook.test`.

## What we send

```json title="POST https://erp.example.com/niryatiq"
{
  "id": "evt_1842",
  "type": "finding.created",
  "created_at": "2026-12-13T08:15:02.114Z",
  "data": { "ruleId": "WGT-002", "findingId": "fnd_…", "shipment_id": "shp_…" }
}
```

| Event | When |
|---|---|
| `document.received` · `document.read` | A file arrived · we finished reading it |
| `finding.created` · `finding.resolved` | A check found something · it was fixed |
| `finding.decided` | Someone accepted, overrode or dismissed a finding |
| `pack.generated` · `handoff.ready` | Documents generated · the broker package is ready |
| `action.created` · `action.executed` | An approval is waiting · it ran |
| `action.escalated` | Nobody answered an approval, so we tried the next channel |
| `webhook.test` | Sent by the test button |

> [!WARN]
> `shipment.go` and `shipment.no_go` are **not sent yet**. Subscribing to them is accepted, but nothing arrives until the verdict change is published as an event. Use `finding.created` and `finding.resolved` for now.

> [!NOTE]
> Treat `id` as the key for de-duplicating: a delivery that your server answered slowly may arrive twice.

## Verify the signature

Every delivery has the header `NiryatIQ-Signature: t=<unix seconds>,v1=<hex>`, where `v1` is the HMAC-SHA256 of `"<t>.<raw body>"` with your signing secret. Use the **raw** body, before any JSON parsing, and reject anything more than 5 minutes old.

```js title="Node"
import { createHmac, timingSafeEqual } from "node:crypto";

export function verify(secret, header, rawBody, now = Date.now() / 1000) {
  const p = Object.fromEntries(header.split(",").map((x) => x.split("=")));
  if (Math.abs(now - Number(p.t)) > 300) return false;
  const want = createHmac("sha256", secret).update(`${p.t}.${rawBody}`).digest();
  const got = Buffer.from(p.v1 ?? "", "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}
```

```python title="Python"
import hmac, hashlib, time

def verify(secret: str, header: str, raw_body: bytes, now=None) -> bool:
    p = dict(x.split("=", 1) for x in header.split(","))
    if abs((now or time.time()) - int(p["t"])) > 300:
        return False
    want = hmac.new(secret.encode(), f"{p['t']}.".encode() + raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(want, p.get("v1", ""))
```

## Answer and retries

Answer with any `2xx` within 10 seconds. Anything else counts as a failure and we try again after 10 seconds, 1 minute, 10 minutes, 1 hour and 6 hours. After the sixth failure the delivery is marked `dead` and we stop. `GET /webhooks/deliveries` shows each delivery's status, attempts and last response code.

Headers on every delivery: `NiryatIQ-Signature`, `NiryatIQ-Delivery` (the delivery id), `NiryatIQ-Event` (the type).
