Research brief: LogiTHON finale, Problem Statement 2

Everything here is also saved in ~/logithon-2026/docs/07-FINALE/, with sources in 08-SOURCES.md. Below it's laid out as one story, from the hackathon setup through every term we'll use while ideating.

---

1. The finale setup

- When and where: 12–13 Dec 2026, Atharva University, Malad (W). Run by Softlink Global with MSSIDC (Maharashtra Small Scale Industries Development Corporation).
- Field: 24 teams (81 students) picked from 1,120+ registrations. Two problem statements.
- Prizes per problem statement: ₹1 lakh for the winner, ₹50k for the runner-up.
- How past finals were judged: "Innovation, Execution and Impact" in 2025, and "innovation, practicality, impact potential" in 2024.
- Past juries: Amit Maheshwari (Softlink CEO), FFFAI chairs (the freight-forwarder and customs-broker federation), IIT-B faculty and AllMasters.
- Why this matters: the judges build and sell logistics software and run the trade bodies. They'll spot fake domain knowledge at once. They'll also ask how this helps their business.
- Past winners: LogiTHON 2025's compliance-checker problem was won by BITS Goa, and the route-optimiser problem by IIT-B. The IIT-B team won with real scraped data, a real algorithm (multi-objective A*) and a clean interface. That's the bar.

---

2. The problem statement: round 1 vs finale

Round 1, verbatim:

AI-Powered Export Documentation & Intelligence. Scenario: AI-Based Export Compliance & Incentive Assistant – Creating an intelligent assistant to help exporters understand applicable export documentation, compliance requirements and relevant incentive schemes.

Finale, verbatim:

How might we develop an AI-powered export documentation assistant that understands buyer orders, invoices, packing lists, supplier documents and other trade documents, extracts relevant information, identifies discrepancies and intelligently assists exporters in preparing accurate export documentation including schemes. Incentives.

Problem: MSME exporters deal with multiple documents containing repetitive information. The same shipment information is entered across different documents, increasing the possibility of human errors, inconsistencies, delays and compliance issues. The challenge is to create an intelligent assistant within XportPRO that can understand documents rather than simply store or generate them.

Expected outputs:
1. AI extraction from PDF, Excel, scanned documents and emails
2. Automatic identification of buyer, seller, product, HS code, quantity, price, currency and shipment details
3. Intelligent comparison of PO, commercial invoice, packing list and shipping instructions
4. Identification of missing information and inconsistent quantities, weights and prices
5. AI-powered correction suggestions
6. Automatic generation of export documents from verified shipment information
7. An intelligent document repository with search and historical reference

What changed

┌──────────────────┬──────────────────────────────┬────────────────────────────────────────────────────────────────────────────────┐
│                  │           Round 1            │                                     Finale                                     │
├──────────────────┼──────────────────────────────┼────────────────────────────────────────────────────────────────────────────────┤
│ What the AI does │ Explains what applies to you │ Reads your actual documents, cross-checks them, fixes them, generates new ones │
├──────────────────┼──────────────────────────────┼────────────────────────────────────────────────────────────────────────────────┤
│ Input            │ A product description        │ Real files: PDF, Excel, scans, emails                                          │
├──────────────────┼──────────────────────────────┼────────────────────────────────────────────────────────────────────────────────┤
│ Documents named  │ Generic                      │ PO, invoice, packing list, shipping instructions, supplier documents           │
├──────────────────┼──────────────────────────────┼────────────────────────────────────────────────────────────────────────────────┤
│ Output           │ Checklist, schemes, estimate │ Discrepancies, corrections, generated documents, repository                    │
├──────────────────┼──────────────────────────────┼────────────────────────────────────────────────────────────────────────────────┤
│ Schemes          │ The hero                     │ One clause; a supporting value                                                 │
├──────────────────┼──────────────────────────────┼────────────────────────────────────────────────────────────────────────────────┤
│ Where it lives   │ Standalone website           │ Inside XportPRO                                                                │
├──────────────────┼──────────────────────────────┼────────────────────────────────────────────────────────────────────────────────┤
│ Core pain        │ "I don't know the rules"     │ "I retype the same data into 6–8 documents and make mistakes"                  │
└──────────────────┴──────────────────────────────┴────────────────────────────────────────────────────────────────────────────────┘

What still carries over from NiryatIQ:
- HS classifier with reasons
- json-logic rules engine (code decides, the LLM explains)
- cited sources with verified:false honesty
- incentive maths
- invoice ↔ packing-list cross-check
- LLM guard and fixture mode

What's no longer enough:
- Q&A chat as the centre
- the scheme-first flow
- a check across only 2 documents

The ideology underneath the statement:
1. Enter once, verify once, reuse everywhere. One verified shipment record, with every document generated from it.
2. Understand, don't store. Every value is traceable to where it came from, with a confidence level.
3. Catch it before handoff to the customs agent. That's the cheapest moment to fix anything (section 13).
4. Exporter side. Softlink already sells AI to the customs-agent side.
5. Useful to the business, not a demo.

