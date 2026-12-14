---
doc: ml-pipeline
purpose: The real ML in NiryatIQ: an HS-code classifier trained by us on public customs rulings, measured honestly, served as a sidecar; plus the unit-price plausibility model (P1/P2).
status: active (finale)
owner: Abhishek
last_updated: 2026-12-12
reads_with: [SPEC.md §7.1, INTEGRATIONS.md, ../04-DELIVERY/BUILD-PLAN.md P5]
---
# NiryatIQ: ML pipeline

## 0. What is ML here, what is an API (say it this way to judges)
| Part | What it is | Ours? |
|---|---|---|
| Reading documents | Groq-hosted LLM + vision with our grounding, normalisers and rules | API + our code |
| Checks, authority, ₹ impact | Deterministic code (rules as data) | ours, no ML |
| **HS classifier `niryat-hs-v1`** | Dataset mined from ~30–60k public US CBP CROSS rulings + HS / ITC-HS nomenclature; contrastive fine-tune of a small encoder on our GPU; calibrated classifier head; abstention; India 8-digit retrieval; time-split and out-of-distribution evaluation against baselines | **trained by us** |
| **Unit-value plausibility** (P1/P2) | Robust statistics (+ optional IsolationForest) over UN Comtrade India export unit values | **built by us** |

## 1. Task
Input: a free-text product description as an exporter writes it (`"100% cotton knitted crew neck T-shirt, men's, 180 GSM"`). Output: top-3 HS6 with calibrated probabilities, HS4 top-3, an abstain flag, nearest training examples (for the "why"), and India 8-digit candidates under the top HS6. Digits 1–6 are WCO HS (same everywhere); digits 7–8 are India-specific, so the model predicts HS6 and a retrieval stage proposes the 8-digit line, always shown as "suggested, confirm with your CHA".

## 2. Data (download once, freeze with SHA-256 in `ml/data/MANIFEST.json`)
| Source | Size | Licence | Use |
|---|---|---|---|
| Kaggle `abdurrahmanhakanacar/us-customs-rulings-and-hts-codes-2020-2025` | 11,137 rulings, HS2022-era | CC0 | train/val/test (downloaded 12 Dec: `ml/data/raw/kaggle/cbp_cross_rulings_2020_2025.csv`, 11,137 rows, 2020-01-02 → 2025-12-31, 1,708 HS6) |
| AMCROSS bulk `https://amcross.us/api/v1/bulk/rulings.jsonl` | 222,685 records (size unknown; stream + filter) | ruling text = US Gov work (17 USC 105); service licence "Protoware" | optional: NY rulings 2015–2026: parse `TARIFF NO.:` from `body`; keep `subject`, date, number. Stream with a cap (stop at 60k kept rulings or 2 GB read). If the endpoint fails or its terms forbid reuse, train on Kaggle + ATLAS + nomenclature and say so in the model card (Q-F14) |
| ATLAS mirror `Dayanand314Krishna/cross_rulings_hts_dataset_for_tariffs` (HF) | 18,731 rulings, 2,992 codes, 23.7 MB | Apache-2.0, attribution "Flexify.AI" | phrasing variety (LLM-written descriptions) |
| `datasets/harmonized-system` (GitHub CSV) | 5,613 HS6 (HS2022) | PDDL | label space, hierarchy, (text, code) pairs for unseen codes |
| `yashodhank/india-import-compliance-data` `data/itchs/2022/all.csv` | 12,587 eight-digit lines with `hs6` | CC BY 4.0 | India 8-digit children + descriptions (attribution on /proof) |
| HSCodeComp (HF `chenjianhui0428/HSCodeComp`) | 632 e-commerce items | Apache-2.0 | out-of-distribution test only |
| Our Indian exporter hand-set `ml/data/india_handset.csv` | 150 exporter-style descriptions. T3 paraphrases each from one ITC-HS 8-digit line, across ≥ 30 chapters weighted to Indian exports (61, 62, 52, 71, 84, 85, 73, 30, 09, 10…). The label is that source line, never a guess. Token Jaccard with the source text must be < 0.5, so rows are not copies of the nomenclature pairs used in training. The team spot-checks 30 (Q-F12, D-F93) | ours | out-of-distribution test only (labelled "drafted from ITC-HS lines, small"; add "30 team-checked" only after the spot-check has happened) |
Not used: `tien314/train`, `samabos/product_hscode`, synthetic `hsclassify-micro` (unknown provenance or synthetic). CBP `/api/search` now needs a CAPTCHA token (403 on 12 Dec), so no scraping. Strip addressee blocks (requester names) before anything is saved.

