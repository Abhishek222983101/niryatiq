---
doc: workflows
purpose: App flow: every screen, every journey, and what each click does (trigger, validation, loading, success, error, next). Page visuals are in DESIGN-SYSTEM §7.
status: active (finale) · round-1 version archived
owner: Abhishek
last_updated: 2026-12-12
reads_with: [PRD.md, ../03-SYSTEM/DESIGN-SYSTEM.md §7, ../03-SYSTEM/API.md]
---
# NiryatIQ: app flow

## 1. Entry points
Landing CTA "Open the live desk" → `/app/s/SHP-118` · "Run the demo" (`?tour=1`) → guided tour bar · forwarded email → appears in `/app/inbox` · WhatsApp photo → reply link `/app/s/<ref>` · `/embed` (panel on a foreign page) · `/docs` (developers) · phone call (owner, no screen).

## 2. Screens
| Id | Route | Purpose | Data needed (API) |
|---|---|---|---|
| S1 | `/` | Explain in one scroll; get judges into the live desk | `/proof` numbers (build time) |
| S2 | `/app` | Register: all shipments on the XportPRO stage spine (02 → 07), readiness chips, history count | `GET /shipments`, `GET /shipments?history=1` |
| S3 | `/app/inbox` | Mailroom: new documents, type confirmations, unfiled → "new shipment?"; demo CHA / buyer inbox panes | `GET /documents?unfiled=1`, `GET /messages?mailbox=`, `POST /documents/{id}/type`, `POST /documents/{id}/filing` (API §2.1) |
| S4 | `/app/s/[ref]` | **Workspace** (one-screen flow): readiness card · live desk (agent trail) · truth matrix · findings + resolver · evidence drawer · deadlines · timeline · phone mirror | shipment, matrix, findings, events, deadlines, `documents/{id}/text` + page png (drawer), `presence` (30 s), `actions/{id}/call` (captions), same-origin `POST /api/internal/jobs/run` every 5 s while checking (D-F37) |
| S5 | `/app/s/[ref]/pack` | Generated pack, value check, Exchange package, handoff sheet | pack, exchange, actions |
| S6 | `/app/ask` | Search + Ask with table answers and the SQL shown | `/search`, `/ask` |
| S7 | `/app/radar` | All deadlines across shipments, sorted by time left | `/radar` |
| S8 | `/app/masters` | Tabs: Organisation · Products · LC · Advance licences (read-only, D-F44) · Settings (HS model URL, call language, escalation profile, demo clock) · Demo (send steps, reset, dry-run) · System (jobs, LLM calls, sidecar, calls) | `GET /masters/{kind}`, `GET`/`PATCH /org/settings`, `GET /system`, `POST /demo/{send,reset}`, `GET /session` + `POST /session/passcode` |
| S9 | `/embed` | Plain host page using `<niryatiq-panel>` + webhook delivery log | panel + `/webhooks` |
| S10 | `/proof` | Measured numbers with links to the JSON reports and the model card | reports |
| S11 | `/docs/*` | Quickstart, API reference, webhooks, panel, MCP, Exchange package | content + openapi |
| S12 | `/trust` | Honest limits, sources, `verified:false` list | rules + rates metadata |

## 3. Primary journey (the hero, matches the demo)
1. Buyer PO email arrives (or Priya drops files) → S4 desk shows Mailroom → Reader working on each document; Inward PO facts fill with evidence chips.
2. Supplier photo, CI PDF, PL Excel, LC, SI, GST invoice arrive → matrix fills column by column.
3. Examiner finishes → readiness **No-Go**: 5 blockers, ₹ at risk, SI cut-off 14 h.
4. Click a red matrix cell (gross weight) → evidence drawer shows the Excel cell and the invoice line side by side.
5. Resolver: accept "1,840 kg (packing list is weighed)" → cell turns green; batch-accept the rest after reading each reason.
6. **Go** → S5: generate pack → value check 0 differences → handoff sheet → Approve → email to Kumar Clearing.
7. CHA checklist returns → 2 findings → ladder → phone rings → "haan, bhej do" → S4 updates live; correction email visible in the CHA pane.
8. Stage 06: scheme lines (RoSCTL on A, RoDTEP + drawback on B), LEO radar.
9. S6: "What did we ship to Japan last year?" → table + answer.
10. S10 `/proof`, S11 `/docs`.

