---
doc: scenarios
purpose: The demo world, exactly: parties, the three live shipments with every planted error, the clean controls, the 40 history shipments, and how fixtures + golden labels are generated so tests, evals and the demo agree.
status: active (finale) · round-1 scenarios archived
owner: Abhishek
last_updated: 2026-12-12
reads_with: [../03-SYSTEM/CANON.md, ../03-SYSTEM/SPEC.md §6, ../07-FINALE/12-ROUND-2-DECISIONS.md §2, §8]
---
# NiryatIQ: demo scenarios and fixtures

All names, numbers, GSTINs and IECs below are **fictional fixtures** (format-valid, not real entities). Rates come from `data/rates` and keep their `verified` flags.

## 1. Parties (seeded into `parties`)
| Kind | Name | Details |
|---|---|---|
| exporter | **Ramesh Exports** | 14 Kumaran Road, Tiruppur 641601, Tamil Nadu, IN · IEC `AABCR1234M` · GSTIN `33AABCR1234M1Z5` · AD code `05100041234567` · merchant exporter · LUT `AD3311260001234` (for B) |
| buyer | **Thames Street Apparel Ltd** | 22 Commercial Road, London E1 1LN, GB · alias "THAMES STREET APPAREL LIMITED" |
| notify | Thames Logistics UK Ltd | Felixstowe, GB |
| buyer | **Rheinwerk Systeme GmbH** | Hamburg, DE |
| buyer | **Hanami Trading KK** | Tokyo, JP |
| supplier | **Sri Murugan Knitting Mills** | Avinashi Road, Tiruppur · GSTIN `33AAFFS5678K1Z2` |
| cha | **Kumar Clearing** | Tuticorin · email = `<inbox>+cha@gmail.com` |
| forwarder | Coromandel Freight | Tuticorin |
| bank | Albion Bank plc (issuing, fictional) · Kovai Bank (advising, fictional) | |
Users: Ramesh (owner), Priya (clerk).

## 2. SHP-118 (hero): Tiruppur → London, sea FCL, LC
**Truth (what the documents should all say):**
| Fact | Value |
|---|---|
| ref.po_no / po_date | `TSA-PO-7781` / 2026-11-18 |
| ref.invoice_no / date | `EXP/118` / 2026-12-10 |
| ref.lc_no, expiry, latest shipment, partial, tolerance | `ALB/LC/26/0912`, 2027-01-15, 2026-12-31, NOT ALLOWED, 0 % |
| lines[0] | style `TS-180-WHT` · "Men's 100% cotton knitted crew-neck T-shirt, white, 180 GSM" · HS `61091000` · 3,000 PCS · USD 3.40 · 10,200.00 |
| lines[1] | style `TS-180-NVY` · same, navy · HS `61091000` · 2,000 PCS · USD 3.40 · 6,800.00 |
| totals | 5,000 PCS · USD 17,000.00 · 100 cartons · 50 pcs/carton · gross 1,840.000 kg · net 1,450.000 kg · 9.6 cbm |
| terms | FOB Tuticorin · payment LC |
| ship | SEA · FCL · `INTUT` → `GBFXT` · MV Kaveri Star / 650W · ETD 2026-12-20 · SI cut-off 2026-12-13 10:00 IST |
| supplier invoice | `SMK/2026/0457`, 2026-11-28, GST 5 % |
| comp | IGST_PAID (refund route) · schemes {ROSCTL, DBK} |

