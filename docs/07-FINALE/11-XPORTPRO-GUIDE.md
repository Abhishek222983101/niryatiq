---
doc: xportpro-guide-analysis
status: research (12 Dec 2026, evening); CORRECTED 12 Dec night: the PDF was written by a teammate, not by the organisers
source: source/Xport-Pro_Export_Lifecycle_Guide.pdf (8 pages, made by our teammate on 12 Dec 2026; the PDF metadata says author "Xport-Pro", which is why it looked official)
---

# The Xport-Pro guide: what it says, what it asks for, where it is out of date

**What this file is:** a teammate's 8-page guide, *"The Export Lifecycle & AI Assistant"*. It maps XportPRO's 7 stages and sketches the assistant stage by stage.
- It is **our own team's material, not the judges' spec**. The judges' spec is still the PS (see 09).
- It is still very useful: its stage map matches XportPRO's real modules (xport-pro.info: Inquiry → Inward PO → Pre-Shipment → Post-Shipment → Realisation). Its AI-supplement table (A1) is a clean, demo-able way to show we cover every PS clause.
- **Decision:** we adopt its A1 table as **our** stage spine, after correcting the 8 out-of-date statements in §2. Give the corrected list to the teammate so the PDF can be fixed before anyone shows it.

Text copy: `source/Xport-Pro_Export_Lifecycle_Guide.txt`.

---

## 1. Page by page

### Page 1: "From purchase order to realised payment"
- There are seven stages. Coverage line: **"4 stages direct, 1 handoff, 2 outside"**.
- The AI supplement *"Reads buyer documents, cross-checks the document set, recommends every eligible incentive and answers questions in plain English."*
  - **These four verbs are the scoring rubric**: read, cross-check, recommend incentives, answer.

| # | Stage | Contents | Xport-Pro coverage |
|---|---|---|---|
| 01 | One-time setup | IEC, GST + LUT, AD code, RCMC | Outside |
| 02 | Order | Quotation, PO, proforma invoice | **Direct** |
| 03 | Pre-shipment | Invoice, packing list, CoO, e-invoice, e-way bill | **Direct** |
| 04 | Customs | Shipping bill, e-Sanchit, LEO, EGM | **Handoff** (to the CHA) |
| 05 | Shipment | B/L or AWB, insurance | Recorded |
| 06 | Post-shipment | eBRC, EGM, RoDTEP, drawback, GSTR-1 | **Direct** |
| 07 | Reporting | Registers, MIS, forecasts | **Direct** |

### Page 2: Stage 01 setup and Stage 02 order
- Stage 01: Xport-Pro role = **none**.
- Stage 02: buyer PO or exporter quotation → Incoterms (FOB, CIF, EXW…) and payment terms (LC, T/T, D/P) → proforma invoice.
  - Xport-Pro does quotation → PO → PI "with your company logo, the correct formats, and a saved record".

### Page 3: Stage 03 pre-shipment ("the core of the software") and Stage 04 customs
- **Document set (8):**
  - Commercial invoice, or invoice-cum-packing list
  - Packing list, or detailed packing list
  - CoO (per destination / FTA)
  - GSP / APR certificate
  - e-invoice (IRN + QR)
  - e-way bill (domestic leg to port)
  - **Export Value Declaration**
  - **Shipment Advice** (sent to the buyer)
