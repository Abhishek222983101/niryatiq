"""P5.2: baselines B0-B3 on the same eval sets as M1 (ML-PIPELINE §4-§5). One W&B run per baseline (baseline-b0 ... b3).

B0 majority class within a predicted chapter; B1 TF-IDF + LinearSVC; B2 frozen bge-small kNN; B3 Groq LLM zero-shot (recorded answers
only: with BUDGET=0 it stays "pending", never faked). Writes reports/baselines.json (read by 05_eval.py).
Run from ml/: uv run --env-file ../.env scripts/03_baselines.py [b0 b1 b2 b3]
"""
from __future__ import annotations

import json
import sys
import time

import numpy as np
import pandas as pd
from joblib import Parallel, delayed
from scipy import sparse
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import ComplementNB
from sklearn.svm import LinearSVC

from common import ML, REPORTS, SEED, env_info, now_iso, read_json, seed_all, wandb_init, write_json
from hsmetrics import LabelSpace, eval_sets, evaluate, load_splits

BGE = "BAAI/bge-small-en-v1.5"


def flat(res: dict, prefix: str) -> dict:
    out = {}
    for lvl in ("hs2", "hs4", "hs6"):
        for k in ("top1", "top3", "top5"):
            out[f"{prefix}/{lvl}/{k}"] = res[lvl][k]
    out[f"{prefix}/macroF1Hs6"] = res["macroF1Hs6"]
    return out


class Ctx:
    def __init__(self) -> None:
        self.ls = LabelSpace()
        self.splits = load_splits()
        self.sets = eval_sets(self.ls, self.splits)
        tr = self.splits["train"]
        self.train = tr
        self.y = tr["hs6"].map(self.ls.idx).to_numpy()
        self.counts = tr[tr["synthetic"] == 0]["hs6"].value_counts().to_dict()
        self.names = list(self.sets)
        self.all_text = pd.concat([self.sets[n]["text"] for n in self.names], ignore_index=True).tolist()
        self.bounds = np.cumsum([0] + [len(self.sets[n]) for n in self.names])

    def split_scores(self, scores: np.ndarray) -> dict[str, np.ndarray]:
        return {n: scores[self.bounds[i]:self.bounds[i + 1]] for i, n in enumerate(self.names)}

    def evaluate_all(self, scores: np.ndarray) -> dict:
        parts = self.split_scores(scores)
        return {n: evaluate(parts[n], self.sets[n]["hs6"].tolist(), self.ls, self.counts) for n in self.names}


def b0(c: Ctx) -> np.ndarray:
    """Predict chapter with Complement NB over word counts (the keyword chapter map), then the most frequent real HS6 inside it."""
    vec = TfidfVectorizer(ngram_range=(1, 1), min_df=1, sublinear_tf=True)
    X = vec.fit_transform(c.train["text"])
    ch = c.train["hs2"].to_numpy()
    nb = ComplementNB(alpha=0.3).fit(X, ch)
    P = nb.predict_proba(vec.transform(c.all_text))  # n x chapters
    chapters = list(nb.classes_)
    prior = np.zeros(len(c.ls.hs6), dtype=np.float32)
    real = c.train[c.train["synthetic"] == 0]
    cnt = real["hs6"].value_counts()
    tot = real.groupby("hs2").size()
    for h6, n in cnt.items():
        prior[c.ls.idx[h6]] = n / tot[h6[:2]]
    for h6 in c.ls.hs6:  # classes with no real example: tiny floor so ranking is defined
        if prior[c.ls.idx[h6]] == 0:
            prior[c.ls.idx[h6]] = 1e-6
    chap_of = np.array([chapters.index(h[:2]) if h[:2] in chapters else -1 for h in c.ls.hs6])
    S = np.zeros((len(c.all_text), len(c.ls.hs6)), dtype=np.float32)
    ok = chap_of >= 0
    S[:, ok] = P[:, chap_of[ok]] * prior[ok][None, :]
    return S


def _fit_chunk(Xtr, y, cls_chunk, Xev, C):
    out = np.zeros((Xev.shape[0], len(cls_chunk)), dtype=np.float32)
    for j, k in enumerate(cls_chunk):
        pos = (y == k)
        if pos.sum() == 0 or pos.all():
            out[:, j] = -10.0
            continue
        m = LinearSVC(C=C, max_iter=3000, tol=1e-3, random_state=SEED).fit(Xtr, pos)
        out[:, j] = m.decision_function(Xev)
    return out


