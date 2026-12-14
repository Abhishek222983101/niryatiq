# 10 · Solution concept (DRAFT for owner discussion)

> **12 Dec evening:** sections 4 (integration), 7 (demo, now 4–5 min) and 13 (decisions) are refined in [12-ROUND-2-DECISIONS.md](12-ROUND-2-DECISIONS.md), after the Xport-Pro guide ([11](11-XPORTPRO-GUIDE.md)). Read 12 first where they differ.

Status: proposal by Claude as creative lead, 12 Dec 2026. Nothing here is built yet. Choices that are the owner's are listed in §13.

---

## 1. Start from the judges, not from the tech

**Who is judging:** Softlink Global, plus likely trade-federation people (FFFAI) and academics.
- Softlink owns **both ends of the pipe**: XportPRO (via Astrum Labs) on the exporter's side, and Logi-Sys, Live IMPEX and AI Workbench on the customs agent / forwarder side.
- They launched AI Workbench, Freight Desk and a "Digital Employee" only 10 days ago, so they think in terms of **AI agents doing real desk work**.

**What they want out of this problem statement (our reading):**
1. **A reason for exporters to stay on and pay for XportPRO.** Today it's a document *generator* at ₹25–50k/yr. An assistant that *understands* incoming documents is a premium tier.
2. **Clean data crossing the Logi-Sys Exchange.** Every error that leaves the exporter's desk becomes rework for a customs agent on *their* other product, or a refund problem for their customer.
3. **A design they could actually ship.** Simple for a 2-person MSME office, honest about what's AI and what's rules, plugged into their existing stages and masters.

**The real-world blockers in the field:**

| Blocker | Today |
|---|---|
| Documents arrive in every format | Order in an email body, packing list in Excel from the godown, supplier bill as a phone photo on WhatsApp, LC as bank SWIFT text |
| Re-keying | The same 20 facts typed into 6–12 papers by different people on different days |
| Errors found late | By the customs agent (checklist ping-pong), customs (amendments), the bank (LC refusal; 65–80% of first presentations refused), or the GST-customs match (SB005, ₹1,000 per shipping bill to fix) |
| Deadlines are invisible | SI cut-off, 90-day supplier clock, LUT 3 months, RoDTEP ends 31 Dec with the LEO date deciding the rate, 21-day bank presentation, 9-month payment window |
| Incentives silently lost | Undeclared on the shipping bill = gone forever after the EGM |
| No memory | The last shipment to the same buyer teaches nothing to the next one |

## 2. Core thesis (one sentence)

> **Every shipment has one truth. NiryatIQ reads every document that arrives, builds that truth with evidence for every fact, catches every disagreement before it leaves the exporter's desk, and writes every outgoing document from it.**

Three promises a judge can check:
1. **Nothing typed twice.** One verified shipment record; every document is a view of it.
2. **Nothing unexplained.** Every value shows where it came from; every flag says what it costs and which paper is right.
3. **Nothing leaves dirty.** Generation and the handoff to the customs agent are locked until blockers are cleared. Then the agent's checklist is checked on the way back.

---

## 3. The ambition guide applied (Speed · Altitude · Depth · Range)

**Speed (the floor):** a shipment's whole document set read and cross-checked in under a minute, live on screen.

**Altitude (own the outcome, not the task):**
- Level 1: check documents.
- Level 2: tell me what's wrong, why, and what to do.
- **Level 3 (ours): "first-time-right shipments".** Zero document-caused holds, zero lost incentives, from order to money. The assistant doesn't stop at a report. It:
  - **watches the shipment's clock** (cut-offs, the 90-day supplier window, RoDTEP's 31 Dec, the bank's 21 days, the 9-month payment window);
  - **checks what comes back** (the customs agent's checklist, the carrier's draft B/L);
  - **learns from every past shipment**.

**Depth (do it the way the best professional would).** Using the guide's four questions:
1. *What a top professional would do that wasn't asked for.* A senior export-documentation executive, or a bank's LC document checker, works like this:
   - **examines the set the way the bank and customs will** (ISBP 821 practice: "must not conflict", not "must be identical");
   - **ties out lines, not just totals**;
   - decides **which document is the authority** for each fact;
   - **checks the agent's checklist before approving it**;
   - keeps a **paper trail of who changed what**.