- Xport-Pro's promise: **"Enter the shipment once. Generate the full set."** It auto-fills HS codes, Incoterms, measuring units and branding.
- Stage 04: the CHA files the SB on ICEGATE, then e-Sanchit upload → LEO → EGM.
  - Xport-Pro role: **"One click hands the set to your logistics provider … its job is to make sure the CHA starts with clean, error-free documents."**
  - This is the **Logi-Sys Exchange Portal** handoff (Xport-Pro's YouTube description: *"One-click data transfer to your customs broker using Logi-Sys Exchange Portal"*). [OBSERVED, xport-pro.info/how-it-works]

### Page 4: Stage 05 shipment and Stage 06 post-shipment
- Stage 05: the shipment is marked as shipped and the post-shipment task list opens.
- **Stage 06 tasks:**
  - bank realisation → EDPMS → eBRC
  - EGM verification
  - incentive claims (RoDTEP, drawback, "MEIS")
  - Advance Licence consumption
  - GSTR-1 with export invoice numbers
- Role: **"A live compliance register … so nothing expires unclaimed."**

### Page 5: Stage 07 reporting and the whole route
- Questions the register should answer: exports this quarter by country/product; growth vs last year; **payments still awaiting realisation**.
- Summary: Stages 02, 03, 06 and 07 are direct; 04 is a handoff; 01 and 05 are outside.

### Page 6: A1 "The assistant layer" (the spec)
> "Everything in the seven stages stays. The assistant sits on top of the same shipment record: it reads what arrives, checks what you have prepared, watches what is due and answers what you ask."

| Stage | Today | **The assistant adds** (their words) | Our feature that must visibly do it |
|---|---|---|---|
| 02 Order | Exporter types buyer, product, qty, price into a form | "Upload the buyer's PO or email. The assistant reads it, extracts every field and **auto-fills the form**." | Email/PO → Inward PO form fills itself, each field with an evidence chip |
| 03 Pre-shipment | Exporter checks invoice, PL and PO against each other | "Compares all the documents, flags mismatches in **quantity, weight, HS code and price**, and **suggests fixes** before you finalise." | Truth matrix + findings. **The 4 planted errors are exactly qty, weight, HS and price**, plus our domain extras |
| 04 Customs | Clean PDF set handed to the CHA | "No change to the handoff, but … fewer shipments are rejected at customs." | Exchange handoff package plus CHA-checklist back-check (our addition) |
| 06 Post-shipment | Schemes, deadlines, eBRC and EGM tracked manually | "Recommends applicable schemes (RoDTEP rate, Drawback, MEIS) from the **HS code and destination**, **pre-fills the claim form** and **alerts you before deadlines**." | Claim card + compliance register + deadline radar + alerts (call/email) |
| 07 Reporting | Open the MIS report | Ask in plain English: **"What did we ship to Japan last year?"** → searches the repository and answers | Ask box. **This exact question must work in the demo** (seed Japan shipments) |

**Their rule:** *"The assistant prepares and proposes; you approve before anything is filed."* This means human approval on every outgoing action. It drives our call design (doc 12 §5).

### Page 7: A2 "Why the money comes later" (incentive logic)
- RoDTEP refunds embedded taxes; it waits for the SB + EGM.
- Drawback refunds customs duty on imported inputs; it waits for the closed EGM.
- Advance Licence: prove consumption after shipment.
- Claims in the guide:
  - RoDTEP "0.3%–4% of FOB"
  - "₹50 lakh at 2% = ₹1 lakh"
  - "2% RoDTEP + 3% drawback → price about 5% more competitively"
  - "You typically have 12 months from shipment to file the claim and realise payment"
  - "A wrong HS code or quantity can reject the claim"

### Page 8: A3 worked example (the demo they imagine)
> *Stage 06 · claim review · Germany · 200 units · HS 8471.41*
> "You shipped 200 units of HS 8471.41 to Germany on 15 Nov. You're eligible for RoDTEP at 1.5% (₹75,000) and Duty Drawback at 3.2% (₹1.6 lakh). Claim deadline: 15 Nov 2027. Want me to pre-fill the claim form?"

- Without the assistant, the exporter checks the DGFT tables, calculates, remembers the deadline and files.
- With it, the rate and amount come from the record, the deadline is scheduled, and the form is pre-filled for review.
- Closing line: **"The assistant does not add a stage. It removes the admin from the ones you already have."**
- Implied FOB is ₹50 L (both 75,000 / 1.5% and 1.6 L / 3.2% give ₹50 L).

---

## 2. Where the guide is out of date or loose (checked today)

Because this is our own team's document, we simply **fix it**. The teammate should update the PDF using this table. Our product shows the correct rule with its source.

| # | Guide says | Current position | Source | How the product shows it |
|---|---|---|---|---|
| G1 | MEIS is a scheme to recommend / track (p.4, p.6) | **MEIS ended for exports with LEO after 31 Dec 2020**; RoDTEP replaced it from 1 Jan 2021 | DGFT Trade Notice 03/2020-21 (15 Apr 2020); FIEO 8 Jan 2021 | Claim card row: "MEIS: closed for LEO after 31.12.2020 → replaced by RoDTEP" (greyed, with source chip) |
| G2 | RCMC "required only if you claim RoDTEP or duty drawback" (p.2) | **RCMC is not required for RoDTEP, RoSCTL or drawback** (post-export remission schemes). It is required for FTP authorisations (e.g. Advance Authorisation) and other FTP benefits | DGFT Trade Notice 19/2024-25 (4 Oct 2024); FTP 2023 para 2.57 | Setup checklist: RCMC asked only when an Advance Licence is on the record |
| G3 | AD code "registered on ICEGATE for each port" (p.2) | **Register once at any port and it is valid at all ports** (DG Systems Advisory 10/2022, 14 Jun 2022). New: **CBIC Circular 51/2026 (1 Dec 2026)** auto-verifies AD code / incentive bank account via bank APIs (30 banks live) | ICES Advisory 10/2022; Mumbai Customs PN 40/2025; CBIC Circ. 51/2026 | Setup checklist line: "AD code: once, all ports" |
| G4 | "12 months from shipment to file the claim and realise payment" (p.7) | (a) **Realisation: 9 months** from shipment (12 if invoiced in INR) under FEMA Export & Import Regulations 2026, in force 1 Oct 2026. (b) RoDTEP and drawback are **claimed on the shipping bill itself** (RODTEPY + statement RD001); **no change after EGM**. After EGM the scroll appears on ICEGATE and the exporter generates the e-scrip | RBI FEMA 23(R)/2026-RB; CBIC RoDTEP FAQ; Bangalore Customs PN 01/2021 | Deadline radar shows separate clocks: **SB declaration (before filing)**, LEO date (decides the rate, CBIC Circ. 55/2026), realisation (9 m), scrip generation |
| G5 | "Pre-fill the claim form" (p.6, p.8) | There is no separate RoDTEP application form. The "form" is (1) the **SB declarations** the CHA must key in, then (2) the **e-scrip generation** on ICEGATE after the scroll | CBIC RoDTEP FAQ | Our "claim form" = customs instruction sheet (pre-shipment) + scrip checklist (post-EGM) |
| G6 | A3 rates: 8471.41 RoDTEP 1.5%, drawback 3.2% | **[UNVERIFIED]** illustrative numbers; not checked against Appendix 4R or the AIR schedule | none | If we seed this example, the rates come from the official schedule or show `verified:false` |
| G7 | RoDTEP has no end date in the guide | RoDTEP is continued only **to 31 Dec 2026** (DGFT Notfn 41/2026-27); the **LEO date decides** eligibility (CBIC Circ. 55/2026, 10 Dec 2026) | see 08-SOURCES | Radar: "LEO before 31 Dec, or the RoDTEP/RoSCTL rate may be nil" |
| G8 | T-shirts are not discussed; RoDTEP is presented as the default | Chapters **61, 62, 63 garments/made-ups are under RoSCTL, not RoDTEP** | DGFT / MoT RoSCTL notifications (see 08) | Our hero shipment (T-shirts) shows **RoSCTL**, a small "domain intelligence" moment |

This table is our "domain intelligence vs document intelligence" proof. Softlink's CEO wrote that exact distinction (doc 12 §1).

---

## 3. What this changes in our plan (still valid: these come from the PS + XportPRO's real modules, not from the guide's authority)

1. **The UI speaks Xport-Pro's language:** stages 02 → 07 as the spine, with their module names (Inquiry, Inward PO, Pre-Shipment, Post-Shipment, Realisation, LC Master, Advance Licence Master, Organisation/Product Master).
2. **Planted errors = their four words** (quantity, weight, HS code, price), plus two domain extras (invoice-number mismatch → SB005; RoSCTL declaration missing).
3. **Stage 06 claim card mirrors A3's layout** (sentence on the left, "calculated from the record" table on the right, deadline, "Pre-fill?"), but with correct mechanics (G4/G5) and sourced rates.
4. **Stage 07 must answer "What did we ship to Japan last year?" verbatim.**
5. **The handoff is the "Logi-Sys Exchange" step**: our output is a structured package, not just PDFs (doc 12 §6).
6. **The Stage 03 document set must include EVD and Shipment Advice** (cheap to generate from the record; visible completeness).
