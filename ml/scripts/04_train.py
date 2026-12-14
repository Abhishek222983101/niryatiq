"""P5.3: fine-tune M1 = bge-small-en-v1.5 with a contrastive (MNRL) loss, then fit the calibrated HS heads (ML-PIPELINE §4).

Stage `train` (W&B job_type train-m1): custom loop so every batch holds distinct HS6 classes (no false in-batch negatives; stricter than
BatchSamplers.NO_DUPLICATES), fp16 autocast, 3 epochs, lr 2e-5, warmup 10 %, batch 128, max_seq 96. Logs loss, lr, grad norm, epoch time,
val kNN accuracy; GPU util / VRAM / temperature come from W&B system metrics.
Stage `head` (W&B job_type head-m1): multinomial logistic heads (HS6, HS4, HS2) over the frozen fine-tuned embeddings (L2, C tuned on val),
hierarchical masking, temperature scaling, abstain threshold tau (smallest max-prob with >= 80 % precision on val).

Run from ml/:  uv run --env-file ../.env scripts/04_train.py [--stage train|head|all] [--epochs 3] [--smoke]
Only after the owner said "fans max" (H-12).
"""
from __future__ import annotations

import argparse
import json
import math
import os
import random
import shutil
import sys
import time

import joblib
import numpy as np
import pandas as pd
import torch
import torch.nn.functional as F

from common import ART, PROC, REPORTS, SEED, env_info, now_iso, seed_all, wandb_init, write_json
from hsmetrics import LabelSpace, evaluate, load_splits

BASE = "BAAI/bge-small-en-v1.5"
VERSION = time.strftime("%Y-%m-%d")
dev = "cuda" if torch.cuda.is_available() else "cpu"


# ---------------------------------------------------------------- stage: encoder
def make_batches(df: pd.DataFrame, cap: int, bs: int, rng: random.Random) -> list[list[int]]:
    """Batches of row positions with distinct hs6. Up to `cap` rows per class per epoch; round r takes the r-th row of each class."""
    by = {h: list(ix) for h, ix in df.groupby("hs6").indices.items()}
    for ix in by.values():
        rng.shuffle(ix)
    out: list[list[int]] = []
    for r in range(cap):
        rows = [ix[r] for ix in by.values() if len(ix) > r]
        rng.shuffle(rows)
        for i in range(0, len(rows), bs):
            b = rows[i:i + bs]
            if len(b) >= 16:
                out.append(b)
    rng.shuffle(out)
    return out


def pick_text(row, rng: random.Random) -> str:
    if row.synthetic == 0 and row.text_long and row.text_long != row.text and rng.random() < 0.3:
        return row.text_long
    return row.text


def embed_texts(model, texts: list[str], bs: int = 512) -> torch.Tensor:
    return model.encode(texts, batch_size=bs, convert_to_tensor=True, normalize_embeddings=True, show_progress_bar=False)


def knn_val_acc(model, train: pd.DataFrame, val: pd.DataFrame, ls: LabelSpace, ref_cache: dict) -> float:
    model.eval()
    with torch.no_grad(), torch.autocast(dev, dtype=torch.float16, enabled=dev == "cuda"):
        E = embed_texts(model, train["text"].tolist())
        Q = embed_texts(model, val["text"].tolist())
        y = torch.tensor(train["hs6"].map(ls.idx).to_numpy(), device=E.device)
        S = torch.zeros((Q.shape[0], len(ls.hs6)), device=E.device)
        v, ix = (Q @ E.T).float().topk(30, dim=1)
        S.scatter_add_(1, y[ix], v.clamp(min=0) ** 4)
    top1 = S.argmax(1).cpu().numpy()
    truth = val["hs6"].map(ls.idx).to_numpy()
    model.train()
    return float((top1 == truth).mean())


