"""P5.7: unit-value bands for PRC-004 (ML-PIPELINE §8). UN Comtrade public preview (no key), India (699) exports, demo HS6 codes, 2022-2024.
Two bases, chosen per HS6 by what Comtrade measured: "kg" = fobvalue / netWgt (only when the net weight is NOT estimated), "unit" = fobvalue / qty
(only when qtyUnitCode is 5, number of items: apparel and computers are reported in pieces and their weight is a UN estimate). Rows dropped:
world/aggregate partners, non-total customs or transport rows, zero values, tiny weights (< 100 kg) or tiny quantities (< 10 units). Per HS6: P5 / P50 / P95 of uv plus the log-scale median and scaled MAD used for the robust z.
Fewer than 10 rows -> fall back to the HS4 pool (labelled). Evaluation: inject x/÷ 3-20 on 2 % of rows, report recall at fixed false-positive rates.
Run from ml/: uv run --env-file ../.env scripts/07_price.py
"""
from __future__ import annotations

import json
import sys
import time

import numpy as np
import requests

from common import ML, REPO, SEED, git_sha, now_iso, seed_all, wandb_init, write_json

API = "https://comtradeapi.un.org/public/v1/preview/C/A/HS"
HS6 = ["610910", "847141", "731815"]
YEARS = [2022, 2023, 2024]
MIN_ROWS, MIN_KG, MIN_UNITS = 10, 100.0, 10


def pull(hs: str, year: int) -> list[dict]:
    for attempt in range(4):
        r = requests.get(API, params={"reporterCode": 699, "period": year, "cmdCode": hs, "flowCode": "X", "maxRecords": 500}, timeout=60)
        if r.status_code == 429:
            time.sleep(5 * (attempt + 1)); continue
        r.raise_for_status()
        return r.json().get("data", [])
    return []


def rows_for(hs: str) -> list[dict]:
    out = []
    for y in YEARS:
        for d in pull(hs, y):
            if d.get("partnerCode") in (0, None) or d.get("customsCode") != "C00" or d.get("motCode") != 0:
                continue
            fob, kg, qty = d.get("fobvalue"), d.get("netWgt"), d.get("qty")
            if not fob:
                continue
            row = {"hs": hs, "year": y, "partner": d["partnerCode"], "fob": fob, "kg_uv": None, "unit_uv": None}
            if kg and kg >= MIN_KG and not d.get("isNetWgtEstimated"):
                row["kg_uv"] = fob / kg
            if qty and qty >= MIN_UNITS and d.get("qtyUnitCode") == 5:
                row["unit_uv"] = fob / qty
            if row["kg_uv"] or row["unit_uv"]:
                out.append(row)
        time.sleep(1.2)
    return out


def stats(uv: np.ndarray) -> dict:
    lg = np.log(uv)
    med = float(np.median(lg))
    mad = float(np.median(np.abs(lg - med)) * 1.4826)
    return {"p5": round(float(np.percentile(uv, 5)), 4), "p50": round(float(np.median(uv)), 4), "p95": round(float(np.percentile(uv, 95)), 4), "logMedian": round(med, 6), "logScaledMad": round(max(mad, 1e-6), 6), "n": int(len(uv))}


def recall_at_fpr(clean: np.ndarray, anomalous: np.ndarray, fprs=(0.01, 0.02, 0.05, 0.10)) -> list[dict]:
    """Detector = |robust z| of log uv (per pool). Threshold chosen so the clean rows are flagged at the requested rate."""
    out = []
    for f in fprs:
        thr = float(np.quantile(clean, 1 - f))
        out.append({"fpr": f, "recall": round(float((anomalous >= thr).mean()), 4), "threshold": round(thr, 3)})
    return out


