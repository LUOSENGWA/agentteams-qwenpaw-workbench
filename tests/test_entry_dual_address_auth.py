# -*- coding: utf-8 -*-
"""D41 单入口双槽（内/外网）+ 每槽鉴权（对齐鸿蒙 App A8/A8b）回归。

覆盖：
- 加载：entry_url（内网）+ entry_url_wan（外网）→ [内网, 外网] 派生列表；
  仅外网槽也为 single；同 URL 去重；
- 写入：update_config 双槽整体/单槽更新；每槽鉴权 basic/bearer；
- 鉴权合并：***/空 secret 同槽同类型继承（Basic 同用户名）；类型切换不继承；
  none 清除；URL 清空自动清鉴权；
- redact / credential_state：入口鉴权秘密脱敏、存在态；
- entry_slots：address_mode auto/lan/wan 候选。
"""
from __future__ import annotations

import json

from agentteams_connector import config as config_mod
from agentteams_connector import entry_auth
from agentteams_connector.config_entries import (
    derive_entry_addresses_dual,
    merge_entry_auth,
)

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


def test_load_dual_entry_derives_ordered_lists(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN + "/",
        "entry_url_wan": WAN + "/",
        "admin_username": "admin",
        "admin_password": "pw",
    })
    cfg = config_mod.load_config()
    assert cfg["entry_url"] == LAN
    assert cfg["entry_url_wan"] == WAN
    assert cfg["config_schema"] == "single"
    assert cfg["controller_urls"] == [LAN, WAN]
    assert cfg["matrix_homeservers"] == [LAN, WAN]


def test_load_dual_entry_dedupes_same_url(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN,
        "entry_url_wan": LAN + "/",
        "admin_username": "admin",
        "admin_password": "pw",
    })
    cfg = config_mod.load_config()
    assert cfg["config_schema"] == "single"
    assert cfg["controller_urls"] == [LAN]


def test_load_wan_only_entry_is_single(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": "",
        "entry_url_wan": WAN,
        "admin_username": "admin",
        "admin_password": "pw",
    })
    cfg = config_mod.load_config()
    assert cfg["config_schema"] == "single"
    assert cfg["entry_url"] == ""
    assert cfg["entry_url_wan"] == WAN
    assert cfg["controller_urls"] == [WAN]
    assert cfg["matrix_homeservers"] == [WAN]


def test_legacy_dual_absent_untouched(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "controller_urls": [LAN],
        "matrix_homeservers": [WAN],
    })
    cfg = config_mod.load_config()
    assert cfg["config_schema"] == "legacy"
    assert cfg["entry_url"] == ""
    assert cfg["entry_url_wan"] == ""
    assert cfg["controller_urls"] == [LAN]
    assert cfg["matrix_homeservers"] == [WAN]


def test_update_config_dual_slots_and_auth(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN,
        "admin_username": "admin",
        "admin_password": "pw",
    })
    merged = config_mod.update_config({
        "entry_url_wan": WAN,
        "entry_auth_lan": {"type": "basic", "username": "gate", "password": "gp"},
        "entry_auth_wan": {"type": "bearer", "token": "wkt"},
    })
    assert merged["config_schema"] == "single"
    assert merged["entry_url_wan"] == WAN
    assert merged["controller_urls"] == [
        {"url": LAN, "auth": {"type": "basic", "username": "gate", "password": "gp"}},
        {"url": WAN, "auth": {"type": "bearer", "token": "wkt"}},
    ]
    assert merged["matrix_homeservers"] == merged["controller_urls"]