def stage_train(args) -> None:
    from sentence_transformers import SentenceTransformer
    from transformers import get_linear_schedule_with_warmup

    seed_all()
    rng = random.Random(SEED)
    ls = LabelSpace()
    sp = load_splits()
    train = sp["train"].reset_index(drop=True)
    val = sp["val"].reset_index(drop=True)
    by_class = {h: list(ix) for h, ix in train.groupby("hs6").indices.items()}
    rows = list(train.itertuples(index=False))

    model = SentenceTransformer(BASE, device=dev)
    model.max_seq_length = args.max_seq
    model.train()
    batches_per_epoch = [make_batches(train, args.cap, args.batch, rng) for _ in range(args.epochs)]
    if args.smoke:
        batches_per_epoch = [b[:5] for b in batches_per_epoch[:1]]
    total_steps = sum(len(b) for b in batches_per_epoch)
    opt = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=0.01)
    sched = get_linear_schedule_with_warmup(opt, int(0.1 * total_steps), total_steps)
    scaler = torch.amp.GradScaler("cuda", enabled=dev == "cuda")

    cfg = dict(base=BASE, epochs=len(batches_per_epoch), batch=args.batch, lr=args.lr, max_seq=args.max_seq, cap_per_class_per_epoch=args.cap, scale=20.0,
               warmup=0.1, fp16=dev == "cuda", seed=SEED, total_steps=total_steps, train_rows=len(train), classes=int(train["hs6"].nunique()), env=env_info())
    if args.smoke:
        os.environ["WANDB_MODE"] = "disabled"
    run = wandb_init("train-m1", config=cfg, name="train-m1" + args.suffix, tags=["m1"])
    print(f"[train] {total_steps} steps over {len(batches_per_epoch)} epochs on {dev}", flush=True)

    def features(texts):
        f = model.preprocess(texts) if hasattr(model, "preprocess") else model.tokenize(texts)
        return {k: (v.to(dev) if hasattr(v, "to") else v) for k, v in f.items()}

    step, t_start = 0, time.time()
    for ep, batches in enumerate(batches_per_epoch, 1):
        t_ep = time.time()
        for b in batches:
            anchors, positives = [], []
            for i in b:
                pool = by_class[rows[i].hs6]
                cand = [j for j in pool if j != i and rows[j].text != rows[i].text]
                if not cand:
                    continue
                j = rng.choice(cand)
                anchors.append(pick_text(rows[i], rng))
                positives.append(pick_text(rows[j], rng))
            if len(anchors) < 8:
                continue
            with torch.autocast(dev, dtype=torch.float16, enabled=dev == "cuda"):
                emb = model(features(anchors + positives))["sentence_embedding"]
            emb = F.normalize(emb.float(), dim=-1)
            ea, ep_ = emb[: len(anchors)], emb[len(anchors):]
            sims = ea @ ep_.T * 20.0
            labels = torch.arange(len(anchors), device=dev)
            loss = (F.cross_entropy(sims, labels) + F.cross_entropy(sims.T, labels)) / 2
            opt.zero_grad(set_to_none=True)
            scaler.scale(loss).backward()
            scaler.unscale_(opt)
            gn = torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            scaler.step(opt)
            scaler.update()
            sched.step()
            step += 1
            if step % 10 == 0 or step == 1:
                run.log({"loss": loss.item(), "lr": sched.get_last_lr()[0], "grad_norm": float(gn), "epoch": ep - 1 + (batches.index(b) + 1) / len(batches), "step_time_s": (time.time() - t_start) / step}, step=step)
            if step % 50 == 0:
                print(f"  step {step}/{total_steps} loss {loss.item():.4f}", flush=True)
        ep_secs = time.time() - t_ep
        acc = knn_val_acc(model, train, val, ls, {})
        run.log({"epoch_seconds": ep_secs, "val_knn_hs6_top1": acc, "epoch_end": ep}, step=step)
        run.summary[f"epoch{ep}_seconds"] = round(ep_secs, 1)
        run.summary[f"epoch{ep}_val_knn_hs6_top1"] = round(acc, 4)
        print(f"[train] epoch {ep} done in {ep_secs:.0f}s, val kNN hs6 top1 {acc:.4f}", flush=True)
        if ep == 1 and ep_secs > 25 * 60 and len(batches_per_epoch) > 1:
            print("[train] epoch 1 took > 25 min: stopping after 1 epoch (ML-PIPELINE §7 rule)", flush=True)
            break

    train_secs = time.time() - t_start
    out = ART / ("encoder-smoke" if args.smoke else "encoder")
    if out.exists():
        shutil.rmtree(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(str(out))
    run.summary["train_seconds"] = round(train_secs, 1)
    run.summary["peak_vram_gb"] = round(torch.cuda.max_memory_allocated() / 2**30, 2) if dev == "cuda" else None
    write_json(ART / ("train-smoke.json" if args.smoke else "train.json"), {"trainSeconds": round(train_secs, 1), "steps": step, "epochs": len(batches_per_epoch), "gpu": env_info().get("gpu"),
                                                                         "peakVramGb": run.summary.get("peak_vram_gb"), "finishedAt": now_iso(), "wandbUrl": run.url, "config": cfg})
    run.finish()
    print(f"[train] saved {out} in {train_secs:.0f}s", flush=True)


# ---------------------------------------------------------------- stage: heads
def fit_lr(X: torch.Tensor, y: torch.Tensor, n_cls: int, C: float, iters: int = 120):
    """Multinomial logistic regression with L2: mean CE + (1/(2*C*N)) ||W||^2 (same minimiser as sklearn LogisticRegression(C))."""
    n, d = X.shape
    W = torch.zeros(d, n_cls, device=X.device, requires_grad=True)
    b = torch.zeros(n_cls, device=X.device, requires_grad=True)
    opt = torch.optim.LBFGS([W, b], lr=1.0, max_iter=iters, history_size=20, line_search_fn="strong_wolfe", tolerance_grad=1e-6, tolerance_change=1e-9)
    lam = 1.0 / (C * n)

    def closure():
        opt.zero_grad()
        loss = F.cross_entropy(X @ W + b, y) + 0.5 * lam * (W * W).sum()
        loss.backward()
        return loss

    opt.step(closure)
    return W.detach(), b.detach()


def softmax_T(logits: torch.Tensor, T: float) -> torch.Tensor:
    return torch.softmax(logits / T, dim=-1)


def masked_probs(p6_logits, p4_logits, ls: LabelSpace, T: float, top_hs4: int) -> torch.Tensor:
    """HS6 probabilities restricted to children of the top-`top_hs4` HS4 headings (renormalised). top_hs4=0 -> no masking."""
    if top_hs4 <= 0:
        return softmax_T(p6_logits, T)
    top4 = p4_logits.topk(top_hs4, dim=1).indices  # n x k
    hs4_of = torch.tensor(ls.hs4_of, device=p6_logits.device)
    allowed = (hs4_of[None, None, :] == top4[:, :, None]).any(1)  # n x C6
    lg = (p6_logits / T).masked_fill(~allowed, float("-inf"))
    return torch.softmax(lg, dim=-1)


def reliability(p: np.ndarray, hit: np.ndarray, bins: int = 10) -> list[list[float]]:
    edges = np.linspace(0, 1, bins + 1)
    rows = []
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = (p >= lo) & (p < hi if hi < 1 else p <= hi)
        if m.any():
            rows.append([round(float(p[m].mean()), 4), round(float(hit[m].mean()), 4), int(m.sum())])
    return rows


def choose_tau(pmax: np.ndarray, hit: np.ndarray, target: float = 0.80, min_n: int = 25) -> tuple[float | None, float, float]:
    order = np.argsort(-pmax)
    ps, hs = pmax[order], hit[order]
    prec = np.cumsum(hs) / np.arange(1, len(hs) + 1)
    ok = np.flatnonzero((prec >= target) & (np.arange(1, len(hs) + 1) >= min_n))
    if len(ok) == 0:
        return None, 0.0, float(prec[-1]) if len(prec) else 0.0
    k = ok.max()  # largest coverage that still meets the precision target -> smallest tau
    return float(ps[k]), float((k + 1) / len(ps)), float(prec[k])


def stage_head(args) -> None:
    from sentence_transformers import SentenceTransformer

    seed_all()
    ls = LabelSpace()
    sp = load_splits()
    train, val = sp["train"].reset_index(drop=True), sp["val"].reset_index(drop=True)
    enc_dir = ART / ("encoder-smoke" if args.smoke else "encoder")
    model = SentenceTransformer(str(enc_dir), device=dev)
    model.max_seq_length = args.max_seq
    model.eval()

    # training rows for the head: every text, plus the long variant of real rulings
    tr_text = train["text"].tolist()
    tr_y6 = train["hs6"].map(ls.idx).to_numpy()
    long_mask = (train["synthetic"] == 0) & (train["text_long"] != train["text"])
    tr_text += train.loc[long_mask, "text_long"].tolist()
    tr_y6 = np.r_[tr_y6, tr_y6[long_mask.to_numpy()]]
    with torch.no_grad(), torch.autocast(dev, dtype=torch.float16, enabled=dev == "cuda"):
        Xtr = embed_texts(model, tr_text).float().clone()  # clone: encode() returns inference-mode tensors, autograd needs normal ones
        Xva = embed_texts(model, val["text"].tolist()).float().clone()
    y6 = torch.tensor(tr_y6, device=dev)
    y4 = torch.tensor(ls.hs4_of[tr_y6], device=dev)
    y2 = torch.tensor(ls.hs2_of[tr_y6], device=dev)
    va_codes = val["hs6"].tolist()
    va_y6 = torch.tensor(val["hs6"].map(ls.idx).to_numpy(), device=dev)

    if args.smoke:
        os.environ["WANDB_MODE"] = "disabled"
    run = wandb_init("head-m1", config={"base": BASE, "encoder": str(enc_dir), "head_rows": int(Xtr.shape[0]), "val_rows": len(val), "C_grid": args.c_grid, "seed": SEED}, name="head-m1" + args.suffix, tags=["m1"])

    # tune C on val (HS6 top-1, then NLL)
    grid, curve = [], []
    for C in args.c_grid:
        W, b = fit_lr(Xtr, y6, len(ls.hs6), C)
        logits = Xva @ W + b
        acc = float((logits.argmax(1) == va_y6).float().mean())
        top3 = float((logits.topk(3, dim=1).indices == va_y6[:, None]).any(1).float().mean())
        nll = float(F.cross_entropy(logits, va_y6))
        grid.append((C, acc, top3, nll))
        curve.append([C, acc, top3, nll])
        print(f"[head] C={C:g}: val hs6 top1 {acc:.4f} top3 {top3:.4f} nll {nll:.3f}", flush=True)
        run.log({"C": C, "val_hs6_top1": acc, "val_hs6_top3": top3, "val_nll": nll})
    best = max(grid, key=lambda g: (round(g[1], 3), g[2], -g[3]))
    C = best[0]
    W6, b6 = fit_lr(Xtr, y6, len(ls.hs6), C)
    W4, b4 = fit_lr(Xtr, y4, len(ls.hs4), C)
    W2, b2 = fit_lr(Xtr, y2, len(ls.hs2), C)
    lg6, lg4 = Xva @ W6 + b6, Xva @ W4 + b4

    def val_nll(T, top):
        p = masked_probs(lg6, lg4, ls, T, top).gather(1, va_y6[:, None]).clamp_min(1e-9)
        return float(-p.log().mean())

    variants = {}
    for top in (0, 2):
        Ts = np.exp(np.linspace(np.log(0.3), np.log(5.0), 60))
        nl = [val_nll(float(T), top) for T in Ts]
        T = float(Ts[int(np.argmin(nl))])
        P = masked_probs(lg6, lg4, ls, T, top)
        acc1 = float((P.argmax(1) == va_y6).float().mean())
        acc3 = float((P.topk(3, dim=1).indices == va_y6[:, None]).any(1).float().mean())
        variants[top] = dict(T=T, nll=min(nl), top1=acc1, top3=acc3)
        print(f"[head] mask_top_hs4={top}: T={T:.3f} nll={min(nl):.3f} val top1 {acc1:.4f} top3 {acc3:.4f}", flush=True)
    top = max(variants, key=lambda k: (round(variants[k]["top3"], 3), -variants[k]["nll"]))
    T = variants[top]["T"]
    P = masked_probs(lg6, lg4, ls, T, top).cpu().numpy()
    pmax = P.max(1)
    hit = (P.argmax(1) == va_y6.cpu().numpy()).astype(float)
    tau, cov, prec = choose_tau(pmax, hit)
    rel = reliability(pmax, hit)
    print(f"[head] chosen C={C:g} mask={top} T={T:.3f} tau={tau} (val coverage {cov:.2f}, precision {prec:.2f})", flush=True)

    meta = {"version": VERSION, "base": BASE, "C": C, "T": T, "maskTopHs4": top, "tau": tau, "tauTargetPrecision": 0.80, "valCoverageAtTau": cov, "valPrecisionAtTau": prec,
            "valTop1": variants[top]["top1"], "valTop3": variants[top]["top3"], "maxSeq": args.max_seq, "trainedAt": now_iso()}
    out = ART / ("hs-smoke" if args.smoke else ".")
    out.mkdir(parents=True, exist_ok=True)
    joblib.dump({"W6": W6.cpu().numpy(), "b6": b6.cpu().numpy(), "W4": W4.cpu().numpy(), "b4": b4.cpu().numpy(), "W2": W2.cpu().numpy(), "b2": b2.cpu().numpy(),
                 "classes6": ls.hs6, "classes4": ls.hs4, "classes2": ls.hs2, **meta}, out / "head.joblib", compress=3)
    write_json(out / "labels.json", [{"hs6": h, "desc": ls.desc[h]} for h in ls.hs6])
    shutil.copy(PROC / "india8.parquet", out / "india8.parquet")
    india8 = pd.read_parquet(PROC / "india8.parquet")
    with torch.no_grad(), torch.autocast(dev, dtype=torch.float16, enabled=dev == "cuda"):
        Ei = embed_texts(model, india8["desc"].tolist()).float().cpu().numpy()
    np.save(out / "india8_emb.npy", Ei.astype(np.float16))
    write_json(out / "meta.json", meta)

    import wandb

    run.log({"acc_vs_C": wandb.plot.line(wandb.Table(columns=["C", "top1", "top3", "nll"], data=curve), "C", "top1", title="Head: val HS6 top-1 vs C"),
             "reliability_diagram": wandb.plot.line(wandb.Table(columns=["confidence", "accuracy", "n"], data=rel), "confidence", "accuracy", title="Reliability (val, calibrated)")})
    run.summary.update({**{f"chosen/{k}": v for k, v in meta.items() if isinstance(v, (int, float)) or v is None}, "variants": {str(k): v for k, v in variants.items()}})
    run.finish()
    print(f"[head] saved head + labels + india8 to {out}", flush=True)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stage", default="all", choices=["train", "head", "all"])
    ap.add_argument("--epochs", type=int, default=3)
    ap.add_argument("--batch", type=int, default=128)
    ap.add_argument("--lr", type=float, default=2e-5)
    ap.add_argument("--max-seq", type=int, default=96)
    ap.add_argument("--cap", type=int, default=8, help="max rows per class per epoch")
    ap.add_argument("--c-grid", type=float, nargs="+", default=[10.0, 30.0, 100.0, 300.0, 1000.0])
    ap.add_argument("--suffix", default="", help="W&B run-name suffix for config variants")
    ap.add_argument("--smoke", action="store_true")
    args = ap.parse_args()
    if args.stage in ("train", "all"):
        stage_train(args)
    if args.stage in ("head", "all"):
        stage_head(args)
    return 0


if __name__ == "__main__":
    sys.exit(main())
