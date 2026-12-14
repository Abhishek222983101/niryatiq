"""P5.1: fetch public sources into ml/data/raw (gitignored) and freeze SHA-256 + row counts in data/MANIFEST.json.

Idempotent: files already present are kept. AMCROSS is optional and capped (ML-PIPELINE §2); we keep only
subject, date, ruling number and the TARIFF NO. line and never store the body, so requester names are not saved.
"""
from __future__ import annotations

import gzip
import json
import re
import sys
import time

import requests

from common import ML, RAW, now_iso, read_json, sha256_file, write_json

SOURCES = {
    "nomen/harmonized-system.csv": "https://raw.githubusercontent.com/datasets/harmonized-system/master/data/harmonized-system.csv",
    "india/itchs_2022_all.csv": "https://raw.githubusercontent.com/yashodhank/india-import-compliance-data/main/data/itchs/2022/all.csv",
    "atlas/train.jsonl": "https://huggingface.co/datasets/Dayanand314Krishna/cross_rulings_hts_dataset_for_tariffs/resolve/main/train.jsonl",
    "atlas/validation.jsonl": "https://huggingface.co/datasets/Dayanand314Krishna/cross_rulings_hts_dataset_for_tariffs/resolve/main/validation.jsonl",
    "atlas/test.jsonl": "https://huggingface.co/datasets/Dayanand314Krishna/cross_rulings_hts_dataset_for_tariffs/resolve/main/test.jsonl",
    "hscodecomp/test_data.jsonl": "https://huggingface.co/datasets/chenjianhui0428/HSCodeComp/resolve/main/data/test_data.jsonl",
}
META = {
    "kaggle/cbp_cross_rulings_2020_2025.csv": {"licence": "CC0-1.0", "url": "https://www.kaggle.com/datasets/abdurrahmanhakanacar/us-customs-rulings-and-hts-codes-2020-2025"},
    "nomen/harmonized-system.csv": {"licence": "PDDL", "url": "https://github.com/datasets/harmonized-system"},
    "india/itchs_2022_all.csv": {"licence": "CC BY 4.0", "url": "https://github.com/yashodhank/india-import-compliance-data", "attribution": "yashodhank/india-import-compliance-data (ITC-HS 2022)"},
    "atlas/train.jsonl": {"licence": "Apache-2.0", "attribution": "Flexify.AI (ATLAS)", "url": "https://huggingface.co/datasets/Dayanand314Krishna/cross_rulings_hts_dataset_for_tariffs"},
    "hscodecomp/test_data.jsonl": {"licence": "Apache-2.0", "url": "https://huggingface.co/datasets/chenjianhui0428/HSCodeComp", "use": "out-of-distribution test only"},
    "amcross/ny_filtered.jsonl": {"licence": "ruling text is US Government work (17 USC 105); service licence 'Protoware'", "url": "https://amcross.us/api/v1/bulk/rulings.jsonl", "use": "optional; subject + tariff no. only, body not stored"},
}
AMCROSS_URL = "https://amcross.us/api/v1/bulk/rulings.jsonl"
AMCROSS_MAX_BYTES = 2 * 1024**3
AMCROSS_MAX_KEPT = 60_000
TARIFF_RE = re.compile(r"TARIFF\s+NO\.?S?\.?\s*:?\s*((?:\d{4}\.\d{2}(?:\.\d{2,4})?[\s,;and&]*)+)", re.I)
REVOKED_RE = re.compile(r"\b(REVOKED|MODIFIED|SUPERSEDED)\b", re.I)


def download(rel: str, url: str) -> None:
    dst = RAW / rel
    if dst.exists() and dst.stat().st_size > 0:
        return
    dst.parent.mkdir(parents=True, exist_ok=True)
    print(f"[fetch] {rel}")
    with requests.get(url, stream=True, timeout=60) as r:
        r.raise_for_status()
        with dst.open("wb") as f:
            for chunk in r.iter_content(1 << 20):
                f.write(chunk)


