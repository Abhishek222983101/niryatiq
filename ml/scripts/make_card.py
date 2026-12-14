"""Regenerate reports/MODEL-CARD.md from reports/hs-v1.json (no GPU, no W&B): uv run scripts/make_card.py"""
import json, sys, importlib.util
from pathlib import Path

ML = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ML / "scripts")); sys.path.insert(0, str(ML / "serve"))
spec = importlib.util.spec_from_file_location("eval05", ML / "scripts" / "05_eval.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
r = json.loads((ML / "reports" / "hs-v1.json").read_text())
(ML / "reports" / "MODEL-CARD.md").write_text(m.model_card(r, m.LabelSpace()))
print("wrote reports/MODEL-CARD.md")
