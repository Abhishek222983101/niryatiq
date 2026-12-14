"""P5.4: evaluate M1 against B0-B3 on the time-split test, HSCodeComp (OOD) and the India hand-set; write reports/hs-v1.json,
MODEL-CARD.md and the W&B run `eval-hs-v1` (CI bars, coverage curve, confusion, error table, model artifact `niryat-hs-v1`).
Uses serve/hsmodel.py, the exact code the sidecar serves. tau comes from validation only (no test peeking).
Run from ml/: uv run --env-file ../.env scripts/05_eval.py
"""
from __future__ import annotations

import json
import shutil
import sys
import time
from collections import Counter

import numpy as np
import pandas as pd
import torch

from common import ART, ML, PROC, REPORTS, SEED, env_info, git_sha, now_iso, read_json, seed_all, wandb_init, wilson, write_json

sys.path.insert(0, str(ML / "serve"))
from hsmodel import HSModel, MODEL_NAME  # noqa: E402
from hsmetrics import KS, LabelSpace, eval_sets, evaluate, load_splits  # noqa: E402

COMMAND = "uv run --env-file ../.env scripts/05_eval.py"


def build_neighbour_index(m: HSModel, train: pd.DataFrame) -> None:
    """Real CROSS rulings only (never synthetic nomenclature rows), embedded with the fine-tuned encoder: the 'why' for a suggestion."""
    real = train[(train["synthetic"] == 0) & train["source"].isin(["kaggle", "amcross"])].reset_index(drop=True)
    X = m.embed(real["text"].tolist()).cpu().numpy().astype(np.float16)
    real["source_label"] = "CROSS " + real["ruling"].fillna("").astype(str)
    real[["text", "hs6", "source_label"]].to_parquet(ART / "neighbours.parquet", index=False)
    np.save(ART / "neighbours_emb.npy", X)


def selective(P: np.ndarray, truth: np.ndarray, tau: float | None) -> dict:
    pmax, hit = P.max(1), (P.argmax(1) == truth)
    if tau is None:
        return {"tau": None, "coverage": None, "precision": None, "note": "no threshold reached 80% precision on validation"}
    sel = pmax >= tau
    return {"tau": tau, "coverage": round(float(sel.mean()), 4), "precision": round(float(hit[sel].mean()), 4) if sel.any() else None, "nSelected": int(sel.sum())}


def coverage_curve(P: np.ndarray, truth: np.ndarray, n: int = 25) -> list[list[float]]:
    pmax, hit = P.max(1), (P.argmax(1) == truth)
    order = np.argsort(-pmax)
    rows = []
    for f in np.linspace(0.05, 1.0, n):
        k = max(1, int(round(f * len(order))))
        rows.append([round(k / len(order), 4), round(float(hit[order[:k]].mean()), 4), round(float(pmax[order[k - 1]]), 4)])
    return rows


