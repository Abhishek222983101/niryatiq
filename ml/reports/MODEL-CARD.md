# Model card: niryat-hs-v1 (2026-12-13)

**Task.** Suggest the HS6 code for a free-text product description. Also returns HS4, calibrated probabilities, an abstain flag, nearest CROSS rulings and India 8-digit candidates. A suggestion only: confirm with your CHA.

**Model.** `BAAI/bge-small-en-v1.5` fine-tuned with a contrastive loss (in-batch negatives, distinct HS6 per batch) on public customs rulings and nomenclature text, plus a multinomial logistic head (L2, C=30), temperature T=1.036, hierarchical mask top-0 HS4. Abstain below tau=0.6774814128875732 (smallest max-probability giving at least 80% precision on validation).
Training: 365.2 s on NVIDIA GeForce RTX 5050 Laptop GPU. W&B: https://forge.coreweave.com/wandb/abhisheksoni1445-mistralfluence/niryatiq-hs/runs/8sp5uj5o.

**Data.** 25,892 real rulings in train (+ nomenclature and ITC-HS pairs for every HS6), 796 validation, 2,534 test. Split by time (time: train <= 2024-12-31, val 2025-01..06, test 2025-07 .. 2026-12); near-duplicates removed across splits. Real rulings cover 2,471 of 5,613 HS6 codes (44.0%); 94.1% of test rows have an HS6 seen in real training rulings.
Sources and licences: Kaggle CBP rulings 2020-2025 (CC0); AMCROSS NY rulings (US Government works; service licence 'Protoware'; subject and tariff number only, no body stored); ATLAS CROSS dataset (Apache-2.0, Flexify.AI); WCO HS 2022 nomenclature (PDDL); India ITC-HS 2022 lines (CC BY 4.0, yashodhank/india-import-compliance-data); HSCodeComp (Apache-2.0, out-of-distribution test only).

## Results (time-split test, n=2,534; 95% Wilson interval)
| Model | HS6 top-1 | HS6 top-3 | HS6 top-5 | HS4 top-1 |
|---|---|---|---|---|
| B0 majority in predicted chapter | 5.6% | 6.2% | 6.7% | 7.3% |
| B1 TF-IDF + LinearSVC | 34.4% | 49.5% | 55.0% | 44.2% |
| B2 frozen bge-small kNN | 31.3% | 49.0% | 56.7% | 43.1% |
| B3 Groq LLM zero-shot (200 recorded) | pending: no recorded Groq answers; session BUDGET=0 (needs owner approval to record 200 calls, H-5c) | | | |
| **M1 niryat-hs-v1 (ours)** | **38.4%** (36.5%-40.3%) | **58.2%** (56.2%-60.1%) | **65.8%** | **49.0%** |

### Out of distribution (never trained on): HS6 top-1 / top-3
| Model | HSCodeComp e-commerce titles (n=632) | India exporter hand-set (n=150) |
|---|---|---|
| B0 majority in predicted chapter | 2.7% / 3.3% | 0.7% / 2.0% |
| B1 TF-IDF + LinearSVC | 25.5% / 37.2% | 28.7% / 48.7% |
| B2 frozen bge-small kNN | 21.8% / 41.9% | 26.0% / 50.7% |
| **M1 niryat-hs-v1 (ours)** | **27.1% / 44.6%** | **24.7% / 48.7%** |
India 8-digit line within the top 3 suggestions under the predicted HS6: 18.7% overall, 75.7% when the HS6 was right. The hand-set has 150 rows (drafted from ITC-HS lines by the build agent; the 30-row team spot-check is still pending, Q-F12), so its intervals are wide: on it M1 and the classical baselines are not distinguishable, and the best baseline is slightly ahead on top-1. We report that as measured.
Selective: at tau the model answers 21.1% of test items with 75.7% precision (tau chosen on validation only).
Latency: p50 6.75 ms per text on NVIDIA GeForce RTX 5050 Laptop GPU.

## Limits
- CROSS is US importer wording; Indian exporter wording differs. The out-of-distribution numbers above are the ones to quote for Indian use.
- Digits 7-8 are India-specific and come from a retrieval step over ITC-HS 2022 lines: suggestions, not rulings.
- Rare codes (fewer than 20 training examples) are far less accurate; see the by-class breakdown in the JSON report.
- Labels come from the first tariff number of a ruling; multi-product rulings that span different headings were removed, so the model is not tested on them.
- Not legal advice. Duty rates, schemes and codes shown elsewhere in the product carry their own verified flags.
