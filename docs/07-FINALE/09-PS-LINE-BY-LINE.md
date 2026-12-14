# 09 · The problem statement, line by line (plain language + build checklist)

## 0. The whole thing in one breath (for someone with zero trade knowledge)

Ramesh runs a small T-shirt business in Tiruppur. A shop in London wants 5,000 T-shirts.

To send them, Ramesh's office must handle about **12 papers**:
- the London shop's order email
- his own price quote
- the bill he sends the buyer (commercial invoice)
- the box-by-box list (packing list)
- the tax bill for the Indian GST system
- the factory's bill to him (supplier invoice)
- the note telling the shipping company what to print on the shipping receipt (shipping instructions)
- the customs form his customs agent fills in (shipping bill)
- the shipping receipt itself (bill of lading)
- the "made in India" certificate (certificate of origin)
- the bank's payment promise, if any (letter of credit)
- a few more

**Every one of these papers repeats the same 20-odd facts:** who is buying, who is selling, what the goods are, the product code, how many, how heavy, what price, which currency, which port, which ship.

Different people type these facts at different times, often by copying from email, Excel or a photo. So one paper says **5,000** pieces and another says **4,800**. Or the invoice number on the customs form doesn't match the tax return.

When that happens:
- customs stops the shipment, or the bank refuses to pay;
- the container sits at the port and charges pile up;
- the government refund Ramesh was owed (incentives) is lost.

**The challenge:** build an assistant, *inside the software exporters already use (XportPRO)*, that:
1. **reads** every paper that arrives, in any format;
2. **understands** what each fact means;
3. **finds** where the papers disagree or have gaps;
4. **tells** Ramesh exactly what to fix and why;
5. **writes** the remaining papers from the one corrected set of facts;
6. **remembers** everything, so the next shipment is faster.

Government incentive schemes come along for the ride: the right facts on the right paper mean the money is claimed, not lost.

> The key sentence: "understand documents rather than simply store or generate them." XportPRO already **stores** and **generates**. What's missing is **understanding**.

---

## 1. Word-by-word analysis

Each phrase gets: what it means → requirement ID → what "done" looks like → how a judge will test it.

### 1a. The "How might we" sentence

| Phrase | Plain meaning | Req | Done means | Judge's test |
|---|---|---|---|---|
| "How might we **develop**" | Build it; working, not slides | R0 | Live, deployed, every step clickable | "Show me, don't tell me" |
| "**AI-powered**" | AI must do real work that rules alone can't: reading messy documents, interpreting meaning, suggesting fixes | R1 | AI visibly reads scans and emails; code does the maths | "What does the AI do that a form can't?" |
| "export documentation **assistant**" | Helps a human; **the human decides** | R2 | Every change is a suggestion with approve/reject; audit trail | "Can it change my data without me?" (answer: no) |
| "that **understands**" | Not just copying text: knows the PO's qty is *ordered* and the PL's qty is *packed*; knows "Nhava Sheva" = "JNPT" = INNSA | R3 | Semantic fields with roles; normalised values; field meaning shown | "Is this just OCR?" |
| "**buyer orders**" | Purchase orders, which **often arrive as an email body** | R4 | PO from an email (body + attachment) and from PDF | Forward an email live |
| "**invoices**" | Commercial invoice, plus the GST tax invoice / e-invoice, plus the proforma | R5 | All three recognised; invoice number tied across them | "Which invoice number goes to customs?" |
| "**packing lists**" | Box-by-box contents and weights, usually **Excel** | R6 | XLSX with merged cells, carton ranges | Upload a messy Excel |
| "**supplier documents**" | Papers from Ramesh's own suppliers: the factory's tax invoice (0.1% GST for merchant exporters), test or inspection certificates | R7 | Supplier invoice read; supplier GSTIN + invoice no. carried to the customs instructions; 90-day clock | "What about the supplier side?" (most teams will skip this) |
| "and **other trade documents**" | LC, booking confirmation, shipping instructions, CHA checklist, draft B/L, CoO, insurance | R8 | At least LC + booking + CHA checklist read | "Can it read an LC?" |
| "**extracts relevant information**" | Pulls out the facts that matter, not everything | R9 | Canonical shipment fields, each with a **source pointer** | Click a field → see where it came from |
| "**identifies discrepancies**" | Finds disagreements between papers and gaps | R10 | Cross-document matrix + rules with severity | Planted errors are all caught |
| "**intelligently assists**" | Explains, prioritises, suggests, in plain words | R11 | Every finding: why it matters (₹ / delay), what to do, which paper is right | "Why should I care about this flag?" |
| "**exporters**" | The user is the **exporter's office**, not the customs agent or forwarder | R12 | Flows start where the exporter's work starts (order, supplier) | "Isn't this what AI Workbench does?" |
| "in **preparing accurate export documentation**" | The output is correct documents | R13 | Generated documents, consistent by construction | Download and inspect |
| "**including schemes. Incentives.**" | Government benefits: RoDTEP/RoSCTL, drawback, AA/EPCG, LUT, FTA origin | R14 | Scheme checks on the documents + declarations for the shipping bill + estimate | "Will I get my RoDTEP?" |

### 1b. The "Problem" paragraph