def main() -> int:
    seed_all()
    ls = LabelSpace()
    sp = load_splits()
    sets = eval_sets(ls, sp)
    counts = sp["train"][sp["train"]["synthetic"] == 0]["hs6"].value_counts().to_dict()
    stats = read_json(PROC / "stats.json", {})
    manifest = read_json(ML / "data" / "MANIFEST.json", {})
    train_info = read_json(ART / "train.json", {}) or {}
    base = read_json(REPORTS / "baselines.json", {}) or {}

    m = HSModel(ART, load_base=False)
    build_neighbour_index(m, sp["train"])
    m = HSModel(ART, load_base=False)  # reload so the neighbour index is in memory
    run = wandb_init("eval-hs-v1", config={"model": MODEL_NAME, "version": m.version, "seed": SEED, "meta": m.meta, "env": env_info()}, name="eval-hs-v1", tags=["eval"])

    results, probs, truths = {}, {}, {}
    for name, df in sets.items():
        P, _ = m.probs(df["text"].tolist())
        probs[name], truths[name] = P, ls.truth(df["hs6"].tolist(), "hs6")
        results[name] = evaluate(P, df["hs6"].tolist(), ls, counts)
        results[name]["n"] = len(df)
        if name == "hscodecomp":
            results[name]["dropped"] = int(df.attrs.get("dropped", 0))

    sel = selective(probs["timeSplit"], truths["timeSplit"], m.tau)
    sel_val = selective(probs["timeSplitVal"], truths["timeSplitVal"], m.tau)
    curve = coverage_curve(probs["timeSplit"], truths["timeSplit"])

    # India 8-digit hit rate on the hand-set (true ITC-HS line within the top-3 lines suggested under the predicted HS6)
    india_hit = None
    if "indiaHandset" in sets:
        hs = sets["indiaHandset"].reset_index(drop=True)
        P, X = probs["indiaHandset"], None
        hits, cond_hits, cond_n = 0, 0, 0
        for i, row in hs.iterrows():
            out = m.classify([row["text"]], k=1)["items"][0]
            codes = [c["code"] for c in out["india8"]]
            ok = row["itc8"] in codes
            hits += ok
            if out["hs6"][0]["code"] == row["hs6"]:
                cond_n += 1
                cond_hits += ok
        india_hit = {"top3": round(hits / len(hs), 4), "top3GivenHs6Correct": round(cond_hits / cond_n, 4) if cond_n else None, "n": len(hs)}
        results["indiaHandset"]["india8Hit"] = india_hit

    # confusions on the time-split test
    test = sets["timeSplit"].reset_index(drop=True)
    pred6 = probs["timeSplit"].argmax(1)
    errs = Counter()
    for t, p in zip(truths["timeSplit"], pred6):
        if t != p:
            errs[(ls.hs6[t], ls.hs6[p])] += 1
    confusions = [{"true": a, "pred": b, "n": n, "trueDesc": ls.desc[a], "predDesc": ls.desc[b]} for (a, b), n in errs.most_common(10)]

    # latency
    infer_ms = round(m.bench(), 2)

    # baselines block in the report schema shape
    def brief(b):
        if not b or b.get("status") != "final":
            return {"status": "pending", **({"reason": b.get("reason")} if b and b.get("reason") else {})}
        return {"status": "final", "desc": b["desc"], "results": {s: {lvl: {k: v for k, v in r[lvl].items() if k in ("top1", "top3", "top5", "ci95", "n")} for lvl in ("hs2", "hs4", "hs6")} for s, r in b["results"].items()}, "macroF1Hs6": {s: r["macroF1Hs6"] for s, r in b["results"].items()}}

    baselines = {k: brief(base.get(k)) for k in ("b0", "b1", "b2", "b3")}

    # verdict vs B1 (the honesty rule: report it either way)
    verdict = {}
    if base.get("b1", {}).get("status") == "final":
        b1 = base["b1"]["results"]["timeSplit"]["hs6"]
        m1 = results["timeSplit"]["hs6"]
        verdict = {"m1Top1": m1["top1"], "b1Top1": b1["top1"], "m1Top3": m1["top3"], "b1Top3": b1["top3"], "m1AtLeastB1Top1": m1["top1"] >= b1["top1"], "m1AtLeastB1Top3": m1["top3"] >= b1["top3"]}

    sources = []
    for rel, info in manifest.get("files", {}).items():
        if rel.endswith("csv") or rel.endswith("jsonl"):
            sources.append({"file": rel, "rows": info.get("rows"), "licence": info.get("licence"), "sha256": info["sha256"][:16]})
    report = {
        "status": "final", "generatedAt": now_iso(), "command": COMMAND, "gitSha": git_sha(),
        "wandbUrl": run.url or "", "model": MODEL_NAME, "version": m.version, "trainedAt": m.meta.get("trainedAt"),
        "data": {"sources": sources, "nTrain": stats["rows"]["train"], "nTrainReal": stats["rowsReal"]["train"], "nVal": stats["rows"]["val"], "nTest": stats["rows"]["test"],
                 "nClassesHs6": stats["nHs6Nomenclature"], "nClassesHs6TrainReal": stats["nClassesHs6TrainReal"], "hs6Coverage": stats["hs6Coverage"],
                 "testHs6SeenInRealTrain": stats["testHs6SeenInTrainReal"], "split": "time: train <= 2024-12-31, val 2025-01..06, test 2025-07 .. 2026-12"},
        "results": {"timeSplit": results["timeSplit"], "timeSplitVal": results["timeSplitVal"], "hscodecomp": results["hscodecomp"], **({"indiaHandset": results["indiaHandset"]} if "indiaHandset" in results else {}),
                    "selective": {**sel, "valSelective": sel_val, "coverageCurve": {"columns": ["coverage", "precision", "minProb"], "rows": curve}}},
        "baselines": baselines, "verdict": verdict, "confusions": confusions,
        "timing": {"trainSeconds": train_info.get("trainSeconds"), "gpu": env_info().get("gpu"), "inferMsP50": infer_ms, "peakVramGb": train_info.get("peakVramGb")},
        "head": {k: m.meta.get(k) for k in ("C", "T", "maskTopHs4", "tau", "valTop1", "valTop3")},
    }
    write_json(REPORTS / "hs-v1.json", report)
    write_json(REPORTS / "env.json", env_info())

    # ---- W&B: metrics, tables, figures, model artifact
    import wandb

    flatm = {}
    for s in ("timeSplit", "hscodecomp", "indiaHandset"):
        if s in results:
            for lvl in ("hs2", "hs4", "hs6"):
                for k in KS:
                    flatm[f"{s}/{lvl}/top{k}"] = results[s][lvl][f"top{k}"]
            flatm[f"{s}/macroF1Hs6"] = results[s]["macroF1Hs6"]
    run.log(flatm)
    run.summary.update({**flatm, "tau": m.tau, "selective_coverage": sel.get("coverage"), "selective_precision": sel.get("precision"), "infer_ms_p50": infer_ms})
    run.log({"coverage_accuracy": wandb.plot.line(wandb.Table(columns=["coverage", "precision", "minProb"], data=curve), "coverage", "precision", title="Selective accuracy (test): precision vs coverage")})
    top = Counter(test["hs6"]).most_common(1)
    ch = results["timeSplit"]["byChapter"]
    run.log({"per_chapter_top1": wandb.plot.bar(wandb.Table(columns=["chapter", "top1", "n"], data=[[c, v["top1"], v["n"]] for c, v in sorted(ch.items())]), "chapter", "top1", title="HS6 top-1 by chapter (test)")})

    # error table of every test prediction
    P = probs["timeSplit"]
    rows = []
    for i in range(len(test)):
        o = np.argsort(-P[i])[:3]
        rows.append([test.at[i, "text"], test.at[i, "hs6"], ", ".join(ls.hs6[j] for j in o), round(float(P[i, o[0]]), 3), bool(ls.hs6[o[0]] == test.at[i, "hs6"])])
    run.log({"test_predictions": wandb.Table(columns=["text", "true_hs6", "top3", "p_top1", "correct"], data=rows)})

    # HS4 confusion (20 most frequent headings in test)
    t4 = [c[:4] for c in test["hs6"]]
    p4 = [ls.hs6[j][:4] for j in pred6]
    names = [c for c, _ in Counter(t4).most_common(20)]
    sel_ix = [i for i in range(len(t4)) if t4[i] in names]
    run.log({"hs4_confusion_top20": wandb.plot.confusion_matrix(y_true=[names.index(t4[i]) for i in sel_ix], preds=[names.index(p4[i]) if p4[i] in names else len(names) for i in sel_ix], class_names=names + ["other"])})

    # figures with CI whiskers (matplotlib)
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        fig, ax = plt.subplots(figsize=(8, 4))
        models = [("B0", base.get("b0")), ("B1", base.get("b1")), ("B2", base.get("b2")), ("M1", None)]
        xs, vals, los, his, labs = [], [], [], [], []
        for i, (nm, b) in enumerate(models):
            r = results["timeSplit"]["hs6"] if nm == "M1" else (b["results"]["timeSplit"]["hs6"] if b and b.get("status") == "final" else None)
            if not r:
                continue
            v = r["top3"]; lo, hi = r["ci95"]["top3"]
            xs.append(len(xs)); vals.append(v); los.append(v - lo); his.append(hi - v); labs.append(nm)
        ax.bar(xs, vals, yerr=[los, his], capsize=4, color="#1f4fd8")
        ax.set_xticks(xs, labs); ax.set_ylim(0, 1); ax.set_ylabel("HS6 top-3 (test, 95% Wilson CI)")
        ax.set_title("niryat-hs-v1 vs baselines, time-split test")
        fig.tight_layout()
        FIG = REPORTS / "figures"; FIG.mkdir(exist_ok=True)
        fig.savefig(FIG / "models_top3.png", dpi=140)
        run.log({"models_top3_ci": wandb.Image(str(FIG / "models_top3.png"))})
        plt.close(fig)
    except ImportError:
        print("[eval] matplotlib missing: skipping the CI figure (W&B bar charts still logged)")

    # model card
    (REPORTS / "MODEL-CARD.md").write_text(model_card(report, ls))

    # model artifact (encoder + head + labels + india8 + neighbours)
    art = wandb.Artifact("niryat-hs-v1", type="model", description="Fine-tuned bge-small encoder + calibrated HS heads", metadata={"version": m.version, **m.meta})
    for p in ["encoder", "head.joblib", "labels.json", "india8.parquet", "india8_emb.npy", "neighbours.parquet", "neighbours_emb.npy", "train.json"]:
        pp = ART / p
        if pp.is_dir():
            art.add_dir(str(pp), name=p)
        elif pp.exists():
            art.add_file(str(pp), name=p)
    run.log_artifact(art)
    run.finish()
    # keep the final report's wandbUrl (run.url is set before finish)
    t = results["timeSplit"]["hs6"]; h4 = results["timeSplit"]["hs4"]
    print(f"eval ok: test n={t['n']}  hs6 top1={t['top1']} top3={t['top3']} top5={t['top5']}  hs4 top1={h4['top1']}  hscodecomp hs6 top3={results['hscodecomp']['hs6']['top3']}"
          f"  india hs6 top3={results.get('indiaHandset', {}).get('hs6', {}).get('top3')}  tau={m.tau} p50={infer_ms}ms  verdict={verdict}")
    return 0