2. *The rawest material.* Not summaries:
   - the buyer's **original email** and its attachments;
   - the **actual carton tally** from the godown (often handwritten);
   - the supplier's **tax invoice photo**;
   - the **LC's SWIFT text**;
   - the carrier's **booking confirmation**;
   - the agent's **checklist PDF**;
   - the actual **notifications and circulars** (DGFT 41/2026-27, CBIC 55/2026, UCP 600).
3. *Named methods and tools.* Each is listed in §9:
   - vision-model extraction with **grounding** (every value must be found in the source, or it is flagged);
   - **line-item alignment** with the Hungarian algorithm;
   - entity resolution for parties;
   - UN/LOCODE and UQC normalisation;
   - Decimal arithmetic;
   - a **rules engine with sources and effective dates**;
   - an **authority model** for corrections;
   - an **event-sourced** shipment record (versions and "blame");
   - statistical **anomaly detection from history**.
4. *What, other than us, proves it's right.*
   - A **document factory** that makes synthetic shipment sets with known truth and **planted errors** → measured detection recall and precision on a public **/proof** page.
   - The real ICEGATE / GST rules it cites.
   - A **customs agent or forwarder mentor on the floor** who tries their own file.

**Range (borrow from other fields).** The verb isn't "make documents". It's **"make many independent papers tell one consistent story to strangers who will look for contradictions"**. Who's world-class at that?

| Field | Technique we borrow | Where it shows up |
|---|---|---|
| Accounts payable | **Three-way match** (PO ↔ goods receipt ↔ invoice) | Our **N-way match** across PO, CI, PL, SI, supplier invoice, LC, checklist |
| Software (git) | **Diff, merge conflict, blame, version history, suggested changes** | The conflict resolver: pick the winning value, see who introduced the error, roll back |
| Compilers | **Errors with exact location** | Red marks drawn on the original PDF/scan exactly where the bad value sits |
| Aviation | **Go / No-Go pre-departure checklist** | The Readiness board before handoff |
| Journalism fact-checking | **Every claim needs a source** | Provenance on every field; no source → not trusted |
| Bank LC examiners | **Examine as the bank will** (UCP 600 / ISBP 821) | The LC rules and their wording |
| Air-traffic control | **One radar for many clocks** | The deadline radar |

---

## 4. The product in one picture

```mermaid
flowchart LR
  subgraph IN[Everything that arrives]
    E[Buyer email<br/>PO in body + PDF]
    W[WhatsApp photo<br/>supplier bill / carton tally]
    X[Excel packing list]
    P[PDF invoice, LC, booking,<br/>SI draft, CHA checklist, draft B/L]
  end
  IN --> M[Mailroom<br/>classify + split]
  M --> R[Reader<br/>extract + ground every value]
  R --> T[(Shipment Truth Record<br/>one fact, many sources<br/>versioned, with blame)]
  T --> X2[Examiner<br/>N-way match + rules]
  X2 --> F[Findings<br/>severity · ₹ at risk · authority · fix]
  F -->|human approves| T
  T --> C[Customs desk<br/>schemes + SB declarations]
  T --> G[Clerk<br/>generate the document pack]
  G --> H[Handoff → customs agent<br/>Logi-Sys Exchange payload]
  H -->|checklist comes back| X2
  T --> A[(Archivist<br/>repository + search + history)]
  A -->|patterns, anomalies, autofill| X2
  F --> D[Dispatcher<br/>deadline radar · call · email]
```

**The "digital documentation desk":** each node is named after a **real role in an export office**, so judges see the job being taken over, not abstract "agents". Labels are honest: Mailroom, Reader and the suggestion wording use AI; the Examiner, Customs desk and Clerk are **deterministic code** (the LLM explains, code decides).

**Inside XportPRO:** the UI follows XportPRO's own stages and masters.

| XportPRO stage | What NiryatIQ adds |
|---|---|
| **Inward PO** | The order **builds itself from the buyer's email** |
| **Pre-Shipment** | Supplier, CI, PL, SI, LC checked; pack generated |
| *Customs handoff* | Exchange payload out; checklist diff in |
| **Post-Shipment** | Draft B/L vs SI vs LC; bank presentation clock |
| **Realisation** | 9-month payment watch; e-BRC / incentive status |

Masters (Organisation, Product, LC, Advance Licence) are read for defaults and history.

---

## 5. Screens (few, simple: one shipment, one page)

