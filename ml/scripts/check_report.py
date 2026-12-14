"""Validate a report against ml/reports/hs-v1.schema.json (P5.4 Done-when): uv run scripts/check_report.py reports/hs-v1.json -> `valid`."""
import json, sys
from pathlib import Path
from jsonschema import Draft202012Validator

ML = Path(__file__).resolve().parents[1]
rep = Path(sys.argv[1]) if len(sys.argv) > 1 else ML / "reports" / "hs-v1.json"
if not rep.is_absolute():
    rep = (Path.cwd() / rep).resolve()
schema = json.loads((ML / "reports" / "hs-v1.schema.json").read_text())
errs = sorted(Draft202012Validator(schema).iter_errors(json.loads(rep.read_text())), key=lambda e: list(e.path))
if errs:
    for e in errs[:15]:
        print("INVALID", "/".join(map(str, e.path)) or "<root>", e.message[:160])
    sys.exit(1)
print("valid")
