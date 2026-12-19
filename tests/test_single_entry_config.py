# -*- coding: utf-8 -*-
"""D41 单一入口（entry_url + 单账号）配置归一/迁移/派生回归。

覆盖：
- 单入口加载：entry_url → controller/matrix canonical 列表派生 + schema=single；
- 旧多地址配置：原样读取（不自动改写）+ schema=legacy + entry_suggested 只读建议；
- 迁移写回：update_config(entry_url) 写新字段 + 派生旧列表 + legacy_migrated 记账，
  旧 gateway/console/token 字段不硬删（回退兼容）；
- 清空入口 → 回退 legacy 形态；
- redact：入口可见 / admin 密码与 matrix token 脱敏；
- PUT /config：单入口校验（URL/必填/账号密码 400）+ 保存后自动登录状态回传；
- controller_auth 经入口打 GET /api/v1/me（派生地址生效）；
- attention_api 聚合经入口派生 controller 地址（GET /api/v1/projects）。
"""
from __future__ import annotations

import asyncio
import json

import pytest

from conftest import patch_shared_name

from agentteams_connector import attention_api as att_api
from agentteams_connector import config as config_mod
from agentteams_connector import controller_auth
from agentteams_connector import router as router_mod

ENTRY = "http://127.0.0.1:18080"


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


# ── 加载归一 ───────────────────────────────────────────────────────


def test_load_single_entry_derives_lists(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": ENTRY + "/",
        "admin_username": "admin",
        "admin_password": "pw",
    })
    cfg = config_mod.load_config()
    assert cfg["entry_url"] == ENTRY
    assert cfg["config_schema"] == "single"
    assert cfg["controller_urls"] == [ENTRY]
    assert cfg["matrix_homeservers"] == [ENTRY]


def test_legacy_config_read_untouched(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "controller_urls": ["http://10.0.0.1:8090", "https://ctl.example.com"],
        "matrix_homeservers": ["http://10.0.0.1:6867", "https://mx.example.com"],
        "controller_token": "ctl-token",
        "console_session": "cookie=1",
        "gateway_admin_urls": ["http://10.0.0.1:18001"],
    })
    cfg = config_mod.load_config()
    assert cfg["entry_url"] == ""
    assert cfg["config_schema"] == "legacy"
    # 旧多地址原样保留（不自动改写——旧部署内外网可能不是同一入口）
    assert cfg["controller_urls"] == [
        "http://10.0.0.1:8090",
        "https://ctl.example.com",
    ]
    assert cfg["matrix_homeservers"] == [
        "http://10.0.0.1:6867",
        "https://mx.example.com",
    ]
    # 只读迁移建议（不落盘）
    assert config_mod.entry_from_legacy(cfg) == "http://10.0.0.1:8090"


def test_update_config_migrates_legacy_to_single_entry(monkeypatch, tmp_path):
    path = _write_cfg(monkeypatch, tmp_path, {
        "controller_urls": ["http://10.0.0.1:8090"],
        "matrix_homeservers": ["http://10.0.0.1:6867"],
        "controller_token": "ctl-token",
        "console_session": "cookie=1",
        "gateway_admin_urls": ["http://10.0.0.1:18001"],
        "matrix": {"user_id": "", "access_token": "", "device_id": ""},
    })
    merged = config_mod.update_config(
        {
            "entry_url": ENTRY,
            "admin_username": "admin",
            "admin_password": "pw",
        }
    )
    assert merged["entry_url"] == ENTRY
    assert merged["config_schema"] == "single"
    assert merged["controller_urls"] == [ENTRY]
    assert merged["matrix_homeservers"] == [ENTRY]
    assert merged["legacy_migrated"] is True
    on_disk = json.loads(path.read_text(encoding="utf-8"))
    assert on_disk["entry_url"] == ENTRY
    assert on_disk["config_schema"] == "single"
    assert on_disk["controller_urls"] == [ENTRY]
    # 旧字段保留读取（不硬删——回退/老版本插件仍可读）
    assert on_disk["controller_token"] == "ctl-token"
    assert on_disk["gateway_admin_urls"] == ["http://10.0.0.1:18001"]
    assert on_disk["console_session"] == "cookie=1"


def test_update_config_clear_entry_returns_legacy(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": ENTRY,
        "admin_username": "admin",
        "admin_password": "pw",
    })
    merged = config_mod.update_config({"entry_url": ""})
    assert merged["entry_url"] == ""
    assert merged["config_schema"] == "legacy"


def test_redact_keeps_entry_hides_secrets(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": ENTRY,
        "admin_username": "admin",
        "admin_password": "pw",
        "matrix": {"access_token": "mtok", "user_id": "@admin:hs"},
    })
    out = config_mod.redact(config_mod.load_config())
    assert out["entry_url"] == ENTRY
    assert out["admin_username"] == "admin"
    assert out["admin_password"] == "***"
    assert out["matrix"]["access_token"] == "***"


