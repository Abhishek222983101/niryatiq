# 02 · The Indian export flow: who makes which document, when, and what errors cost

Sea FCL export from an Indian MSME, the most common case. Air follows the same logic with an AWB instead of a B/L.
Sources: APEDA, Mumbai Customs Zone III, DGFT HTE, ICEGATE manual, Mumbai Port chart, CBIC IGST guide (see 08).

## 1. One-time setup (before any shipment)

| Registration | Issued by | Why it matters on documents |
|---|---|---|
| **IEC** (Importer-Exporter Code, 10 chars, = PAN) | DGFT | Mandatory on the SB, CoO and e-BRC. The SB is filed under the exporter's IEC |
| **GSTIN** | GSTN | On the GST export invoice, e-invoice, e-way bill; IGST refund goes to the GSTIN-linked bank account |
| **AD code** registered with each port's customs | Exporter's bank → ICEGATE | Required on the SB; links export proceeds to EDPMS |
| **LUT** (Form GST RFD-11), valid one financial year | GST portal (auto ARN) | Lets you export without paying IGST; the invoice must carry the LUT endorsement |
| **RCMC** (Registration-cum-Membership Certificate) | Export Promotion Council (AEPC, EPCH, EEPC …) | Needed for FTP benefits and for the 0.1% merchant-export GST scheme |
| **DSC** (digital signature) | CA | e-Sanchit uploads, self-declared CoO, ICEGATE |
| Optional: **Advance Authorisation / EPCG** licences | DGFT RA | Licence number goes on the SB; changes which incentives you may claim |

## 2. The shipment flow

```mermaid
flowchart TD
  A[Buyer enquiry / RFQ<br/>email] --> B[Quotation / Proforma Invoice<br/>exporter]
  B --> C[Purchase Order<br/>buyer]
  C --> C2{LC terms?}
  C2 -->|LC| LC[Letter of Credit<br/>buyer's bank → exporter's bank]
  C2 -->|Advance / DP / DA| D
  LC --> D[Order acceptance + production<br/>supplier invoices if merchant exporter]
  D --> E[Commercial Invoice + Packing List<br/>+ GST export invoice / e-invoice IRN<br/>exporter]
  E --> F[Booking with carrier or forwarder<br/>booking confirmation: vessel, cut-offs]
  F --> G[Shipping Instructions SI<br/>exporter → forwarder / carrier]
  E --> H[Docs to CHA: CI, PL, SI, licences,<br/>scheme declarations, KYC / authority letter]
  H --> I[CHA prepares SB checklist<br/>exporter verifies & approves]
  I --> J[Shipping Bill filed on ICEGATE<br/>+ e-Sanchit uploads]
  F --> K[Container stuffing: factory / CFS / ICD<br/>e-way bill to port, VGM]
  J --> L[Assessment, examination<br/>LEO: Let Export Order]
  K --> L
  L --> M[Loaded on vessel<br/>Mate's receipt]
  G --> N[Draft B/L from SI → exporter checks → final B/L<br/>carrier / NVOCC]
  M --> N
  M --> O[EGM / departure manifest<br/>carrier files]
  O --> P[IGST refund auto-validated vs GSTR-1<br/>RoDTEP / drawback credited]
  N --> Q[Docs to bank within 21 days<br/>LC presentation or collection]
  Q --> R[Payment realised ≤ 9 months<br/>EDPMS → e-BRC]
  R --> S[DGFT links SB FOB with e-BRC<br/>incentive validation]
  E --> T[CoO: preferential via trade.gov.in<br/>or non-preferential via chamber]
  T --> Q
```

### Step table

| # | Step | Who acts | Document(s) produced | Key data born here |
|---|---|---|---|---|
| 1 | Enquiry | Buyer | Email / RFQ | Product, qty, target price, destination |
| 2 | Offer | Exporter | Quotation, **Proforma Invoice (PI)** | Price, Incoterm, payment terms, validity |
| 3 | Order | Buyer | **Purchase Order (PO)** (often an email body or PDF) | **Authority for price, qty, Incoterm, delivery date, buyer/consignee** |
| 4 | Payment security | Buyer's bank | **Letter of Credit** (MT700) if LC | Exact wording, latest shipment date, expiry, presentation period, required documents, ports, tolerance |
| 5 | Sourcing (merchant exporter) | Supplier | **Supplier tax invoice** (0.1% IGST / 0.05+0.05%), e-way bill, test or inspection certificates | Supplier GSTIN + invoice no. (must go on the SB), description, qty; **90-day export clock** |
| 6 | Pre-shipment documents | Exporter | **Commercial Invoice (CI)**, **Packing List (PL)** or invoice-cum-PL, **GST export invoice** (+ **e-invoice IRN** if turnover > ₹5 cr), **e-way bill** if > ₹50k to port | Invoice no. (must equal GSTR-1), lines, HS, qty, UQC, weights, packages, marks, FOB/CIF split |
| 7 | Booking | Exporter / forwarder → carrier | Booking confirmation | Vessel/voyage, **SI cut-off, VGM cut-off, gate-in cut-off** |
| 8 | Shipping instructions | Exporter → forwarder / carrier | **SI** | Shipper, consignee, notify, description, HS, packages, weights, container/seal, B/L type, freight prepaid/collect. **The carrier drafts the B/L from it** |
| 9 | Customs prep | CHA (customs broker) | **SB checklist** (draft) | CHA re-keys CI/PL into ICES. **The exporter must verify before filing** |
| 10 | Filing | CHA on ICEGATE | **Shipping Bill** + e-Sanchit IRN/DRN | IEC, AD code, invoice table, item table (RITC 8-digit, UQC, FOB), **scheme codes: DBK serial, RODTEPY/N + RD001, AA/EPCG licence, IGST status LUT/P** |
| 11 | Physical | Forwarder / CFS / ICD | Stuffing report, VGM, e-way bill | Container no., seal no., VGM |
| 12 | Clearance | Customs | **LEO (Let Export Order)** | **LEO date = date of export for FTP benefits and RoDTEP rate** (Circ. 55/2026) |
| 13 | Loading | Terminal / carrier | Mate's receipt | On-board date |
| 14 | Transport doc | Carrier / NVOCC | **Draft B/L → B/L** (MBL/HBL; original / seaway / telex) | On-board date, ports, description, packages. Must match the LC |
| 15 | Manifest | Carrier | **EGM / departure manifest** | Closes the export; **SB scheme claims frozen after EGM**; starts the IGST refund |
| 16 | Origin | Exporter → DGFT / chamber | **CoO** (preferential: trade.gov.in; UK CETA allows self-declaration) | HS 6-digit, origin criterion, invoice no./date |
| 17 | Banking | Exporter → AD bank | Document set (bill of exchange, CI, PL, B/L, CoO, insurance) | Within 21 days (UCP 600 Art. 14c) and within LC validity |
| 18 | Realisation | AD bank | EDPMS entry → **e-BRC** | Realised value vs SB value |
| 19 | Incentives | ICEGATE / DGFT | RoDTEP e-scrip, drawback credit, IGST refund | Computed on SB **FOB** |

