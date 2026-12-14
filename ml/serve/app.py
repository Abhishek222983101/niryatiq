"""niryat-hs-v1 sidecar (P5.5). Contract = SPEC §7.1 / ML-PIPELINE §6.

  GET  /health        -> {ok, model, version}            (public, no model detail beyond name+version; used for tunnel liveness)
  POST /v1/classify   {texts[], k}  -> {model, version, items[]}   (Bearer HS_SIDECAR_TOKEN)
  POST /v1/embed      {texts[]}     -> {model, dim: 384, embeddings[][]}   base bge-small for repository search (Bearer)

Refuses to start without HS_SIDECAR_TOKEN (D-F41). Read-only inference, no text is logged (TH-11).
Run from ml/:  uv run --env-file ../.env uvicorn serve.app:app --host 127.0.0.1 --port 8008
Then:          cloudflared tunnel --url http://localhost:8008   (URL goes in Masters > Settings > HS model URL)
"""
from __future__ import annotations

import hmac
import os
import sys
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field, field_validator

sys.path.insert(0, str(Path(__file__).resolve().parent))

ART_DEFAULT = Path(__file__).resolve().parents[1] / "artifacts" / "hs-v1"
MAX_TEXTS, MAX_CHARS = 64, 500


class ClassifyIn(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=MAX_TEXTS)
    k: int = Field(default=3, ge=1, le=10)

    @field_validator("texts")
    @classmethod
    def _clean(cls, v: list[str]) -> list[str]:
        out = [" ".join(t.split())[:MAX_CHARS] for t in v]
        if any(not t for t in out):
            raise ValueError("empty text")
        return out


class EmbedIn(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=MAX_TEXTS)

    @field_validator("texts")
    @classmethod
    def _clean(cls, v: list[str]) -> list[str]:
        out = [" ".join(t.split())[:MAX_CHARS] for t in v]
        if any(not t for t in out):
            raise ValueError("empty text")
        return out


class Hs6(BaseModel):
    code: str
    p: float
    desc: str = ""


class Hs4(BaseModel):
    code: str
    p: float


class Neighbour(BaseModel):
    source: str
    text: str
    hs6: str
    score: float = 0.0


class India8(BaseModel):
    code: str
    desc: str
    score: float


class Item(BaseModel):
    hs6: list[Hs6]
    hs4: list[Hs4]
    abstain: bool
    tau: float | None
    neighbours: list[Neighbour]
    india8: list[India8]


class ClassifyOut(BaseModel):
    model: str
    version: str
    items: list[Item]


class EmbedOut(BaseModel):
    model: str
    dim: int
    embeddings: list[list[float]]


class HealthOut(BaseModel):
    ok: bool
    model: str
    version: str


def create_app(model=None, token: str | None = None) -> FastAPI:
    tok = token if token is not None else os.environ.get("HS_SIDECAR_TOKEN", "")
    if len(tok) < 16:
        raise RuntimeError("HS_SIDECAR_TOKEN is not set (or shorter than 16 chars): refusing to start (D-F41)")
    if model is None:
        from hsmodel import HSModel

        model = HSModel(Path(os.environ.get("HS_ART_DIR", ART_DEFAULT)), load_base=True)
    app = FastAPI(title="niryat-hs-v1 sidecar", version=model.version, docs_url=None, redoc_url=None, openapi_url=None)

    def auth(authorization: Annotated[str | None, Header()] = None) -> None:
        got = (authorization or "")[7:] if (authorization or "").lower().startswith("bearer ") else ""
        if not hmac.compare_digest(got.encode(), tok.encode()):
            raise HTTPException(status_code=401, detail="invalid token", headers={"WWW-Authenticate": "Bearer"})

    @app.get("/health", response_model=HealthOut)
    def health():
        h = model.health()
        return {"ok": True, "model": h["model"], "version": h["version"]}

    @app.post("/v1/classify", response_model=ClassifyOut, dependencies=[Depends(auth)])
    def classify(body: ClassifyIn):
        return model.classify(body.texts, k=body.k)

    @app.post("/v1/embed", response_model=EmbedOut, dependencies=[Depends(auth)])
    def embed(body: EmbedIn):
        e = model.embed_base(body.texts)
        return {"model": "BAAI/bge-small-en-v1.5", "dim": int(e.shape[1]), "embeddings": e.round(6).tolist()}

    return app


def _lazy():
    # uvicorn serve.app:app imports this at start; the model is loaded only when the module-level app is requested
    return create_app()


app = _lazy() if os.environ.get("HS_SIDECAR_DEFER") != "1" else None