def b1(c: Ctx) -> np.ndarray:
    word = TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_features=150_000, sublinear_tf=True)
    char = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=3, max_features=200_000, sublinear_tf=True)
    Xtr = sparse.hstack([word.fit_transform(c.train["text"]), char.fit_transform(c.train["text"])]).tocsr().astype(np.float32)
    Xev = sparse.hstack([word.transform(c.all_text), char.transform(c.all_text)]).tocsr().astype(np.float32)
    labels = np.arange(len(c.ls.hs6))
    chunks = np.array_split(labels, 60)
    outs = Parallel(n_jobs=10, backend="loky", max_nbytes="50M")(delayed(_fit_chunk)(Xtr, c.y, ch, Xev, 0.5) for ch in chunks)
    return np.hstack(outs)


def b2(c: Ctx) -> np.ndarray:
    import torch
    from sentence_transformers import SentenceTransformer

    model = SentenceTransformer(BGE, device="cuda" if torch.cuda.is_available() else "cpu")
    if torch.cuda.is_available():
        model.half()
    enc = lambda t: model.encode(t, batch_size=256, convert_to_tensor=True, normalize_embeddings=True, show_progress_bar=False)
    E = enc(c.train["text"].tolist())
    Q = enc(c.all_text)
    y = torch.tensor(c.y, device=E.device)
    S = torch.zeros((Q.shape[0], len(c.ls.hs6)), device=E.device, dtype=torch.float32)
    for i in range(0, Q.shape[0], 512):
        sim = (Q[i:i + 512] @ E.T).float()
        v, ix = sim.topk(30, dim=1)
        S[i:i + 512].scatter_add_(1, y[ix], v.clamp(min=0) ** 4)
    del model
    torch.cuda.empty_cache()
    return S.cpu().numpy()


def b3_status(c: Ctx) -> dict:
    p = ML / "data" / "b3_answers.jsonl"
    if not p.exists():
        return {"status": "pending", "reason": "no recorded Groq answers; session BUDGET=0 (needs owner approval to record 200 calls, H-5c)"}
    ans = [json.loads(x) for x in p.open()]
    ls = c.ls
    test = c.sets["timeSplit"].reset_index(drop=True)
    pred = {a["text"]: a["hs6"] for a in ans if a.get("hs6") in ls.idx}
    sub = test[test["text"].isin(pred)]
    S = np.full((len(sub), len(ls.hs6)), -1.0, dtype=np.float32)
    for i, t in enumerate(sub["text"]):
        S[i, ls.idx[pred[t]]] = 1.0
    return {"status": "final", "n": len(sub), "timeSplitSample": evaluate(S, sub["hs6"].tolist(), ls, c.counts)}


def main() -> int:
    which = [a.lower() for a in sys.argv[1:]] or ["b0", "b1", "b2", "b3"]
    seed_all()
    c = Ctx()
    out = read_json(REPORTS / "baselines.json", {}) or {}
    out.update({"generatedAt": now_iso(), "evalSets": {n: len(c.sets[n]) for n in c.names}, "trainRows": len(c.train)})
    desc = {"b0": "keyword chapter map (Complement NB) + majority class in chapter", "b1": "TF-IDF word 1-2 + char 3-5 + LinearSVC (one-vs-rest)",
            "b2": f"frozen {BGE} + cosine kNN (k=30) over train", "b3": "Groq LLM zero-shot, recorded answers"}
    for name in which:
        t0 = time.time()
        if name == "b3":
            res = b3_status(c)
            run = wandb_init("baseline", config={"baseline": "b3", "desc": desc["b3"]}, name="baseline-b3", tags=["baseline"])
            run.summary["status"] = res["status"]
            if res["status"] == "final":
                run.summary.update(flat(res["timeSplitSample"], "timeSplitSample"))
            run.finish()
            out["b3"] = {**res, "desc": desc["b3"]}
            print("b3:", res["status"])
            continue
        fn = {"b0": b0, "b1": b1, "b2": b2}[name]
        run = wandb_init("baseline", config={"baseline": name, "desc": desc[name], "seed": SEED, "env": env_info()}, name=f"baseline-{name}", tags=["baseline"])
        scores = fn(c)
        res = c.evaluate_all(scores)
        secs = round(time.time() - t0, 1)
        metrics = {"seconds": secs}
        for n in c.names:
            metrics.update(flat(res[n], n))
        run.log(metrics)
        run.summary.update(metrics)
        run.finish()
        out[name] = {"status": "final", "desc": desc[name], "seconds": secs, "results": res}
        r = res["timeSplit"]
        print(f"{name}: {secs}s  test hs6 top1={r['hs6']['top1']} top3={r['hs6']['top3']}  hs4 top1={r['hs4']['top1']}  (n={r['hs6']['n']})")
        write_json(REPORTS / "baselines.json", out)
    write_json(REPORTS / "baselines.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