## 3. Dataset build (`ml/scripts/01_fetch.py`, `02_build.py`)
1. Fetch → `ml/data/raw/` (gitignored); write SHA-256 + row counts to `MANIFEST.json`.
2. Label = first code after `TARIFF NO.:` → first 6 digits = HS6. Drop: revoked/modified rulings (AMCROSS relations), multi-code rulings with different HS4, codes not in HS2022 (validate HS6 against the nomenclature CSV).
3. Text = `subject` with boilerplate removed (`^The tariff classification of (an? |the )?` … ` from <country>$`), country names and ruling numbers removed; plus a long variant (subject + first facts sentence, ≤ 128 tokens).
4. Augment unseen codes: every HS6 description and India 8-digit description becomes a (text, hs6) pair (marked `synthetic=1`, never in test).
5. Split **by time**: train ≤ 2024-12-31, val 2025-01 → 2025-06, test 2025-07 → 2026-12. Near-duplicate removal across splits (normalised text + MinHash Jaccard ≥ 0.9). Never quote random-split numbers. The Kaggle file alone gives train 8,526 · val 1,140 · test 1,471 before dedup (counted 12 Dec); 2026 test rows come only from AMCROSS.
6. Output `ml/data/processed/{train,val,test}.parquet` + `labels.json` + `stats.json` (rows, classes, HS6 coverage, per-chapter counts).

## 4. Models (`ml/scripts/03_baselines.py`, `04_train.py`)
| Id | Model | Why |
|---|---|---|
| B0 | majority class within predicted chapter (keyword chapter map) | floor |
| B1 | TF-IDF (word 1–2 + char 3–5) + LinearSVC (scikit-learn) | classical baseline to beat; strong in-distribution |
| B2 | frozen `BAAI/bge-small-en-v1.5` embeddings, kNN over train + nomenclature | zero-training baseline (ESANN 2023: top-3 ≈ 0.90 on their data) |
| B3 | Groq LLM zero-shot with retrieved candidates (200-item sample, recorded) | "our model vs a general LLM" on the same split |
| **M1** | **`bge-small-en-v1.5` fine-tuned with sentence-transformers `MultipleNegativesRankingLoss`** on (description, same-HS6 description or HS6 nomenclature text), `BatchSamplers.NO_DUPLICATES`, fp16, max_seq 96, batch 128, 3 epochs, lr 2e-5, warmup 10 %; then **LogisticRegression head** (multinomial, C tuned on val) over embeddings for HS6; HS2/HS4 heads; **hierarchical masking** (HS6 candidates restricted to children of the top-2 HS4) | contrastive + classical head beat end-to-end fine-tune on trade text (Anggoro 2025); fits 8 GB |
| Stage 2 | cosine retrieval of the query over India 8-digit descriptions under the top HS6 | proposes digits 7–8 |
| Calibration | temperature scaling on val; abstain threshold τ = the smallest max-prob giving ≥ 80 % precision on val | makes a 55–65 % top-1 model useful |
Hardware: RTX 5050 8 GB (Blackwell) → needs a CUDA 12.8+ PyTorch wheel [VERIFY in P5.1; CPU fallback works, slower]. Seeds fixed (42); `ml/reports/env.json` records versions.

## 5. Evaluation (`ml/scripts/05_eval.py`) → `ml/reports/hs-v1.json` + `ml/reports/MODEL-CARD.md`
- Metrics: top-1 / top-3 / top-5 accuracy at HS2, HS4, HS6 with Wilson 95 % CI; macro-F1 HS6; accuracy by chapter; frequent vs rare classes (≥ 20 vs < 20 train examples); selective accuracy (coverage at τ); India-8 hit rate on the hand-set.
- Sets: (a) time-split test; (b) HSCodeComp truncated to HS6; (c) India hand-set. Same sets for B0–B3 and M1.
- Report schema (file `ml/reports/hs-v1.schema.json`, D-F30): `{ status: "pending"|"final", generatedAt, command, gitSha, wandbUrl, model, version, trainedAt, data{sources[], nTrain, nVal, nTest, nClassesHs6, hs6Coverage}, results{ timeSplit{hs2,hs4,hs6:{top1,top3,top5,ci95}}, hscodecomp{…}, indiaHandset{…}, selective{tau, coverage, precision} }, baselines{b0,b1,b2,b3}, confusions[top 10], timing{trainSeconds, gpu, inferMsP50} }`.
- Check: `uv run scripts/check_report.py reports/hs-v1.json` prints `valid` (JSON Schema 2020-12, written in P5.4; the fields match SPEC §12.1). P5.1 commits the placeholder `{ "status": "pending" }`.
- Expected range (estimate, not a promise; from D-ml-libs research): HS4 top-1 75–85 %, HS6 top-1 50–65 %, HS6 top-3 70–80 % on the time split; 10–20 points lower out of distribution. Published anchors: ATLAS 70B SFT 57.5 % HS6 on CROSS; KCS RoBERTa 86 % HS6 with 200k in-domain cases. **Whatever we measure is what /proof shows.**
- MODEL-CARD.md: intended use, data + licences + attribution, metrics table, limits (US importer wording ≠ Indian exporter wording; ~3k of 5.6k HS6 codes seen; label drift), "suggestion only, confirm with CHA".

