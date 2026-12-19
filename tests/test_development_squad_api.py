# -*- coding: utf-8 -*-
"""Official squad catalog proxy filters official ids and degrades cleanly."""
import asyncio

from fastapi import FastAPI
from fastapi.testclient import TestClient

from agentteams_connector.routers import development_squad_api as ds


class _Resp:
    def __init__(self, status, payload=None):
        self.status_code = status
        self._payload = payload

    def json(self):
        return self._payload


class _Client:
    calls = []
    fail = False

    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return False

    async def get(self, url):
        self.__class__.calls.append(url)
        if self.__class__.fail:
            raise RuntimeError("offline")
        if url.endswith("squads.json"):
            return _Resp(200, {"version": 1, "squads": [
                "development-squad", "../evil", "debate-squad",
            ]})
        if url.endswith("development-squad/manifest.json"):
            return _Resp(200, {"version": "1.3.0", "team": {"name": "dev-team"}})
        if url.endswith("debate-squad/manifest.json"):
            return _Resp(200, {"version": "1.0.1", "team": {"name": "debate-cup"}})
        return _Resp(404)


def _client(monkeypatch, fail=False):
    monkeypatch.setattr(ds.httpx, "AsyncClient", _Client)
    _Client.calls = []
    _Client.fail = fail
    app = FastAPI()
    app.include_router(ds.build_development_squad_router())
    return TestClient(app)


def test_fetches_filtered_official_manifests(monkeypatch):
    client = _client(monkeypatch)
    payload = client.get("/development-squad").json()
    assert payload["available"] is True
    assert [item["id"] for item in payload["manifests"]] == [
        "development-squad", "debate-squad",
    ]
    assert all("evil" not in url for url in _Client.calls)


def test_degraded_when_catalog_fails(monkeypatch):
    client = _client(monkeypatch, fail=True)
    payload = client.get("/development-squad").json()
    assert payload == {"ok": True, "available": False, "manifests": []}
