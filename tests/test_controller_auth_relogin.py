# -*- coding: utf-8 -*-
"""controller-auth 存 token 401 → entry admin 账密密码重登回归。

重启后落盘的 Matrix token 过期/轮换，``GET /api/v1/me`` 返回 401/403
（``matrix_invalid``）时，``probe_controller_auth`` 应以 entry admin
账密重登一次并刷新落盘 token，再以新 token 重探；重登失败或无账密
时保留 ``matrix_invalid`` 原始判定，不循环、不伪装。
"""
from __future__ import annotations

import asyncio

from agentteams_connector import config as config_mod
from agentteams_connector import controller_auth
from agentteams_connector import entry_auth

CTL = "http://ctl.local:8666"
ENTRY = "http://127.0.0.1:18080"
OLD_TOKEN = "tok-old"
NEW_TOKEN = "tok-new"


class _Resp:
    def __init__(self, status_code, json_body=None):
        self.status_code = status_code
        self._json = json_body
        self.headers = {"content-type": "application/json"}
        self.content = b""

    def json(self):
        return self._json


class _ControllerFake:
    """controller_auth 拨号替身：按 Authorization 区分旧/新 token。"""

    records: list = []

    def __init__(self, *a, **k):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a, **k):
        return False

    async def get(self, url, **k):
        headers = k.get("headers") or {}
        auth = str(headers.get("Authorization") or "")
        _ControllerFake.records.append((url, auth))
        if url.endswith("/api/v1/me"):
            if auth == f"Bearer {OLD_TOKEN}":
                return _Resp(401, {})
            if auth == f"Bearer {NEW_TOKEN}":
                return _Resp(
                    200,
                    {"name": "admin", "permissionLevel": 1, "accessibleTeams": []},
                )
        return _Resp(404, {})


class _EntryFake:
    """entry_auth 拨号替身：login 结果由 login_status 控制。"""

    records: list = []
    login_status = 200

    def __init__(self, *a, **k):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a, **k):
        return False

    async def post(self, url, **k):
        _EntryFake.records.append(("POST", url))
        if url.endswith("/_matrix/client/v3/login"):
            if _EntryFake.login_status == 200:
                return _Resp(
                    200,
                    {
                        "user_id": "@admin:matrix-local.agentteams.io:18080",
                        "access_token": NEW_TOKEN,
                        "device_id": "DEV2",
                    },
                )
            return _Resp(_EntryFake.login_status, {})
        return _Resp(404, {})

    async def get(self, url, **k):
        _EntryFake.records.append(("GET", url))
        if url.endswith("/api/v1/me"):
            return _Resp(200, {"name": "admin", "permissionLevel": 1})
        return _Resp(404, {})


def _base_cfg(**overrides):
    cfg = {
        "entry_url": ENTRY,
        "admin_username": "admin",
        "admin_password": "pw",
        "controller_urls": [CTL],
        "matrix": {
            "user_id": "@admin:matrix-local.agentteams.io:18080",
            "access_token": OLD_TOKEN,
            "device_id": "DEV1",
        },
    }
    cfg.update(overrides)
    return cfg


def _install(monkeypatch, login_status=200):
    _ControllerFake.records = []
    _EntryFake.records = []
    _EntryFake.login_status = login_status
    monkeypatch.setattr(controller_auth, "GatedAsyncClient", _ControllerFake)
    monkeypatch.setattr(entry_auth, "GatedAsyncClient", _EntryFake)
    persisted = []

    def _fake_update_config(data, *a, **k):
        persisted.append((data, k.get("source")))
        return {}

    monkeypatch.setattr(config_mod, "update_config", _fake_update_config)

    def _fresh_cfg():
        cfg = _base_cfg()
        cfg["matrix"] = dict(cfg["matrix"], access_token=NEW_TOKEN, device_id="DEV2")
        return cfg

    monkeypatch.setattr(config_mod, "load_config", _fresh_cfg)
    controller_auth.invalidate_controller_auth_cache()
    return persisted


def _probe(cfg):
    return asyncio.run(controller_auth.probe_controller_auth(cfg))


def test_expired_stored_token_relogs_in_with_password(monkeypatch):
    persisted = _install(monkeypatch)
    out = _probe(_base_cfg())
    assert out["state"] == "matrix_l1"
    assert out["admin"] is True
    assert out["reachable"] is True
    # 密码重登只做一次
    logins = [r for r in _EntryFake.records if r[0] == "POST"]
    assert len(logins) == 1
    # 新 token 已落盘
    assert persisted and persisted[0][0]["matrix"]["access_token"] == NEW_TOKEN
    assert persisted[0][1] == "entry-admin-login"
    # 重探用了新 token
    auths = [auth for (_url, auth) in _ControllerFake.records]
    assert f"Bearer {NEW_TOKEN}" in auths


def test_relogin_failure_keeps_matrix_invalid(monkeypatch):
    _install(monkeypatch, login_status=401)
    out = _probe(_base_cfg())
    assert out["state"] == "matrix_invalid"
    assert out["admin"] is False
    # 失败也只尝试一次，不循环
    logins = [r for r in _EntryFake.records if r[0] == "POST"]
    assert len(logins) == 1


def test_no_admin_creds_no_relogin_attempt(monkeypatch):
    _install(monkeypatch)
    out = _probe(_base_cfg(admin_password=""))
    assert out["state"] == "matrix_invalid"
    assert _EntryFake.records == []
