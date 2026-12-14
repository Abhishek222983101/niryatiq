# 03 · Document field map: what each document holds and what must agree

Standards to align field names to (so the schema is not homemade): **UN/CEFACT Buy-Ship-Pay RDM** (order → shipment → consignment → consignment item), the **ICC DSI Key Trade Documents & Data Elements (2024)** glossary (based on UNTDED / ISO 7372), and the **WCO Data Model v4** for customs. [CONFIRMED]
Useful BSP-RDM rules: one PO has one buyer and one seller; a consignment item has exactly **one** tariff code; a shipment can merge lines from several POs.

## 1. Per-document fields

**Purchase Order (PO)**, from the buyer: PO no./date, buyer, ship-to/consignee, notify, seller, line items (buyer SKU, description, qty, unit, unit price, amount), currency, Incoterm + named place, payment terms (advance / LC / DP / DA, days), delivery or latest ship date, packing and marking instructions, partial-shipment allowed?, required documents.

**Proforma Invoice (PI)**, from the exporter: same as the PO plus bank details, validity. Often the basis for the LC or an advance payment.

**Commercial Invoice (CI)**, from the exporter: invoice no./date (**must equal the GST invoice and GSTR-1**), exporter (name, address, IEC, GSTIN), buyer, consignee, notify, PO ref, country of origin, final destination, POL, POD, vessel/flight, Incoterm, payment terms, lines (marks, description, **HS 8-digit**, qty, **UQC**, unit price, amount), totals, **FOB / freight / insurance split** for CIF/CFR, currency, **GST endorsement** ("SUPPLY MEANT FOR EXPORT UNDER BOND OR LETTER OF UNDERTAKING WITHOUT PAYMENT OF IGST" or "…ON PAYMENT OF IGST"), LUT ARN [ASSUMED good practice], AA/EPCG licence no. if used, LC no. if LC, declaration, signature.

**Packing List (PL)**, from the exporter: invoice ref, packages (carton no. range), per-carton contents (item, qty), **net wt, gross wt** per carton and in total, dimensions / CBM, marks & numbers, container no. / seal no. (after stuffing).

**GST e-invoice (IRN)**: supply type EXPWOP / EXPWP, recipient "URP" + country, port code, SB no./date (optional at issue), currency, INR taxable value, HSN, UQC. Mandatory if aggregate turnover > ₹5 cr. [CONFIRMED, Rule 48(4)]

**e-Way bill**: for goods > ₹50,000 moving to the port/ICD; GSTIN, invoice no., HSN, value, vehicle, port as destination. [CONFIRMED, Rule 138]

**Shipping Instructions (SI)**, from the exporter to the forwarder/carrier: booking no., shipper, consignee ("to order" if LC), notify, POR, POL, POD, place of delivery, vessel/voyage, marks, **description exactly as the LC needs on the B/L**, HS, no. & kind of packages, gross wt, CBM, container + seal no., VGM, B/L type (original × n / seaway / telex), freight prepaid/collect, invoice / PO / LC refs, special clauses (on-board notation, "clean").

**Shipping Bill (SB)** (ICEGATE fields, filed by the CHA) [CONFIRMED, ICEGATE web form]:
- *General:* custom house code, IEC + branch sl., exporter class, state of origin, **AD code**, CHA licence, NFEI flag, consignee, POL, POD, destination country, packages, gross/net wt, marks, containers.
- *Invoice:* actual invoice no., date, currency, **nature of contract (FOB / CIF / CF / CI)**, buyer name & address, freight amount, insurance, commission, discount, other deductions, payment period, **add freight flag**, packing charges, third-party details, supporting documents (e-Sanchit IRN/DRN, doc type code; PDF ≤ 1.5 MB).
- *Item:* item sl., **scheme code**, **RITC / ITC-HS 8-digit**, description (3 lines), **UQC**, unit price, qty, present market value (INR), third party, reward item, manufacturer address (**supplier details for merchant exporters**), end use, **IGST payment status (LUT / P / NA)**, **DBK schedule serial no.**, raw-material details, **RoDTEP: SW_INFO_TYPE DTY / RDT / RODTEPY or RODTEPN + statement DEC RD001**, AA/EPCG licence details.

**Bill of Lading (B/L)**: shipper, consignee, notify, vessel/voyage, POL, POD, place of receipt and delivery, description, marks, packages, gross wt, CBM, container/seal, freight prepaid/collect, no. of originals, on-board date, issue place and date, carrier signature. Types: master/house, original/seaway/telex, clean/claused.

**Certificate of Origin (CoO)** (UK CETA template) [CONFIRMED]: exporter, producer, importer, IEC ref, **HS 6-digit**, description, **invoice no. & date**, origin criterion (WO / PE / PSR), non-alteration, single or multiple shipment, declaration.

**Letter of Credit (LC, MT700)**: LC no., applicant, beneficiary, amount ± tolerance, expiry date and place, **latest shipment date**, **presentation period**, partial/transhipment allowed, POL/POD, goods description (46A-style wording), Incoterm, **documents required** (number of originals, specific wording), additional conditions.

**Supplier tax invoice (merchant exporter)**: supplier GSTIN, invoice no./date, HSN, description, qty, value, **0.1% IGST or 0.05% + 0.05%**, ship-to = port / registered warehouse. **The supplier GSTIN + invoice no. must appear on the SB**; export within 90 days. [CONFIRMED, Notfn 40/41-2017]