## 6. Serving (`ml/serve/app.py`, FastAPI + uvicorn)
- `GET /health` · `POST /v1/classify {texts[], k}` (SPEC §7.1 contract) · `POST /v1/embed {texts[]}` → 384-d (base bge-small, for repository search).
- Loads `ml/artifacts/hs-v1/` (sentence-transformer dir + `head.joblib` + `labels.json` + `india8.parquet` + τ). Bearer `HS_SIDECAR_TOKEN` (D-F41). Never run the sidecar during P5.3 (it shares the 8 GB VRAM). p50 < 40 ms per text on GPU, < 150 ms on CPU [estimate; measure].
- Reached by Vercel through a cloudflared quick tunnel (INTEGRATIONS). Stretch (🧪, only if P5 is early): ONNX int8 export + `@huggingface/transformers` in-process (`serverExternalPackages`, `outputFileTracingExcludes` for onnxruntime CUDA libs); parity check cosine > 0.99 on 200 samples before switching.

## 7. Layout and commands
```
ml/
  pyproject.toml           # uv; deps: torch (cu128), sentence-transformers, scikit-learn, pandas, pyarrow, datasets, fastapi, uvicorn, joblib, datasketch, wandb
  data/raw/ (gitignored)   data/processed/ (gitignored)   data/MANIFEST.json   data/india_handset.csv
  scripts/01_fetch.py 02_build.py 03_baselines.py 04_train.py 05_eval.py 06_export.py 07_price.py check_report.py
  tests/                   # pytest: sidecar contract vs SPEC §7.1, bearer 401
  artifacts/hs-v1/ (gitignored; zipped copy kept locally)
  reports/hs-v1.json  reports/hs-v1.schema.json  reports/price-v1.json  reports/MODEL-CARD.md  reports/env.json   (committed: /proof reads these)
  serve/app.py
```
`uv run ml/scripts/0N_*.py` in order; each script is idempotent and prints one summary line. Time budget: fetch + build 45 min · baselines 20 min · fine-tune 20–40 min · eval 15 min · serve 20 min. **Measure the first epoch time in the first 30 minutes of P5; if > 25 min/epoch, cut to 1 epoch or MiniLM-L6.**

### 7.1 GPU usage map (🔥 = set laptop to performance mode + max fan before starting)
| Step | Script | Device | Load | Wall time (estimate) |
|---|---|---|---|---|
| Fetch + build dataset | 01, 02 | CPU, network | light | 30–45 min (download-bound) |
| B1 TF-IDF + LinearSVC | 03 | CPU (all cores) | medium | 3–8 min |
| 🔥 B2 frozen embeddings (encode ~60k texts) | 03 | GPU | medium, short | 2–5 min |
| 🔥🔥 **M1 contrastive fine-tune** (3 epochs) | 04 | GPU | **heavy, sustained** (VRAM ~5–7 GB, fp16) | 20–40 min |
| M1 head + calibration | 04 | CPU | medium | 3–6 min |
| 🔥 Eval (encode test + OOD sets) | 05 | GPU | medium, short | 2–4 min |
| ONNX export (stretch) | 06 | CPU | light | 2 min |
| Sidecar serving during the demo | serve | GPU (or CPU) | light, idle most of the time | always on |
| Price model (Comtrade) | price_* | CPU | light | < 2 min |
Before 🔥🔥 steps: plug in the charger, close the browser tabs you don't need, `nvidia-smi` shows no other GPU process, performance profile + max fan (owner checkpoint H-12). Watch `nvidia-smi -l 5` or the W&B system panel; stop if GPU temperature stays > 87 °C.

