# -*- coding: utf-8 -*-
"""代理拨号前能力探测回归（T-59 restore-draft / diff 间歇 401）。

根因：proxy() 的凭据选择依赖 controller_auth 30s 能力缓存；缓存过期/
未探时 preferred_controller_token 回落到可能已失效的显式 token
（QP002 实测 matrix_l1 + controllerTokenValid=false）→ GET diff 换地址
同 token 照样 401、POST restore-draft 不跨址重放 → 间歇 401。
修复：controller 拨号前 ensure_probe_before_dial（同后台 dialer D3）。
"""
from __future__ import annotations

import json

import pytest

from conftest import patch_shared_name

from agentteams_connector import config as cfgmod
from agentteams_connector import controller_auth
from agentteams_connector import router as router_mod

LAN = "http://10.0.0.1:8090"
MATRIX_TOKEN = "mtok"
STALE_CTL = "stale-ctl-token"


class _Resp:
    def __init__(self, status_code, content=b"", json_body=None, headers=None):
        self.status_code = status_code
        self.content = content
        self._json_body = json_body
        self.headers = headers or {"content-type": "application/json"}

    def json(self):
        if self._json_body is None:
            raise ValueError("no json body")
        return self._json_body


class _Client:
    def __init__(self, spec):
        self.spec = spec
        self.records = []

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a, **k):
        return False

    async def request(self, method, url, **k):
        self.records.append((method, url, k.get("headers") or {}))
        for key, resp in self.spec:
            if key in url:
                return resp
        return _Resp(404)

    async def get(self, url, **k):
        return await self.request("GET", url, **k)


@pytest.fixture
def probe_proxy(monkeypatch):
    state = {
        "controller_urls": [LAN],
        "controller_token": STALE_CTL,
        "matrix_homeservers": ["http://matrix.example"],
        "matrix": {"user_id": "@me:matrix.example", "access_token": MATRIX_TOKEN},
    }

    def fake_load():
        return json.loads(json.dumps(state))

    monkeypatch.setattr(cfgmod, "load_config", fake_load)
    clients, spec = [], []

    def factory(*a, **k):
        c = _Client(spec)
        clients.append(c)
        return c

    patch_shared_name(monkeypatch, "GatedAsyncClient", factory)
    monkeypatch.setattr(router_mod, "_working_cache", {})
    controller_auth.invalidate_controller_auth_cache()
    controller_auth._probe_backoff_until = 0.0
    return clients, spec


def _app():
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    app = FastAPI()
    app.include_router(router_mod.build_router())
    return TestClient(app)


def _auth_for(records, path_substr):
    for method, url, headers in records:
        if path_substr in url:
            return headers.get("Authorization")
    return None


def test_proxy_uses_matrix_token_when_explicit_stale(probe_proxy):
    """matrix_l1 + 显式 token 失效：diff/restore 均应发 Matrix token。"""
    clients, spec = probe_proxy
    spec.append(("/api/v1/me", _Resp(200, json_body={"permissionLevel": 1})))
    spec.append(("/api/v1/audit", _Resp(401, json_body={"message": "denied"})))
    spec.append(("/versions/1/diff", _Resp(200, b'{"ok":true}')))
    spec.append(("/restore-draft", _Resp(200, b'{"ok":true}')))
    with _app() as tc:
        r_diff = tc.get("/controller/api/v1/templates/t1/versions/1/diff?against=2")
        r_restore = tc.post("/controller/api/v1/templates/t1/versions/1/restore-draft")
    assert r_diff.status_code == 200, r_diff.content
    assert r_restore.status_code == 200, r_restore.content
    records = [rec for c in clients for rec in c.records]
    assert _auth_for(records, "/versions/1/diff") == f"Bearer {MATRIX_TOKEN}"
    assert _auth_for(records, "/restore-draft") == f"Bearer {MATRIX_TOKEN}"
    assert any("/api/v1/me" in u for _m, u, _h in records), "应先探测能力"


def test_proxy_legacy_keeps_explicit_token(probe_proxy):
    """旧 Controller（/me 404）+ 显式 token 有效：仍发显式 token。"""
    clients, spec = probe_proxy
    spec.append(("/api/v1/me", _Resp(404, json_body={"error": "not found"})))
    spec.append(("/api/v1/audit", _Resp(200, json_body={})))
    spec.append(("/versions/1/diff", _Resp(200, b'{"ok":true}')))
    with _app() as tc:
        r = tc.get("/controller/api/v1/templates/t1/versions/1/diff?against=2")
    assert r.status_code == 200, r.content
    records = [rec for c in clients for rec in c.records]
    assert _auth_for(records, "/versions/1/diff") == f"Bearer {STALE_CTL}"
