# -*- coding: utf-8 -*-
"""工作台多账号（对齐鸿蒙 App A2）：账号档案存取/脱敏/切换回归。"""
from __future__ import annotations

import asyncio
import json

from agentteams_connector import accounts_store
from agentteams_connector import config as config_mod

LAN = "http://127.0.0.1:18080"
WAN = "https://agentteams.example.com"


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


def test_upsert_current_and_redact(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN,
        "entry_url_wan": WAN,
        "entry_auth_lan": {"type": "basic", "username": "g", "password": "gp"},
        "address_mode": "auto",
        "admin_username": "admin",
        "admin_password": "pw",
    })
    cfg = config_mod.load_config()
    rec_id = accounts_store.upsert_current(cfg, label="lab")
    assert rec_id and rec_id.startswith("acct-")
    data = accounts_store.listed()
    assert data["current"] == rec_id
    acc = data["accounts"][0]
    assert acc["label"] == "lab"
    assert acc["entry_url"] == LAN and acc["entry_url_wan"] == WAN
    assert acc["admin_password"] == "***"
    assert acc["entry_auth_lan"]["password"] == "***"
    assert acc["admin_username"] == "admin"
    raw = json.loads((tmp_path / "agentteams-qwenpaw-workbench" / "accounts.json").read_text(encoding="utf-8"))
    assert raw["accounts"][0]["admin_password"] == "pw"
    assert raw["accounts"][0]["entry_auth_lan"]["password"] == "gp"


def test_upsert_current_updates_in_place_and_keeps_label(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN, "admin_username": "admin", "admin_password": "pw"
    })
    rec_id = accounts_store.upsert_current(config_mod.load_config(), label="my label")
    cfg = config_mod.update_config({"entry_url_wan": WAN})
    again = accounts_store.upsert_current(cfg)
    # 地址集变了 → serverKey/id 换新，但同一账号（同用户名 + 地址集包含）
    # 原地迁移：不产生重复行、label 保留（对齐鸿蒙 A2 的同 server 迁移）。
    data = accounts_store.listed()
    assert len(data["accounts"]) == 1
    assert data["accounts"][0]["id"] == again
    assert data["accounts"][0]["id"] != rec_id
    assert data["accounts"][0]["label"] == "my label"
    assert data["accounts"][0]["entry_url_wan"] == WAN


def test_remove_current_refused_then_other_removed(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN, "admin_username": "admin", "admin_password": "pw"
    })
    first = accounts_store.upsert_current(config_mod.load_config())
    # 当前账号不允许直接移除（先切到别的账号）。
    res = accounts_store.remove(first)
    assert res["removed"] is False and res["reason"] == "current"
    assert accounts_store.listed()["current"] == first
    # 新账号成为当前后，旧账号可移除。
    second = accounts_store.upsert_current({
        "entry_url": WAN, "admin_username": "other", "admin_password": "pw2"
    }, label="second")
    assert second != first
    res = accounts_store.remove(first)
    assert res["removed"] is True
    assert [a["id"] for a in accounts_store.listed()["accounts"]] == [second]


def test_activate_switches_config_and_current(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN, "admin_username": "admin", "admin_password": "pw"
    })
    cfg = config_mod.load_config()
    first = accounts_store.upsert_current(cfg, label="first")
    second = accounts_store.upsert_current({
        "entry_url": WAN,
        "admin_username": "other",
        "admin_password": "pw2",
        "address_mode": "wan",
    }, label="second")
    assert first != second

    async def fake_session(cfg_arg, force=False):
        return {"ok": True, "logged_in": True}

    async def fake_verify(*args, **kwargs):
        return {"ok": True, "state": "matrix_l1", "permissionLevel": 1}

    from agentteams_connector import entry_auth

    monkeypatch.setattr(entry_auth, "ensure_admin_session", fake_session)
    monkeypatch.setattr(entry_auth, "verify_entry", fake_verify)
    res = asyncio.run(accounts_store.activate(second))
    assert res["current"] == second
    cfg2 = config_mod.load_config()
    assert cfg2["entry_url"] == WAN
    assert cfg2["admin_username"] == "other"
    assert cfg2["address_mode"] == "wan"
    assert accounts_store.listed()["current"] == second