# ── PUT /config 单入口校验 + 保存后自动登录 ───────────────────────


@pytest.fixture()
def client(monkeypatch, tmp_path):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    cfg_dir = tmp_path / "agentteams-qwenpaw-workbench"
    cfg_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(config_mod, "_SECRET_DIR", tmp_path)
    monkeypatch.setattr(config_mod, "_CONFIG_DIR", cfg_dir)
    monkeypatch.setattr(config_mod, "_CONFIG_PATH", cfg_dir / "config.json")
    config_mod._config_read_cache.update({"mtime_ns": None, "size": None, "data": None})

    async def noop_refresh(cfg, kinds=("matrix", "controller")):
        return {}

    patch_shared_name(monkeypatch, "_safe_refresh_effective", noop_refresh)

    app = FastAPI()
    app.include_router(router_mod.build_router())
    return TestClient(app), cfg_dir / "config.json"


def test_put_single_entry_requires_username_and_password(client):
    http, path = client
    r = http.put("/config", json={"config": {"entry_url": ENTRY}})
    assert r.status_code == 400
    assert "管理员账号" in r.json().get("detail", "")
    r = http.put(
        "/config",
        json={"config": {"entry_url": ENTRY, "admin_username": "admin"}},
    )
    assert r.status_code == 400
    assert "管理员密码" in r.json().get("detail", "")
    assert not path.exists()


def test_put_single_entry_persists_and_autologin(client, monkeypatch):
    http, path = client
    from agentteams_connector import entry_auth

    async def fake_session(cfg, force=False):
        return {
            "ok": True,
            "logged_in": True,
            "base": cfg["entry_url"],
            "user_id": "@admin:hs",
            "permissionLevel": 1,
            "admin": True,
            "state": "matrix_l1",
        }

    monkeypatch.setattr(entry_auth, "ensure_admin_session", fake_session)
    r = http.put(
        "/config",
        json={
            "config": {
                "entry_url": ENTRY,
                "admin_username": "admin",
                "admin_password": "pw",
            }
        },
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["entry_url"] == ENTRY
    assert body["config_schema"] == "single"
    assert body["entry_auth"]["ok"] is True
    assert body["entry_auth"]["permissionLevel"] == 1
    assert body["admin_password"] == "***"
    on_disk = json.loads(path.read_text(encoding="utf-8"))
    assert on_disk["entry_url"] == ENTRY
    assert on_disk["controller_urls"] == [ENTRY]


def test_get_config_exposes_entry_suggested_for_legacy(client):
    http, path = client
    path.write_text(
        json.dumps({"controller_urls": ["http://10.0.0.1:8090"]}),
        encoding="utf-8",
    )
    config_mod._config_read_cache.update({"mtime_ns": None, "size": None, "data": None})
    r = http.get("/config")
    assert r.status_code == 200
    body = r.json()
    assert body["entry_url"] == ""
    assert body["entry_suggested"] == "http://10.0.0.1:8090"
    assert body["config_schema"] == "legacy"


# ── controller_auth / attention_api 经入口派生地址 ─────────────────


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

    def __init__(self, spec, *a, **k):
        self.spec = spec
        _FakeClient.records = []

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a, **k):
        return False

    def _match(self, method, url, **k):
        self.records.append((method, url))
        _FakeClient.records.append((method, url))
        for key, resp in self.spec:
            if key in url:
                return resp
        return _Resp(404)

    async def get(self, url, **k):
        return self._match("GET", url, **k)

    async def post(self, url, **k):
        return self._match("POST", url, **k)


def test_controller_auth_probes_entry_api_v1_me(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": ENTRY,
        "admin_username": "admin",
        "admin_password": "pw",
        "matrix": {"user_id": "@admin:hs", "access_token": "mtok"},
    })
    cfg = config_mod.load_config()
    spec = [("/api/v1/me", _Resp(200, {"name": "admin", "permissionLevel": 1}))]
    monkeypatch.setattr(
        controller_auth,
        "GatedAsyncClient",
        lambda *a, **k: _FakeClient(spec),
    )
    payload = asyncio.run(controller_auth.probe_controller_auth(cfg))
    assert payload["state"] == "matrix_l1"
    urls = [u for (m, u) in _FakeClient.records]
    assert any(u == ENTRY + "/api/v1/me" for u in urls), urls


