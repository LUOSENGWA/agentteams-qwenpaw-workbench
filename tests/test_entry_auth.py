# -*- coding: utf-8 -*-
from __future__ import annotations

import asyncio
import json

import pytest

from agentteams_connector import config as config_mod
from agentteams_connector import entry_auth

ENTRY = "http://127.0.0.1:18080"


class _Resp:
    def __init__(self, status_code, json_body=None):
        self.status_code = status_code
        self._json = json_body
        self.headers = {"content-type": "application/json"}
        self.content = b""

    def json(self):
        return self._json


class _FakeClient:
    records: list = []
    bodies: list = []

    def __init__(self, spec, *a, **k):
        self.spec = spec

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a, **k):
        return False

    def _match(self, method, url, **k):
        _FakeClient.records.append((method, url))
        _FakeClient.bodies.append(k.get("json"))
        for key, resp in self.spec:
            if key in url:
                return resp
        return _Resp(404)

    async def get(self, url, **k):
        return self._match("GET", url, **k)

    async def post(self, url, **k):
        return self._match("POST", url, **k)


def _install(monkeypatch, spec):
    _FakeClient.records = []
    _FakeClient.bodies = []
    monkeypatch.setattr(
        entry_auth, "GatedAsyncClient", lambda *a, **k: _FakeClient(spec)
    )


LOGIN_OK = {
    "user_id": "@admin:matrix.example:18080",
    "access_token": "tok-123",
    "device_id": "DEV1",
    "home_server": "matrix.example:18080",
}


def test_verify_entry_ok_l1(monkeypatch):
    _install(
        monkeypatch,
        [
            ("/_matrix/client/v3/login", _Resp(200, LOGIN_OK)),
            (
                "/api/v1/me",
                _Resp(
                    200,
                    {"name": "admin", "permissionLevel": 1, "accessibleTeams": []},
                ),
            ),
        ],
    )
    out = asyncio.run(entry_auth.verify_entry(ENTRY, "admin", "pw"))
    assert out["ok"] is True
    assert out["mode"] == "entry"
    assert out["admin"] is True
    assert out["state"] == "matrix_l1"
    assert out["permissionLevel"] == 1
    assert out["user_id"].startswith("@admin:")


def test_verify_entry_bad_password(monkeypatch):
    _install(monkeypatch, [("/_matrix/client/v3/login", _Resp(403, {"errcode": "M_FORBIDDEN"}))])
    out = asyncio.run(entry_auth.verify_entry(ENTRY, "admin", "wrong"))
    assert out["ok"] is False
    assert "账号或密码" in out["error"]


def test_verify_entry_schemeless_draft_resolves(monkeypatch):
    _install(
        monkeypatch,
        [
            ("http://127.0.0.1:18080/_matrix/client/v3/login", _Resp(200, LOGIN_OK)),
            (
                "http://127.0.0.1:18080/api/v1/me",
                _Resp(200, {"name": "admin", "permissionLevel": 1}),
            ),
        ],
    )
    out = asyncio.run(entry_auth.verify_entry("127.0.0.1:18080", "admin", "pw"))
    assert out["ok"] is True
    assert out["base"] == "http://127.0.0.1:18080"


def test_verify_entry_scoped_account_not_admin(monkeypatch):
    _install(
        monkeypatch,
        [
            ("/_matrix/client/v3/login", _Resp(200, LOGIN_OK)),
            (
                "/api/v1/me",
                _Resp(200, {"name": "viewer", "permissionLevel": 2}),
            ),
        ],
    )
    out = asyncio.run(entry_auth.verify_entry(ENTRY, "viewer", "pw"))
    assert out["ok"] is True
    assert out["admin"] is False
    assert out["state"] == "matrix_scoped"
    assert "L2/L3 只读账号" in out.get("note", "")


def _write_cfg(monkeypatch, tmp_path, data):
    cfg_dir = tmp_path / "agentteams-qwenpaw-workbench"
    cfg_dir.mkdir(parents=True, exist_ok=True)
    path = cfg_dir / "config.json"
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(config_mod, "_SECRET_DIR", tmp_path)
    monkeypatch.setattr(config_mod, "_CONFIG_DIR", cfg_dir)
    monkeypatch.setattr(config_mod, "_CONFIG_PATH", path)
    config_mod._config_read_cache.update({"mtime_ns": None, "size": None, "data": None})
    return path