## 2. Cross-document agreement matrix
✔ = field appears and must agree · ~ = appears, may be general but must not conflict · Σ = must sum/reconcile · — = not present

| Field | PO | PI | CI | PL | GST inv / IRN | e-Way | SI | SB | B/L | CoO | LC | Supplier inv |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Exporter name/address | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ (shipper) | ✔ | ✔ (beneficiary) | ✔ (recipient) |
| IEC | — | — | ✔ | — | — | — | — | ✔ | — | ✔ | — | — |
| GSTIN | — | — | ✔ | — | ✔ | ✔ | — | ✔ | — | — | — | ✔ (both sides) |
| Buyer / consignee / notify | ✔ | ✔ | ✔ | ✔ | ✔ (country) | — | ✔ | ✔ | ✔ | ✔ (importer) | ✔ (applicant) | — |
| PO ref | ✔ | ✔ | ✔ | ~ | — | — | ~ | — | — | — | ~ | ✔ (merchant PO) |
| Invoice no. & date | — | — | ✔ | ✔ | ✔ | ✔ | ~ | ✔ (**= GSTR-1**) | — | ✔ | — | — |
| Description | ✔ | ✔ | ✔ (LC wording) | ~ | ~ | ~ | ~ | ✔ | ~ | ✔ | ✔ (authority) | ~ |
| HS code | ~ (6-digit buyer) | ~ | ✔ 8-digit | — | ✔ HSN | ✔ | ✔ | ✔ RITC | ~ | ✔ 6-digit | ~ | ✔ HSN |
| Qty + UQC | ✔ (ordered) | ✔ | ✔ | Σ cartons | ✔ | ✔ | ~ | ✔ | ~ | — | ✔ (±tol) | ✔ (≥ exported) |
| Unit price, currency | ✔ | ✔ | ✔ | — | ✔ (INR value) | ✔ value | — | ✔ | — | — | ✔ | — |
| Total value | Σ | Σ | Σ | — | Σ | ✔ | — | ✔ FOB | — | — | ≤ amount + tol | — |
| Incoterm + place | ✔ | ✔ | ✔ | — | — | — | ~ (freight PP/CC) | ✔ (nature of contract) | ✔ (PP/CC) | — | ✔ | — |
| Freight / insurance split | — | ~ | ✔ (if CIF/CFR) | — | — | — | — | ✔ | ✔ PP/CC | — | ~ | — |
| Packages, kind, marks | ~ | — | ✔ | ✔ (authority) | — | — | ✔ | ✔ | ✔ | ~ | ~ | — |
| Net / gross wt | — | — | ✔ | ✔ (authority) | — | — | ✔ | ✔ | ✔ gross | — | ~ | — |
| Container / seal | — | — | ~ | ✔ | — | — | ✔ | ✔ | ✔ | — | — | — |
| POL / POD / destination | ~ | ✔ | ✔ | ~ | ✔ port code | ✔ port | ✔ | ✔ | ✔ | ~ | ✔ | — |
| Ship date | ✔ (latest) | — | ~ | — | — | ✔ | ~ | (LEO) | ✔ on-board | — | ✔ latest / expiry | (90-day clock) |
| GST mode LUT / IGST | — | — | ✔ endorsement | — | ✔ supply type | — | — | ✔ IGST status | — | — | — | — |
| Licence AA / EPCG | — | — | ✔ | — | — | — | — | ✔ | — | — | — | — |
| Scheme claims (DBK, RoDTEP) | — | — | ~ | — | — | — | — | ✔ (**only place, at filing**) | — | — | — | — |
| Origin | — | ~ | ✔ | — | — | — | — | ✔ state of origin | — | ✔ | ~ | ✔ |

## 3. Arithmetic and logic invariants (deterministic checks)
1. Σ(qty × unit price) per line = line amount; Σ lines = invoice total (Decimal, currency precision).
2. Σ cartons × pcs/carton = qty (allowing declared mixed cartons).
3. Gross wt ≥ net wt, per carton and in total; Σ carton weights = totals.
4. CIF = FOB + freight + insurance; the SB FOB is derived from the CI by Incoterm. Customs uses a notional 20% freight / 1.125% insurance only when actuals are unknown (import valuation) [SECONDARY, eximsetu].
5. Qty shipped ≤ PO qty unless an over-shipment is allowed; LC tolerance is ±5% on qty unless stated as units or packages (UCP 600 Art. 30b) [CONFIRMED UCP text, commonly cited].
6. Invoice date ≤ ship date ≤ LC latest shipment date; presentation ≤ ship + 21 days and ≤ expiry.
7. CI invoice no. = GST invoice no. = SB invoice no. (else SB005).
8. If AA licence on a line → no AIR drawback on that line; RoDTEP at 4RE rates (condition 9, Notfn 77/2023).
9. If RoDTEP wanted → RODTEPY + RD001 on the SB item; HS must be in Appendix 4R/4RE at the **LEO date**.
10. If LUT → IGST status = LUT, invoice endorsement = "under bond or LUT without payment of IGST", IGST amount = 0.
11. If merchant export at 0.1% → supplier GSTIN + invoice no. on the SB item; LEO ≤ supplier invoice date + 90 days.
12. HS 8-digit exists in ITC-HS; the description supports the HS (LLM suggestion, human decides).