**Documents and what is planted in each** (A1–A7 are the planted errors):
| File (`data/fixtures/shipments/SHP-118/`) | Format | Arrives via | Differs from truth |
|---|---|---|---|
| `01-po.eml` | email, PO in the body, no attachment | buyer → `+niryatiq` (step `po`) | – (authority) |
| `02-ci.pdf` | digital PDF | docs email (step `docs`) | **A2** gross 1,480 kg (digits swapped) · **A4** line 2 unit price 3.20 (amount 6,400, total 16,600) · port "Tuticorin" (close match) |
| `03-pl.xlsx` | Excel: title merged `A1:H2`, header row 10, carton rows 11–12 (`1-60` white, `61-100` navy), total row 14 | docs email | **A1** total row qty `4,800` (carton rows sum to 5,000) · **A3** HS column `6109.90` |
| `04-si.pdf` | digital PDF | docs email | – (consignee spelled "THAMES STREET APPAREL LIMITED" → close match) |
| `05-gstinv.pdf` | digital PDF | docs email | **A5** invoice no. printed `118` (CI `EXP/118`) → SB005 |
| `06-lc.pdf` | MT700 layout | docs email | – (authority: 45A description, 43P NOT ALLOWED, 44C 2026-12-31) |
| `07-bkg.pdf` | digital PDF | docs email | port printed "V.O. Chidambaranar Port, Tuticorin" (close match) |
| `08-supinv.jpg` | phone photo of a printed bill: 4° rotation, slight blur, JPEG q70 | WhatsApp or upload | – (tests scan reading; net-weight-style digits chosen to provoke one OCR/vision disagreement) |
| `09-chk.pdf` | CHA checklist (draft SB) | `+niryatiq` from Kumar Clearing (step `cha_back`) | **A6** UQC `KGS` instead of `PCS` on both items · **A7** no RoSCTL claim line |
Expected first check (after 01–08): **No-Go**, blockers = QTY-001 (A1), WGT-002 (A2, with the swapped-digits hint), HSC-001 (A3), PRC-001 (A4), DOC-002 (A5) → 5. Same-root hits (QTY-002/QTY-003 on the PL, PRC-002 on the CI) attach to their root finding as "related checks", they are not separate cards [SPEC §6.3 grouping rule]. Close matches: port names, consignee spelling. Resolver proposals: A1 → 5,000 ("the packing list's own carton rows add up to 5,000"), A2 → 1,840 ("packing list is weighed; looks like swapped digits"), A3 → 61091000 (product master + model top-1), A4 → 3.40 (LC/PO govern price), A5 → GST invoice must carry `EXP/118` (our own document → regenerate it; note it for the GST return). After back-check: CHA-001 (A6), SCH-001 (A7) → action `send_cha_corrections` → ladder → call.

## 3. SHP-119 (proves schemes + generality): Germany, 200 units HS 8471.41 (teammate-guide example)
Rheinwerk Systeme GmbH · 200 NOS "Industrial fanless mini PC, Intel N100, 8 GB" HS `84714100` [verified:false 8-digit, Q-F05] · USD 310.00 · CIF Hamburg · sea LCL `INMAA` → `DEHAM` · T/T advance · **LUT** export · schemes {RODTEP, DBK} · expected LEO 2027-01-04.
Documents: PO PDF, CI PDF, PL XLSX, SI PDF, BKG PDF. Planted: **B1** CI lacks the LUT endorsement → DOC-003 (blocker) · **B2** expected LEO after 31 Dec 2026 → SCH-003 (warning, the talking point "RoDTEP ends 31 Dec; LEO decides the rate").

## 4. SHP-120 (proves air + engineering): Japan by air
Hanami Trading KK · 24,000 PCS "Stainless steel hex bolts M8×40, A2-70" HS `73181500` · USD 0.085 · FCA Chennai Air · AIR `INMAA` → `JPNRT` (Narita, alias "Tokyo Narita") · T/T 30 days · schemes {RODTEP, DBK}.
Documents: PO email with a PDF attachment, CI PDF, PL XLSX, airway-bill booking PDF. Truth: gross 1,200 kg, net 1,150 kg, 24 cartons of 1,000, 2.4 cbm. Planted: **C1** PL net 1,210 kg > gross 1,200 kg → WGT-001 (the CI and the airway-bill booking print gross only, so no second finding).

## 5. Clean controls (false-positive check)
`CTRL-1` (UK, garments), `CTRL-2` (UAE, garments), `CTRL-3` (US, bolts): full document sets generated from history facts with **no mutations**. Expected: 0 blockers, ≤ 1 warning in total (FR targets, PRD §3). Not shown in the demo; used by `pnpm eval:findings`.

Planted total for evals: A1–A7, B1–B2, C1 = **10 rule hits**; target recall 10/10.