def ood_table(r: dict, hc: dict, ih: dict | None, f) -> str:
    """Every model on the two out-of-distribution sets (not trained on). Honest: whichever model wins, wins."""
    def cell(res: dict | None, s: str) -> str:
        x = (res or {}).get(s, {}).get("hs6") if res else None
        return f"{f(x['top1'])} / {f(x['top3'])}" if x else "n/a"
    rows = []
    for nm, key in [("B0 majority in predicted chapter", "b0"), ("B1 TF-IDF + LinearSVC", "b1"), ("B2 frozen bge-small kNN", "b2")]:
        b = r["baselines"][key]
        if b.get("status") == "final":
            rows.append(f"| {nm} | {cell(b['results'], 'hscodecomp')} | {cell(b['results'], 'indiaHandset')} |")
    rows.append(f"| **M1 niryat-hs-v1 (ours)** | **{f(hc['hs6']['top1'])} / {f(hc['hs6']['top3'])}** | **{f(ih['hs6']['top1']) + ' / ' + f(ih['hs6']['top3']) if ih else 'n/a'}** |")
    note = ""
    if ih:
        note = (f"\nIndia 8-digit line within the top 3 suggestions under the predicted HS6: {f(ih['india8Hit']['top3'])} overall, {f(ih['india8Hit']['top3GivenHs6Correct'])} when the HS6 was right. "
                "The hand-set has 150 rows (drafted from ITC-HS lines by the build agent; the 30-row team spot-check is still pending, Q-F12), so its intervals are wide: on it M1 and the classical baselines are not distinguishable, and the best baseline is slightly ahead on top-1. We report that as measured.")
    return ("### Out of distribution (never trained on): HS6 top-1 / top-3\n| Model | HSCodeComp e-commerce titles (n=%d) | India exporter hand-set (n=%d) |\n|---|---|---|\n" % (hc["hs6"]["n"], ih["hs6"]["n"] if ih else 0)) + "\n".join(rows) + note


