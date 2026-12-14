"""P5.1: build the HS-6 dataset (ML-PIPELINE §3). Time split, near-duplicate removal, synthetic nomenclature pairs.

Outputs: data/processed/{train,val,test}.parquet, labels.json, stats.json, india8.parquet; ../data/hs/itchs8.json (HSC-002);
placeholders for the reports (D-F30). Logs W&B run `data-build` (job_type data-build).
Run from ml/: uv run --env-file ../.env scripts/02_build.py
"""
from __future__ import annotations

import csv
import json
import re
import sys
from collections import Counter

import pandas as pd
from datasketch import MinHash, MinHashLSH

from common import (PROC, RAW, REPO, REPORTS, SEED, TEST_START, TRAIN_END, VAL_END, VAL_START, env_info, hs6_of,
                    now_iso, read_json, seed_all, sha256_file, wandb_init, write_json)

csv.field_size_limit(10**9)

COUNTRIES = (
    "China|India|Mexico|Canada|Vietnam|Viet Nam|Thailand|Taiwan|Korea|South Korea|Japan|Germany|France|Italy|Spain|Turkey|Turkiye|Pakistan|Bangladesh|"
    "Indonesia|Malaysia|Philippines|Cambodia|Sri Lanka|Brazil|Peru|Chile|Colombia|Israel|Hong Kong|Macau|Portugal|Poland|Romania|Egypt|Morocco|Jordan|"
    "the United Kingdom|United Kingdom|the Netherlands|Netherlands|Belgium|Switzerland|Sweden|Denmark|Norway|Finland|Austria|Ireland|Greece|Australia|"
    "New Zealand|South Africa|the Dominican Republic|Dominican Republic|Haiti|Honduras|Guatemala|El Salvador|Nicaragua|Costa Rica|Ecuador|Argentina|Russia|Ukraine"
)
COUNTRY_TAIL = re.compile(r"\s+(?:from|of|in)\s+(?:(?:" + COUNTRIES + r")(?:\s*(?:,|and|or|&)\s*)?)+\s*$", re.I)
BOILER = re.compile(r"^\s*(?:re:\s*)?the\s+(?:tariff\s+classification|classification|country\s+of\s+origin\s+marking\s+and\s+tariff\s+classification|"
                    r"tariff\s+classification\s+and\s+country\s+of\s+origin)(?:\s+and\s+[a-z ]+?)?\s+(?:of|for)\s+(?:an?\s+|the\s+|certain\s+)?", re.I)
RULING_NO = re.compile(r"\b(?:N|NY|HQ|H|W|R|L)?\s?\d{5,7}\b")
NOISE = re.compile(r"[“”\"']|\bmodel\s+(?:no\.?|number)\s*\S+|https?://\S+|\S+@\S+|\(\s*\)", re.I)
CODE_TOKEN = re.compile(r"\b(?=[A-Z0-9-]*\d)[A-Z0-9-]{6,}\b")  # model / part numbers (case-sensitive, must contain a digit)
TREATY = re.compile(r"^.{0,260}?(?:\([A-Z\-]{3,10}\)|Trade Agreement|Promotion Act|Preference Act)\s*(?:of|for|on|to)\s+(?:an?\s+|the\s+)?")
WS = re.compile(r"\s+")
DEAR = re.compile(r"Dear\s+[^:\n]{1,80}:", re.I)
LETTER = re.compile(r"^(in\s+your\s+(?:letter|e-?mail|submission|request)|this\s+(?:is|ruling)|thank|you\s+(?:have\s+)?(?:requested|submitted|asked)|"
                    r"photograph|samples?\s+(?:was|were)|a\s+sample|the\s+(?:sample|photograph)s?\s+(?:was|were)|pursuant|your\s+(?:letter|inquiry))", re.I)