1. **Drop zone + inbox:** drop files, or forward an email or WhatsApp to the shipment's address. Documents land as cards.
2. **Live desk (the pipeline):** a real-time trace of each document moving through Mailroom → Reader → Examiner. Nodes light up and field counters climb. **These are real server events (SSE), not a canned animation.**
3. **Truth matrix (the hero screen):**
   - rows = facts (the 8 entity groups from the problem statement plus packages, weights and terms);
   - columns = documents;
   - cells green (agree) / amber (differs but allowed, e.g. partial shipment) / red (conflict) / grey (missing);
   - click any cell → the **source document opens with a glowing box on the exact spot**.
4. **Conflict resolver (git-style):**
   - side-by-side values from each document;
   - the suggested winner, with the **authority rule** ("packing list is the physical count");
   - **₹ / delay at risk** and the rule's source;
   - Approve → the record versions, the checks re-run, red turns green.
5. **Readiness board (Go / No-Go):** blockers, warnings, ₹ at risk, and the **deadline radar**:
   - SI cut-off in 14 h;
   - supplier day 84 of 90;
   - RoDTEP/RoSCTL: LEO needed before 31 Dec.
6. **Document pack:** locked until Go; then CI, PL, SI, GST-invoice text, CoO data, CHA instruction sheet and Exchange JSON **assemble from the record** (fields fly from the matrix into the documents).
7. **Repository:**
   - search by meaning ("weight problems on Hamburg shipments this year") and by filters;
   - per-buyer history ("usual HS, pcs/carton, price band");
   - anomalies ("unit price 18% below this buyer's last 6 orders: typo?").

---

## 6. Showy moments: each one must pass the "natural fit" test

Test: (a) it's a real step in an exporter's day; (b) it proves a problem-statement clause; (c) it fits the 5-minute story without a detour.

| Moment | Real use case | PS clause | Verdict |
|---|---|---|---|
| **Forward the buyer's email live from a phone**; the PO appears in seconds | Orders really arrive by email | E1.4, E2, R4 | **KEEP**: opening beat |
| **WhatsApp photo of the supplier bill / carton tally** becomes structured data | Factories and godowns really send photos | E1.3, R7 | **KEEP if setup works**; else upload the same photo |
| **Live desk pipeline** with real events | Shows the work being done | R1, R20 | **KEEP**: must be real events |
| **Glowing evidence box on the original scan** | Fact-checking; trust | E2, R9 | **KEEP**: strongest "understands" proof |
| **Truth matrix lighting up red** | The problem statement's core ask | E3, E4 | **KEEP**: hero screen |
| **Git-style merge conflict → approve → red turns green** | Correction with a human in control | E5, R2 | **KEEP** |
| **₹ at risk counter dropping** as fixes are approved | Speaks the judges' business language | R11, R14 | **KEEP** (only sourced or labelled numbers) |
| **Deadline radar** with the 10 Dec circular (LEO date rule) | Shows we know Dec 2026 rules, 2 days old | R14, R18c | **KEEP** |
| **Document pack assembling** from the record | Generation from verified data | E6 | **KEEP**, lightweight |
| **Customs agent's checklist comes back → auto-diff → phone rings → "press 1 to send corrections"** | Real last-mile pain: the owner is on the factory floor; the checklist must be approved before the cut-off | R18c, R19, R12 | **KEEP as the peak.** The call reads the 2–3 errors and the ₹ at risk; pressing 1 emails the corrections to the agent. It dials **only the owner's own number** (call-safety rule) |
| Hindi voice in the call | Many MSME owners prefer Hindi; round 1 had a Hindi feature | R15 | **OPTIONAL**: one line of Hindi if the voice sounds natural |
| Talking to the agent by voice ("what's wrong with shipment 118?") | Nice, but not a real exporter workflow step | — | **SCRAP** (looks like a gimmick) |
| 3D globe or route map | Decoration | — | **SCRAP** |
| Multi-agent "chat room" theatre | Agents talking to each other on screen | — | **SCRAP**: the live desk shows the same thing honestly |

---

## 7. Hero demo story (~5–6 min; one shipment, every PS clause)

**Persona:** Ramesh Exports, Tiruppur, a **merchant exporter** (buys from a knitting unit at 0.1% GST). **Buyer:** a London apparel shop. 5,000 cotton T-shirts, **LC-backed**, CIF Felixstowe, UK CETA preference.