def model_card(r: dict, ls: LabelSpace) -> str:
    t, h = r["results"]["timeSplit"], r["results"]
    f = lambda x: "n/a" if x is None else f"{100 * x:.1f}%"
    ci = lambda m, k: f"{f(m['ci95'][k][0])}-{f(m['ci95'][k][1])}"
    rows = []
    for nm, key in [("B0 majority in predicted chapter", "b0"), ("B1 TF-IDF + LinearSVC", "b1"), ("B2 frozen bge-small kNN", "b2")]:
        b = r["baselines"][key]
        if b.get("status") == "final":
            x = b["results"]["timeSplit"]["hs6"]
            rows.append(f"| {nm} | {f(x['top1'])} | {f(x['top3'])} | {f(x['top5'])} | {f(b['results']['timeSplit']['hs4']['top1'])} |")
    b3 = r["baselines"]["b3"]
    rows.append(f"| B3 Groq LLM zero-shot (200 recorded) | {'pending: ' + b3.get('reason', '') if b3.get('status') != 'final' else 'see report'} | | | |")
    x = t["hs6"]
    rows.append(f"| **M1 niryat-hs-v1 (ours)** | **{f(x['top1'])}** ({ci(x, 'top1')}) | **{f(x['top3'])}** ({ci(x, 'top3')}) | **{f(x['top5'])}** | **{f(t['hs4']['top1'])}** |")
    hc, ih = h["hscodecomp"], h.get("indiaHandset")
    sel = h["selective"]
    d = r["data"]
    return f"""# Model card: {r['model']} ({r['version']})

**Task.** Suggest the HS6 code for a free-text product description. Also returns HS4, calibrated probabilities, an abstain flag, nearest CROSS rulings and India 8-digit candidates. A suggestion only: confirm with your CHA.

**Model.** `BAAI/bge-small-en-v1.5` fine-tuned with a contrastive loss (in-batch negatives, distinct HS6 per batch) on public customs rulings and nomenclature text, plus a multinomial logistic head (L2, C={r['head']['C']:g}), temperature T={r['head']['T']:.3f}, hierarchical mask top-{r['head']['maskTopHs4']} HS4. Abstain below tau={r['head']['tau']} (smallest max-probability giving at least 80% precision on validation).
Training: {r['timing']['trainSeconds']} s on {r['timing']['gpu']}. W&B: {r['wandbUrl']}.

**Data.** {d['nTrainReal']:,} real rulings in train (+ nomenclature and ITC-HS pairs for every HS6), {d['nVal']:,} validation, {d['nTest']:,} test. Split by time ({d['split']}); near-duplicates removed across splits. Real rulings cover {d['nClassesHs6TrainReal']:,} of {d['nClassesHs6']:,} HS6 codes ({f(d['hs6Coverage'])}); {f(d['testHs6SeenInRealTrain'])} of test rows have an HS6 seen in real training rulings.
Sources and licences: Kaggle CBP rulings 2020-2025 (CC0); AMCROSS NY rulings (US Government works; service licence 'Protoware'; subject and tariff number only, no body stored); ATLAS CROSS dataset (Apache-2.0, Flexify.AI); WCO HS 2022 nomenclature (PDDL); India ITC-HS 2022 lines (CC BY 4.0, yashodhank/india-import-compliance-data); HSCodeComp (Apache-2.0, out-of-distribution test only).

## Results (time-split test, n={t['hs6']['n']:,}; 95% Wilson interval)
| Model | HS6 top-1 | HS6 top-3 | HS6 top-5 | HS4 top-1 |
|---|---|---|---|---|
""" + "\n".join(rows) + f"""

{ood_table(r, hc, ih, f)}""" + f"""
Selective: at tau the model answers {f(sel.get('coverage'))} of test items with {f(sel.get('precision'))} precision (tau chosen on validation only).
Latency: p50 {r['timing']['inferMsP50']} ms per text on {r['timing']['gpu']}.

## Limits
- CROSS is US importer wording; Indian exporter wording differs. The out-of-distribution numbers above are the ones to quote for Indian use.
- Digits 7-8 are India-specific and come from a retrieval step over ITC-HS 2022 lines: suggestions, not rulings.
- Rare codes (fewer than 20 training examples) are far less accurate; see the by-class breakdown in the JSON report.
- Labels come from the first tariff number of a ruling; multi-product rulings that span different headings were removed, so the model is not tested on them.
- Not legal advice. Duty rates, schemes and codes shown elsewhere in the product carry their own verified flags.
"""


if __name__ == "__main__":
    sys.exit(main())