def main() -> int:
    seed_all()
    rng = np.random.default_rng(SEED)
    data = {hs: rows_for(hs) for hs in HS6}

    def pool(hs: str, basis: str) -> list[float]:
        key = "kg_uv" if basis == "kg" else "unit_uv"
        return [r[key] for r in data[hs] if r[key]]

    def pool4(hs: str, basis: str) -> list[float]:
        key = "kg_uv" if basis == "kg" else "unit_uv"
        return [r[key] for h, rr in data.items() if h[:4] == hs[:4] for r in rr if r[key]]

    bands, per_hs, used = {}, {}, {}
    for hs in HS6:
        pick = None
        for basis in ("kg", "unit"):  # kg first: a measured weight beats a unit count
            for fb, vals in ((None, pool(hs, basis)), ("hs4", pool4(hs, basis))):
                if len(vals) >= MIN_ROWS:
                    pick = (basis, fb, np.array(vals)); break
            if pick: break
        if not pick:
            print(f"[price] {hs}: no basis with {MIN_ROWS}+ rows, no band"); continue
        basis, fb, uv = pick
        s = stats(uv)
        bands[hs] = {"basis": basis, **s, "years": sorted({r["year"] for r in data[hs]}), "fallback": fb}
        used[hs] = uv
        per_hs[hs] = {k: bands[hs][k] for k in ("basis", "n", "p5", "p50", "p95", "fallback")}
        print(f"[price] {hs}: basis={basis} n={s['n']} P5/P50/P95 = {s['p5']} / {s['p50']} / {s['p95']} USD per {'kg' if basis == 'kg' else 'unit'} fallback={fb}")

    # evaluation: synthetic anomalies on the pooled rows of each band
    clean_z, anom_z = [], []
    for hs, b in bands.items():
        uv = used[hs]
        z = np.abs((np.log(uv) - b["logMedian"]) / b["logScaledMad"])
        clean_z.extend(z.tolist())
        k = max(1, int(round(0.02 * len(uv))))  # the injected 2 %
        idx = rng.choice(len(uv), size=k, replace=False)
        factor = rng.uniform(3, 20, size=len(idx)) ** rng.choice([-1, 1], size=len(idx))
        anom_z.extend(np.abs((np.log(uv[idx] * factor) - b["logMedian"]) / b["logScaledMad"]).tolist())
    clean, anom = np.array(clean_z), np.array(anom_z)
    curve = recall_at_fpr(clean, anom) if len(anom) else []
    z35 = {"threshold": 3.5, "falsePositiveRate": round(float((clean > 3.5).mean()), 4) if len(clean) else None, "recall": round(float((anom > 3.5).mean()), 4) if len(anom) else None, "nInjected": int(len(anom)), "nClean": int(len(clean))}
    print(f"[price] robust z > 3.5: fpr {z35['falsePositiveRate']}, recall {z35['recall']} on {z35['nInjected']} injected")

    out = ML.parent / "data" / "comtrade"
    out.mkdir(parents=True, exist_ok=True)
    write_json(out / "bands.json", {"generatedAt": now_iso(), "source": "UN Comtrade public preview API, India (699) exports, HS 2022-2024, USD per net kg", "bands": bands})

    run = wandb_init("price-v1", config={"hs6": HS6, "years": YEARS, "min_rows": MIN_ROWS, "min_kg": MIN_KG, "seed": SEED, "source": "UN Comtrade public preview"}, name="price-v1", tags=["price"])
    import wandb

    run.summary.update({"rows": {hs: len(r) for hs, r in data.items()}, "recall_robust_z_3_5": z35["recall"], "fpr_robust_z_3_5": z35["falsePositiveRate"]})
    run.log({"recall_vs_fpr": wandb.plot.line(wandb.Table(columns=["fpr", "recall"], data=[[c["fpr"], c["recall"]] for c in curve]), "fpr", "recall", title="Injected-anomaly recall vs false-positive rate")})
    flags = []
    for hs, b in bands.items():
        key = "kg_uv" if b["basis"] == "kg" else "unit_uv"
        for r in data[hs]:
            if not r[key]:
                continue
            z = abs((np.log(r[key]) - b["logMedian"]) / b["logScaledMad"])
            if z > 3.5:
                flags.append([hs, r["year"], r["partner"], round(r[key], 3), round(float(z), 2)])
    flags.sort(key=lambda x: -x[4])
    run.log({"top_flags": wandb.Table(columns=["hs6", "year", "partner", "usd_per_basis", "robust_z"], data=flags[:30])})
    write_json(ML / "reports" / "price-v1.json", {"status": "final", "generatedAt": now_iso(), "command": "uv run --env-file ../.env scripts/07_price.py", "gitSha": git_sha(), "wandbUrl": run.url or "", "source": "UN Comtrade public preview API", "hs6": per_hs,
                                               "eval": {"injected": z35["nInjected"], "robustZ35": z35, "recallAtFpr": curve, "note": "no labelled anomalies exist: x/÷ 3-20 on 2 % of rows; wording on screen is 'outside the usual range vs India's national average', never fraud"}})
    run.finish()
    print(f"price ok: {len(bands)} bands, rows " + ", ".join(f"{h}={len(r)}" for h, r in data.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