| Phrase | Plain meaning | Req | Done means |
|---|---|---|---|
| "**MSME** exporters" | Small firm: 1–3 people doing paperwork, no compliance team, price-sensitive, on WhatsApp/email/Excel | R15 | Simple UX: drop files → see problems → approve → done. No training needed |
| "**multiple documents** containing **repetitive information**" | The same facts repeated on 6–12 papers | R16 | Show the repetition: one fact, N papers |
| "the **same shipment information is entered** across different documents" | Re-typing is the root cause | R17 | **Enter once**: one shipment record; documents are *views* of it |
| "**human errors**" | Typos, copy errors | R18a | Caught by cross-checks |
| "**inconsistencies**" | Papers disagree | R18b | Matrix + conflict resolution |
| "**delays**" | Customs queries, SB amendments, LC refusals, missed cut-offs | R18c | Deadline watch (SI cut-off, 90-day supplier, LUT, RoDTEP 31 Dec, 21-day bank) |
| "**compliance issues**" | GST endorsement, IEC/AD code, scheme declarations, origin | R18d | Compliance rules with sources |
| "an intelligent assistant **within XportPRO**" | A module in their exporter ERP, not a separate chatbot | R19 | Uses XportPRO's own stages (Inward PO → Pre-Shipment → Post-Shipment → Realisation) and masters (Organisation, Product, LC, Advance Licence); clean integration boundary; Logi-Sys Exchange handoff |
| "**understand** documents **rather than simply store or generate** them" | The differentiator | R20 | Every screen shows understanding: meaning, provenance, disagreement, reasoning |

### 1c. The seven expected outputs

| # | Expected output, broken into words | Req | Done means (acceptance) | Judge's live test |
|---|---|---|---|---|
| 1 | "AI-based extraction from **PDF**, **Excel**, **scanned documents** and **emails**" | E1.1–E1.4 | **Four formats, each demonstrated:** digital PDF (text + coordinates), XLSX (cells, merged cells, multiple sheets), scan/photo (vision model + grounding boxes), email (.eml or forwarded: body + attachments split) | "Here's my own file, try it" |
| 2 | "Automatic identification of **buyer, seller, product, HS code, quantity, price, currency** and **shipment details**" | E2.1–E2.8 | **8 entity groups**, all named on screen. Buyer ≠ consignee ≠ notify; seller with IEC/GSTIN; product + 8-digit HS (suggest if missing); qty + UQC; unit price; currency (+ INR at the customs rate); shipment = ports (UN/LOCODE), vessel, Incoterm, dates, packages, weights | Point at each of the 8 on screen |
| 3 | "Intelligent comparison of **PO**, **commercial invoices**, **packing lists** and **shipping instructions**" | E3 | **All four named documents in the hero demo**, compared field by field and **line by line** (line items aligned across documents, not just totals); partial shipments understood | "Show me the SI vs the PO" |
| 4 | "Identification of **missing information** and inconsistent **quantities**, **weights**, **prices**" | E4.1–E4.4 | Four check classes, each with at least one planted error caught: missing (e.g. no LUT wording), quantity (5,000 vs 4,800), weight (gross < net; Σ cartons ≠ total), price (unit price ≠ PO; Σ lines ≠ total) | Count planted vs caught |
| 5 | "**AI-powered correction suggestions**" | E5 | For each finding: proposed value, **which document is the authority and why**, the cost of ignoring it, one-click approve; the record updates and the check re-runs | Approve → watch the red turn green |
| 6 | "Automatic **generation** of export documents **from verified shipment information**" | E6 | Generation **locked until blockers are cleared** (the word "verified"); CI, PL, SI, GST invoice text, CHA instruction sheet, CoO data, handoff JSON; values identical to the record | Try to generate with a blocker open (it refuses) |
| 7 | "An intelligent document **repository** with **search** and **historical reference**" | E7.1–E7.3 | Stores originals + extractions + findings + approvals + versions; search by meaning and by filters; **history used actively** ("last 6 shipments to this buyer: HS 61091000, 40 pcs/carton") to pre-fill and to flag anomalies | "Find every shipment to this buyer with a weight issue" |

## 2. Coverage checklist (nothing is done until every box is ticked with evidence)

- [ ] R0 live and deployed · [ ] R1 AI does real reading work · [ ] R2 human approves everything · [ ] R3 semantic understanding + normalisation
- [ ] R4 PO from email · [ ] R5 CI + GST invoice + PI · [ ] R6 Excel PL · [ ] R7 supplier invoice + 90-day + GSTIN carry · [ ] R8 LC / booking / CHA checklist
- [ ] R9 provenance per field · [ ] R10 matrix + rules · [ ] R11 explanations with ₹ / delay · [ ] R12 exporter-side flow · [ ] R13 accurate outputs · [ ] R14 schemes as checks + SB declarations
- [ ] R15 one-screen simplicity · [ ] R16/R17 enter-once record · [ ] R18a–d four failure classes each shown · [ ] R19 inside-XportPRO framing + Exchange handoff · [ ] R20 understanding visible everywhere
- [ ] E1.1 PDF · [ ] E1.2 XLSX · [ ] E1.3 scan · [ ] E1.4 email
- [ ] E2 all 8 entity groups
- [ ] E3 PO + CI + PL + SI compared, line-aligned
- [ ] E4 missing / qty / weight / price each caught
- [ ] E5 suggest → approve → re-check
- [ ] E6 gated generation of ≥ 5 documents
- [ ] E7 store + search + history in use

## 3. What the statement doesn't say, but a domain judge will expect
- The shipping bill is where schemes are won or lost (RoDTEP declared at filing, frozen after EGM).
- The invoice number must be identical on the CI, the GST invoice and the shipping bill (SB005, the most common IGST refund error).
- The LC wording rules everything when there's an LC (UCP 600 Art. 14d / 18c).
- The customs agent's checklist comes back to the exporter for approval. That's the last cheap moment to catch errors.
- Dates matter: RoDTEP ends 31 Dec 2026 and the LEO date decides the rate (CBIC Circ. 55/2026); payment within 9 months (FEMA 2026); bank presentation within 21 days; supplier concession within 90 days.