def test_ensure_admin_session_logs_in_and_persists(monkeypatch, tmp_path):
    path = _write_cfg(monkeypatch, tmp_path, {
        "entry_url": ENTRY,
        "admin_username": "admin",
        "admin_password": "pw",
        "matrix": {"user_id": "", "access_token": "", "device_id": ""},
    })
    _install(
        monkeypatch,
        [
            ("/_matrix/client/v3/login", _Resp(200, LOGIN_OK)),
            ("/api/v1/me", _Resp(200, {"name": "admin", "permissionLevel": 1})),
        ],
    )
    cfg = config_mod.load_config()
    out = asyncio.run(entry_auth.ensure_admin_session(cfg))
    assert out["ok"] is True
    assert out["logged_in"] is True
    assert out["admin"] is True
    on_disk = json.loads(path.read_text(encoding="utf-8"))
    assert on_disk["matrix"]["access_token"] == "tok-123"
    assert on_disk["matrix"]["user_id"].startswith("@admin:")
    assert on_disk["matrix"]["device_id"] == "DEV1"
    assert on_disk["entry_url"] == ENTRY


def test_ensure_admin_session_reuses_valid_token(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": ENTRY,
        "admin_username": "admin",
        "admin_password": "pw",
        "matrix": {
            "user_id": "@admin:matrix.example:18080",
            "access_token": "tok-old",
            "device_id": "DEV0",
        },
    })
    _install(monkeypatch, [("/api/v1/me", _Resp(200, {"name": "admin", "permissionLevel": 1}))])
    cfg = config_mod.load_config()
    out = asyncio.run(entry_auth.ensure_admin_session(cfg))
    assert out["ok"] is True
    assert out["logged_in"] is False
    assert not any("/_matrix/client/v3/login" in u for (_m, u) in _FakeClient.records)


def test_ensure_admin_session_skips_without_entry_or_creds():
    out = asyncio.run(entry_auth.ensure_admin_session({"entry_url": ""}))
    assert out["ok"] is False and out["skipped"] is True
    out = asyncio.run(entry_auth.ensure_admin_session({"entry_url": ENTRY}))
    assert out["ok"] is False and out["skipped"] is True


# --- 统一入口 /dashboard 子路径探测（Core ≥1.2.8 AGENTTEAMS_UNIFIED_ENTRY=1） ---


_VERIFY_FULL_SPEC = [
    ("/_matrix/client/v3/login", _Resp(200, LOGIN_OK)),
    ("/api/v1/me", _Resp(200, {"name": "admin", "permissionLevel": 1, "accessibleTeams": []})),
]


def test_verify_entry_dashboard_available(monkeypatch):
    _install(monkeypatch, _VERIFY_FULL_SPEC + [("/dashboard", _Resp(200, {}))])
    out = asyncio.run(entry_auth.verify_entry(ENTRY, "admin", "pw"))
    assert out["ok"] is True
    assert out["dashboard"]["available"] is True
    assert out["dashboard"]["url"] == ENTRY + "/dashboard"
    assert out["dashboard"]["status"] == 200


def test_verify_entry_dashboard_redirect_counts_as_available(monkeypatch):
    # 网关重定向到 sign-in（302）= 路由已发布。
    _install(monkeypatch, _VERIFY_FULL_SPEC + [("/dashboard", _Resp(302, None))])
    out = asyncio.run(entry_auth.verify_entry(ENTRY, "admin", "pw"))
    assert out["dashboard"]["available"] is True
    assert out["dashboard"]["status"] == 302


def test_verify_entry_dashboard_route_not_published(monkeypatch):
    _install(monkeypatch, _VERIFY_FULL_SPEC + [("/dashboard", _Resp(404, None))])
    out = asyncio.run(entry_auth.verify_entry(ENTRY, "admin", "pw"))
    assert out["ok"] is True
    assert out["dashboard"]["available"] is False
    assert out["dashboard"]["status"] == 404


def test_probe_dashboard_unreachable_is_unknown(monkeypatch):
    class _Boom(_FakeClient):
        async def get(self, url, **k):  # noqa: D401
            raise OSError("dial tcp refused")

    monkeypatch.setattr(entry_auth, "GatedAsyncClient", lambda *a, **k: _Boom([]))
    out = asyncio.run(entry_auth.probe_dashboard(ENTRY))
    assert out["ok"] is False
    assert out["available"] is None


def test_login_429_reports_rate_limit(monkeypatch):
    _install(
        monkeypatch,
        [
            (
                "/_matrix/client/v3/login",
                _Resp(429, {"errcode": "M_LIMIT_EXCEEDED", "retry_after_ms": 302000}),
            )
        ],
    )
    out = asyncio.run(entry_auth.verify_entry(ENTRY, "admin", "pw"))
    assert out["ok"] is False
    assert out["reason"] == "rate_limited"
    assert "限流" in out["error"] and "303" in out["error"]