def test_set_current_only_points_to_existing(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN, "admin_username": "admin", "admin_password": "pw"
    })
    first = accounts_store.upsert_current(config_mod.load_config())
    second = accounts_store.upsert_current({
        "entry_url": WAN, "admin_username": "other", "admin_password": "pw2"
    })
    assert accounts_store.set_current(first) is True
    assert accounts_store.listed()["current"] == first
    assert accounts_store.set_current("acct-missing") is False
    assert accounts_store.listed()["current"] == first


def test_upsert_current_stores_matrix_session_and_redacts(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN,
        "admin_username": "admin",
        "admin_password": "pw",
        "matrix": {
            "user_id": "@admin:hs",
            "access_token": "tok-abc",
            "device_id": "DEV1",
        },
    })
    accounts_store.upsert_current(config_mod.load_config())
    acc = accounts_store.listed()["accounts"][0]
    assert acc["matrix_access_token"] == "***"
    assert acc["matrix_user_id"] == "@admin:hs"
    raw = json.loads(
        (tmp_path / "agentteams-qwenpaw-workbench" / "accounts.json").read_text(encoding="utf-8")
    )
    assert raw["accounts"][0]["matrix_access_token"] == "tok-abc"
    assert raw["accounts"][0]["matrix_device_id"] == "DEV1"


def test_upsert_current_keeps_cached_session_without_config_token(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN,
        "admin_username": "admin",
        "admin_password": "pw",
        "matrix": {"user_id": "@admin:hs", "access_token": "tok-abc"},
    })
    accounts_store.upsert_current(config_mod.load_config())
    # 新配置没带矩阵会话（只是保存了其他字段）→ 保留该账号缓存会话。
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN, "admin_username": "admin", "admin_password": "pw"
    })
    accounts_store.upsert_current(config_mod.load_config())
    raw = json.loads(
        (tmp_path / "agentteams-qwenpaw-workbench" / "accounts.json").read_text(encoding="utf-8")
    )
    assert raw["accounts"][0]["matrix_access_token"] == "tok-abc"


def test_activate_reuses_cached_session_without_login(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN,
        "admin_username": "admin",
        "admin_password": "pw",
        "matrix": {"user_id": "@admin:hs", "access_token": "tok-1", "device_id": "D1"},
    })
    first = accounts_store.upsert_current(config_mod.load_config())
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN,
        "admin_username": "other",
        "admin_password": "pw2",
        "matrix": {"user_id": "@other:hs", "access_token": "tok-2"},
    })
    from agentteams_connector import entry_auth

    calls = {}

    async def fake_session(cfg_arg, force=False):
        calls["force"] = force
        calls["cfg"] = cfg_arg
        return {"ok": True, "logged_in": False, "reused_session": True}

    monkeypatch.setattr(entry_auth, "ensure_admin_session", fake_session)
    res = asyncio.run(accounts_store.activate(first))
    assert res["ok"] is True
    assert res["sessionReused"] is True
    assert calls["force"] is False
    assert calls["cfg"]["admin_username"] == "admin"
    assert calls["cfg"]["matrix"]["access_token"] == "tok-1"
    assert config_mod.load_config()["matrix"]["access_token"] == "tok-1"


def test_activate_login_path_uses_force_and_no_verify(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN, "admin_username": "admin", "admin_password": "pw"
    })
    first = accounts_store.upsert_current(config_mod.load_config())
    second = accounts_store.upsert_current({
        "entry_url": WAN, "admin_username": "other", "admin_password": "pw2"
    }, label="second")
    from agentteams_connector import entry_auth

    calls = {}

    async def fake_session(cfg_arg, force=False):
        calls["force"] = force
        return {"ok": True, "logged_in": True}

    async def forbidden_verify(*args, **kwargs):
        raise AssertionError("activate must not double-login through verify_entry")

    monkeypatch.setattr(entry_auth, "ensure_admin_session", fake_session)
    monkeypatch.setattr(entry_auth, "verify_entry", forbidden_verify)
    res = asyncio.run(accounts_store.activate(second))
    assert res["ok"] is True
    assert calls["force"] is True
    assert accounts_store.listed()["current"] == second
