# -*- coding: utf-8 -*-
"""secure-input BFF：Matrix 身份 + 固定路径 + 状态透传 / 不落日志。"""
from __future__ import annotations

import json

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from agentteams_connector import config as cfgmod
from agentteams_connector import router as router_mod
from agentteams_connector.router import build_router

SID = "0123456789abcdef0123456789abcdef"


class _FakeResponse:
    def __init__(self, status: int, payload=None, content_type="application/json"):
        self.status_code = status
        self._payload = payload
        self.content = (
            json.dumps(payload).encode("utf-8") if payload is not None else b""
        )
        self.headers = {"content-type": content_type}


class _FakeClient:
    calls = []
    next_response = _FakeResponse(200, {})

    def __init__(self, *a, **k):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a, **k):
        return False

    async def request(self, method, url, content=None, headers=None, **k):
        _FakeClient.calls.append(
            {
                "method": method,
                "url": url,
                "content": content,
                "headers": dict(headers or {}),
            }
        )
        return _FakeClient.next_response


@pytest.fixture
def client(monkeypatch):
    cfg = {
        "controller_urls": ["http://ctl.test:8090"],
        "matrix_homeservers": ["http://mx.test:8008"],
        "controller_token": "explicit-admin-token-must-not-be-used",
        "matrix": {"user_id": "@human:test", "access_token": "matrix-user-token"},
    }
    monkeypatch.setattr(cfgmod, "load_config", lambda: json.loads(json.dumps(cfg)))
    monkeypatch.setattr(router_mod, "_ordered_addresses", lambda _cfg, _kind: ["http://ctl.test:8090"])
    monkeypatch.setattr(router_mod, "GatedAsyncClient", _FakeClient)
    _FakeClient.calls = []
    _FakeClient.next_response = _FakeResponse(200, {"id": SID, "status": "pending"})
    app = FastAPI()
    app.include_router(build_router())
    return TestClient(app)


def test_get_uses_matrix_token_not_explicit_controller_token(client):
    r = client.get(f"/secure-inputs/{SID}")
    assert r.status_code == 200
    assert r.json()["id"] == SID
    assert r.headers["cache-control"] == "no-store"
    call = _FakeClient.calls[0]
    assert call["method"] == "GET"
    assert call["url"].endswith(f"/api/v1/secure-inputs/{SID}")
    assert call["headers"]["Authorization"] == "Bearer matrix-user-token"
    assert call["headers"]["Authorization"] != "Bearer explicit-admin-token-must-not-be-used"


def test_rejects_query_invalid_id_and_unknown_action(client):
    assert client.get(f"/secure-inputs/{SID}?x=1").status_code == 400
    assert client.get("/secure-inputs/not-a-valid-id").status_code == 400
    assert client.post(f"/secure-inputs/{SID}/bogus", json={}).status_code == 400
    assert _FakeClient.calls == []


def test_submit_forwards_json_body_and_preserves_409_410(client):
    _FakeClient.next_response = _FakeResponse(200, {"status": "saved"})
    r = client.post(
        f"/secure-inputs/{SID}/submit",
        json={"wrappedKey": "w", "iv": "i", "ciphertext": "c"},
    )
    assert r.status_code == 200
    call = _FakeClient.calls[0]
    assert call["method"] == "POST"
    assert call["url"].endswith(f"/api/v1/secure-inputs/{SID}/submit")
    assert call["headers"]["Content-Type"] == "application/json"
    assert json.loads(call["content"]) == {"wrappedKey": "w", "iv": "i", "ciphertext": "c"}

    _FakeClient.next_response = _FakeResponse(409, {"message": "already handled"})
    r2 = client.post(f"/secure-inputs/{SID}/submit", json={"x": 1})
    assert r2.status_code == 409
    assert r2.headers["cache-control"] == "no-store"

    _FakeClient.next_response = _FakeResponse(410, {"message": "expired"})
    r3 = client.get(f"/secure-inputs/{SID}")
    assert r3.status_code == 410


def test_cancel_empty_body_is_forwarded_as_json_object(client):
    _FakeClient.next_response = _FakeResponse(200, {"status": "cancelled"})
    r = client.post(f"/secure-inputs/{SID}/cancel")
    assert r.status_code == 200
    assert json.loads(_FakeClient.calls[0]["content"]) == {}


def test_body_validation_and_limit(client):
    r = client.post(f"/secure-inputs/{SID}/submit", content=b"not-json", headers={"content-type": "application/json"})
    assert r.status_code == 400
    big = b'{"x":"' + b"a" * 13_000 + b'"}'
    r2 = client.post(f"/secure-inputs/{SID}/submit", content=big, headers={"content-type": "application/json"})
    assert r2.status_code == 413
    assert _FakeClient.calls == []


def test_missing_matrix_credential_does_not_dial(monkeypatch):
    cfg = {
        "controller_urls": ["http://ctl.test:8090"],
        "matrix": {"user_id": "@human:test", "access_token": ""},
    }
    monkeypatch.setattr(cfgmod, "load_config", lambda: cfg)
    monkeypatch.setattr(router_mod, "GatedAsyncClient", _FakeClient)
    monkeypatch.setattr(router_mod, "_ordered_addresses", lambda _cfg, _kind: ["http://ctl.test:8090"])
    _FakeClient.calls = []
    app = FastAPI()
    app.include_router(build_router())
    r = TestClient(app).get(f"/secure-inputs/{SID}")
    assert r.status_code == 401
    assert _FakeClient.calls == []


def test_upstream_redirect_is_blocked(client):
    _FakeClient.next_response = _FakeResponse(302)
    r = client.get(f"/secure-inputs/{SID}")
    assert r.status_code == 502
