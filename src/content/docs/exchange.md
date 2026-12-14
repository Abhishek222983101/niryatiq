---
title: Exchange package
group: Integrate
order: 6
summary: The structured handoff to the customs broker.
---

When a shipment is ready, `POST /shipments/{ref}/exchange` builds a package your customs broker's system can read without retyping anything. `GET /shipments/{ref}/exchange` returns the latest one.

It is refused with `409 E_BLOCKERS_OPEN` while blockers remain: nothing leaves with a known mistake in it.

## What is inside

`exchange-<ref>-v<n>.zip` holds one JSON file for each purpose, plus the documents:

| File | Contents |
|---|---|
| `manifest.json` | Schema name (`niryatiq.exchange/v1`), shipment, version, the hash of the facts it was built from, and every file with its path, kind, size and SHA-256 |
| `shipping-bill.json` | The shipping bill data: parties, invoice, lines, HS codes, schemes claimed. Money is a decimal string in the invoice currency |
| `esanchit.json` | Which file goes to the eSanchit upload: file, document type, label and the eSanchit code. A code we could not confirm is `verified: false`, never guessed |
| `facts.json` | The truth record behind it. Money here is integer minor units (paise, cents) |
| `evidence.json` | For each fact, where it was read from: the document, the file, and the page or cell |
| `docs/*` | The generated and original documents |

The shape of every file is published as a JSON Schema: `schemas/exchange.v1.json` in the repository. Validate before you import.

> [!NOTE]
> The package records the hash of the facts it was built from. If a fact changes afterwards, the pack is marked as needing a rebuild instead of silently going stale.

## Sending it

Approving the action `handoff_exchange` emails the package to the broker's address on file. That approval needs a secret key with `actions:approve` (or the owner in the app, or by phone). An agent cannot give it.
