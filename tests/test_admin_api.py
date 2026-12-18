# -*- coding: utf-8 -*-
"""入口管理域（Controller 1.3.0+）：管理员密码轮换 / 入口 LAN HTTPS 代理回归。"""
from __future__ import annotations

import asyncio
import json

import pytest

from conftest import patch_shared_name

from agentteams_connector import config as config_mod
from agentteams_connector import router as router_mod
from agentteams_connector.routers import admin_api

ENTRY = "http://127.0.0.1:18080"


class _Resp:
    def __init__(self, status_code, json_body=None):
        self.status_code = status_code
        self._json = json_body
        self.text = json.dumps(json_body or {})

    def json(self):
        return self._json


class _FakeClient:
    records: list = []

    def __init__(self, spec):
        self.spec = spec

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a, **k):
        return False

    def _match(self, method, url):
        _FakeClient.records.append((method, url))
        for (m, frag), resp in self.spec:
            if (m is None or m == method) and frag in url:
                return resp
        return _Resp(404)

    async def get(self, url, **k):
        return self._match("GET", url)

    async def post(self, url, **k):
        return self._match("POST", url)


def _install(monkeypatch, spec):
    _FakeClient.records = []
    monkeypatch.setattr(
        admin_api, "GatedAsyncClient", lambda *a, **k: _FakeClient(spec)
    )


def _write_cfg(monkeypatch, tmp_path, data=None):
    cfg_dir = tmp_path / "agentteams-qwenpaw-workbench"
    cfg_dir.mkdir(parents=True, exist_ok=True)
    path = cfg_dir / "config.json"
    path.write_text(json.dumps(data or {}, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(config_mod, "_SECRET_DIR", tmp_path)
    monkeypatch.setattr(config_mod, "_CONFIG_DIR", cfg_dir)
    monkeypatch.setattr(config_mod, "_CONFIG_PATH", path)
    config_mod._config_read_cache.update({"mtime_ns": None, "size": None, "data": None})
    return path


BASE_CFG = {
    "entry_url": ENTRY,
    "admin_username": "admin",
    "admin_password": "old-password",
    "matrix": {"user_id": "@admin:hs", "access_token": "tok-1", "device_id": "D1"},
}


@pytest.fixture()
def client(monkeypatch, tmp_path):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    _write_cfg(monkeypatch, tmp_path, BASE_CFG)

    async def noop_refresh(cfg, kinds=("matrix", "controller")):
        return {}

    patch_shared_name(monkeypatch, "_safe_refresh_effective", noop_refresh)
    app = FastAPI()
    app.include_router(router_mod.build_router())
    return TestClient(app)


def test_get_admin_password_proxies_controller(client, monkeypatch):
    _install(
        monkeypatch,
        [
            (("GET", "/api/v1/admin/password"),
             _Resp(200, {"available": True, "username": "admin", "pending": False})),
        ],
    )
    r = client.get("/admin/password")
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["available"] is True
    assert data["username"] == "admin"
    assert any("/api/v1/admin/password" in url for _, url in _FakeClient.records)


def test_get_admin_password_404_marks_unavailable(client, monkeypatch):
    _install(monkeypatch, [])  # 全部 404 = 旧 Controller
    r = client.get("/admin/password")
    assert r.status_code == 200
    assert r.json()["available"] is False
    assert r.json()["reason"] == "endpoint_not_found"


def test_get_entry_tls_404_marks_not_enabled(client, monkeypatch):
    _install(monkeypatch, [])
    r = client.get("/admin/entry-tls")
    assert r.status_code == 200
    assert r.json() == {"available": False, "reason": "not_enabled"}


def test_change_admin_password_validation(client):
    r = client.post("/admin/password", json={"currentPassword": "old", "newPassword": "short"})
    assert r.status_code == 400
    r = client.post(
        "/admin/password",
        json={"currentPassword": "same-pass", "newPassword": "same-pass"},
    )
    assert r.status_code == 400


def test_change_admin_password_syncs_local_credential(client, monkeypatch):
    _install(
        monkeypatch,
        [
            (("GET", "/api/v1/admin/password"),
             _Resp(200, {"available": True, "username": "admin"})),
            (("POST", "/api/v1/admin/password"), _Resp(200, {"changed": True})),
        ],
    )
    from agentteams_connector import entry_auth

    async def fake_session(cfg, force=False):
        return {"ok": True, "logged_in": True}

    monkeypatch.setattr(entry_auth, "ensure_admin_session", fake_session)
    r = client.post(
        "/admin/password",
        json={"currentPassword": "old-password", "newPassword": "new-password-123"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["changed"] is True
    assert body["localCredentialUpdated"] is True
    assert config_mod.load_config()["admin_password"] == "new-password-123"


def test_change_admin_password_controller_rejected(client, monkeypatch):
    _install(
        monkeypatch,
        [
            (("GET", "/api/v1/admin/password"),
             _Resp(200, {"available": True, "username": "admin"})),
            (("POST", "/api/v1/admin/password"),
             _Resp(403, {"message": "current administrator password was rejected"})),
        ],
    )
    r = client.post(
        "/admin/password",
        json={"currentPassword": "bad", "newPassword": "another-password"},
    )
    assert r.status_code == 403
    assert "rejected" in r.json().get("detail", "")


def test_post_entry_tls_generate(client, monkeypatch):
    _install(
        monkeypatch,
        [
            (("POST", "/api/v1/admin/entry-tls"),
             _Resp(200, {"port": "19443", "ip": "192.168.1.10", "generated": True,
                         "fingerprint": "ABCD"})),
        ],
    )
    r = client.post("/admin/entry-tls", json={"ip": "192.168.1.10", "generate": True})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["available"] is True
    assert data["port"] == "19443"


def test_post_entry_tls_upload_requires_key(client):
    r = client.post(
        "/admin/entry-tls",
        json={"ip": "192.168.1.10", "generate": False, "certificate": "CERT"},
    )
    assert r.status_code == 400
