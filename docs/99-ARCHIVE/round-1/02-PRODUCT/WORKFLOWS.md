---
doc: workflows
status: filled
last_updated: 2026-11-30
---
# Workflows (also the demo and e2e scripts)

## W1 — Ramesh: t-shirts, Tiruppur → UK (happy path)
1. `/` → clicks "Ramesh" label → composer fills: "100% cotton knitted round-neck t-shirts", United Kingdom, Sea, FOB ₹12,00,000, 5,000 pcs.
2. Build my readiness pack → HS card `6109.10.00`, confidence ≥ 0.8, reasons → Use this code.
3. `/ship/demo-ramesh` → manifest stamps in: policy Free; mandatory docs; AEPC RCMC; UK CETA proof of origin; RoSCTL + Drawback (no RoDTEP — exclusive); UK duty saving; score.
4. Check my documents → Use demo files (bad set) → 3 issues → score drops → fix note.
5. Ask a question → "Is RoDTEP valid next year?" → cited answer.
**Error path:** product text "shirt" → question "Knitted or woven?" → answer → continue. Classify fails → input kept, retry.

## W2 — Priya: steel bolts, Pune → Germany (risk path)
1. `/` → "Priya" label → "zinc-plated steel hex bolts M10", Germany, Sea, FOB ₹18,00,000, 9,000 kg.
2. HS `7318.15.xx` → pack shows **CBAM flag** (risk) with emissions-data checklist, EEPC RCMC, RoDTEP at capped rate, Drawback.
3. Copilot: "What does CBAM mean for my buyer?" → cited answer.