---

3. XportPRO and the Softlink ecosystem

XportPRO (xport-pro.info)

- Maker: Astrum Labs Pvt Ltd, Andheri East, founded Nov 2018. Astrum's own site says it is "a group company of Softlink Global".
- People: founder Kunal Maheshwari is now Softlink's Chief Growth Officer, and the son of CEO Amit Maheshwari. Strategic partnership since May 2020.
- Size claims: 300+ users, 98% retention, 10,000+ export invoices a year.
- Pricing: about ₹25k/yr for small exporters, ₹50k/yr for larger ones, or ₹100 per shipment.
- Who it's for: exporters, the shipper side.
- Modules: Inquiry → Inward PO → Pre-Shipment → Post-Shipment → Realisation. Masters for Organisation, Product, LC and Advance Licence. Drawback/RoDTEP tracking, MIS reports, e-signature.
- Documents it generates: quotation, order confirmation, proforma, commercial invoice, GST invoice, packing list (three variants), CoO, GSP, shipment advice, draft B/L, shipping instructions, e-way bill, e-invoice (IRN/QR), export value declaration.
- Integration: one-click transfer to the customs broker through the Logi-Sys Exchange Portal.
- The gap: it generates documents from typed data. It doesn't read the buyer's PO email, the supplier's invoice, a scanned packing list, or the forwarder's draft B/L. Nothing checks the typed data against the source documents. That's exactly the hole the finale statement names. The judge said the host "could be fictitious", but it's real, and it belongs to them.

Softlink's products (mostly forwarder and customs-agent side)

┌────────────────────────────────────────────────────────┬──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                        Product                         │                                                                               What it does                                                                               │
├────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Logi-Sys                                               │ Cloud ERP for freight forwarders and customs brokers. Receives XportPRO handoffs                                                                                         │
├────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Live IMPEX                                             │ Customs filing software. Files to ICEGATE by API; "1,000-line invoice in ~2 min"                                                                                         │
├────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ AI Workbench (launched 2 Dec 2026)                     │ On the customs agent's desk: splits a combined PDF, suggests document codes, extracts fields for the customs checklist, flags missing mandatory fields and discrepancies │
├────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Impex IQ                                               │ BI dashboards on unit price, tariff code and duty exceptions                                                                                                             │
├────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Freight Desk                                           │ Turns email RFQs into quotes                                                                                                                                             │
├────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Digital Employee                                       │ Agentic pre-alerts                                                                                                                                                       │
├────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ LogiLENS / LogiBRAIN / LogiTRACK / BoxyAI / TradeCHAIN │ Analytics, AI, tracking, blockchain documents                                                                                                                            │
└────────────────────────────────────────────────────────┴──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘

The big caution: AI Workbench already does extraction and discrepancy flags, after the documents reach the customs agent. So "we extract fields" or "we find mismatches" isn't new to these judges. What is new: the exporter's side, before handoff, working from source documents (PO, email, supplier invoice, LC), checking commercial, GST, bank and scheme rules together, and generating everything from one verified record. That makes their downstream tools work better, a business story they'll recognise.

---

4. Who's who in an export

┌───────────────────────────────────────────┬────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                  Player                   │                                                                  Role                                                                  │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Exporter / seller / shipper / beneficiary │ Our user. An MSME, either a manufacturer or a merchant exporter who buys goods from a domestic supplier and exports them               │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Buyer / importer / applicant              │ Places the PO; asks their bank for the LC. "Applicant" is the LC term                                                                  │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Consignee                                 │ Who receives the goods. Can differ from the buyer, or be "To order" under an LC                                                        │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Notify party                              │ Who the carrier tells when the goods arrive                                                                                            │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Supplier                                  │ Sells goods or inputs to the exporter domestically                                                                                     │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ CHA / customs broker                      │ Licensed agent who files the shipping bill on ICEGATE for the exporter                                                                 │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Freight forwarder                         │ Books cargo space and arranges trucks and containers. Often also the NVOCC                                                             │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Carrier / shipping line                   │ Owns the ship. Issues the master B/L and files the manifest                                                                            │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ NVOCC                                     │ A forwarder acting as carrier without owning ships. Issues the house B/L                                                               │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ CFS / ICD                                 │ Container Freight Station (near the port) or Inland Container Depot (dry port). Where containers are stuffed and customs examines them │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Customs (CBIC)                            │ Assesses the shipping bill and gives the Let Export Order                                                                              │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ DGFT                                      │ Issues the IEC, runs foreign trade policy and schemes, and the certificate-of-origin platform                                          │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ GSTN                                      │ The GST system: LUT, e-invoice, e-way bill, returns                                                                                    │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ AD bank                                   │ The exporter's bank. Handles LC documents and reports payments to RBI                                                                  │
├───────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ EPC                                       │ Export Promotion Council (AEPC for apparel, EPCH for handicrafts, EEPC for engineering …). Issues the RCMC                             │
└───────────────────────────────────────────┴────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘

