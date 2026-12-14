"""P5.5: the sidecar answers exactly the SPEC §7.1 shape, rejects bad tokens, refuses to start without a token, and (when the trained
artifacts exist) puts 610910 first for the Done-when T-shirt."""
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import ClassifyOut, create_app

ML = Path(__file__).resolve().parents[1]
TOKEN = "t" * 32
H = {"Authorization": f"Bearer {TOKEN}"}


class Fake:
    version = "2026-12-13"

    def health(self):
        return {"ok": True, "model": "niryat-hs-v1", "version": self.version}

    def classify(self, texts, k=3):
        item = {"hs6": [{"code": "610910", "p": 0.71, "desc": "T-shirts of cotton, knitted"}] * k, "hs4": [{"code": "6109", "p": 0.93}] * k, "abstain": False, "tau": 0.42,
                "neighbours": [{"source": "CROSS N312345", "text": "cotton t-shirt", "hs6": "610910", "score": 0.9}], "india8": [{"code": "61091000", "desc": "Of cotton", "score": 0.88}]}
        return {"model": "niryat-hs-v1", "version": self.version, "items": [item for _ in texts]}

    def embed_base(self, texts):
        import numpy as np
        return np.zeros((len(texts), 384), dtype="float32")


@pytest.fixture()
def client():
    return TestClient(create_app(model=Fake(), token=TOKEN))


def test_refuses_to_start_without_token(monkeypatch):
    monkeypatch.delenv("HS_SIDECAR_TOKEN", raising=False)
    with pytest.raises(RuntimeError):
        create_app(model=Fake(), token="")
    with pytest.raises(RuntimeError):
        create_app(model=Fake(), token="short")


def test_health_is_public_and_minimal(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json() == {"ok": True, "model": "niryat-hs-v1", "version": "2026-12-13"}


@pytest.mark.parametrize("hdr", [{}, {"Authorization": "Bearer wrong"}, {"Authorization": "Basic " + TOKEN}, {"Authorization": TOKEN}])
def test_bad_token_is_401(client, hdr):
    for path, body in (("/v1/classify", {"texts": ["x"]}), ("/v1/embed", {"texts": ["x"]})):
        assert client.post(path, json=body, headers=hdr).status_code == 401


def test_classify_shape_matches_spec(client):
    r = client.post("/v1/classify", json={"texts": ["men cotton knitted t-shirt"], "k": 3}, headers=H)
    assert r.status_code == 200
    out = ClassifyOut.model_validate(r.json())
    it = out.items[0]
    assert out.model == "niryat-hs-v1" and len(it.hs6) == 3 and it.hs6[0].code == "610910" and it.hs4[0].code == "6109"
    assert set(r.json()["items"][0]) == {"hs6", "hs4", "abstain", "tau", "neighbours", "india8"}


@pytest.mark.parametrize("body", [{"texts": []}, {"texts": ["a"] * 65}, {"texts": ["x"], "k": 0}, {"texts": ["x"], "k": 11}, {"texts": ["   "]}, {"texts": "x"}, {}])
def test_validation(client, body):
    assert client.post("/v1/classify", json=body, headers=H).status_code == 422


def test_long_text_is_truncated_not_rejected(client):
    assert client.post("/v1/classify", json={"texts": ["a " * 1000]}, headers=H).status_code == 200


def test_embed_dim(client):
    r = client.post("/v1/embed", json={"texts": ["a", "b"]}, headers=H).json()
    assert r["dim"] == 384 and len(r["embeddings"]) == 2 and len(r["embeddings"][0]) == 384


def test_openapi_and_docs_are_off(client):
    assert client.get("/openapi.json").status_code == 404 and client.get("/docs").status_code == 404


@pytest.mark.parametrize("f", sorted((ML / "tests" / "fixtures").glob("classify-*.json")))
def test_recorded_responses_parse(f):
    ClassifyOut.model_validate(json.loads(f.read_text()))


@pytest.mark.skipif(not (ML / "artifacts" / "hs-v1" / "head.joblib").exists(), reason="model not trained yet")
def test_real_model_tshirt_done_when():
    from hsmodel import HSModel
    m = HSModel(ML / "artifacts" / "hs-v1", load_base=False)
    out = ClassifyOut.model_validate(m.classify(["men cotton knitted t-shirt"], k=3))
    assert out.items[0].hs6[0].code == "610910"
    assert abs(sum(c.p for c in out.items[0].hs6)) <= 1.0001