def test_update_config_auth_inherit_switch_and_clear(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN,
        "entry_url_wan": WAN,
        "admin_username": "admin",
        "admin_password": "pw",
    })
    config_mod.update_config({
        "entry_auth_wan": {"type": "bearer", "token": "tok1"},
    })
    assert config_mod.load_config()["entry_auth_wan"] == {"type": "bearer", "token": "tok1"}
    # *** 继承旧 token
    merged = config_mod.update_config({"entry_auth_wan": {"type": "bearer", "token": "***"}})
    assert merged["entry_auth_wan"] == {"type": "bearer", "token": "tok1"}
    # 类型切换不继承
    merged = config_mod.update_config({"entry_auth_wan": {"type": "basic", "username": "u2", "password": "p2"}})
    assert merged["entry_auth_wan"] == {"type": "basic", "username": "u2", "password": "p2"}
    # *** 同用户名继承密码
    merged = config_mod.update_config({"entry_auth_wan": {"type": "basic", "username": "u2", "password": "***"}})
    assert merged["entry_auth_wan"] == {"type": "basic", "username": "u2", "password": "p2"}
    # none 清除
    merged = config_mod.update_config({"entry_auth_wan": {"type": "none"}})
    assert merged["entry_auth_wan"] is None
    # 清 URL 自动清鉴权
    config_mod.update_config({"entry_auth_wan": {"type": "bearer", "token": "tok2"}})
    merged = config_mod.update_config({"entry_url_wan": ""})
    assert merged["entry_auth_wan"] is None
    assert merged["controller_urls"] == [LAN]


def test_redact_hides_entry_auth_secret(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN,
        "entry_url_wan": WAN,
        "entry_auth_lan": {"type": "basic", "username": "gate", "password": "gp"},
        "entry_auth_wan": {"type": "bearer", "token": "wkt"},
        "admin_username": "admin",
        "admin_password": "pw",
    })
    red = config_mod.redact(config_mod.load_config())
    assert red["entry_auth_lan"]["password"] == "***"
    assert red["entry_auth_lan"]["username"] == "gate"
    assert red["entry_auth_wan"]["token"] == "***"
    assert red["admin_password"] == "***"


def test_credential_state_entry_auth(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN,
        "entry_auth_lan": {"type": "basic", "username": "gate", "password": "gp"},
    })
    state = config_mod.credential_state(config_mod.load_config())
    assert state["entry_auth_lan"] == "saved"
    assert state["entry_auth_wan"] == "none"


def test_entry_slots_follow_address_mode(monkeypatch, tmp_path):
    _write_cfg(monkeypatch, tmp_path, {
        "entry_url": LAN,
        "entry_url_wan": WAN,
        "entry_auth_lan": {"type": "basic", "username": "g", "password": "p"},
        "entry_auth_wan": {"type": "bearer", "token": "t"},
        "admin_username": "admin",
        "admin_password": "pw",
    })
    cfg = config_mod.load_config()
    auto = entry_auth.entry_slots(cfg)
    assert [s["url"] for s in auto] == [LAN, WAN]
    assert auto[0]["auth"] == {"type": "basic", "username": "g", "password": "p"}
    assert auto[1]["auth"] == {"type": "bearer", "token": "t"}
    lan_only = entry_auth.entry_slots(dict(cfg, address_mode="lan"))
    assert [s["url"] for s in lan_only] == [LAN]
    wan_only = entry_auth.entry_slots(dict(cfg, address_mode="wan"))
    assert [s["url"] for s in wan_only] == [WAN]
    # 固定档槽空 → 回退首个非空
    wan_missing = entry_auth.entry_slots(dict(cfg, entry_url_wan="", address_mode="wan"))
    assert [s["url"] for s in wan_missing] == [LAN]


def test_derive_entry_addresses_dual_orders_and_dedupes():
    out = derive_entry_addresses_dual(LAN + "/", WAN + "/", None, None)
    assert out["controller_urls"] == [LAN, WAN]
    same = derive_entry_addresses_dual(LAN, LAN, None, None)
    assert same["controller_urls"] == [LAN]
    none = derive_entry_addresses_dual("", "", None, None)
    assert none["controller_urls"] == []


def test_merge_entry_auth_basic_rename_does_not_inherit():
    old = {"type": "basic", "username": "u1", "password": "p1"}
    assert merge_entry_auth(old, {"type": "basic", "username": "u1", "password": "***"}) == old
    assert merge_entry_auth(old, {"type": "basic", "username": "u2", "password": "***"}) is None