---

5. One-time registrations (before any shipment)

┌───────────────────────────────┬──────────────────────────────────────────────────────────────────────────────────────────────────────────┬───────────────────────────────────────────────────────────────────────────────────────────┐
│         Registration          │                                                What it is                                                │                                     Where it shows up                                     │
├───────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ IEC                           │ 10-character Importer-Exporter Code (equal to PAN), from DGFT                                            │ Shipping bill, CoO, payment confirmation. The shipping bill is filed under it             │
├───────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ GSTIN                         │ GST registration                                                                                         │ GST invoice, e-invoice, e-way bill. The IGST refund goes to the bank account linked to it │
├───────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ AD code                       │ Bank code, registered with customs at each port                                                          │ Mandatory on the shipping bill; links the export to RBI tracking                          │
├───────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ LUT (form RFD-11)             │ Letter of Undertaking to export without paying IGST. Valid one financial year; auto-accepted with an ARN │ The invoice must carry the LUT wording                                                    │
├───────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ RCMC                          │ Membership certificate from an EPC                                                                       │ Needed for trade-policy benefits and the 0.1% supplier GST scheme                         │
├───────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ DSC                           │ Digital signature                                                                                        │ Customs document uploads, self-declared CoO                                               │
├───────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────┤
│ AA / EPCG licences (optional) │ Duty-free import licences (section 9)                                                                    │ Licence number goes on the shipping bill and changes what you can claim                   │
└───────────────────────────────┴──────────────────────────────────────────────────────────────────────────────────────────────────────────┴───────────────────────────────────────────────────────────────────────────────────────────┘

---

6. One shipment, start to finish

Example to keep in mind: a Tiruppur merchant exporter selling cotton T-shirts to a UK buyer by sea in a full container.