def fetch_amcross() -> dict:
    """Stream the bulk file, keep NY rulings from 2015 on. Stops at AMCROSS_MAX_BYTES read or AMCROSS_MAX_KEPT kept."""
    dst = RAW / "amcross" / "ny_filtered.jsonl"
    status = {"status": "skipped", "bytes_read": 0, "records_seen": 0, "kept": 0}
    if dst.exists() and dst.stat().st_size > 0:
        status.update(status="cached", kept=sum(1 for _ in dst.open()))
        return status
    dst.parent.mkdir(parents=True, exist_ok=True)
    tmp = dst.with_suffix(".tmp")
    t0 = time.time()
    try:
        with requests.get(AMCROSS_URL, stream=True, timeout=(15, 60), headers={"Accept-Encoding": "gzip"}) as r:
            r.raise_for_status()
            with tmp.open("w") as out:
                buf = b""
                for chunk in r.iter_content(1 << 20):
                    status["bytes_read"] += len(chunk)
                    buf += chunk
                    *lines, buf = buf.split(b"\n")
                    for ln in lines:
                        if not ln.strip():
                            continue
                        try:
                            rec = json.loads(ln)
                        except Exception:
                            continue
                        status["records_seen"] += 1
                        if rec.get("collection") != "ny" or str(rec.get("ruling_date", ""))[:4] < "2015":
                            continue
                        body = rec.get("body") or ""
                        head = body[:800]
                        m = TARIFF_RE.search(body)
                        if not m or REVOKED_RE.search(head):
                            continue
                        codes = re.findall(r"\d{4}\.\d{2}(?:\.\d{2,4})?", m.group(1))
                        out.write(json.dumps({"ruling_number": rec.get("ruling_number"), "ruling_date": str(rec.get("ruling_date"))[:10], "subject": " ".join((rec.get("subject") or "").split()), "codes": codes}, ensure_ascii=False) + "\n")
                        status["kept"] += 1
                    if status["bytes_read"] >= AMCROSS_MAX_BYTES or status["kept"] >= AMCROSS_MAX_KEPT:
                        status["capped"] = True
                        break
        tmp.replace(dst)
        status["status"] = "ok"
    except Exception as e:  # optional source: never fail the pipeline (Q-F14)
        status.update(status="failed", error=f"{type(e).__name__}: {e}"[:200])
        tmp.unlink(missing_ok=True)
    status["seconds"] = round(time.time() - t0)
    return status


def count_rows(p) -> int | None:
    try:
        if p.suffix == ".jsonl":
            return sum(1 for _ in p.open("rb"))
        if p.suffix == ".csv":
            return max(0, sum(1 for _ in p.open("rb")) - 1)  # newline count; multi-line CSV fields make this approximate
    except Exception:
        return None
    return None


def main() -> int:
    for rel, url in SOURCES.items():
        download(rel, url)
    kaggle = RAW / "kaggle" / "cbp_cross_rulings_2020_2025.csv"
    if not kaggle.exists():
        print("MISSING ml/data/raw/kaggle/cbp_cross_rulings_2020_2025.csv (owner step H-7)", file=sys.stderr)
        return 2
    am = fetch_amcross() if "--no-amcross" not in sys.argv else {"status": "skipped"}
    print("[amcross]", am)

    manifest = {"generatedAt": now_iso(), "amcross": am, "files": {}}
    for p in sorted(RAW.rglob("*")):
        if p.is_file() and p.suffix in {".csv", ".jsonl"}:
            rel = p.relative_to(RAW).as_posix()
            manifest["files"][rel] = {"sha256": sha256_file(p), "bytes": p.stat().st_size, "rows": count_rows(p), **META.get(rel, {})}
    write_json(ML / "data" / "MANIFEST.json", manifest)
    print(f"fetch ok: {len(manifest['files'])} files, amcross={am['status']} kept={am.get('kept')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