## 4. Alternate journeys
| Case | Path |
|---|---|
| Low-confidence document type | S3 chip "Is this a packing list?" → Yes / pick type → reading continues |
| Document matches no shipment | S3 "New shipment SHP-121 for Thames Street Apparel?" → Confirm / pick an existing one |
| Scan readers disagree | Matrix cell amber "Close match" → drawer shows both readings on the crop → pick one or type |
| Owner disagrees with the authority | Resolver "Use another value" → value + reason (required) → finding `overridden` |
| Not a real problem | "Dismiss" → reason (required, 3 presets + free text) |
| Partial shipment | QTY-001 shows two options (fix PL vs partial); partial checks LC 43P → QTY-004 if forbidden |
| Generate with blockers | Button disabled with a count; clicking opens the blocker list (409 explained) |
| Call not answered / unclear | Timeline "Call not answered · reminder left"; action stays pending in the app |
| Undo an accepted fix | Fact history (`GET …/facts/{key}/versions`) → "Restore v1" (`POST …/facts/{key}/restore`) → new version, re-check |
| Sidecar down | HS suggestions labelled "fallback: rules + LLM"; nothing blocks |

## 5. Actions (trigger · validation · loading · success · error · next)
| Action | Trigger | Validation | Loading | Success | Error | Next |
|---|---|---|---|---|---|---|
| Drop files | drag-drop / picker on S4 or S3 | type by magic bytes, ≤ 10 MB, ≤ 20 | per-file progress row + "Reading…" on the desk | rows turn "Read · n fields"; matrix column appears | inline row error with plain copy (SPEC §13) + retry | Examiner runs automatically |
| Confirm type | chip in S3 | one of CANON §3 | chip spinner ≤ 400 ms | chip disappears, reading starts | toast | – |
| Open evidence | click any value / matrix cell | – | drawer skeleton | page image with highlight box or sheet with the cell outlined; raw vs normalised | "Source not available" (generated docs) | close / next finding |
| Accept suggestion | button in finding card | finding open | optimistic green + spinner | verdict updates ≤ 2 s; timeline row | revert + toast "Couldn't save, try again" | next open finding auto-focused |
| Override | "Use another value" | value valid for the fact type; reason ≥ 5 chars | same | finding `overridden` | inline validation | same |
| Dismiss | "Dismiss" | reason required | same | finding greyed with reason | – | same |
| Generate pack | primary button S4/S5 | no open blocker (409 otherwise) | step list (8 docs) filling | list with Open / Download; value check "0 differences" | 409 → blocker list; job failure → retry | handoff sheet |
| Approve handoff | primary on the handoff sheet | owner (passcode on public deploy) | button spinner | "Sent to Kumar Clearing · facts locked v1" | `E_NOT_ALLOWED_RECIPIENT` / SMTP error with retry | wait for CHA |
| Approve action (app) | pending action card | pending + not expired | spinner | executed, timeline | `E_ACTION_EXPIRED` / `E_ACTION_USED` copy | – |
| Simulate answer | phone mirror (dry-run) | dry-run only | captions advance | same path as a real "haan" | – | – |
| Ask | input on S6 (Enter) | 3–300 chars | skeleton table | table + answer + SQL toggle | "Which buyer do you mean?" clarification | follow-up chips |
| Send demo step | S8 Demo tab | owner + passcode | spinner | message appears in inbox ≤ 1 poll | SMTP error | – |
| Reset demo | S8 Demo tab | owner + passcode + typed "RESET" | full-page progress | seed restored | error + nothing changed (transaction) | `/app` |

## 6. Navigation rules
Host-shell header: stage spine (02 Order · 03 Pre-shipment · 04 Customs · 05 Shipment · 06 Post-shipment · 07 Reporting) linking to filtered register views; module menu (Register, Inbox, Ask, Radar, Masters). Workspace keeps state in the URL (`?tab=matrix|findings&focus=<findingId>&doc=<id>`), so a judge can share a link. Back always returns to the register. Keyboard: `j/k` next/previous finding, `a` accept, `e` open evidence, `/` focus Ask, `Esc` closes the drawer.

## 7. Empty, blocked and error states
| State | Copy | Action |
|---|---|---|
| New shipment, no documents | "Drop the buyer's order, invoice, packing list or a photo. Any format." | big drop zone + "Use the demo documents" (`POST /demo/load`) |
| Inbox empty | "Nothing new. Forward mail to {inbox} or drop files here." | copy address |
| No findings, all match | "Everything matches. Ready to generate." | Generate |
| Ask: no rows | "No shipments match. Try a wider date range." | chips |
| Offline / API error | "Can't reach NiryatIQ. Your changes are safe; retrying." | auto-retry |
| Endpoint not built yet (build time only) | "Not connected yet." (`E_NOT_BUILT`, D-F25) | none; the rest of the screen works |
| Owner action without passcode | "Enter the demo passcode to do this." | passcode dialog → `POST /session/passcode` → retry the action |
| Jobs queued (budget) | "Reading other files; this one is next." | – |
| Sidecar down | "HS model offline; showing rule-based suggestions." | – |

## 8. First use
`/app` with `?tour=1` shows a 7-step tour bar (Bunker TourBar pattern): register → inbox → workspace desk → matrix → resolver → pack → ask. Each step has one sentence and a "Do it" button; progress in `localStorage nq.tour`.
