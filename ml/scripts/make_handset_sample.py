"""D-F49: deterministic sample of 150 ITC-HS 8-digit lines (seed 42) across 37 chapters weighted to Indian exports.
Output ml/data/india_handset_source.csv (itc8, chapter, source text). The exporter-style descriptions in india_handset.csv are
drafted from these lines: label = the source line, never a guess. Check with scripts/check_handset.py."""
import csv, random
from common import ML, RAW, SEED

QUOTA = {"61": 10, "62": 8, "63": 5, "52": 5, "54": 3, "55": 2, "71": 5, "84": 12, "85": 10, "73": 7, "30": 5, "29": 4, "09": 5, "10": 3, "07": 3, "08": 4,
         "03": 4, "02": 1, "17": 2, "21": 2, "33": 3, "39": 5, "40": 2, "41": 2, "42": 4, "64": 4, "68": 2, "69": 3, "70": 2, "72": 4, "76": 2, "87": 5,
         "90": 4, "94": 3, "95": 1, "25": 2, "27": 2}
assert sum(QUOTA.values()) == 150 and len(QUOTA) >= 30
rows = [r for r in csv.DictReader((RAW / "india" / "itchs_2022_all.csv").open(encoding="utf-8")) if r["level"] == "8"]
rng = random.Random(SEED)
out = []
for ch, n in QUOTA.items():
    pool = [r for r in rows if r["hs_code"][:2] == ch and r["policy"] != "Prohibited" and not r["description"].lower().startswith("other")
            and len((r["hs6_description"] + r["description"]).strip()) >= 35]
    rng.shuffle(pool)
    seen6, picked = set(), []
    for r in pool:  # at most one line per HS6 so the set is not dominated by one heading
        if r["hs6"] in seen6:
            continue
        seen6.add(r["hs6"]); picked.append(r)
        if len(picked) == n:
            break
    assert len(picked) == n, (ch, len(picked), n)
    out += picked
with (ML / "data" / "india_handset_source.csv").open("w", newline="") as f:
    w = csv.writer(f); w.writerow(["id", "itc8", "source"])
    for i, r in enumerate(out, 1):
        w.writerow([f"H{i:03d}", r["hs_code"], " ".join(f"{r['hs6_description']} | {r['description']}".split())])
print(len(out), "rows")