## 6. History (40 past shipments, `data/seed/history.json`, generated by `tools/make-history.ts`, seed 42)
| Buyer | Country | Count | Years | Products | Planted history |
|---|---|---|---|---|---|
| Thames Street Apparel | GB | 8 | 2025–26 | 6109, 6110 | WGT-002 on 3 of them (for "every shipment to this buyer with a weight issue") |
| Hanami Trading | JP | 6 in 2025 + 2 in 2026 | 2025–26 | 7318, 8471 | – (answers "What did we ship to Japan last year?" = 6 in 2025) |
| Rheinwerk Systeme | DE | 6 | 2025–26 | 8471 | 1 PRC-001 |
| Gulf Souq Trading | AE | 6 | 2025–26 | 6109, 6205 | – |
| Maple Leaf Outfitters | CA | 4 | 2025 | 6110 | – |
| Brooklyn Basics | US | 4 | 2026 | 6109 | 1 DOC-002 |
| Nordic Knit AB | SE | 4 | 2025–26 | 6110 | – |
Each history row: facts (lines, totals, ports, mode, dates, value), status `closed`, `export_date`, summary chunk, findings as resolved rows. Pcs/carton for Thames 6109 = 50 in 7 of 8 (anomaly baseline for WGT-004/PRC-004 demos). The expected answers for the Ask demo are computed by `tools/make-history.ts` and written to `data/seed/expected-answers.json` (tests compare against it).

**Why the hero net weight is 1,450 kg (D-F57):** with net 1,600 the planted invoice gross 1,480 would sit BELOW net and fire WGT-001 as a sixth blocker. At 1,450 it stays above, so the hero has exactly the five blockers. The CI never prints net weight (SPEC §4.2 field sets), the PL does.

## 7. How fixtures are made (one source of truth)
- Source of truth is TypeScript: `tools/fixtures/{shipments,format,collect,pdf,xlsx,eml,photo,generate,history,canned}.ts` (6 shipments, 32 documents). `pnpm fixtures:make` writes `data/fixtures/shipments/<ref>/facts.json` (truth) + `mutations.json` (list of `{doc, key, value, planted}`) → `pnpm fixtures:make` (`tools/make-fixtures.ts`) renders every document with `@react-pdf/renderer` (PDFs), `exceljs` (XLSX, merged cells, carton ranges), `sharp` (photo: render PDF page → PNG → rotate 4°, Gaussian blur 0.6, JPEG q70), and RFC 822 `.eml` files.
- The same run writes golden labels `data/golden/<ref>/<file>.json` = `{ file, shipment, docType, sha256, planted[], facts: { <factKey>: { raw, value, where? } } }`: `raw` is exactly the text the document prints, `value` is `normaliseFact(raw)` (the Reader's own normaliser), `where` is `{sheet, ref}` for spreadsheet cells. The label is recorded WHILE drawing, so it cannot drift from the document. `data/golden/<ref>/expected.json` lists the planted errors (id, rule, severity, documents, fact keys) for `pnpm eval:findings`. Evals and tests read these; nobody hand-edits them.
- LLM fixtures: `LLM_MODE=record pnpm fixtures:record` (owner OK, H-5) runs the Reader live once over every fixture document and stores answers under `data/fixtures/llm/`. **Fixture hashes depend on document bytes: never regenerate documents after recording without re-recording.** The generator is deterministic (fixed fonts, fixed dates, `seed 42`, no timestamps in metadata).
- Demo clock: deadlines in fixtures are fixed dates; the Demo tab has "Demo clock offset" (`orgs.settings.demoClockOffsetMin`, used only by `core/clock.ts now()`), so on stage the SI cut-off can sit 14 h ahead without regenerating documents. The offset is shown as a small "demo clock +N h" chip in the workspace header when non-zero (honesty).

## 8. Demo send steps (`pnpm demo:send <step>` or the Demo tab)
| Step | Sends to `+niryatiq` | Header `X-NQ-Party` |
|---|---|---|
| `po` | `01-po.eml` (from "Thames Street Apparel") | `buyer:thames` |
| `docs` | one email with 02–07 attached (from Priya's Gmail alias) | `exporter:priya` |
| `photo` | `08-supinv.jpg` (or the presenter sends it on WhatsApp) | `supplier:murugan` |
| `cha_back` | `09-chk.pdf` (from "Kumar Clearing") | `cha:kumar` |
| `b` / `c` | full document sets of SHP-119 / SHP-120 | per party |
