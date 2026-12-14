"""niryat-hs-v1 inference. Used by BOTH the FastAPI sidecar (serve/app.py) and the evaluation (scripts/05_eval.py), so the numbers in
ml/reports/hs-v1.json are measured on the code that is served. Response shape = SPEC §7.1.

Artifacts (ml/artifacts/hs-v1/): encoder/ (fine-tuned bge-small), head.joblib (HS6/HS4/HS2 logistic heads, T, tau, masking),
labels.json, india8.parquet + india8_emb.npy (India 8-digit lines), neighbours.parquet + neighbours_emb.npy (real CROSS rulings for "why").
"""
from __future__ import annotations

import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import torch

BASE = "BAAI/bge-small-en-v1.5"
MODEL_NAME = "niryat-hs-v1"


class HSModel:
    def __init__(self, art: Path, device: str | None = None, load_base: bool = False):
        from sentence_transformers import SentenceTransformer

        self.art = Path(art)
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        h = joblib.load(self.art / "head.joblib")
        self.meta = {k: h[k] for k in ("version", "base", "C", "T", "maskTopHs4", "tau", "maxSeq", "trainedAt", "valTop1", "valTop3") if k in h}
        self.version = h["version"]
        self.T = float(h["T"])
        self.tau = h.get("tau")
        self.mask_top = int(h.get("maskTopHs4", 0))
        self.classes6, self.classes4, self.classes2 = h["classes6"], h["classes4"], h["classes2"]
        self.W6 = torch.tensor(h["W6"], device=self.device)
        self.b6 = torch.tensor(h["b6"], device=self.device)
        self.W4 = torch.tensor(h["W4"], device=self.device)
        self.b4 = torch.tensor(h["b4"], device=self.device)
        self.hs4_of = torch.tensor([self.classes4.index(c[:4]) for c in self.classes6], device=self.device)
        self.idx6 = {c: i for i, c in enumerate(self.classes6)}
        self.desc = {x["hs6"]: x["desc"] for x in json.loads((self.art / "labels.json").read_text())}
        self.enc = SentenceTransformer(str(self.art / "encoder"), device=self.device)
        self.enc.max_seq_length = int(h.get("maxSeq", 96))
        self.enc.eval()
        if self.device == "cuda":
            self.enc.half()
        self.india8 = pd.read_parquet(self.art / "india8.parquet")
        self.india8_emb = torch.tensor(np.load(self.art / "india8_emb.npy").astype(np.float32), device=self.device)
        self.india8_by6 = {k: np.array(v) for k, v in self.india8.groupby("hs6").indices.items()}
        self.nb_text = self.nb_emb = None
        if (self.art / "neighbours.parquet").exists():
            self.nb = pd.read_parquet(self.art / "neighbours.parquet")
            self.nb_emb = torch.tensor(np.load(self.art / "neighbours_emb.npy").astype(np.float32), device=self.device)
        self.base = SentenceTransformer(BASE, device=self.device) if load_base else None

    # ---- encoders
    @torch.no_grad()
    def embed(self, texts: list[str]) -> torch.Tensor:
        return self.enc.encode(texts, batch_size=256, convert_to_tensor=True, normalize_embeddings=True, show_progress_bar=False).float()

    @torch.no_grad()
    def embed_base(self, texts: list[str]) -> np.ndarray:
        """384-d base bge-small embeddings for repository search (/v1/embed). Needs load_base=True."""
        assert self.base is not None, "load_base=True required"
        return self.base.encode(texts, batch_size=256, convert_to_numpy=True, normalize_embeddings=True, show_progress_bar=False)

    # ---- probabilities
    @torch.no_grad()
    def probs_from_embeddings(self, X: torch.Tensor) -> torch.Tensor:
        lg6 = X @ self.W6 + self.b6
        if self.mask_top > 0:
            lg4 = X @ self.W4 + self.b4
            top4 = lg4.topk(self.mask_top, dim=1).indices
            allowed = (self.hs4_of[None, None, :] == top4[:, :, None]).any(1)
            return torch.softmax((lg6 / self.T).masked_fill(~allowed, float("-inf")), dim=-1)
        return torch.softmax(lg6 / self.T, dim=-1)

    def probs(self, texts: list[str]) -> tuple[np.ndarray, torch.Tensor]:
        X = self.embed(texts)
        return self.probs_from_embeddings(X).cpu().numpy(), X

    # ---- SPEC §7.1 response
    @torch.no_grad()
    def classify(self, texts: list[str], k: int = 3) -> dict:
        P, X = self.probs(texts)
        Pt = torch.tensor(P, device=self.device)
        # HS4 = sum of HS6 probabilities per heading
        P4 = torch.zeros((P.shape[0], len(self.classes4)), device=self.device).index_add_(1, self.hs4_of, Pt).cpu().numpy()
        items = []
        for i in range(P.shape[0]):
            top6 = np.argsort(-P[i])[:k]
            top4 = np.argsort(-P4[i])[:k]
            pmax = float(P[i, top6[0]])
            abstain = bool(self.tau is not None and pmax < self.tau)
            it = {
                "hs6": [{"code": self.classes6[j], "p": round(float(P[i, j]), 4), "desc": self.desc.get(self.classes6[j], "")} for j in top6],
                "hs4": [{"code": self.classes4[j], "p": round(float(P4[i, j]), 4)} for j in top4],
                "abstain": abstain,
                "tau": self.tau,
                "neighbours": self._neighbours(X[i]),
                "india8": self._india8(X[i], self.classes6[int(top6[0])]),
            }
            items.append(it)
        return {"model": MODEL_NAME, "version": self.version, "items": items}

    def _neighbours(self, x: torch.Tensor, n: int = 3) -> list[dict]:
        if self.nb_emb is None:
            return []
        s = self.nb_emb @ x
        v, ix = s.topk(n)
        out = []
        for sc, j in zip(v.tolist(), ix.tolist()):
            r = self.nb.iloc[j]
            out.append({"source": r["source_label"], "text": r["text"], "hs6": r["hs6"], "score": round(sc, 3)})
        return out

    def _india8(self, x: torch.Tensor, hs6: str, n: int = 3) -> list[dict]:
        rows = self.india8_by6.get(hs6)
        if rows is None or len(rows) == 0:
            return []
        s = self.india8_emb[torch.tensor(rows, device=self.device)] @ x
        v, ix = s.topk(min(n, len(rows)))
        return [{"code": self.india8.iloc[rows[j]]["code"], "desc": self.india8.iloc[rows[j]]["desc"], "score": round(sc, 3)} for sc, j in zip(v.tolist(), ix.tolist())]

    def health(self) -> dict:
        return {"ok": True, "model": MODEL_NAME, "version": self.version, "device": self.device, "tau": self.tau}

    def bench(self, text: str = "men cotton knitted t-shirt", n: int = 100) -> float:
        for _ in range(5):
            self.classify([text])
        ts = []
        for _ in range(n):
            t0 = time.perf_counter()
            self.classify([text])
            ts.append((time.perf_counter() - t0) * 1000)
        return float(np.median(ts))
