# 06 · Unbiased review of the friend's research (`~/Downloads/CLAUDE.md`, 203 lines, dated 12 Dec 2026)

**Verdict:** the research is strong, domain-literate, and mostly correct. About 75% can be kept as is. It has **one factual error** (ownership), **one weak spot in positioning** (AI Workbench overlap), and **several domain gaps**: supplier documents, SB005 / invoice-number linkage, the CHA checklist loop, UQC, the merchant-export 90-day rule, and e-invoice. Its stack choice conflicts with the code we already have, deployed and tested.

## 1. How claims were scored (the metric)
Every claim is graded on four axes. A claim is **Kept** only if E ≥ B and F ≠ 0. Otherwise it is **Corrected**, **Dropped**, or something is **Added** next to it.

| Axis | Scale |
|---|---|
| **E: Evidence** | A = primary (DGFT / CBIC / RBI / ICC / statute) · B = reputable secondary · C = unsourced or our inference |
| **F: Fit to finale PS** | 2 = directly answers a PS clause (E1–E8 in 01) · 1 = supports one · 0 = off-scope |
| **T: Freshness** | ✔ valid on 12 Dec 2026 · ⚠ time-bound (expires or changes soon) · ✘ stale |
| **R: Risk if wrong on stage** | H (a judge from Softlink or FFFAI would catch it) · M · L |

## 2. Section-by-section scorecard

