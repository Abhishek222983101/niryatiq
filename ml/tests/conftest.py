import os, sys
from pathlib import Path

os.environ["HS_SIDECAR_DEFER"] = "1"  # importing serve.app must not load the model
ML = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ML / "serve"))
sys.path.insert(0, str(ML / "scripts"))