def clean_subject(s: str) -> str:
    s = WS.sub(" ", s or "").strip()
    if re.search(r"USMCA|NAFTA|Trade Agreement|Promotion Act|Preference Act|eligibility", s[:260], re.I):
        s = TREATY.sub("", s)
    s = BOILER.sub("", s)
    s = COUNTRY_TAIL.sub("", s)
    s = CODE_TOKEN.sub(" ", s)
    s = NOISE.sub(" ", s)
    s = RULING_NO.sub(" ", s)
    s = re.sub(r"\b(?:tariff\s+classification|country\s+of\s+origin\s+marking)\b.*$", "", s, flags=re.I)
    return WS.sub(" ", s).strip(" .,;:-")


META_RULING = re.compile(r"^(modification|revocation|reconsideration|internal advice|request for|binding ruling|ruling letter|protest|notice of|application for|withdrawal)", re.I)


def real_codes(codes: list[str]) -> list[str]:
    """Drop chapters 98/99 (special provisions, Section 301 duty lines): they are not HS and would look like extra headings."""
    return [c for c in codes if not c.startswith(("98", "99"))]


def garbled(s: str) -> bool:
    return bool(META_RULING.match(s)) or bool(re.match(r"^(re:|the\s+tariff|tariff|country|classification)", s, re.I)) or ", ," in s or " , " in s or len(s) > 220


def long_text(subject: str, ruling_text: str) -> str:
    """subject + first facts sentence (<= ~128 tokens). Addressee block is before 'Dear', so requester names are not copied."""
    m = DEAR.search(ruling_text or "")
    body = (ruling_text[m.end():] if m else ruling_text or "").replace("\xa0", " ")
    body = re.sub(r"[\r\n]+", " ", body)
    for sent in re.split(r"(?<=[.!?])\s+", body[:4000]):
        sent = sent.strip()
        if 40 <= len(sent) <= 400 and not LETTER.match(sent):
            sent = clean_subject(sent)
            if len(sent) >= 30:
                return WS.sub(" ", f"{subject}. {sent}")[:600]
    return subject


def norm_key(t: str) -> str:
    return re.sub(r"[^a-z0-9 ]", "", t.lower()).strip()


def shingles(t: str) -> set[str]:
    w = norm_key(t).split()
    return {" ".join(w[i:i + 2]) for i in range(max(1, len(w) - 1))} | set(w)


def minhash(t: str) -> MinHash:
    m = MinHash(num_perm=64, seed=SEED)
    for s in shingles(t):
        m.update(s.encode())
    return m


def split_of(date: str | None) -> str | None:
    if not isinstance(date, str) or not date:
        return None
    if date <= TRAIN_END:
        return "train"
    if VAL_START <= date <= VAL_END:
        return "val"
    if date >= TEST_START:
        return "test"
    return None


