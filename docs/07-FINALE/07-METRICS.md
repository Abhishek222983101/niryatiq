# 07 · Real metrics: evidence of the problem, and how we will measure ourselves

Rule: on stage we quote **only** (a) sourced external numbers below, or (b) numbers we measured on our own test set. Nothing estimated is presented as measured.

## A. Problem-size evidence (sourced)

| # | Metric | Value | Source | Grade |
|---|---|---|---|---|
| P1 | LC documents refused on first presentation (global) | **65–80%** | ICC Banking Commission TA Briefing No. 3 (2022); ICC Academy | A |
| P2 | Most discrepant LC document | Commercial invoice (~90% of discrepant sets), then packing list (~85%), transport document (~70%) | Estonian exporters' LC study, DOI 10.2478/mape-2018-0054 | B (small, regional sample) |
| P3 | Share of discrepancies in beneficiary-made documents (bill of exchange, CI, PL) | **27.7%** | ICC DC Insight Vol 18 No 2 expert commentary | B [verify page] |
| P4 | Most common IGST-refund error | **SB005 invoice-number mismatch** (SB vs GSTR-1) | CBIC / JNCH IGST refund guide | A |
| P5 | Cost to fix SB005 after EGM | **₹1,000 per shipping bill** + delay | Customs PN 10/2021 (Bangalore Air) | A |
| P6 | RoDTEP claim if not declared on the SB | **Lost**: no change after EGM | Bangalore Customs PN 01/2021 | A |
| P7 | Data an exporter must verify on a CHA checklist | 14 checks; HS, qty/UQC, scheme declaration and arithmetic cause the most expensive problems | exportcrm.in CHA guide | B |
| P8 | XportPRO scale | 300+ users, 10,000+ invoices/yr | xport-pro.info (vendor claim) | B |
| P9 | Mandatory export documents (FTP) | 3: transport document, CI-cum-PL, shipping bill (plus CoO, LC docs, GST invoice, e-way bill, SI in practice) | DGFT FTP via airliftusa summary | B |
| P10 | Realisation window | **9 months** from shipment (12 if INR), from 1 Oct 2026 | RBI FEMA 23(R)/2026-RB as amended 22 Sep 2026 | A |

Not found, so **do not quote**: the % of Indian shipping bills amended; average demurrage per day caused by documentation errors; average hours an MSME spends per shipment on documents. If we want these, **measure on the floor** (ask the mentors, who are logistics people) and label it "practitioner estimate".

## B. State of the art for extraction (sets our expectations)

| Finding | Number | Source |
|---|---|---|
| Native image input to a VLM beats OCR → Docling markdown → LLM on scans | Scanned invoices: **92.7%** (Gemini 2.5 Pro native) vs **64.0%** best Docling; clean invoices 96.5% vs ~85% | Berghaus et al., IEEE BigData 2025 |
| Huge tables (> 1,000 rows) break single-pass VLMs | Every VLM **< 10%** on that slice; agentic or chunked extractors ~95% | ExtractBench, arXiv 2607.29677 (2026) |
| Small open VLM on logistics documents | Qwen2.5-VL-7B fine-tuned: **85.4%** document-level, 100% JSON compliance | Yang et al., Applied Sciences 2026 |
| Production: safe auto-acceptance needs validation, not just accuracy | Rules + VLM correction + scoring: **73% auto-validated at 0.96% field-level false-positive rate** on 11,253 real invoices | ACM 2026 "Safe Invoice Data Extraction" |
| Weak fields | Tax amounts, currency formats, multi-line descriptions (~60%); alphanumeric IDs (O vs 0) | arXiv 2510.15727; Berghaus 2025 |

**Implication (problem-level):** extraction alone is ~85–95% field-accurate. The remaining 5–15% is exactly why **cross-document rules + human approval** are the product, not a nice-to-have. Every field needs a confidence score and evidence.

## C. Our own evaluation harness (what we will measure)

| ID | Metric | Definition | How measured | Target [ASSUMED, set before measuring] |
|---|---|---|---|---|
| M1 | Field extraction accuracy | Exact match after normalisation (ISO dates, Decimal, UN/LOCODE, UQC), per field family × format (PDF / XLSX / scan / email) | Golden JSON for N synthetic shipment sets | Report as measured; no target claimed |
| M2 | Line-item recall | Lines extracted / lines in source | Golden | — |
| M3 | Discrepancy detection recall | Planted errors caught / planted | Error-injection suite (qty, weight, price, invoice no., HS, ports, LUT text, missing RoDTEP, supplier 90-day) | ≥ 95% on planted |
| M4 | Discrepancy precision | True findings / all findings on **clean** sets | Clean sets must produce ~0 BLOCKERs | ≤ 1 false BLOCKER per set |
| M5 | Correction acceptance | Suggested fixes that equal the golden correct value | Golden | — |
| M6 | Generation fidelity | Fields in generated CI/PL/SI equal to the verified record | Field diff | 100% (deterministic) |
| M7 | Time to verified shipment | Upload → all blockers cleared | Stopwatch, us vs manual re-keying on the same set | Measure both; quote both |
| M8 | Auto-accept coverage at bounded error | % fields auto-accepted while measured wrong-accept ≤ 1% | Confidence threshold sweep | Report the curve |
| M9 | Scheme rule accuracy | Correct eligibility / declaration for golden HS × scheme cases | Golden (reuse NiryatIQ 25-item HS golden + new) | 100% on the rule set |
| M10 | Cost / latency per document | Tokens, ₹, seconds | Logged per call | Report |

Error-injection categories, mapped to real cost: invoice no. mismatch → SB005 (P4/P5); missing RODTEPY → lost RoDTEP (P6); HS mismatch → wrong rate; qty/weight mismatch → checklist query or LC discrepancy (P1/P2); LUT endorsement wrong → GST exposure; supplier invoice > 90 days → supplier liable for full GST.