def test_attention_uses_entry_derived_controller(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": ENTRY,
        "admin_username": "admin",
        "admin_password": "pw",
        "matrix": {"user_id": "@admin:hs", "access_token": "mtok"},
    })
    calls: list = []

    async def fake_ctl_get(url, token):
        calls.append(url)
        if "/api/v1/tasks?" in url or url.endswith("/api/v1/tasks"):
            return 200, {"tasks": []}, ""
        if url.endswith("/api/v1/projects"):
            return 200, [{"project_id": "p1"}], ""
        return 200, {"project_id": "p1", "count": 0, "items": []}, ""

    import agentteams_connector.worker_status as worker_status_mod

    monkeypatch.setattr(worker_status_mod, "_ctl_get", fake_ctl_get)
    monkeypatch.setattr(router_mod, "_token_or_none", lambda cfg: "tok")
    out = asyncio.run(att_api._fetch_all(False))
    assert out["deployed"] is True
    # 双域聚合拨号面 = Pass1 任务列表 + Pass2 项目列表 + 逐项目 attention
    #（本测试核心 = attention URL 使用 entry_url 派生的 controller）。
    assert calls and calls[0].startswith(ENTRY + "/api/v1/tasks"), calls
    assert "limit=200" in calls[0], calls
    assert calls[1] == ENTRY + "/api/v1/projects", calls
    assert calls[2].startswith(ENTRY + "/api/v1/projects/p1/attention")


def test_put_username_change_requires_new_password(client, monkeypatch):
    """改入口管理员账号但密码留空（=已存密码属于旧账号）→ 400，不落盘。"""
    http, path = client
    from agentteams_connector import entry_auth

    async def fake_session(cfg, force=False):
        return {
            "ok": True,
            "logged_in": True,
            "base": cfg.get("entry_url"),
            "user_id": "@admin:hs",
            "permissionLevel": 1,
            "admin": True,
            "state": "matrix_l1",
        }

    monkeypatch.setattr(entry_auth, "ensure_admin_session", fake_session)
    r = http.put(
        "/config",
        json={
            "config": {
                "entry_url": ENTRY,
                "admin_username": "admin",
                "admin_password": "pw",
            }
        },
    )
    assert r.status_code == 200, r.text
    rev = http.get("/config").json()["config_rev"]
    r = http.put(
        "/config", json={"config": {"admin_username": "luo"}, "config_rev": rev}
    )
    assert r.status_code == 400
    assert "管理员账号已变更" in r.json().get("detail", "")
    on_disk = json.loads(path.read_text(encoding="utf-8"))
    assert on_disk["admin_username"] == "admin"
    rev = http.get("/config").json()["config_rev"]
    r = http.put(
        "/config",
        json={
            "config": {"admin_username": "luo", "admin_password": "pw2"},
            "config_rev": rev,
        },
    )
    assert r.status_code == 200, r.text
    on_disk = json.loads(path.read_text(encoding="utf-8"))
    assert on_disk["admin_username"] == "luo"
    assert on_disk["admin_password"] == "pw2"


def test_single_entry_ignores_legacy_credentials(monkeypatch):
    """统一入口激活时旧 Controller token / Console 会话被忽略（不删除）。"""
    monkeypatch.delenv("AGENTTEAMS_CONTROLLER_TOKEN", raising=False)
    cfg = {
        "entry_url": ENTRY,
        "controller_token": "legacy-cli-token",
        "console_session": "caddy-session=abc",
        "gateway_admin_urls": ["http://10.0.0.9:6868"],
    }
    assert controller_auth.explicit_controller_token(cfg) == ("", "")
    legacy = {
        "controller_urls": ["http://10.0.0.1:8090"],
        "controller_token": "legacy-cli-token",
    }
    assert controller_auth.explicit_controller_token(legacy) == (
        "legacy-cli-token",
        "config",
    )


def test_get_config_hides_legacy_login_fields_in_single_entry(client):
    http, path = client
    path.write_text(
        json.dumps(
            {
                "entry_url": ENTRY,
                "admin_username": "admin",
                "admin_password": "pw",
                "controller_token": "legacy-cli-token",
                "console_session": "caddy-session=abc",
                "gateway_admin_url": "http://10.0.0.9:6868",
                "gateway_admin_urls": ["http://10.0.0.9:6868"],
            }
        ),
        encoding="utf-8",
    )
    config_mod._config_read_cache.update({"mtime_ns": None, "size": None, "data": None})
    r = http.get("/config")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["controller_token"] == ""
    assert body["console_session"] == ""
    assert body["gateway_admin_urls"] == []
    assert body["gateway_admin_url"] == ""
    assert body["controllerTokenSource"] == ""
    assert body["effective"]["gateway"] == ""
    # 旧字段文件里仍保留（回退旧模式用）。
    on_disk = json.loads(path.read_text(encoding="utf-8"))
    assert on_disk["controller_token"] == "legacy-cli-token"
