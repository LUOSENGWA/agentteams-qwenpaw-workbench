# -*- coding: utf-8 -*-
"""凭据落盘加密 + 身份切换卫生（对齐鸿蒙 App 安全口径）。

- QwenPaw 宿主 secret_store 可用时，config.json / accounts.json 的凭据只落
  ENC: 密文，load_config/load_store 透明解密；宿主不可用（测试 venv）no-op。
- 换账号/身份变化/L2 时清旧共享 controller_token / console_session。
"""
from __future__ import annotations

import base64
import json

import pytest

from agentteams_connector import accounts_store
from agentteams_connector import config as config_mod
from agentteams_connector import secret_fields


def _fake_enc(value: str) -> str:
    return "ENC:test-" + base64.b64encode(value.encode()).decode()


def _fake_dec(value: str) -> str:
    if not value.startswith("ENC:test-"):
        return value
    return base64.b64decode(value[len("ENC:test-") :]).decode()


@pytest.fixture()
def encrypted_host(monkeypatch, tmp_path):
    cfg_dir = tmp_path / "agentteams-qwenpaw-workbench"
    cfg_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(config_mod, "_SECRET_DIR", tmp_path)
    monkeypatch.setattr(config_mod, "_CONFIG_DIR", cfg_dir)
    monkeypatch.setattr(config_mod, "_CONFIG_PATH", cfg_dir / "config.json")
    monkeypatch.setattr(secret_fields, "_encrypt_text", _fake_enc)
    monkeypatch.setattr(secret_fields, "_decrypt_text", _fake_dec)
    monkeypatch.setattr(secret_fields, "_host_available", lambda: True)
    return cfg_dir


def test_config_secrets_are_encrypted_at_rest(encrypted_host):
    cfg_dir = encrypted_host
    cfg = config_mod.load_config()
    cfg.update(
        {
            "admin_password": "pw-123",
            "controller_token": "ctl-token",
            "console_session": "cookie-1",
            "entry_auth_lan": {
                "type": "basic",
                "username": "u",
                "password": "lan-pw",
            },
            "entry_auth_wan": {"type": "bearer", "token": "wan-tok"},
            "matrix": {
                "user_id": "@u:hs",
                "access_token": "mx-tok",
                "device_id": "d",
            },
            "controller_urls": [
                {
                    "url": "http://ctl:6866",
                    "auth": {"type": "basic", "username": "a", "password": "ctl-pw"},
                }
            ],
        }
    )
    config_mod.save_config(cfg, source="test-encrypt")
    raw = (cfg_dir / "config.json").read_text(encoding="utf-8")
    for secret in ("pw-123", "ctl-token", "cookie-1", "lan-pw", "wan-tok", "mx-tok", "ctl-pw"):
        assert secret not in raw, f"{secret} 不得明文落盘"
    disk = json.loads(raw)
    assert disk["admin_password"].startswith("ENC:test-")
    assert disk["matrix"]["access_token"].startswith("ENC:test-")
    assert disk["entry_auth_lan"]["password"].startswith("ENC:test-")
    assert disk["controller_urls"][0]["auth"]["password"].startswith("ENC:test-")

    loaded = config_mod.load_config()
    assert loaded["admin_password"] == "pw-123"
    assert loaded["controller_token"] == "ctl-token"
    assert loaded["console_session"] == "cookie-1"
    assert loaded["entry_auth_lan"]["password"] == "lan-pw"
    assert loaded["entry_auth_wan"]["token"] == "wan-tok"
    assert loaded["matrix"]["access_token"] == "mx-tok"
    assert loaded["controller_urls"][0]["auth"]["password"] == "ctl-pw"

    # 备份也加密；主文件丢失时自愈仍能解出明文。
    bak = (cfg_dir / "config.bak.json").read_text(encoding="utf-8")
    assert "pw-123" not in bak
    (cfg_dir / "config.json").write_text("{corrupt", encoding="utf-8")
    healed = config_mod.load_config()
    assert healed["admin_password"] == "pw-123"
    assert healed["matrix"]["access_token"] == "mx-tok"


def test_accounts_store_secrets_are_encrypted_at_rest(encrypted_host):
    config_mod.update_config(
        {
            "entry_url": "http://entry:6867",
            "admin_username": "admin",
            "admin_password": "pw-123",
            "matrix": {
                "user_id": "@admin:hs",
                "access_token": "mx-tok",
                "device_id": "d1",
            },
        },
        source="test-accounts-encrypt",
    )
    acc_id = accounts_store.upsert_current(config_mod.load_config())
    assert acc_id
    raw = (encrypted_host / "accounts.json").read_text(encoding="utf-8")
    assert "pw-123" not in raw
    assert "mx-tok" not in raw
    store = accounts_store.load_store()
    rec = store["accounts"][0]
    assert rec["admin_password"] == "pw-123"
    assert rec["matrix_access_token"] == "mx-tok"
    listed = accounts_store.listed()["accounts"][0]
    assert listed["admin_password"] == "***"
    assert listed["matrix_access_token"] == "***"


def test_clear_legacy_credentials(encrypted_host):
    config_mod.update_config(
        {
            "entry_url": "http://entry:6867",
            "admin_username": "admin",
            "admin_password": "pw",
            "controller_token": "legacy-ctl",
            "console_session": "legacy-cookie",
        },
        source="test-legacy",
    )
    assert config_mod.load_config()["controller_token"] == "legacy-ctl"
    assert config_mod.clear_legacy_credentials("test") is True
    cfg = config_mod.load_config()
    assert cfg["controller_token"] == ""
    assert cfg["console_session"] == ""
    assert cfg["admin_password"] == "pw"  # 登录密码不清
    assert config_mod.clear_legacy_credentials("test") is False


def test_plaintext_config_and_accounts_migrate_on_load(encrypted_host):
    cfg_dir = encrypted_host
    plain_cfg = {
        "admin_password": "pw-plain",
        "matrix": {"user_id": "@u:hs", "access_token": "mx-plain", "device_id": "d"},
        "entry_url": "http://entry:6867",
        "admin_username": "admin",
    }
    (cfg_dir / "config.json").write_text(json.dumps(plain_cfg), encoding="utf-8")
    loaded = config_mod.load_config()
    assert loaded["admin_password"] == "pw-plain"
    raw = (cfg_dir / "config.json").read_text(encoding="utf-8")
    assert "pw-plain" not in raw
    assert json.loads(raw)["admin_password"].startswith("ENC:test-")

    plain_store = {
        "version": 1,
        "current": "a",
        "accounts": [
            {
                "id": "a",
                "entry_url": "http://entry:6867",
                "admin_username": "admin",
                "admin_password": "pw-plain",
                "matrix_user_id": "@u:hs",
                "matrix_access_token": "mx-plain",
            }
        ],
    }
    (cfg_dir / "accounts.json").write_text(json.dumps(plain_store), encoding="utf-8")
    store = accounts_store.load_store()
    assert store["accounts"][0]["admin_password"] == "pw-plain"
    raw_store = (cfg_dir / "accounts.json").read_text(encoding="utf-8")
    assert "pw-plain" not in raw_store
    assert "mx-plain" not in raw_store