## 8. Unit-value plausibility (P1 rule PRC-004; P2 IsolationForest)
- Data: UN Comtrade, reporter India (699), flow X, HS6, partners, years 2022–2024 (`fobvalue`, `netWgt`); free key (H-10) or the public preview (500 rows/call, no key) for the hero HS6 codes only.
- Unit value `uv = fobvalue / netWgt` (USD/kg), drop `netWgt = 0` or estimated. Per HS6: median and MAD of log uv across partners and years; band P5–P95; fall back to HS4 when < 10 rows.
- Flag `|robust z| > 3.5` → PRC-004 (info) with the band and top 3 reference destinations. Optional P2: IsolationForest (contamination 0.01–0.02) on [log uv, log value, log kg, z]; agreement rate with robust z reported.
- Evaluation: no labelled anomalies exist → inject synthetic anomalies (×/÷ 3–20 on 2 % of rows), report recall at a fixed false-positive rate; manual look at the top 30 flags. Wording on screen: "outside the usual range vs India's national average", never "fraud".
- Script `ml/scripts/07_price.py`; demo HS6 610910, 847141, 731815.
- Artefact: `data/comtrade/bands.json` = `{ generatedAt, source, bands: { "<hs6>": { p5, p50, p95, n, years, fallback: 'hs4' | null } } }` (P5.7's `jq '[.bands[]]|length'` counts it) + `ml/reports/price-v1.json` = `{ status, generatedAt, command, gitSha, wandbUrl, hs6: { "<code>": { n, p5, p50, p95, fallback } }, eval: { injected, recallAtFpr: [{ fpr, recall }] } }`.

## 9. Experiment tracking: Weights & Biases (every ML number has a chart)
- Setup: **done 12 Dec**, the owner's key is in the gitignored `.env` as `WANDB_API_KEY` (+ `WANDB_PROJECT=niryatiq-hs`). Scripts run from `ml/` as `uv run --env-file ../.env scripts/0N_*.py`; no `wandb login` needed. After the final run the owner sets the project **Public** in the W&B UI so judges can open it (H-13). If the network is down: `WANDB_MODE=offline`, then `uv run --env-file ../.env wandb sync wandb/offline-*`.
- Every script calls `wandb.init(project="niryatiq-hs", job_type=<step>, config=<all hyper-parameters + data hashes>, tags=["hs-v1"])`. Library hooks: sentence-transformers trainer `report_to=["wandb"]` [VERIFY in P5 via Context7 `/huggingface/sentence-transformers`]; system metrics (GPU util, VRAM, temperature, power) are captured by W&B automatically.
| Run (`job_type`) | What is logged | Charts you will see |
|---|---|---|
| `data-build` | row counts per source, per split, per chapter; HS6 coverage; duplicate removals; `dataset` artifact (`hs-v1-data`, hashes) | bar: examples per chapter; table: sample rows; histogram: examples per class (long tail) |
| `baseline-b0`…`b3` | top-1/3/5 at HS2/4/6 on val + test | grouped bar vs M1 (same panel) |
| `train-m1` | train loss per step, lr schedule, epoch time, grad norm, val retrieval accuracy per epoch, GPU util/VRAM/temp | line: loss and lr; line: val acc per epoch; system panel |
| `head-m1` | val accuracy per C; temperature; τ | line: acc vs C; reliability diagram (custom line plot) |
| `eval-hs-v1` | all metrics with CI; per-chapter accuracy; frequent vs rare; selective accuracy curve; confusion matrix (top 20 HS4); `wandb.Table` of every test prediction (text, true, top-3, p, correct); `model` artifact `niryat-hs-v1` | bar with error bars; coverage–accuracy curve; confusion heatmap; filterable error table |
| `price-v1` (P1) | rows per HS6, band widths, injected-anomaly recall vs FPR | line: recall vs FPR; table: top 30 flags |
- A W&B **Report** "NiryatIQ · HS classifier v1" (built from these panels in the UI, 10 minutes) is linked from `/proof` and the model card next to the JSON report. The JSON in `ml/reports/` stays the source for the site (FR-45); W&B is the visual record. `05_eval.py` writes the W&B run URL into `hs-v1.json → wandbUrl`.

## 10. Honest limits (also on /trust)
CROSS is US importer wording; Indian exporter text differs → out-of-distribution numbers are the ones to quote. Coverage ≈ 3k of 5.6k HS6 codes; unseen codes rely on nomenclature pairs. India digits 7–8 are suggestions. An open-source Indian ITC-HS classifier exists (Prevyl, self-reported 75.2 % 8-digit on its own suite); our difference is the measured, time-split protocol and that HS sits inside document checking (HSC-003), not as a standalone lookup.