| # | Beat | What the judges see | Clause |
|---|---|---|---|
| 0 | Cold open (15 s) | One fact ("5,000 pcs") lights up on 9 papers; one of them says 4,800 | Problem para |
| 1 | Inward PO | Presenter forwards the buyer's email from a phone → the live desk shows Mailroom/Reader → **the PO builds itself** in "XportPRO › Inward PO" | E1.4, E2 |
| 2 | Everything else arrives | WhatsApp photo of the supplier bill, CI PDF, PL Excel, SI draft, LC text, booking → live desk | E1.1–1.3, R7, R8 |
| 3 | Understanding | Truth matrix: 8 entity groups. Click "gross weight" → glowing box on the Excel cell and the scan | E2, R9 |
| 4 | **No-Go** | Readiness: 6 blockers, ₹ at risk, SI cut-off in 14 h. Walk 3 of them:<br/>(a) **qty 5,000 (PO / LC, partial not allowed) vs 4,800 (PL)**;<br/>(b) **invoice no. EXP/118 on CI vs 118 on GST invoice → SB005**;<br/>(c) **supplier invoice day 95 → 0.1% concession void, supplier owes full GST** | E3, E4 |
| 5 | Fix | Git-style resolver: authority rule, approve → re-check → green; the version and blame trail are visible | E5 |
| 6 | Schemes | HS 6109.10 (cotton) confirmed → **RoSCTL declaration added to the customs instructions**; "LEO before 31 Dec" on the radar (CBIC circular, 10 Dec) | R14 |
| 7 | **Go** → generate | The pack assembles: CI, PL, SI, GST-invoice endorsement, CETA origin data, customs instruction sheet, Exchange JSON | E6 |
| 8 | **Peak** | "Send to customs agent" → the agent's checklist comes back (email) → auto-diff finds 2 re-keying errors (UQC KGS vs PCS, RoSCTL code missing) → **phone rings on stage** → "press 1" → corrections sent → green | R12, R19, R18 |
| 9 | Memory | Search "this buyer's shipments with weight issues"; anomaly: "price 18% below the usual band" | E7 |
| 10 | Proof | /proof: measured extraction accuracy, planted errors caught / planted, time vs manual (all **measured**, nothing estimated) | Outside check |

---

## 8. Documents covered

**Read (inputs):**

| Document | Usual format | Notes |
|---|---|---|
| Buyer PO | Email body + PDF | |
| Proforma invoice | PDF | |
| Commercial invoice | PDF | |
| GST tax invoice / e-invoice | PDF + IRN | |
| Packing list | XLSX | |
| Supplier tax invoice | Photo or scan | |
| Mill test / inspection certificate | Scan | Optional |
| LC | MT700 text or PDF | |
| Booking confirmation | PDF or email | |
| Shipping instructions draft | DOCX / PDF / email | |
| Customs agent's checklist | PDF | |
| Draft B/L | PDF | Post-shipment, stretch |

**Write (outputs, from the verified record only):**
- Commercial invoice (with the GST export endorsement)
- Packing list (PDF + XLSX)
- Shipping instructions
- GST e-invoice JSON (NIC schema)
- Customs agent instruction sheet: scheme codes, licence refs, supplier GSTIN + invoice, IGST status
- CoO data sheet (UK CETA self-declaration fields)
- Logi-Sys Exchange handoff JSON (**"our proposed format"**)
- Bank presentation checklist (LC documents + 21-day clock)

---

## 9. Technical design (high standard, every piece has a reason)