def main() -> int:
    seed_all()
    stats: dict = {"generatedAt": now_iso(), "drops": Counter(), "sources": {}}
    drops = stats["drops"]

    # label space: HS2022 HS6
    nomen = list(csv.DictReader((RAW / "nomen" / "harmonized-system.csv").open(encoding="utf-8")))
    hs6_desc = {r["hscode"]: r["description"] for r in nomen if r["level"] == "6"}
    hs6_set = set(hs6_desc)
    parent4 = {k: k[:4] for k in hs6_set}
    heading_desc = {r["hscode"]: r["description"] for r in nomen if r["level"] == "4"}
    stats["nHs6Nomenclature"] = len(hs6_set)

    rows: list[dict] = []

    # AMCROSS lists every code of a ruling; Kaggle keeps only the first. Use AMCROSS to drop rulings that span different HS4.
    am = RAW / "amcross" / "ny_filtered.jsonl"
    am_codes: dict[str, list[str]] = {}
    if am.exists():
        for ln in am.open():
            r = json.loads(ln)
            am_codes[r["ruling_number"]] = r["codes"]

    # 1. Kaggle (labelled with the first code; dated)
    seen_rulings: set[str] = set()
    k = list(csv.DictReader((RAW / "kaggle" / "cbp_cross_rulings_2020_2025.csv").open(encoding="utf-8", newline="")))
    for r in k:
        h6 = hs6_of(r["hts_full_code"])
        text = clean_subject(r["product_subject"])
        if not text or len(text) < 6 or garbled(text):
            drops["kaggle_empty_or_garbled_text"] += 1
            continue
        if r["ruling_number"] in am_codes and len({(hs6_of(c) or "")[:4] for c in real_codes(am_codes[r["ruling_number"]])}) > 1:
            drops["kaggle_multi_hs4_per_amcross"] += 1
            continue
        if h6 not in hs6_set:
            drops["kaggle_hs6_not_in_hs2022"] += 1
            continue
        date = r["ruling_date"][:10]
        seen_rulings.add(r["ruling_number"])
        rows.append(dict(text=text, text_long=long_text(text, r["ruling_text"]), hs6=h6, source="kaggle", date=date, synthetic=0, ruling=r["ruling_number"]))
    stats["sources"]["kaggle"] = len(k)

    # 2. AMCROSS (optional; dated; skip rulings already in Kaggle)
    n_am = 0
    if am.exists():
        for ln in am.open():
            r = json.loads(ln)
            if r["ruling_number"] in seen_rulings:
                drops["amcross_dup_of_kaggle"] += 1
                continue
            codes = real_codes(r["codes"])
            if not codes:
                drops["amcross_only_ch98_99"] += 1
                continue
            if len({hs6_of(c)[:4] for c in codes}) != 1:
                drops["amcross_multi_hs4"] += 1
                continue
            h6 = hs6_of(codes[0])
            text = clean_subject(r["subject"])
            if h6 not in hs6_set or len(text) < 6 or garbled(text):
                drops["amcross_invalid"] += 1
                continue
            rows.append(dict(text=text, text_long=text, hs6=h6, source="amcross", date=r["ruling_date"], synthetic=0, ruling=r["ruling_number"]))
            n_am += 1
    stats["sources"]["amcross"] = n_am

    # 3. ATLAS (undated -> train only; phrasing variety)
    n_at = 0
    for fn in ("train.jsonl", "validation.jsonl", "test.jsonl"):
        for ln in (RAW / "atlas" / fn).open():
            m = json.loads(ln)["messages"]
            q = m[0]["content"]
            a = m[1]["content"].split("\n", 1)[0]
            codes = re.findall(r"\d{4}\.\d{2}(?:\.\d{2,4})?", a)
            if not codes:
                drops["atlas_no_code"] += 1
                continue
            if len({hs6_of(c)[:4] for c in codes}) != 1:
                drops["atlas_multi_hs4"] += 1
                continue
            h6 = hs6_of(codes[0])
            text = re.sub(r"^\s*what\s+is\s+the\s+(?:hts|htsus|harmonized)[^?]*?\s+(?:code\s+)?for\s+(?:an?\s+|the\s+)?", "", q, flags=re.I).rstrip(" ?.")
            text = clean_subject(text)
            if h6 not in hs6_set or len(text) < 6 or len(text) > 220:
                drops["atlas_invalid"] += 1
                continue
            rows.append(dict(text=text, text_long=text, hs6=h6, source="atlas", date=None, synthetic=0, ruling=None))
            n_at += 1
    stats["sources"]["atlas"] = n_at

    real = pd.DataFrame(rows)
    real["split"] = real["date"].map(split_of)
    real.loc[(real["source"] == "atlas"), "split"] = "train"
    real = real.dropna(subset=["split"]).reset_index(drop=True)

    # near-duplicate removal: eval sets are protected; drop train rows that match val/test, then dedup inside each split
    real["key"] = real["text"].map(norm_key)
    lsh = MinHashLSH(threshold=0.9, num_perm=64)
    order = real["split"].map({"test": 0, "val": 1, "train": 2}).sort_values(kind="stable").index
    keep = []
    for i in order:
        key = real.at[i, "key"]
        mh = minhash(real.at[i, "text"])
        hits = lsh.query(mh)
        if hits:
            drops[f"near_dup_{real.at[i, 'split']}"] += 1
            continue
        lsh.insert(str(i), mh)
        keep.append(i)
    real = real.loc[sorted(keep)].reset_index(drop=True)

    # 4. synthetic pairs for every HS6 (nomenclature) and India 8-digit line; train only
    syn = []
    for h6, d in hs6_desc.items():
        syn.append(dict(text=re.sub(r"\s+", " ", d), text_long=f"{heading_desc.get(h6[:4], '')}: {d}", hs6=h6, source="nomenclature", date=None, synthetic=1, ruling=None, split="train"))
    ind = list(csv.DictReader((RAW / "india" / "itchs_2022_all.csv").open(encoding="utf-8")))
    ind8 = [r for r in ind if r["level"] == "8" and r["hs6"] in hs6_set]
    for r in ind8:
        d = f"{r['hs6_description']} {r['description']}".strip()
        syn.append(dict(text=WS.sub(" ", d), text_long=WS.sub(" ", d), hs6=r["hs6"], source="itc-hs-india", date=None, synthetic=1, ruling=None, split="train"))
    df = pd.concat([real, pd.DataFrame(syn)], ignore_index=True)
    df["hs4"] = df["hs6"].str[:4]
    df["hs2"] = df["hs6"].str[:2]
    cols = ["text", "text_long", "hs6", "hs4", "hs2", "source", "date", "synthetic", "ruling", "split"]

    PROC.mkdir(parents=True, exist_ok=True)
    for s in ("train", "val", "test"):
        df[df["split"] == s][cols].reset_index(drop=True).to_parquet(PROC / f"{s}.parquet", index=False)

    # labels + India 8-digit table (sidecar stage 2) + itchs8.json (HSC-002)
    labels = [{"hs6": h, "desc": hs6_desc[h]} for h in sorted(hs6_set)]
    write_json(PROC / "labels.json", labels)
    india8 = pd.DataFrame([{"code": r["hs_code"], "hs6": r["hs6"], "desc": WS.sub(" ", f"{r['hs6_description']} {r['description']}").strip(), "policy": r["policy"], "asOf": r["as_of"]} for r in ind8])
    india8.to_parquet(PROC / "india8.parquet", index=False)
    itchs8 = {"source": "yashodhank/india-import-compliance-data data/itchs/2022/all.csv", "licence": "CC BY 4.0", "attribution": "yashodhank/india-import-compliance-data (ITC-HS 2022)",
              "asOf": max((r["as_of"] for r in ind8), default=None), "verified": False, "count": len(ind8),
              "codes": {r["hs_code"]: {"hs6": r["hs6"], "desc": WS.sub(" ", r["description"]).strip(), "policy": r["policy"]} for r in ind8}}
    out = REPO / "data" / "hs" / "itchs8.json"
    write_json(out, itchs8)

    # placeholders (D-F30): never overwrite a final report
    for name in ("hs-v1.json", "price-v1.json"):
        p = REPORTS / name
        cur = read_json(p, None)
        if cur is None:
            write_json(p, {"status": "pending"})
    write_json(REPORTS / "env.json", env_info())

    # stats
    real_df = df[df["synthetic"] == 0]
    stats["rows"] = {s: int((df["split"] == s).sum()) for s in ("train", "val", "test")}
    stats["rowsReal"] = {s: int((real_df["split"] == s).sum()) for s in ("train", "val", "test")}
    stats["rowsSynthetic"] = int(df["synthetic"].sum())
    stats["nClassesHs6Train"] = int(df[df["split"] == "train"]["hs6"].nunique())
    stats["nClassesHs6TrainReal"] = int(real_df[real_df["split"] == "train"]["hs6"].nunique())
    stats["hs6Coverage"] = round(stats["nClassesHs6TrainReal"] / len(hs6_set), 4)  # real rulings only; nomenclature pairs cover 100% by construction
    stats["hs6CoverageWithNomenclature"] = round(stats["nClassesHs6Train"] / len(hs6_set), 4)
    stats["testHs6SeenInTrain"] = round(float(df[df["split"] == "test"]["hs6"].isin(set(df[df["split"] == "train"]["hs6"])).mean()), 4)
    stats["testHs6SeenInTrainReal"] = round(float(df[df["split"] == "test"]["hs6"].isin(set(real_df[real_df["split"] == "train"]["hs6"])).mean()), 4)
    stats["perChapter"] = {c: int(n) for c, n in df.groupby("hs2").size().items()}
    stats["drops"] = dict(drops)
    stats["india8Lines"] = len(ind8)
    stats["itchs8Probe"] = {c: (c in itchs8["codes"]) for c in ("61091000", "73181500", "84714100", "84713010", "84713090")}
    stats["eightyFourSeventyOne"] = sorted(c for c in itchs8["codes"] if c.startswith("847141") or c.startswith("84714"))[:8]
    write_json(PROC / "stats.json", stats)

    # W&B
    run = wandb_init("data-build", config={"seed": SEED, "split": {"train_end": TRAIN_END, "val": [VAL_START, VAL_END], "test_start": TEST_START},
                                           "dedup": {"minhash_jaccard": 0.9, "num_perm": 64}, "sources": list(stats["sources"]),
                                           "hashes": {p.name: sha256_file(p)[:16] for p in sorted(PROC.glob("*.parquet"))}})
    try:
        import wandb

        run.summary.update({"rows_train": stats["rows"]["train"], "rows_val": stats["rows"]["val"], "rows_test": stats["rows"]["test"],
                            "rows_real_train": stats["rowsReal"]["train"], "rows_synthetic": stats["rowsSynthetic"],
                            "classes_hs6_train": stats["nClassesHs6Train"], "hs6_coverage": stats["hs6Coverage"],
                            "test_hs6_seen_in_train": stats["testHs6SeenInTrain"], "test_hs6_seen_in_train_real": stats["testHs6SeenInTrainReal"]})
        for k2, v in drops.items():
            run.summary[f"drop/{k2}"] = v
        run.log({
            "per_chapter": wandb.plot.bar(wandb.Table(columns=["chapter", "examples"], data=[[c, n] for c, n in sorted(stats["perChapter"].items())]), "chapter", "examples", title="Examples per HS chapter"),
            "class_size_hist": wandb.plot.histogram(wandb.Table(columns=["n"], data=[[int(n)] for n in df[df["split"] == "train"].groupby("hs6").size()]), "n", title="Train examples per HS6 (long tail)"),
            "sample_rows": wandb.Table(dataframe=df[df["synthetic"] == 0].sample(30, random_state=SEED)[["text", "hs6", "source", "split", "date"]]),
        })
        art = wandb.Artifact("hs-v1-data", type="dataset", description="Processed time-split HS6 data (hashes in config)")
        for p in sorted(PROC.glob("*.parquet")) + [PROC / "labels.json", PROC / "stats.json"]:
            art.add_file(str(p))
        run.log_artifact(art)
    finally:
        run.finish()

    print(json.dumps({"train": stats["rows"]["train"], "val": stats["rows"]["val"], "test": stats["rows"]["test"], "real": stats["rowsReal"],
                      "synthetic": stats["rowsSynthetic"], "classesTrain": stats["nClassesHs6Train"], "coverage": stats["hs6Coverage"],
                      "testSeenInTrain": stats["testHs6SeenInTrain"], "itchs8": len(ind8), "drops": stats["drops"]}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
