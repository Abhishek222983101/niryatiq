# 04 · XportPRO and the Softlink ecosystem: where the assistant would live

## 1. XportPRO = Xport-Pro (xport-pro.info) [OBSERVED / CONFIRMED]
- **Maker:** Astrum Labs Pvt Ltd, 103 Satellite Silver, Andheri East, Mumbai; founded Nov 2018. astrumlabs.co describes itself as "**a group company of Softlink Global**".
- **People:** founder Kunal Maheshwari, now Chief Growth Officer at Softlink Global (CEO Amit Maheshwari, a past LogiTHON juror). Strategic partnership with Softlink since May 2020; 100 customers by Oct 2021 (YourStory).
- **Claims on its site:** 300+ active users, 98% retention, **10,000+ export invoices generated a year**, 24×7 support.
- **What it is:** cloud **export-documentation and management software for exporters** (the shipper side, not the forwarder side).
- **Modules:** Inquiry → Inward PO → **Pre-Shipment** → **Post-Shipment** → **Realisation**; Advance Licence master; LC master; Organisation and Product masters; user permissions; e-signature; MIS reports; Drawback / MEIS / RoDTEP tracking.
- **Documents it generates:** Quotation, Order Confirmation, Proforma, Commercial Invoice, GST Invoice, Packing List, Invoice-cum-PL, Detailed PL, CoO, GSP, Shipment Advice, Draft B/L, **Shipping Instructions**, e-Way bill, **e-Invoice (IRN/QR)**, Export Value Declaration.
- **Integration:** "one-click data transfer to your customs broker" via the **Logi-Sys Exchange Portal**, so the exporter's data flows into Softlink's CHA/forwarder ERP (Logi-Sys + Live IMPEX → ICEGATE).
- **Pricing:** ~₹25k/yr (micro/small), ~₹50k/yr (medium/large), or ₹100 per shipment.

**The gap, in the PS's own words:** XportPRO *stores and generates* documents from **typed** data. It does not *understand* incoming documents: the buyer's PO PDF or email, the supplier's invoice, a scanned PL, the forwarder's draft B/L. So staff still retype, and nothing checks the typed data against the source documents. That is the hole the finale asks us to fill.

## 2. The Softlink ecosystem map

```mermaid
flowchart LR
  subgraph Exporter side
    X[XportPRO<br/>exporter ERP<br/>Astrum Labs]
    AI[(Assistant inside XportPRO<br/>the PS 2 brief)]
  end
  subgraph Forwarder / CHA side - Softlink
    LS[Logi-Sys ERP<br/>forwarders, CHAs]
    LI[Live IMPEX<br/>customs filing]
    WB[AI Workbench<br/>doc split + extract +<br/>checklist + discrepancy]
    LL[LogiLENS / LogiBRAIN<br/>analytics, AI]
    IQ[Impex IQ<br/>BI, exceptions]
    FD[Freight Desk<br/>email RFQ → quote]
    DE[Digital Employee<br/>agentic pre-alerts]
  end
  G[ICEGATE<br/>CBIC]
  B[Bank / EDPMS]
  D[DGFT<br/>trade.gov.in]
  X -- Logi-Sys Exchange Portal --> LS
  AI -.verifies before handoff.-> X
  LS --> LI --> G
  WB --- LS
  G --> D
  X --> B
```

| Product | Side | What it does | Relevance to us |
|---|---|---|---|
| **Logi-Sys** | Forwarder / CHA | Cloud ERP for freight forwarding and customs | The receiver of XportPRO handoffs |
| **Live IMPEX** | CHA | Files SB/BE to ICEGATE by API; "1,000-line invoice in about 2 min" | Downstream of us: what it receives must already be right |
| **AI Workbench** (launched 2 Dec 2026, IICS) | CHA / forwarder | Splits a consolidated PDF, suggests document codes, extracts fields for the customs checklist, flags missing mandatory fields and discrepancies | **The closest overlap.** It works on the **CHA's desk after handoff**; the PS asks for the **exporter's side before handoff**. Don't pitch "we extract fields" as new |
| **Impex IQ** | Importer / exporter BI | Exceptions on unit price, CTH, duty notification, rate | History and analytics idea: repository insights |
| **Freight Desk** | Forwarder | Email RFQs → quotes | Shows Softlink already values **email as input** |
| **Digital Employee** | Forwarder | Agentic pre-alerts | Shows appetite for agentic flows |
| **LogiTRACK + ChatGPT plugin** | All | Tracking | — |
| **BoxyAI / TradeCHAIN / LogiCONNECT / LogiBRIDGE** | Various | AI, blockchain docs, connectivity | Mention only if asked |

Sources: occcy.com (2 Dec 2026 launches), itln.in, logi-sys.com/customs-compliance, theloadstar, vedhaglobal, xport-pro.info, astrumlabs.co. All are vendor or press material, so the capability claims are the vendor's own. [SECONDARY]

## 3. What this means for judging (problem-level)
- The judges **own both ends** of the handoff. An assistant that makes XportPRO data clean *before* it crosses the Exchange Portal makes their CHA-side products (Live IMPEX, AI Workbench) work better. That is a business story they will recognise.
- Their pain is real and measurable on their side: CHA re-keying, checklist ping-pong, SB amendments, IGST refund errors (SB005), LC refusals.
- Fictitious is allowed. We can mock "inside XportPRO" (its module names: Inward PO, Pre-Shipment, Post-Shipment, Realisation; masters: Organisation, Product, LC, Advance Licence) without claiming access to a real API. **Label any handoff payload "our proposed format".**
- Don't overclaim: we haven't seen inside XportPRO, Logi-Sys Exchange or AI Workbench. Public pages saying nothing about a feature doesn't prove it's absent.

## 4. Who the user is
An Indian MSME exporter (manufacturer or merchant) with 1–3 people doing documentation, working across email, WhatsApp, PDF and Excel, and relying on a CHA for filing and a forwarder for booking. Most exports go on advance or DP/DA terms; an LC appears with new or riskier buyers. [ASSUMED from domain sources; no hard split found]