def test_verify_entry_401_gateway_auth_vs_matrix_password(monkeypatch):
    # 网关层：登录 401 + /versions 401（而 Matrix /versions 本应公开）
    _install(
        monkeypatch,
        [
            ("/_matrix/client/v3/login", _Resp(401, {})),
            ("/_matrix/client/versions", _Resp(401, {})),
        ],
    )
    out = asyncio.run(
        entry_auth.verify_entry(
            ENTRY, "admin", "pw",
            auth_lan={"type": "basic", "username": "u", "password": "p"},
        )
    )
    assert out["ok"] is False
    assert "网关认证被拒" in out["error"]
    # Matrix 层：登录 401 但 /versions 200（说明网关已放行，账号/密码不对）
    _install(
        monkeypatch,
        [
            ("/_matrix/client/v3/login", _Resp(401, {})),
            ("/_matrix/client/versions", _Resp(200, {})),
        ],
    )
    out = asyncio.run(entry_auth.verify_entry(ENTRY, "admin", "pw"))
    assert "账号或密码" in out["error"]


def test_verify_entry_reuses_existing_session(monkeypatch):
    _install(
        monkeypatch,
        [
            ("/api/v1/me", _Resp(200, {"permissionLevel": 1, "name": "admin"})),
        ],
    )
    out = asyncio.run(
        entry_auth.verify_entry(
            ENTRY,
            "admin",
            "pw",
            existing_token="tok-1",
            existing_user_id="@admin:hs",
        )
    )
    assert out["ok"] is True
    assert out.get("reused_session") is True
    assert not any(
        "/_matrix/client/v3/login" in url for _, url in _FakeClient.records
    )


def test_probe_me_slot_auth_override(monkeypatch):
    _install(
        monkeypatch,
        [
            ("/_matrix/client/versions", _Resp(200, {})),
            ("/api/v1/me", _Resp(401, {})),
        ],
    )
    out = asyncio.run(
        entry_auth.probe_me(
            ENTRY, "tok", auth={"type": "basic", "username": "u", "password": "p"}
        )
    )
    assert out["ok"] is False
    assert out.get("reason") == "slot_auth_overrides_bearer"


# --- admin_password ENC: 密文解密（宿主 secret_store） ---


def _stub_secret_store(monkeypatch, mapping):
    """以 sys.modules 替身模拟宿主 qwenpaw.security.secret_store.decrypt。"""
    import sys
    import types

    calls = []

    def _decrypt(value):
        calls.append(value)
        return mapping.get(value, value)

    module = types.ModuleType("qwenpaw.security.secret_store")
    module.decrypt = _decrypt
    monkeypatch.setitem(sys.modules, "qwenpaw.security.secret_store", module)
    return calls


def test_ensure_admin_session_decrypts_enc_admin_password(monkeypatch, tmp_path):
    calls = _stub_secret_store(monkeypatch, {"ENC:deadbeef": "real-pw"})
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": ENTRY,
        "admin_username": "admin",
        "admin_password": "ENC:deadbeef",
        "matrix": {"user_id": "", "access_token": "", "device_id": ""},
    })
    _install(
        monkeypatch,
        [
            ("/_matrix/client/v3/login", _Resp(200, LOGIN_OK)),
            ("/api/v1/me", _Resp(200, {"name": "admin", "permissionLevel": 1})),
        ],
    )
    cfg = config_mod.load_config()
    out = asyncio.run(entry_auth.ensure_admin_session(cfg))
    assert out["ok"] is True
    assert out["logged_in"] is True
    assert calls == ["ENC:deadbeef"]
    login_bodies = [b for b in _FakeClient.bodies if isinstance(b, dict) and "password" in b]
    assert login_bodies and login_bodies[0]["password"] == "real-pw"


def test_verify_entry_decrypts_enc_admin_password(monkeypatch):
    _stub_secret_store(monkeypatch, {"ENC:deadbeef": "real-pw"})
    _install(
        monkeypatch,
        [
            ("/_matrix/client/v3/login", _Resp(200, LOGIN_OK)),
            (
                "/api/v1/me",
                _Resp(200, {"name": "admin", "permissionLevel": 1, "accessibleTeams": []}),
            ),
        ],
    )
    out = asyncio.run(entry_auth.verify_entry(ENTRY, "admin", "ENC:deadbeef"))
    assert out["ok"] is True
    login_bodies = [b for b in _FakeClient.bodies if isinstance(b, dict) and "password" in b]
    assert login_bodies and login_bodies[0]["password"] == "real-pw"


def test_decrypt_secret_passthrough_and_degrades(monkeypatch):
    # 明文不调宿主 decrypt；宿主不可用/解密异常时原样返回，不抛。
    import sys

    monkeypatch.delitem(sys.modules, "qwenpaw.security.secret_store", raising=False)
    monkeypatch.setitem(
        sys.modules,
        "qwenpaw.security.secret_store",
        __import__("types").ModuleType("qwenpaw.security.secret_store"),
    )
    # 无 decrypt 属性 → 导入成功但调用失败：仍返回原值
    assert entry_auth._decrypt_secret("ENC:x") == "ENC:x"
    assert entry_auth._decrypt_secret("plain-pw") == "plain-pw"
    assert entry_auth._decrypt_secret("") == ""
