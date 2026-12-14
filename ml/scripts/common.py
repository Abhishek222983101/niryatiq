"""Shared helpers for the ML scripts (ML-PIPELINE.md). Run from ml/: uv run --env-file ../.env scripts/0N_*.py"""
from __future__ import annotations

import hashlib
import json
import os
import platform
import random
import re
import sys
import time
from pathlib import Path

ML = Path(__file__).resolve().parents[1]
REPO = ML.parent
RAW = ML / "data" / "raw"
PROC = ML / "data" / "processed"
REPORTS = ML / "reports"
ART = ML / "artifacts" / "hs-v1"
SEED = 42
PROJECT = os.environ.get("WANDB_PROJECT", "niryatiq-hs")
TAG = "hs-v1"

# split boundaries (ML-PIPELINE §3.5)
TRAIN_END = "2024-12-31"
VAL_START, VAL_END = "2025-01-01", "2025-06-30"
TEST_START = "2025-07-01"


def seed_all(seed: int = SEED) -> None:
    random.seed(seed)
    try:
        import numpy as np

        np.random.seed(seed)
    except Exception:
        pass
    try:
        import torch

        torch.manual_seed(seed)
        torch.cuda.manual_seed_all(seed)
    except Exception:
        pass


def sha256_file(p: Path, chunk: int = 1 << 20) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        while b := f.read(chunk):
            h.update(b)
    return h.hexdigest()


def read_json(p: Path, default=None):
    return json.loads(p.read_text()) if p.exists() else default


def write_json(p: Path, obj) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, indent=2, ensure_ascii=False, sort_keys=False) + "\n")


def git_sha() -> str:
    import subprocess

    try:
        return subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=REPO, capture_output=True, text=True, timeout=5).stdout.strip() or "none"
    except Exception:
        return "none"


def now_iso() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def wandb_init(job_type: str, config: dict | None = None, name: str | None = None, tags: list[str] | None = None):
    """W&B run in project niryatiq-hs. Key comes from the environment (.env via --env-file), never printed.
    No key or no network -> offline mode, so a script never fails because of tracking."""
    import wandb

    mode = os.environ.get("WANDB_MODE")
    if not os.environ.get("WANDB_API_KEY") and not mode:
        mode = "offline"
        print("[wandb] WANDB_API_KEY not set: running offline", file=sys.stderr)
    return wandb.init(
        project=PROJECT,
        job_type=job_type,
        name=name,
        config=config or {},
        tags=(tags or []) + [TAG],
        mode=mode,
        reinit="finish_previous",
    )


def env_info() -> dict:
    info = {"python": platform.python_version(), "platform": platform.platform(), "seed": SEED}
    for mod in ["torch", "sentence_transformers", "transformers", "sklearn", "numpy", "pandas", "datasets", "wandb", "fastapi"]:
        try:
            m = __import__(mod)
            info[mod] = getattr(m, "__version__", "?")
        except Exception:
            info[mod] = None
    try:
        import torch

        info["cuda"] = torch.version.cuda
        info["gpu"] = torch.cuda.get_device_name(0) if torch.cuda.is_available() else None
        if torch.cuda.is_available():
            info["gpu_mem_gb"] = round(torch.cuda.get_device_properties(0).total_memory / 2**30, 2)
    except Exception:
        pass
    return info


def hs6_of(code: str) -> str | None:
    d = re.sub(r"\D", "", str(code or ""))
    return d[:6] if len(d) >= 6 else None


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """Wilson 95% interval for a proportion."""
    if n == 0:
        return (0.0, 0.0)
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * ((p * (1 - p) / n + z * z / (4 * n * n)) ** 0.5) / d
    return (max(0.0, c - h), min(1.0, c + h))
