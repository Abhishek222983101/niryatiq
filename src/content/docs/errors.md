---
title: Errors
group: Reference
order: 7
summary: Error codes and what to do about each.
---

Every error has the same shape and an HTTP status. Build on the `code`, not the message: messages are written for people and may change.

```json title="Error"
{ "error": { "code": "E_BLOCKERS_OPEN", "message": "Fix the blockers first.", "details": { "blockers": [] } } }
```

## Codes

| Code | HTTP | What to do |
|---|---|---|
| `E_AUTH` | 401 | Check the key. A publishable key only works from the sites listed on it. |
| `E_NOT_FOUND` | 404 | No such thing in your organisation. Check the reference. |
| `E_FILE_TOO_LARGE` | 413 | Files are limited to 10 MB. Compress or split the file. |
| `E_UNSUPPORTED_TYPE` | 415 | Send a PDF, Excel file, image (JPEG or PNG) or `.eml`. |
| `E_DUPLICATE` | 200 | Not an error in practice: a file we already hold is answered with the existing document. |
| `E_OCR_FAILED` | 422 | We could not read the scan. Send a clearer copy or the original file. |
| `E_LLM_SCHEMA` | 502 | The reading step gave an unusable answer. Retry; if it repeats, tell us the document id. |
| `E_LLM_BUDGET` | 503 | The reading service is busy. Retry after the delay. |
| `E_FIXTURE_MISSING` | 500 | Test mode only: there is no recorded answer for this input. |
| `E_BLOCKERS_OPEN` | 409 | Fix or override the listed blockers first (`details` lists them). |
| `E_ACTION_EXPIRED` | 410 | The approval window passed. Ask for a new one. |
| `E_ACTION_USED` | 409 | That approval was already decided. |
| `E_SIGNATURE` | 403 | A channel callback (phone or WhatsApp) failed its signature check. Only the provider calls us this way; your webhooks are checked by you, see [Webhooks](/docs/webhooks). |
| `E_NOT_ALLOWED_RECIPIENT` | 422 | We only send mail to approved addresses. Ask the owner to add it. |
| `E_CALL_CAP` | 429 | The phone call limit was reached. |
| `E_RATE_LIMIT` | 429 | Wait for `Retry-After` seconds. |
| `E_IDEMPOTENCY_CONFLICT` | 409 | Use a new `Idempotency-Key` for a different request, or wait for the first request to finish. |
| `E_FORBIDDEN` | 403 | The key does not have the access this needs. Owner-only actions need an owner. |
| `E_VALIDATION` | 400 | Fix the fields listed in `details.issues` and send again. |
| `E_NOT_BUILT` | 501 | This endpoint is not available yet. |
| `E_PASSCODE` | 401 | The demo passcode is wrong. After 5 wrong tries you wait 10 minutes. |
| `E_INTERNAL` | 500 | Our side. Retry; if it repeats, quote the `X-Request-Id` response header. |

> [!NOTE]
> Send the `X-Request-Id` header with a request (or read it from the response) and quote it when you contact us. A request that fails with a `5xx` is safe to retry when you sent an `Idempotency-Key`.

