"""Shared evaluation code for baselines and M1 so every model is scored the same way (ML-PIPELINE §5).

All models produce a score matrix (n_texts x n_labels) over the sorted HS6 label space. HS4 / HS2 rankings are derived by
max-aggregating scores inside each heading / chapter (labels are sorted, so groups are contiguous).
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import numpy as np
import pandas as pd

from common import PROC, RAW, ML, wilson

KS = (1, 3, 5)


class LabelSpace:
    def __init__(self) -> None:
        lab = json.loads((PROC / "labels.json").read_text())
        self.hs6 = [x["hs6"] for x in lab]  # sorted
        self.desc = {x["hs6"]: x["desc"] for x in lab}
        self.idx = {c: i for i, c in enumerate(self.hs6)}
        self.hs4 = sorted({c[:4] for c in self.hs6})
        self.hs2 = sorted({c[:2] for c in self.hs6})
        self.hs4_of = np.array([self.hs4.index(c[:4]) for c in self.hs6])
        self.hs2_of = np.array([self.hs2.index(c[:2]) for c in self.hs6])
        self._b4 = np.flatnonzero(np.r_[True, self.hs4_of[1:] != self.hs4_of[:-1]])
        self._b2 = np.flatnonzero(np.r_[True, self.hs2_of[1:] != self.hs2_of[:-1]])

    def agg(self, scores: np.ndarray, level: str) -> np.ndarray:
        if level == "hs6":
            return scores
        return np.maximum.reduceat(scores, self._b4 if level == "hs4" else self._b2, axis=1)

    def truth(self, codes: list[str], level: str) -> np.ndarray:
        if level == "hs6":
            return np.array([self.idx[c] for c in codes])
        names = self.hs4 if level == "hs4" else self.hs2
        n = 4 if level == "hs4" else 2
        pos = {c: i for i, c in enumerate(names)}
        return np.array([pos[c[:n]] for c in codes])


def topk_hits(scores: np.ndarray, truth: np.ndarray, ks=KS) -> dict[int, np.ndarray]:
    kmax = max(ks)
    part = np.argpartition(-scores, kth=min(kmax, scores.shape[1] - 1), axis=1)[:, :kmax]
    order = np.take_along_axis(part, np.argsort(-np.take_along_axis(scores, part, axis=1), axis=1), axis=1)
    return {k: (order[:, :k] == truth[:, None]).any(axis=1) for k in ks}


def macro_f1(scores: np.ndarray, truth: np.ndarray, n_labels: int) -> float:
    pred = scores.argmax(1)
    f1s = []
    for c in np.unique(np.r_[truth, pred]):
        tp = int(((pred == c) & (truth == c)).sum())
        fp = int(((pred == c) & (truth != c)).sum())
        fn = int(((pred != c) & (truth == c)).sum())
        f1s.append(0.0 if tp == 0 else 2 * tp / (2 * tp + fp + fn))
    return float(np.mean(f1s)) if f1s else 0.0


def evaluate(scores: np.ndarray, codes: list[str], ls: LabelSpace, train_counts: dict[str, int] | None = None) -> dict:
    """Return {hs2,hs4,hs6:{top1,top3,top5,ci95:{top1:[lo,hi],...},n}, macroF1Hs6, byChapter, frequentRare}."""
    out: dict = {}
    n = len(codes)
    for lvl in ("hs2", "hs4", "hs6"):
        hits = topk_hits(ls.agg(scores, lvl), ls.truth(codes, lvl))
        rec = {"n": n}
        ci = {}
        for k in KS:
            kk = int(hits[k].sum())
            rec[f"top{k}"] = round(kk / n, 4) if n else None
            lo, hi = wilson(kk, n)
            ci[f"top{k}"] = [round(lo, 4), round(hi, 4)]
        rec["ci95"] = ci
        out[lvl] = rec
    t6 = ls.truth(codes, "hs6")
    out["macroF1Hs6"] = round(macro_f1(scores, t6, len(ls.hs6)), 4)
    hit1 = topk_hits(scores, t6, (1,))[1]
    ch = pd.DataFrame({"ch": [c[:2] for c in codes], "hit": hit1}).groupby("ch")["hit"].agg(["mean", "size"])
    out["byChapter"] = {c: {"top1": round(float(r["mean"]), 4), "n": int(r["size"])} for c, r in ch.iterrows()}
    if train_counts is not None:
        freq = np.array([train_counts.get(c, 0) >= 20 for c in codes])
        out["frequentRare"] = {
            "frequent": {"n": int(freq.sum()), "top1": round(float(hit1[freq].mean()), 4) if freq.any() else None},
            "rare": {"n": int((~freq).sum()), "top1": round(float(hit1[~freq].mean()), 4) if (~freq).any() else None},
        }
    return out


# ---------- evaluation sets ----------
CLEAN = re.compile(r"\s+")


def load_splits() -> dict[str, pd.DataFrame]:
    return {s: pd.read_parquet(PROC / f"{s}.parquet") for s in ("train", "val", "test")}


def load_hscodecomp(ls: LabelSpace) -> pd.DataFrame:
    rows, dropped = [], 0
    for ln in (RAW / "hscodecomp" / "test_data.jsonl").open():
        r = json.loads(ln)
        h6 = re.sub(r"\D", "", str(r.get("hs_code", "")))[:6]
        if h6 not in ls.idx:
            dropped += 1
            continue
        text = CLEAN.sub(" ", f"{r.get('product_name', '')}").strip()[:300]
        rows.append({"text": text, "hs6": h6})
    df = pd.DataFrame(rows)
    df.attrs["dropped"] = dropped
    return df


def load_handset(ls: LabelSpace) -> pd.DataFrame | None:
    p = ML / "data" / "india_handset.csv"
    if not p.exists():
        return None
    df = pd.read_csv(p, dtype=str).dropna(subset=["description", "itc8"])
    df["hs6"] = df["itc8"].str[:6]
    return df[df["hs6"].isin(ls.idx)][["description", "itc8", "hs6"]].rename(columns={"description": "text"}).reset_index(drop=True)


def eval_sets(ls: LabelSpace, splits: dict[str, pd.DataFrame]) -> dict[str, pd.DataFrame]:
    sets = {"timeSplitVal": splits["val"][["text", "hs6"]], "timeSplit": splits["test"][["text", "hs6"]]}
    sets["hscodecomp"] = load_hscodecomp(ls)
    hs = load_handset(ls)
    if hs is not None:
        sets["indiaHandset"] = hs
    return sets
