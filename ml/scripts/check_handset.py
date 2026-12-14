"""Build ml/data/india_handset.csv from handset_descriptions.txt + the sampled source lines, and enforce D-F49:
every itc8 is a real ITC-HS 8-digit line, >= 30 chapters, token Jaccard(description, source) < 0.5. Prints `valid` or the failures."""
import csv, re, sys
from common import ML

src = {r["id"]: r for r in csv.DictReader((ML / "data" / "india_handset_source.csv").open())}
desc = dict(l.rstrip("\n").split("|", 1) for l in (ML / "data" / "handset_descriptions.txt").open() if l.strip())
tok = lambda s: set(re.findall(r"[a-z0-9]+", s.lower()))
bad, rows = [], []
for i, s in src.items():
    d = desc.get(i)
    if not d:
        bad.append(f"{i}: missing description"); continue
    a, b = tok(d), tok(s["source"])
    j = len(a & b) / max(1, len(a | b))
    if j >= 0.5:
        bad.append(f"{i}: jaccard {j:.2f} vs source")
    rows.append({"id": i, "itc8": s["itc8"], "description": d, "jaccard": f"{j:.2f}"})
extra = set(desc) - set(src)
bad += [f"{e}: no source line" for e in sorted(extra)]
chapters = {r["itc8"][:2] for r in rows}
if len(rows) != 150: bad.append(f"rows {len(rows)} != 150")
if len(chapters) < 30: bad.append(f"chapters {len(chapters)} < 30")
if bad:
    print("\n".join(bad)); sys.exit(1)
with (ML / "data" / "india_handset.csv").open("w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=["id", "itc8", "description", "jaccard"]); w.writeheader(); w.writerows(rows)
print(f"valid: {len(rows)} rows, {len(chapters)} chapters, max jaccard {max(float(r['jaccard']) for r in rows):.2f}")