1. Enquiry. The buyer emails what they want, how many, and the target price.
2. Proforma invoice (PI). The exporter quotes price, Incoterm (say FOB Nhava Sheva), payment terms and validity.
3. Purchase order (PO). The buyer confirms. Very often it's just an email body or a PDF. It sets price, quantity, Incoterm, delivery date, consignee, packing and marking instructions, and whether partial shipment is allowed.
4. Letter of credit (if used). The buyer's bank issues an LC with exact wording, latest shipment date, expiry, presentation period, required documents and tolerance.
5. Sourcing. A merchant exporter buys from a supplier, who issues a tax invoice at 0.1% IGST (concessional) plus an e-way bill. A 90-day clock starts: the goods must be exported within 90 days of that invoice.
6. Commercial invoice + packing list + GST invoice. The exporter prepares them. If turnover is above ₹5 crore, the GST invoice must be registered as an e-invoice (IRN). An e-way bill is needed to move goods worth more than ₹50k to the port.
7. Booking. The forwarder books with the carrier. The booking confirmation gives the vessel and three cut-offs: SI cut-off, VGM cut-off, gate-in cut-off.
8. Shipping instructions (SI) go to the forwarder or carrier. The carrier drafts the B/L from the SI, so an error in the SI becomes an error in the B/L, which becomes an LC discrepancy.
9. The customs agent re-types the invoice and packing list into a checklist (a draft shipping bill) and sends it to the exporter to approve. This is the last cheap point to fix anything.
10. Shipping bill filed on ICEGATE. Supporting PDFs are uploaded through e-Sanchit. Scheme claims are declared here and only here.
11. Stuffing: at the factory, a CFS or an ICD. Container number, seal number and VGM (verified gross mass, required by the SOLAS convention before loading) are recorded.
12. Assessment and possible examination. Then the LEO (Let Export Order), customs' permission to load. The LEO date legally counts as the "date of export" for incentives.
13. Loading. The ship's officer gives a mate's receipt.
14. Bill of lading. Draft B/L first; the exporter checks it; then the final B/L.
15. Manifest. After sailing, the carrier files the EGM (Export General Manifest), now also called the "departure manifest". After the EGM, scheme claims on the shipping bill are frozen, and the IGST refund is processed automatically.
16. Certificate of origin. For the UK, the exporter can self-declare it on trade.gov.in to get preferential duty.
17. Bank. Documents go to the bank within 21 days of shipment and before the LC expires.
18. Payment. It must arrive within 15 months. The bank records it in EDPMS (RBI's tracking system), which generates the e-BRC (electronic bank realisation certificate).
19. Incentives. RoDTEP e-scrip and drawback are credited. DGFT matches the shipping bill's FOB value against the e-BRC.

---

7. Every document in plain words

┌─────────────────────────┬──────────────────────────┬─────────────────────────────────────────┬───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│        Document         │         Made by          │               What it is                │                                                                        Fields that matter most                                                                        │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ PO                      │ Buyer                    │ The order                               │ PO no., items, qty, unit price, currency, Incoterm, delivery date, consignee, partial shipment allowed?                                                               │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ PI                      │ Exporter                 │ Formal quote / pre-invoice              │ Same as the PO plus bank details                                                                                                                                      │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Commercial invoice (CI) │ Exporter                 │ Master commercial document; the bill to │ Invoice no. (must equal the GST invoice and GST return), IEC, GSTIN, parties, 8-digit HS, qty + UQC, prices, totals, FOB/freight/insurance split, Incoterm, GST       │
│                         │                          │  the buyer                              │ export wording, licence no., LC no.                                                                                                                                   │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Packing list (PL)       │ Exporter                 │ What's physically in each package       │ Carton numbers, contents per carton, net and gross weight, dimensions/CBM, marks, container/seal                                                                      │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ GST invoice / e-invoice │ Exporter                 │ The tax invoice, registered on the      │ Supply type "export without payment" or "with payment", recipient "URP" + country, port, INR value                                                                    │
│  (IRN)                  │                          │ government portal                       │                                                                                                                                                                       │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ e-way bill              │ Exporter                 │ GST movement permit to the port         │ Invoice no., HSN, value, vehicle                                                                                                                                      │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Shipping instructions   │ Exporter →               │ Instructions for the B/L                │ Shipper, consignee, notify party, description (LC wording), HS, packages, gross weight, CBM, container/seal, VGM, B/L type, freight prepaid or collect                │
│ (SI)                    │ forwarder/carrier        │                                         │                                                                                                                                                                       │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Customs checklist       │ Customs agent            │ Draft shipping bill for the exporter to │ Everything on the shipping bill                                                                                                                                       │
│                         │                          │  verify                                 │                                                                                                                                                                       │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Shipping bill (SB)      │ Customs agent, on        │ The export customs declaration          │ IEC, AD code, invoice table ("nature of contract" FOB/CIF/CF/CI, freight, insurance), item table (RITC 8-digit code, UQC, qty, price, scheme code, drawback serial,   │
│                         │ ICEGATE                  │                                         │ RoDTEP yes/no, IGST status LUT or paid, licence, supplier details)                                                                                                    │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ B/L                     │ Carrier/NVOCC            │ Receipt + contract + title to the goods │ On-board date, ports, description, packages, freight prepaid/collect, number of originals                                                                             │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ CoO                     │ Exporter → DGFT/chamber  │ Proves where the goods were made        │ 6-digit HS, origin criterion, invoice no. + date                                                                                                                      │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ LC                      │ Buyer's bank             │ Bank's promise to pay if the documents  │ Amount ± tolerance, latest shipment date, expiry, presentation period, ports, exact goods wording, required documents                                                 │
│                         │                          │ comply                                  │                                                                                                                                                                       │
├─────────────────────────┼──────────────────────────┼─────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Supplier tax invoice    │ Supplier                 │ Domestic purchase (0.1% GST for         │ Supplier GSTIN, invoice no./date (both go on the shipping bill), HSN, qty                                                                                             │
│                         │                          │ merchant exporters)                     │                                                                                                                                                                       │
└─────────────────────────┴──────────────────────────┴─────────────────────────────────────────┴───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘

B/L variants:
- master B/L (from the carrier) vs house B/L (from the NVOCC)
- original (paper title) vs seaway bill (no title) vs telex release (originals surrendered at origin)
- clean vs claused (the carrier noted damage)

---

8. Which document is right when they disagree

This is the heart of "correction suggestions": you can't suggest a fix unless you know which document is the authority.

┌──────────────────────────────────────────┬────────────────────────────────────────────────────────────────────────────────────┬─────────────────────────────────────────────────────────┐
│                  Field                   │                                  Source of truth                                   │                     Must follow it                      │
├──────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Price, currency, Incoterm, payment terms │ PO (or the LC if it amends terms)                                                  │ PI, CI, shipping bill                                   │
├──────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Ordered qty, delivery date               │ PO                                                                                 │ CI (can be less if partial shipment is allowed)         │
├──────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Shipped qty, packages, weights, marks    │ Packing list, the physical count (our assumption)                                  │ CI, SI, shipping bill, B/L                              │
├──────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Goods description wording                │ LC under an LC (the invoice must "correspond", UCP 600 Art. 18c); otherwise the PO │ CI; other documents can be general but mustn't conflict │
├──────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Parties                                  │ PO / LC                                                                            │ Everything                                              │
├──────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ 8-digit HS code                          │ The exporter's own classification. The buyer's 6-digit code is only a hint         │ CI, shipping bill, CoO (6-digit), e-invoice             │
├──────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Invoice no./date                         │ GST invoice                                                                        │ CI, shipping bill, GST return Table 6A, e-way bill, CoO │
├──────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Vessel, ports, on-board date             │ Booking / B/L                                                                      │ SI, shipping bill, CoO                                  │
├──────────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
│ Supplier GSTIN + invoice no.             │ Supplier invoice                                                                   │ Shipping bill                                           │
└──────────────────────────────────────────┴────────────────────────────────────────────────────────────────────────────────────┴─────────────────────────────────────────────────────────┘

03-DOCUMENT-FIELD-MAP.md has the full 12-document × 20-field agreement matrix.

---

9. The money concepts

Incoterms 2020: who pays freight and insurance, and where risk passes

- E/F terms (EXW, FCA, FAS, FOB): the buyer pays the main freight.
- C terms (CFR, CIF, CPT, CIP): the seller pays freight (and insurance for CIF/CIP), but risk passes at loading.
- D terms (DAP, DPU, DDP): the seller carries cost and risk to destination. Under DDP the seller even pays import duty.
- Sea-only terms: FOB, CFR, CIF and FAS. For containers the ICC recommends FCA, CPT and CIP, but Indian exporters still say "FOB" all the time.
- CIF insurance: at least ICC (C) cover. CIP: ICC (A) all-risks. Insured value is 110%.
- Why it matters: Indian customs and every incentive work on FOB value. On a CIF invoice, the customs agent subtracts freight and insurance to get FOB. Overstate freight and you lose incentive; understate it and customs asks questions.
- Payment is different: the bank expects the full invoice value (CIF if you sold CIF) to be paid.
- Consistency check: CIF/CFR means freight should show prepaid on the SI and B/L; FOB/FCA means collect.

GST on exports

Exports are "zero-rated". There are two routes:
1. Under LUT: no IGST charged. The invoice must say "SUPPLY MEANT FOR EXPORT UNDER BOND OR LETTER OF UNDERTAKING WITHOUT PAYMENT OF IGST". You claim back unused input credit.
2. With IGST paid: the invoice says "SUPPLY MEANT FOR EXPORT ON PAYMENT OF IGST". You get the IGST refunded automatically.

Other GST rules:
- Instead of a buyer GSTIN, the export invoice must show the recipient's name and address, delivery address and destination country.
- e-invoice (IRN) is mandatory if aggregate turnover exceeds ₹5 crore, including exports.
- e-way bill is needed above ₹50k for the trip to the port.
- Under LUT, goods must actually be exported within 3 months of the invoice, or the IGST becomes payable with interest.

IGST refund and the SB error codes

Customs automatically matches the shipping bill against GST return Table 6A.

┌───────┬───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Code  │                                                                                                                      Meaning                                                                                                                      │
├───────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ SB000 │ OK                                                                                                                                                                                                                                                │
├───────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ SB001 │ Invalid shipping bill details                                                                                                                                                                                                                     │
├───────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ SB002 │ EGM not filed                                                                                                                                                                                                                                     │
├───────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ SB003 │ GSTIN mismatch                                                                                                                                                                                                                                    │
├───────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ SB004 │ Duplicate                                                                                                                                                                                                                                         │
├───────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ SB005 │ Invoice number mismatch between the shipping bill and the GST return. CBIC calls it "the most common error"; it usually happens when exporters keep two invoice series. Fixing it after the EGM costs ₹1,000 per shipping bill through an officer │
├───────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ SB006 │ Gateway EGM missing                                                                                                                                                                                                                               │
└───────┴───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘

A shipping bill can't be amended after the EGM.

---

10. Schemes and incentives

┌───────────────────┬──────────────────────────────────────────────────────────────────────────┬─────────────────────────────────────────────────────────┬─────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│      Scheme       │                              What it gives                               │                    How it's claimed                     │                                                  Key rules                                                  │
├───────────────────┼──────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│                   │ Refunds hidden taxes (fuel, electricity duty, mandi tax, stamp duty) as  │ Only on the shipping bill at filing: "RODTEPY" code +   │ Rates by 8-digit HS in Appendix 4R (normal) / 4RE (AA, EOU, SEZ). Valid only to 31 Dec 2026 (DGFT           │
│ RoDTEP            │ a % of FOB, with a per-unit cap. Paid as an e-scrip in the ICEGATE       │ declaration "RD001" per item. No change after the EGM.  │ Notification 41/2026-27). The LEO date decides the rate (CBIC Circular 55/2026, 10 Dec 2026). Not for goods │
│                   │ ledger, usable for import duty or sellable                               │ No claim means nothing                                  │  made in a bonded warehouse (MOOWR), deemed exports or SEZ supplies                                         │
├───────────────────┼──────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ RoSCTL            │ RoDTEP's version for apparel and made-ups (chapters 61, 62, 63)          │ Scheme code on the shipping bill                        │ Reported to end the same date                                                                               │
├───────────────────┼──────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Duty drawback     │ Refunds customs duty paid on imported inputs                             │ Drawback schedule serial number on the shipping bill    │ All Industry Rates (AIR) in Notification 77/2023; brand rate if AIR doesn't fit. Not allowed with Advance   │
│ (DBK)             │                                                                          │                                                         │ Authorisation, EOU or SEZ. Can be claimed together with RoDTEP                                              │
├───────────────────┼──────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Advance           │                                                                          │                                                         │ Export within 18 months, ≥15% value addition, input norms (SION). Blocks AIR drawback; RoDTEP drops to the  │
│ Authorisation     │ Import inputs free of duty, IGST and cess                                │ DGFT application; licence no. on the shipping bill      │ lower 4RE rate                                                                                              │
│ (AA)              │                                                                          │                                                         │                                                                                                             │
├───────────────────┼──────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ EPCG              │ Import machinery at zero duty                                            │ DGFT application; licence no. on the shipping bill      │ Export 6× the duty saved within 6 years (half by year 4), plus keep up your average exports. Doesn't block  │
│                   │                                                                          │                                                         │ drawback or RoDTEP                                                                                          │
├───────────────────┼──────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ LUT / IGST refund │ No GST cost on exports                                                   │ See section 9                                           │ —                                                                                                           │
├───────────────────┼──────────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Preferential CoO  │ Lower import duty for the buyer under a trade agreement                  │ trade.gov.in                                            │ Section 11                                                                                                  │
└───────────────────┴──────────────────────────────────────────────────────────────────────────┴─────────────────────────────────────────────────────────┴─────────────────────────────────────────────────────────────────────────────────────────────────────────────┘

What this means for us: scheme benefits are won or lost at the shipping bill, which is built from our documents. A wrong HS on the invoice means the wrong rate. A missing RODTEPY instruction means the claim is lost. An AA licence plus a drawback tick means a wrong claim. So schemes are document checks that protect money, not a separate calculator.

---

11. Certificate of origin and trade agreements

- Non-preferential CoO: proves origin only, issued by chambers of commerce.
- Preferential CoO: under a trade agreement (FTA), it gets the buyer lower duty. Since Jan 2025 all of them go through DGFT's Trade Connect eCoO 2.0 (trade.gov.in).
- India–UK CETA, in force since 15 Jul 2026. Two routes:
  - self-declaration by the exporter (DSC mandatory; auto-approved; QR code; no fee)
  - issue by an authorised agency
- CETA details:
  - No proof of origin is needed for consignments under £1,000.
  - Records must be kept 5 years.
  - The CoO template has exporter, producer and importer; IEC; 6-digit HS; description; invoice no. + date; and origin criterion: WO (wholly obtained), PE (made only from originating materials) or PSR (meets the product-specific rule).
- Other agreements your friend listed as in force: UAE, Australia, ASEAN, Japan, Korea, Mauritius and EFTA. These are plausible but not verified by me. The India–EU "signature 16 Dec" claim is unverified, so don't say it on stage.
- Never promise "0% duty". Say "eligible if origin rules are met".

---

12. Letters of credit (UCP 600)

- An LC is the bank's promise to pay the exporter if the documents comply. The bank checks the paperwork, not the goods.
- Rules: UCP 600 sets the rules. ISBP 821 is the banks' practice guide for applying them.
- Art. 14d: data in documents "need not be identical, but must not conflict". That's the right standard; not every spelling difference is fatal.
- Art. 14c: present within 21 days of shipment and before expiry.
- Art. 18c: the invoice description must correspond to the LC. Other documents can describe the goods in general terms.
- Art. 30: ±5% quantity tolerance unless quantity is stated in packages or units; "about" means ±10%.
- Size of the problem: ICC says 65–80% of document sets are refused on first presentation. That doesn't always mean no payment, but it does mean discrepancy fees, delay, and leverage for the buyer to renegotiate.
- Where refusals come from:
  - conflicting data between documents (the #1 cause)
  - missing documents
  - description not matching the LC
  - wrong ports
  - on-board notation errors
  - late shipment or presentation
- Which documents fail most:
  - An Estonian study found the invoice discrepant in ~90% of discrepant sets, the packing list ~85% and the transport document ~70%.
  - ICC commentary says beneficiary-made documents (bill of exchange, invoice, packing list) alone account for 27.7% of discrepancies.

---

13. Why "before handoff": the error-cost ladder

┌───────────────────────────────────────────────────────────┬──────────────────────────────────────────────────────────────────┬─────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                         Caught at                         │                               Fix                                │                                                  Cost                                                   │
├───────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Our own documents, before the customs agent               │ Edit                                                             │ ~nothing                                                                                                │
├───────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Customs checklist, before the shipping bill number exists │ The agent re-types                                               │ Hours of back-and-forth                                                                                 │
├───────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ After filing, before LEO                                  │ Amendment approved by a customs officer (AC/DC)                  │ Delay; the container waits, so demurrage (port storage) and detention (container rent) charges build up │
├───────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ After LEO / EGM                                           │ Section 149 post-clearance amendment (documentary evidence only) │ Weeks; RoDTEP can't be added                                                                            │
├───────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ IGST refund failure (SB005)                               │ Officer interface                                                │ ₹1,000 per shipping bill + delayed refund                                                               │
├───────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Wrong HS / scheme code                                    │ Amendment or appeal                                              │ Wrong incentive; there's even Dec 2026 tribunal (CESTAT) litigation over scheme-code changes            │
├───────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ LC discrepancy                                            │ Re-present / ask the buyer to waive                              │ Fees, delay, price pressure                                                                             │
├───────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Payment not matched                                       │ EDPMS follow-up                                                  │ Bank caution list; incentives not validated                                                             │
└───────────────────────────────────────────────────────────┴──────────────────────────────────────────────────────────────────┴─────────────────────────────────────────────────────────────────────────────────────────────────────────┘

Deadlines to track:
- LUT: 3 months
- supplier 0.1% scheme: 90 days
- SI, VGM and gate-in cut-offs
- bank presentation: 21 days
- payment: 15 months (RBI, Nov 2025; it was 9)
- RoDTEP: rate by LEO date, scheme ends 31 Dec 2026
- AA: 18 months
- EPCG: 6 years

---

14. "Supplier documents" (named in the statement, missed by your friend)

For a merchant exporter buying from a domestic supplier under the 0.1% IGST scheme (Notifications 40/41-2017):
- The supplier issues a tax invoice at 0.1% IGST (inter-state) or 0.05% + 0.05% (intra-state).
- The exporter must have an RCMC. It places a written PO at the concessional rate, with a copy to the supplier's GST officer.
- Goods go directly to the port or a registered warehouse.
- Export within 90 days of the supplier invoice. If not, the supplier owes the full GST plus interest.
- The shipping bill must show the supplier's GSTIN + invoice number. If the customs agent misses this, the concession is void.
- After export, the exporter sends the supplier a shipping bill copy plus proof of EGM.
- Quantity and description on the supplier invoice must line up with the export documents.

Other supplier documents: test or mill certificates and inspection certificates (quality and spec proof, sometimes required by an LC), and the supplier's e-way bill. Open question for the organisers: which ones they mean.

---

15. Data standards (so our schema isn't homemade)

- UN/CEFACT Buy-Ship-Pay Reference Data Model: the UN model of order → shipment → consignment → consignment item. Its rules:
  - one PO has one buyer and one seller
  - a shipment can merge lines from several POs
  - each consignment item has exactly one tariff code
- ICC DSI Key Trade Documents & Data Elements (2024): a glossary of the shared fields across the main trade documents, based on the UN Trade Data Element Directory (ISO 7372).
- WCO Data Model v4: customs' data dictionary.
- UN/LOCODE: 5-character port codes. INNSA = Nhava Sheva, INMUN = Mundra, INBOM = Mumbai, GBFXT = Felixstowe, DEHAM = Hamburg. Normalise ports before comparing.
- UQC: GST/customs unit codes such as PCS, NOS, KGS, MTR, SET and PRS. A unit mismatch is a classic customs query.

---

16. How good document AI actually is (2025–26 research)

┌───────────────────────────────────────────────────────────────────────────────────┬───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                      Finding                                      │                                                                  Number                                                                   │
├───────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Sending the image straight to a vision model beats OCR → markdown (Docling) → LLM │ Scanned invoices 92.7% vs 64%; clean invoices 96.5% vs ~85% (IEEE BigData 2025)                                                           │
├───────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Very long tables (1,000+ rows) break one-shot vision models                       │ < 10%; chunked or agentic extractors ~95% (ExtractBench 2026)                                                                             │
├───────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Small open model on logistics documents                                           │ Qwen2.5-VL-7B fine-tuned: 85.4% document-level                                                                                            │
├───────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Production-safe auto-acceptance                                                   │ 73% of fields auto-accepted at < 1% wrong-accept rate, using rules + vision-model correction + scoring on 11,253 real invoices (ACM 2026) │
├───────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Weak spots                                                                        │ Tax amounts, currency formats, multi-line descriptions (~60%); IDs where O and 0 get confused                                             │
└───────────────────────────────────────────────────────────────────────────────────┴───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘

Takeaway: extraction alone is right about 85–95% of the time per field. The other 5–15% is why cross-document rules, confidence scores, evidence and human approval are the product itself.

---

17. Your friend's research, scored

I graded every claim on evidence quality, fit to the finale statement, whether it's still current, and risk if wrong on stage.

Keep (about 75%):
- mission as a "verification co-pilot"
- the 10 engineering rules: the LLM extracts and code decides; every field carries provenance; never invent values; a human approves; generation is gated; rates are dated data; Decimal for money; document text is data, not instructions
- the pipeline
- extracting each document separately before comparing
- severity levels
- most rules (M01, M03, M04, X01–X06, H01, H02, R01, D01, V01, L01)
- the LC "must not conflict" nuance
- schemes declared before filing
- AA blocks drawback
- "report measured numbers only"

Correct:
1. "XportPRO ownership unverified." Wrong. It's a Softlink group company.
2. AI Workbench overlap is bigger than it says: it also flags discrepancies.
3. Carton maths (M02) as a blocker is too harsh, because mixed cartons are common. Make it a warning unless the packing list total ≠ invoice quantity.
4. RoDTEP evidence upgraded from "reported" to confirmed (DGFT notification + CBIC circular).
5. Trade-agreement list: UK confirmed; EU unverified.

Missing (11 checks to add):
- invoice-number consistency to prevent SB005
- UQC consistency
- LUT wording vs IGST
- e-invoice and e-way bill thresholds
- the merchant-export supplier GSTIN and 90-day rule
- supplier quantity ≥ exported quantity
- Incoterm vs freight prepaid/collect
- container/seal on the packing list vs the SI
- invoice description vs the LC
- the customs checklist ↔ verified record diff

Also missing, not as checks:
- the email-as-PO case
- the draft B/L check
- exchange rate
- the 15-month payment window
- CBAM

Schema gaps:
- UQC, packages, marks, container/seal, vessel
- "nature of contract"
- exchange rate, IRN, LEO date
- a supplier block, an SI block, LC wording
- scheme intent per line
- provenance per field (the rules say so, but the schema doesn't show it)

Stack conflict: it proposes Python/FastAPI. We already have tested, deployed Next.js/TypeScript (42 tests, 9 live routes). That's a deliberate decision for later.

---

18. Numbers we're allowed to quote

Sourced, from 07-METRICS.md:
- 65–80% of LC presentations refused (ICC)
- invoice is the most discrepant document
- SB005 is the most common IGST error
- ₹1,000 per shipping bill to fix it
- an undeclared RoDTEP claim is lost
- 15-month payment window
- XportPRO's 300+ users and 10k invoices (vendor claim)

Not found, so don't quote: % of shipping bills amended, demurrage cost per error, hours per shipment. We could ask mentors on the floor and label it "practitioner estimate".

What we'll measure ourselves (10 metrics):
- field accuracy by format
- line-item recall
- planted-error recall
- false blockers on clean sets
- correction accuracy
- generation fidelity
- time vs manual
- auto-accept coverage at ≤ 1% error
- scheme-rule accuracy
- cost and latency

---

19. Still unknown (ask the organisers)

1. Any XportPRO or Logi-Sys Exchange sample payload or field list?
2. Is a cloud LLM allowed? Is a key provided?
3. Judging criteria, weights and demo length for this finale?
4. Can we reuse round-1 code?
5. Which "supplier documents" do they mean?

Also pending from you: the team split, whether we have internet on site, and the LLM provider/budget.

---

Acronym cheat sheet

┌───────────────────────────────────┬─────────────────────────────────────────────────┐
│              Acronym              │                     Meaning                     │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ PO                                │ Purchase order                                  │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ PI                                │ Proforma invoice                                │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ CI                                │ Commercial invoice                              │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ PL                                │ Packing list                                    │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ SI                                │ Shipping instructions                           │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ SB                                │ Shipping bill                                   │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ B/L, MBL, HBL                     │ Bill of lading, master B/L, house B/L           │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ AWB                               │ Air waybill                                     │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ CoO                               │ Certificate of origin                           │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ LC                                │ Letter of credit                                │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ CHA                               │ Customs agent / broker                          │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ NVOCC                             │ Non-vessel carrier                              │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ CFS / ICD                         │ Port-side / inland container depot              │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ IEC                               │ Exporter code                                   │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ AD code                           │ Bank code                                       │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ LUT                               │ No-IGST undertaking                             │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ RCMC                              │ Export council membership                       │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ DSC                               │ Digital signature                               │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ HS / HSN / ITC-HS / RITC / CTH    │ Product codes (6-digit world, 8-digit India)    │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ UQC                               │ Unit code                                       │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ FOB / CIF / CFR / FCA / EXW / DDP │ Incoterms                                       │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ IRN                               │ e-invoice number                                │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ ICEGATE / ICES                    │ Customs portal / customs system                 │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ e-Sanchit                         │ Customs document upload                         │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ LEO                               │ Let Export Order                                │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ EGM                               │ Export manifest                                 │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ VGM                               │ Verified container weight                       │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ EDPMS / e-BRC                     │ RBI export tracking / payment certificate       │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ RoDTEP / RoSCTL / DBK             │ Tax refund / apparel tax refund / duty drawback │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ AA / EPCG                         │ Duty-free input / machinery licences            │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ SION                              │ Input norms                                     │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ AIR                               │ All Industry Rate                               │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ MOOWR                             │ Bonded manufacturing                            │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ SEZ / EOU                         │ Export zones/units                              │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ CETA                              │ India–UK trade agreement                        │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ UCP 600 / ISBP 821                │ LC rules                                        │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ UN/LOCODE                         │ Port codes                                      │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ CBAM                              │ EU carbon border tax                            │
├───────────────────────────────────┼─────────────────────────────────────────────────┤
│ FEMA                              │ Foreign exchange law                            │
└───────────────────────────────────┴─────────────────────────────────────────────────┘

Whenever you want to start, my suggested first question for ideating is: what is the single verified shipment record, and which document fills which part of it? The rest of the design follows from that answer.