## 3. Who owns which data (the authority rule)
When documents disagree, **which one is right?** [SECONDARY, from ISBP and CHA practice; ASSUMED where marked]

| Field family | Authority (source of truth) | Copies that must follow |
|---|---|---|
| Price, currency, Incoterm, payment terms | **PO** (or the amended PO / LC) | PI, CI, SB (nature of contract), LC docs |
| Ordered qty, delivery date | **PO** | CI (may be less if partial), SI |
| Shipped qty, packages, weights, marks | **PL** (physical reality) [ASSUMED: the warehouse count wins] | CI qty, SI, SB, B/L, VGM |
| Goods description wording | **LC** if LC (the CI must correspond to it, Art. 18c); else PO | CI; other documents may be general but must not conflict (Art. 14e) |
| Buyer / consignee / notify party | **PO / LC** | CI, SI, B/L, CoO |
| HS code (8-digit ITC-HS) | **Exporter's classification decision** (not the buyer's 6-digit code) | CI, SB (RITC), CoO (6-digit), e-invoice HSN |
| Invoice no. / date | **GST invoice** | CI, SB invoice table, GSTR-1 Table 6A, e-way bill, CoO |
| Ports, vessel, on-board date | **Booking / B/L** | SI, SB, CoO, LC presentation |
| Supplier GSTIN + invoice no. | **Supplier tax invoice** | SB (mandatory for the 0.1% scheme) |

## 4. The cost of an error rises at each step (why "before handoff" matters)

| Caught at | How to fix | Cost / consequence | Source |
|---|---|---|---|
| Before the CHA checklist | Edit your own document | ~0 | [ASSUMED] |
| At checklist, before SB no. | CHA re-keys | Hours of back-and-forth | exportcrm.in |
| After SB filed, before LEO | Amendment with AC/DC approval | Delay, possible examination; container waits → **demurrage/detention** | Mumbai Customs |
| After LEO / after EGM | **Section 149** post-clearance amendment, documentary evidence only | Weeks; **RoDTEP claim can't be added after EGM** | Bangalore Customs PN 01/2021 |
| IGST refund mismatch (SB005, invoice no.) | Officer interface, PN 10/2021 | **₹1,000 per SB** fee + refund delay; "the most common error" | CBIC IGST guide; Bangalore Air PN 10/2021 |
| Wrong HS on SB | Amendment or appeal | Wrong incentive rate; CESTAT litigation exists over scheme-code changes | caclubindia CESTAT Mumbai Dec 2026 |
| LC document discrepancy | Re-present or ask the buyer to waive | Discrepancy fee per presentation, payment delay, buyer leverage to renegotiate; **65–80% of first presentations refused** | ICC TA Briefing No. 3 |
| Realisation not matched | EDPMS follow-up | Bank caution list; incentives not validated | RBI Master Direction |

## 5. Key timing rules (encode these as data, with dates)
- LUT: one financial year; goods must be exported within 3 months of the invoice (Rule 96A).
- Merchant export 0.1% supplies: export within **90 days** of the supplier invoice.
- SI cut-off < VGM cut-off < gate-in cut-off < vessel ETD (carrier-specific).
- Bank presentation: ≤ 21 days after shipment and before LC expiry (UCP 600 Art. 14c).
- Realisation: **9 months** from the date of shipment, or 12 months if invoiced or settled in INR (FEMA 23(R)/2026-RB, in force 1 Oct 2026, as amended 22 Sep 2026). Unrealised more than 1 year past the due date means further exports only against full advance or an irrevocable LC (Reg. 13).
- RoDTEP / RoSCTL: rate by **LEO date**; scheme valid to **31 Dec 2026**.
- Advance Authorisation: export obligation within 18 months; EPCG: 6× duty saved within 6 years.
- Records for CETA origin: keep for 5 years.
