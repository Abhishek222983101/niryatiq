# 01 · Problem statement analysis: round 1 vs finale

## 1. Round-1 PS (verbatim) [CONFIRMED]
> **AI-Powered Export Documentation & Intelligence.** Scenario: AI-Based Export Compliance & Incentive Assistant. Creating an intelligent assistant to help exporters understand applicable export documentation, compliance requirements and relevant incentive schemes.

What we built for it (NiryatIQ, niryatiqai.vercel.app) was an **advisor**. You describe the product and get an HS code, the documents that apply, the schemes that apply, an incentive estimate and cited answers. There was also a 2-document cross-check (invoice vs packing list) as a side feature.

## 2. Finale PS 2 (verbatim, from `Problem statements 1-2.docx`) [CONFIRMED]
> **How might we** develop an AI-powered export documentation assistant that understands buyer orders, invoices, packing lists, supplier documents and other trade documents, extracts relevant information, identifies discrepancies and intelligently assists exporters in preparing accurate export documentation including schemes. Incentives.
>
> **Problem:** MSME exporters deal with multiple documents containing repetitive information. The same shipment information is entered across different documents, increasing the possibility of human errors, inconsistencies, delays and compliance issues. The challenge is to create an intelligent assistant **within XportPRO** that can **understand documents rather than simply store or generate them**.
>
> **Expected:**
> - AI-based extraction from PDF, Excel, scanned documents and emails
> - Automatic identification of buyer, seller, product, HS code, quantity, price, currency and shipment details
> - Intelligent comparison of purchase orders, commercial invoices, packing lists and shipping instructions
> - Identification of missing information and inconsistent quantities, weights, prices
> - AI-powered correction suggestions
> - Automatic generation of export documents from verified shipment information
> - Intelligent document repository with search and historical reference

The judge said out loud that the host platform "could be fictitious". [CONFIRMED by owner] XportPRO is in fact a real product from a Softlink group company (see 04).

## 3. What changed (the core diff)

| Axis | Round 1 | Finale | So what |
|---|---|---|---|
| Core verb | *help understand* what applies | *understand documents*, extract, compare, correct, generate | From advisor to **document-intelligence and verification engine** |
| Input | Product description, a few questions | Real documents: PDF, Excel, scans, **emails** | Multi-format ingestion is the entry ticket |
| Documents named | Generic "export documentation" | **PO, CI, PL, SI, supplier documents** | SI and PO are new; supplier documents are new and least defined |
| Output | Checklist, schemes, estimate | Discrepancies + **correction suggestions** + **generated documents** + **repository** | Generation and a historical repository are new requirements |
| Schemes | Centre of the product | One clause ("including schemes. Incentives.") | Schemes go from hero to **value multiplier**: a wrong HS or a missed declaration costs the incentive |
| Host | Standalone | **Inside XportPRO** | Must feel like a module of an exporter ERP, not a chatbot |
| Problem framing | Exporters don't know the rules | Same data retyped across documents gives errors, delays and compliance issues | **Single source of truth per shipment** is the ideology |
| Anti-goal (explicit) | none | "rather than simply store or generate them" | XportPRO already stores and generates. **Understanding is the gap.** |

**Carry-over from round 1 that still earns its place:** HS classification with reasons, the json-logic rules engine (code decides, the LLM explains), cited sources with `verified:false` honesty, incentive estimates, invoice ↔ PL cross-check, guarded LLM calls and the fixture mode.
**Not enough on its own any more:** Q&A chat, the scheme-first landing page, a 2-document check.

## 4. PS line → what a judge will test (acceptance reading)

| # | PS clause | Concretely means | Hidden depth a domain judge will probe |
|---|---|---|---|
| E1 | Extraction from PDF, Excel, scans, emails | Digital PDF text, XLSX cells, image or scanned PDF via a vision model, `.eml`/pasted email body plus attachments | Multi-page line tables; merged cells in XLSX packing lists; stamps and handwriting on scans; the PO often arrives as **email body text**, not a file |
| E2 | Identify buyer, seller, product, HS, qty, price, currency, shipment details | A canonical shipment record with per-field provenance | Buyer ≠ consignee ≠ notify party; HS 6-digit (buyer) vs 8-digit ITC-HS (India); UQC units (PCS / KGS / MTR / SET); currency vs INR at the customs-notified rate |
| E3 | Compare PO, CI, PL, SI | A cross-document field matrix (see 03) | Partial shipments (CI qty < PO qty is legitimate); Incoterm changes freight/insurance; SI drives the B/L, so an SI error becomes a B/L error, which becomes an LC discrepancy |
| E4 | Missing info, inconsistent qty / weights / prices | Rules: presence, arithmetic, cross-document equality, tolerances | Gross ≥ net; Σ cartons × pcs/carton = qty; Σ line = total; FOB = CIF − F − I; LC ±5% quantity tolerance (UCP 600 Art. 30) |
| E5 | AI correction suggestions | For each finding: which document is likely wrong, the proposed value, why, and evidence | Which document is the **authority**: PO for price and terms, PL for physical facts, LC for wording. The human approves; never edit the buyer's PO or LC |
| E6 | Generate export documents from verified info | CI, PL, SI (+ CHA handoff payload, e-invoice JSON, CoO data) from the verified record | Mandatory GST export endorsement text; LUT vs IGST; CI = PL invoice number = GSTR-1 invoice number (else **SB005**) |
| E7 | Repository, search, historical reference | Store originals, extractions, findings and approvals; search; reuse history | "Last 5 shipments to this buyer used HS 61091000 and 40 pcs/carton"; repeat-buyer autofill; audit trail |
| E8 | "including schemes, incentives" | Scheme declarations that must be on the SB at filing; estimate | RoDTEP must be claimed **in the SB** (RODTEPY + RD001), with no change after EGM; AA blocks AIR drawback; LEO date decides the rate; ends 31 Dec 2026 |

## 5. The ideology the PS is pushing (read between the lines)
1. **Enter once, verify once, reuse everywhere.** The pain is retyping. The value is one verified shipment record that every document is generated from.
2. **Understand, don't store.** Every field must be traceable to where it came from (document, page, cell) and how sure we are.
3. **Catch before handoff.** The cheapest moment to fix an error is before the CHA files the SB. Fixes cost more at each step after that (see 02 §4).
4. **Exporter-side.** Softlink already sells AI document checks to forwarders and CHAs (AI Workbench, 2 Dec 2026). XportPRO is the **exporter's** tool. The gap is the source of the data, before it reaches the CHA.
5. **Business-useful, not demo-ware.** The judges are a logistics software company and trade-federation people. They will ask: what does this save, for whom, and can it plug into Logi-Sys?

## 6. Direction (problem-level, not a solution design)
- Move the centre of gravity **from "what applies to me" to "is this shipment's paperwork right, and if not, what exactly do I fix"**.
- Treat the **shipment** (not a document, not a product) as the unit of work.
- Keep schemes, but as **checks on the documents** ("this HS on the CI drops RoDTEP from x% to 0", "RODTEPY must be on the SB instructions", "AA licence present means do not tick AIR drawback").
- Solution design waits until the owner says go.

## 7. Open questions for the organisers (ask on the floor)
1. Is there any XportPRO / Logi-Sys Exchange sample payload or field list we can align to?
2. Is a cloud LLM allowed, and is there a provided key or budget?
3. Exact judging criteria and weights for this finale; demo length?
4. Can we use pre-built code from round 1 (NiryatIQ)?
5. Which "supplier documents" do they mean: the supplier tax invoice (merchant exporter at 0.1% GST), mill test certificates, inspection certificates?
