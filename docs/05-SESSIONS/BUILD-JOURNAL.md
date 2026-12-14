---
doc: build-journal
purpose: Plain-language running story of the build for the owner and manager. Newest at the top. Each entry: what was built, why, how it works in simple words, what it proves, what's next.
---
# NiryatIQ build journal

## 13 Dec 2026 · T1: the Reader, the Mailroom and the Examiner (P3 + P4)

What happened, in plain words. A document now goes from an e-mail or an upload to a list of facts, each with a box on the page that proves it, and from there to a Go / No-Go with the five planted errors found. Nothing is faked on the checking side: the Examiner is plain code over exact decimals. What is stand-in is the model: with no budget for live calls, a "recorded answer" is built from the golden labels (oracle), so the numbers show the plumbing works, not that a model reads well.

Two Opus reviews paid for themselves. The first (the model contract) found that a "grounded" claim could be a substring of any mix of cited numbers (84 "grounded" on 1,840), that the live-call cap leaked under concurrency, and that a model error threw away the deterministic facts. The second (the Examiner design) found that line alignment would have orphaned most lines (a float: 0.55 is not ≥ 0.55), that the packing list would have been the reference even when it was the wrong one, and that overriding a value would have opened a new blocker against the owner's own decision. All fixed before they could bite.

Surprises: the ITC-HS list is an import extract (so HSC-002 is conservative); remote Neon makes a re-check 1.5 s that PGlite does in well under 500 ms; the fixtures' own HS codes are not all valid 8-digit codes.

Still to do: H-5 recordings (real model answers) and then I1/I2 (UI on the real API).

## 13 Dec, ~04:00: the demo world exists (P2)
**What was built.** A factory that makes the whole demo: 32 realistic documents for six shipments (invoices, packing lists, letters of credit, a phone photo of a supplier bill, emails) with the seven hero mistakes planted on purpose, plus 40 past shipments for the "ask about history" feature, plus a ready-made "already read and checked" version of the hero shipment so the screens can be built before the reading engine exists.
**Why this way.** Every test, every demo and every recorded AI answer depends on these files being identical every time. Each file is therefore produced byte-for-byte the same on every run, and each one comes with an answer key (the "golden label") written at the same moment the page is drawn, so the key can never disagree with the page.
**How it works, simply.** One list describes the truth of each shipment. A second list says "in the packing list, change the total quantity to 4,800". The generator draws each document from the truth plus its own changes, and records exactly what it printed. A test then proves that, apart from the planted changes, every printed fact means the same as the truth.
**What it proves.** The hero now shows the story: the packing list says 4,800 while its own carton rows add up to 5,000, the invoice weight has two digits swapped, the HS code differs, a price is wrong, and the GST invoice number lacks its prefix. Five problems, no sixth by accident (we tuned the net weight so the swapped weight does not create an extra, unplanned finding).
**Next.** P3: teach the system to read these files (PDF, Excel, photo, email) and show where every value came from.

## 13 Dec, early hours: foundation done (P0 + P1)
**What was built.** The skeleton every other part stands on: a real database on Neon with 35 tables, a job queue that runs work in the background, a tamper-proof audit log, a "truth record" that stores every fact with its full history, and a single-use approval system for the phone call. On top: a typed API with 50 endpoints (13 already live, the rest answer "not connected yet" until their phase), and a client library the screens use.
**Why this way.** Three people-terminals build in parallel, so the rules of how parts talk to each other are fixed first and tested automatically. If anyone's part drifts from the contract, a test fails that minute, not at the demo.
**How it works, simply.** Every document becomes a job in a queue. A worker picks jobs one at a time (two workers can never take the same job). Every change writes a line in the audit log that the database refuses to edit. Approvals are one-time keys: the phone call carries a key that works once and dies in 10 minutes.
**What it proves.** 444 automated tests pass. Two real bugs were found and fixed on the way: numbers stored as text ("1840") were silently turning into numbers by a library, and the passcode could have been guessed through any endpoint.
**Next.** Test documents for the demo (P2), then reading them (P3).

## 13 Dec 2026 · T3: the HS model, the customs desk and the document factory (P5 and P6)

**What was built.** (1) Our own HS-code classifier. We collected about 55,000 public customs rulings, cleaned them down to 29,000 usable ones (plus the official code descriptions), trained a small model on the laptop's GPU in six minutes, and measured it honestly on rulings it had never seen. (2) A small server that answers "what HS code is this product?" in 7 milliseconds. (3) The customs desk: it checks the printed HS code against the model, checks the incentive scheme fits the product (RoSCTL for garments, RoDTEP for the rest), warns about the 31 December RoDTEP end, and flags a price far outside the usual range. (4) The clerk: from the verified facts it makes ten documents (invoice, packing list in PDF and Excel, shipping instructions, CHA sheet, GST endorsement, scheme declarations, origin data, shipping advice, bill of exchange draft), re-reads every file to prove each value matches, and packs them into one zip with a hash for every file and the source of every shipping-bill field. When the owner approves, the facts lock and the CHA gets the link.

**Why this way.** The rule is "AI reads, code decides, you approve". So the model only suggests; it never overwrites a printed code and it says "not sure" when it is not. The documents are views of the facts, never typed again, and a check proves it. Rates and codes we cannot source are shown as unverified rather than guessed.

**How it works, simply.** The model turns a product description into a position in a map of meaning, and codes that mean similar things sit close together. A last step turns distances into probabilities. When the best guess is too weak it abstains. For documents, each template lists the facts it prints; after drawing the PDF we read the text back and look for each fact, so a missing address or a wrong number is caught the same minute.

**What it proves.** On 2,534 test rulings from July 2025 to December 2026, the right 6-digit code is the model's first answer 38 times in 100, in its top three 58 times in 100, and in its top five 66 times in 100. The best classical method gets 34 and 50. On a small set of Indian exporter descriptions the model is no better than the simple methods, and we say so on the model card. The pack of ten documents has zero differences from the facts. 77 new tests pass; everything is logged in Weights & Biases.

**Honest limits.** The accuracy is lower than the 50-65 % we hoped for: US importer wording is not Indian exporter wording, and more than half of all HS codes never appear in the real rulings. The "LLM vs our model" comparison is not run yet (it needs about 200 free API calls and your yes). The Indian test set was written by the assistant from real tariff lines and still needs a 30-row check by a person. Incentive rates are placeholders until sourced.

**Next.** The pipeline has to call the customs desk after the Examiner (T1). Then the dispatcher, the phone approval and the email to the CHA (P8), search and "ask your history" (P9), and the API keys, webhooks, embeddable panel and MCP (P10).