| Layer | Choice | Why |
|---|---|---|
| App | **Keep** Next.js 16 + TS + zod (round-1 code: 42 tests, deployed) | Reuse beats rewrite; the type-safe schema is shared front and back |
| Intake | `.eml` / inbound email (body + attachments split); WhatsApp media webhook (Twilio sandbox) [owner decision]; drag-drop | The problem statement names emails; MSMEs live on WhatsApp |
| Classify | Small fast LLM on the first page / sheet + filename + email context → doc type + confidence | Cheap, fast |
| Digital PDF | Text **with coordinates** (pdf.js / unpdf) → LLM structured extraction → values mapped back to text boxes | Exact evidence boxes, no OCR errors |
| Excel | SheetJS / exceljs: cells, merged ranges, multiple sheets → table reconstruction → LLM maps columns to schema | Cell-level provenance ("Sheet1!D14") |
| Scans / photos | **Vision model on the image** (research: native VLM 92.7% vs OCR→markdown 64% on scanned invoices) + OCR word boxes for **grounding** | Accuracy + location |
| **Grounding guard** | Every extracted value must be found in the source text/OCR (fuzzy match tolerant of format); if not → "unverified", low confidence, never auto-trusted | **Anti-hallucination by construction**: a strong technical story |
| Canonical schema | Per-document extraction kept separate; field names aligned to **UN/CEFACT Buy-Ship-Pay** and **ICC DSI KTDDE**; each field = {value, normalised, confidence, source{doc, page/cell, bbox, snippet}} | Standards credibility; comparison needs per-document values |
| Normalise | Dates → ISO; money → **decimal.js**; units → **UQC** with conversions; ports → **UN/LOCODE**; parties → legal-suffix normalisation + **Jaro-Winkler**; HS → 8-digit ITC-HS | You can't compare until you normalise |
| **Line alignment** | Lines across documents matched with the **Hungarian algorithm** on a similarity of SKU, HS prefix, description tokens / embeddings, qty | "Line by line", not just totals; real algorithmic depth |
| Rules engine | json-logic (round-1 engine) with ~40 rules as **data**: id, severity, source URL, effective_from/to, explanation template; families M (maths), X (cross-document), G (GST), S (supplier), L (LC/UCP 600), K (checklist), D (deadlines), H (HS) | Auditable, testable, dated: "code decides" |
| Authority model | Field family → authority document (PO for price/terms, PL for physical facts, LC for wording, GST invoice for invoice no., supplier invoice for supplier refs) → suggested value; the LLM writes the explanation only | Corrections are principled, not guesses |
| Truth record | **Event-sourced**: every extraction, approval and edit is an append-only event; the record is a projection → versions, diff, **blame**, undo | Audit trail; git-style UX is native |
| Schemes | Round-1 scheme data + new checks: RoSCTL/RoDTEP declaration needed; LEO-date rule; AA blocks AIR drawback; LUT endorsement; CETA origin fields. Rates with `verified` flags | Schemes as money-protecting checks |
| Generation | Templates → PDF (react-pdf / pdf-lib), XLSX (exceljs), JSON; **gated** on zero blockers | Consistent by construction |
| Repository | Postgres (Neon) with full-text + pgvector; NL query → **zod-validated filter object** (never raw SQL); per-buyer statistics → anomaly flags (robust z-score on price, pcs/carton, weight per piece) | Search + historical reference + real ML that fits |
| Live desk | Server-Sent Events from each pipeline stage → UI graph | Real, not theatre |
| Alerts | Twilio outbound call (TwiML Say + Gather "press 1"), **owner's number only, capped**; email to the customs agent (our own test address) | Peak demo moment, real workflow |
| LLM | Provider = owner decision (Groq for speed/text; a vision model for scans). Fixture mode for tests | Repo rule: no live LLM in tests |
| Proof | **Document factory**: generate synthetic shipment sets (PDF/XLSX/"scanned" with noise, skew, stamps) with known truth → error injection → measured metrics on **/proof** | "Never let it grade itself" |

---

## 10. Proof: what makes judges believe it
- **/proof page:** extraction accuracy per format, line-alignment accuracy, planted-error recall and precision, false blockers on clean sets, time per shipment. All measured on the document factory's sets, with the method shown.
- **Sources on every rule:** DGFT 41/2026-27, CBIC Circ. 55/2026, CGST Rule 46/96A, Notfn 40/41-2017, UCP 600 articles, PN 01/2021 (RODTEPY / RD001), PN 10/2021 (SB005).
- **Bring-your-own-file:** invite a mentor or judge to drop their own invoice.

## 11. Reused from round 1
HS classifier + golden set, the json-logic engine, scheme and country data, citations, the LLM client + rate limiter + prompt guard, fixture mode, the Meridian design system, the test harness (Vitest + Playwright + axe), the Vercel deploy.

## 12. Honesty lines (say them before a judge asks)
- The XportPRO host shell is **our mock**; we have no access to its API. The Exchange payload is **our proposed format**.
- We do **not** file on ICEGATE. We prepare and check what the customs agent files.
- Rates marked `verified:false` are illustrative until checked against the Appendix 4R / RoSCTL schedule.
- Every number on /proof is measured on synthetic sets; we say so.

## 13. Decisions that are the owner's
1. **LLM provider(s)**: Groq only (fast, may be weaker on scans) vs a vision-strong model for scans (Gemini / Claude / GPT) vs mixed.
2. **Voice call peak**: yes / no; English or Hindi; uses the firm's Twilio account under the call-safety rule.
3. **Inbound channels**: real email inbox and/or WhatsApp sandbox, vs upload-only with a "forwarded email" file.
4. **Branding**: NiryatIQ (continuity with round 1) shown "inside an XportPRO-style shell", vs a neutral module name.
5. **Database**: Neon Postgres (persistent repository) vs local-first.
6. **Team split** across the 4–5 members.