| § | Claim / content | E | F | T | R | Action | Note / correction |
|---|---|---|---|---|---|---|---|
| 1 | Mission = verification co-pilot inside XportPRO | B | 2 | ✔ | L | **Keep** | Matches the PS ideology ("understand rather than store or generate") |
| 1 | User = MSME, 1–2 ops staff, email / WhatsApp / PDF / Excel | C | 2 | ✔ | L | **Keep [ASSUMED]** | Plausible; no hard statistic found |
| 2 | C1–C8 checklist | A (PS) | 2 | ✔ | L | **Keep** | 1:1 with the PS expected outputs; C8 adds schemes. Good |
| 3 | Stage table 01–07 | B | 1 | ✔ | L | **Keep, add** | Add the **CHA checklist loop** at 04 (the exporter verifies the CHA's draft SB, a real daily pain) and the **draft B/L check vs SI** at 05. Not "no change" |
| 3 | "Softlink already has AI extraction (LogiLENS, AI Workbench); don't pitch extraction" | B | 2 | ✔ | H | **Correct (strengthen)** | AI Workbench (2 Dec 2026) also flags **missing mandatory fields and discrepancies** for the customs checklist. So our difference is **position** (exporter side, before handoff, source documents: PO / SI / supplier / LC) and **breadth** (commercial + GST + bank + scheme checks), not "verification" as such |
| 3 | "XportPRO's ownership is unverified. Do not claim it belongs to Softlink" | — | 1 | ✘ | **H** | **Correct** | astrumlabs.co: Astrum Labs is "a group company of Softlink Global"; founder Kunal Maheshwari is Softlink's CGO; partnership since May 2020. Say "**XportPRO, by Astrum Labs, a Softlink group company**" |
| 3 | No real XportPRO API, so build standalone with an integration boundary | B | 2 | ✔ | L | **Keep** | Label the payload "our proposed format" |
| 4 | Rules 1–10 (LLM extracts / code decides, provenance, never invent, human approves, gated generation, rates as dated data, Decimal, prompt-injection, synthetic data) | B | 2 | ✔ | L | **Keep, all** | Same as NiryatIQ round-1 principles (D-01…). Rule 9 already fits our guard model |
| 5 | Pipeline upload → classify → parse → extract → canonical → normalise → rules → findings → review → verified → schemes → generate → repo | B | 2 | ✔ | L | **Keep** | Sound. Add an **email splitter** (body + attachments) at the front |
| 5 | Stack: Python / FastAPI / pdfplumber / SQLite FTS5 / React-Vite / Claude API | C | 1 | ✔ | M | **Decide later, flag conflict** | We already have Next.js 16 + TS + zod + json-logic + MiniSearch + unpdf, **42 unit tests and 9 live routes**, on Groq. A switch costs hours of a 24 h build. Weigh pdfplumber / openpyxl table quality against reuse. Provider (Groq vs Claude) is an owner decision |
| 6 | Canonical schema | B | 2 | ✔ | M | **Correct (extend)** | Missing: **UQC** per line; **packages / kind / marks, container + seal, vessel / voyage, CBM**; **notify party** structure; **nature of contract** for the SB; **exchange rate + date**; **e-invoice IRN / ack**; **LEO date**; **supplier block** (GSTIN, invoice no./date, 0.1% flag); **per-line origin**; **SI block** (B/L type, originals, freight PP/CC); **LC description wording**; **scheme intents per line** (DBK serial, RODTEPY, licence ref); and **provenance per field** (rule 3 says so, the schema doesn't show it). Align names to UN/CEFACT BSP-RDM / ICC DSI KTDDE |
| 6 | "Extract each document separately, do not merge before comparing" | B | 2 | ✔ | L | **Keep, important** | Exactly right: comparison needs per-document values |
| 7 | Severity BLOCKER / WARNING / INFO | B | 2 | ✔ | L | **Keep** | — |
| 7 | M01 arithmetic, M03 gross ≥ net, M04 weight sums | A/B | 2 | ✔ | L | **Keep** | — |
| 7 | M02 cartons × units = qty as BLOCKER | B | 2 | ✔ | L | **Correct severity** | Mixed or part cartons are common, so default to **WARNING**; BLOCKER only if Σ PL ≠ CI qty |
| 7 | X01–X06 cross-document qty / price / terms / parties / ports / HS | B | 2 | ✔ | L | **Keep** | X01 needs an explicit **partial-shipment** flag from the PO/LC |
| 7 | H01 8-digit exists, H02 description fits HS | A | 2 | ✔ | L | **Keep** | Reuse NiryatIQ's classifier for H02 |
| 7 | R01, D01, V01, L01 | A/B | 2 | ✔ | L | **Keep** | L01: encode UCP 600 Art. 30 (±5% qty unless counted units; "about" = ±10%) and the Art. 14c 21-day presentation rule |
| 7 | — | | | | | **Add** | **I01** CI no. = GST invoice no. = SB invoice no. (prevents **SB005**, CBIC's "most common error"); **U01** UQC consistent across documents; **G01** endorsement text matches LUT vs IGST, IGST = 0 under LUT; **G02** e-invoice required if turnover > ₹5 cr (IRN present); **G03** e-way bill if > ₹50k; **S01** merchant export: supplier GSTIN + invoice on SB instructions, LEO ≤ supplier invoice + 90 d; **S02** supplier qty ≥ exported qty; **B01** CIF/CFR ⇒ freight **prepaid** on SI/B/L, FOB/FCA ⇒ collect; **B02** PL container/seal = SI; **L02** CI description corresponds to the LC (Art. 18c); **K01** CHA checklist ↔ verified record diff |
| 7 | LC note "need not be identical but must not conflict; not every spelling causes rejection" | A | 2 | ✔ | L | **Keep** | That is UCP 600 Art. 14d. Good nuance |
| 8 | RoDTEP / RoSCTL to 31 Dec 2026; use the let-export date for the rate | A | 2 | ⚠ | H | **Keep, upgrade evidence** | Now **confirmed**: DGFT Notfn 41/2026-27 (RoDTEP to 31 Dec 2026) and **CBIC Circ. 55/2026, 10 Dec 2026** (LEO date decides eligibility and rate). RoSCTL date is secondary (KC Shah). Expiry is 19 days away, so show "status unconfirmed after 31 Dec" exactly as written |
| 8 | Claims must be declared on the SB at filing, so the advisor runs before handoff | A | 2 | ✔ | H | **Keep, central** | Bangalore Customs PN 01/2021: RODTEPY + RD001; no change after EGM |
| 8 | Scheme table (RoDTEP, RoSCTL, DBK, AA, EPCG, LUT, IGST, preferential CoO) | A/B | 2 | ✔ | M | **Keep** | AA ⇒ no AIR (condition 9, Notfn 77/2023); EPCG doesn't block DBK/RoDTEP. Correct |
| 8 | Trade-agreement status list | B/C | 1 | ⚠ | H | **Partly verify** | UK CETA 15 Jul 2026 **confirmed** (DGFT TN 11/2026-27, self-declared eCoO). EU FTA "signature 16 Dec 2026": **unverified**, don't state it. Others: keep in a dated data file with `verified:false` until checked |
| 8 | Output per line with likely / needs_info / not_eligible, estimates labelled | B | 2 | ✔ | L | **Keep** | Same as NiryatIQ's `verified:false` honesty |
| 9 | Generate CI, PL, SI (PDF + Excel) + CHA JSON | B | 2 | ✔ | L | **Keep, add** | Add **GST export invoice text** (endorsement), **e-invoice JSON** (public IRP schema), **CoO data sheet**, and the **SB instruction sheet** (scheme codes, licence refs, supplier refs) for the CHA |
| 10 | Repository: originals + extractions + findings + approvals; filters + FTS; NL → validated filter; repeat-buyer suggestions | B | 2 | ✔ | L | **Keep** | Never raw SQL from an LLM. Right |
| 11 | Build order 0–6; "cut 6 before tests" | B | 2 | ✔ | L | **Keep** | Note: PS E7 (repository) is an explicit expected output, so keep a thin version of it |
| 12 | 5-minute demo with planted errors | B | 2 | ✔ | L | **Keep, tweak** | "PO 500 vs PL 480" is only an error if partial shipment isn't allowed. Add an SB005-type invoice-number mismatch and a missing RoDTEP declaration, the two that cost real money |
| 12 | "Report measured numbers only" | — | 2 | ✔ | — | **Keep, strongly** | See 07-METRICS |
| 13 | Open questions | — | 1 | ✔ | — | **Update** | Q1 is answered (group company). Add: may we reuse round-1 code? Which "supplier documents" do they mean? |
| — | **Gaps not covered at all** | | | | | **Add** | (1) **Supplier documents**, named in the PS but missing from the research: merchant-export 0.1% supplier invoice, test or inspection certificates. (2) **Email as a document** (the PO in the email body; attachments). (3) **CHA checklist verification loop.** (4) **Draft B/L vs SI vs LC check.** (5) **Exchange rate**: customs-notified export rate on the filing date. (6) **FEMA 9-month realisation (from 1 Oct 2026) / EDPMS** status in post-shipment. (7) **CBAM** data asks for EU steel and aluminium (round-1 knowledge, still relevant) |

## 3. Net corrections to carry into the solution phase
1. Ownership: XportPRO is a Softlink group product. Pitch it as **making their own exporter tool feed their own CHA tools clean data**.
2. Differentiation: not "AI extraction" and not "discrepancy flags" (AI Workbench has both). It is **exporter-side, pre-handoff, multi-source (PO / email / supplier / LC), with scheme-aware checks and generation from one verified record**.
3. Schema and rules: extend per §2 rows 6 and 7.
4. Schemes: RoDTEP is time-critical (31 Dec, LEO-date rule). Present it as a check that protects money, not as a calculator.
5. Stack: decide deliberately. Reuse beats rewrite unless table extraction quality forces Python.
