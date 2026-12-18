# -*- coding: utf-8 -*-
"""配置持久化硬化 + 导出/导入。

覆盖：
1. save_config 自动写备份：保存成功后 config.bak.json 与主文件内容一致；
 备份写失败不拖累主文件保存（仅告警，备份保持旧值）。
2. load_config 自愈：主文件缺失 / 损坏（坏 JSON、顶层非对象）→ 自动从备份
 恢复（主文件重建 = 备份内容）；无备份 / 备份也坏 / 备份非对象 → 默认值
 （不抛异常）。
3. GET /config/export 返回完整配置（真实凭据值）——GET /config 仍脱敏
 （两通道互不串扰）。
4. POST /config/import：
 - schema 校验失败 → 400 可读错误（零落盘，现有配置不动）；
 - 脱敏占位符 "***" → 400 拒收（防误贴脱敏导出顶掉真实凭据）；
 - 成功 → 主文件 = 导入值、备份 = 覆盖前状态（回滚点）、响应 config 脱敏；
 - Matrix 身份变更 → 同步自动重启（restart="none"），同身份 restart="page"。

隔离：config 路径 monkeypatch 到 tmp_path 全程——真实 secret 目录零接触，
不遗留脏值（任务书验收要求）。
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

import pytest

from agentteams_connector import config as config_mod
from agentteams_connector import export_envelope
from agentteams_connector import selfcheck as selfcheck_mod
from agentteams_connector import sync_watcher as sync_watcher_mod
from agentteams_connector.router import build_router

# 每次导出的密码（v4 自包含信封；不落盘，导入须同一密码）。
EXPORT_PW = "test-export-pw-123"
EXPORT_HDR = {"X-AT-Export-Password": EXPORT_PW}


def _envelope_plain(plaintext: str, password: str = EXPORT_PW) -> dict:
    return export_envelope.build_envelope(password, plaintext)


def _envelope_cfg(cfg: object, password: str = EXPORT_PW) -> dict:
    return _envelope_plain(json.dumps(cfg, ensure_ascii=False), password)

# 身份变更测试断言 sync_watcher.restart 调用（fixture 假实现追加）。
_restart_calls: List[str] = []


@pytest.fixture()
def tmp_config(monkeypatch, tmp_path):
    """配置文件/目录隔离到 tmp_path（真实 secret 目录零接触）。"""
    cfg_dir = tmp_path / "agentteams-qwenpaw-workbench"
    cfg_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(config_mod, "_SECRET_DIR", tmp_path)
    monkeypatch.setattr(config_mod, "_CONFIG_DIR", cfg_dir)
    monkeypatch.setattr(config_mod, "_CONFIG_PATH", cfg_dir / "config.json")
    yield cfg_dir / "config.json"


@pytest.fixture()
def client(monkeypatch, tmp_path):
    """TestClient + config 重定向 tmp + 后台探测/同步重启假 no-op。"""
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    cfg_dir = tmp_path / "agentteams-qwenpaw-workbench"
    cfg_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(config_mod, "_SECRET_DIR", tmp_path)
    monkeypatch.setattr(config_mod, "_CONFIG_DIR", cfg_dir)
    monkeypatch.setattr(config_mod, "_CONFIG_PATH", cfg_dir / "config.json")

    async def noop_probe(cfg, kinds=("matrix", "controller")):
        return {}

    monkeypatch.setattr(selfcheck_mod, "refresh_effective", noop_probe)

    _restart_calls.clear()

    async def fake_restart(reason: str = "") -> None:
        _restart_calls.append(reason)

    monkeypatch.setattr(sync_watcher_mod, "restart", fake_restart)

    app = FastAPI()
    app.include_router(build_router())
    return TestClient(app)


# ── 1) save_config 自动写备份 ─────────────────────────────────────────────


def test_save_writes_backup_with_same_content(tmp_config):
    """保存成功 → config.bak.json 存在且内容 = 主文件（含明文凭据）。"""
    config_mod.update_config({"controller_token": "tok-123", "address_mode": "lan"})
    bak = config_mod._config_bak_path()
    assert bak.exists()
    assert bak.name == "config.bak.json"
    bak_disk = json.loads(bak.read_text(encoding="utf-8"))
    main_disk = json.loads(tmp_config.read_text(encoding="utf-8"))
    assert bak_disk == main_disk
    assert bak_disk["controller_token"] == "tok-123"
    assert bak_disk["address_mode"] == "lan"


def test_backup_write_failure_does_not_fail_save(tmp_config, monkeypatch):
    """备份写失败 → 主文件保存照常成功（仅告警）；备份保持上一次值。"""
    config_mod.update_config({"address_mode": "lan"})  # 先建立主文件 + 旧备份

    real_write = config_mod._atomic_write_config

    def poisoned(path: Path, data: Dict[str, Any]) -> None:
        if path == config_mod._config_bak_path():
            raise OSError("disk full (injected)")
        real_write(path, data)

    monkeypatch.setattr(config_mod, "_atomic_write_config", poisoned)
    config_mod.update_config({"address_mode": "wan"})  # 不抛 = 保存成功
    main_disk = json.loads(tmp_config.read_text(encoding="utf-8"))
    assert main_disk["address_mode"] == "wan"
    bak_disk = json.loads(config_mod._config_bak_path().read_text(encoding="utf-8"))
    assert bak_disk["address_mode"] == "lan"  # 备份保持旧值


# ── 2) load_config 备份自愈 ───────────────────────────────────────────────


def test_load_self_heals_missing_main(tmp_config):
    """主文件丢失 → 从备份恢复（返回值 + 主文件重建）。"""
    config_mod.update_config({"controller_token": "tok-heal", "address_mode": "lan"})
    tmp_config.unlink()
    cfg = config_mod.load_config()
    assert cfg["controller_token"] == "tok-heal"
    assert cfg["address_mode"] == "lan"
    assert tmp_config.exists()  # 主文件已重建
    rebuilt = json.loads(tmp_config.read_text(encoding="utf-8"))
    assert rebuilt["controller_token"] == "tok-heal"


def test_load_self_heals_corrupt_main(tmp_config):
    """主文件损坏（坏 JSON / 顶层非对象）→ 从备份恢复。"""
    config_mod.update_config({"controller_token": "tok-heal2"})
    bak_content = config_mod._config_bak_path().read_text(encoding="utf-8")

    tmp_config.write_text("{not valid json!!", encoding="utf-8")
    cfg = config_mod.load_config()
    assert cfg["controller_token"] == "tok-heal2"
    assert tmp_config.read_text(encoding="utf-8") == bak_content

    tmp_config.write_text("[1, 2, 3]", encoding="utf-8")  # 顶层非对象
    cfg2 = config_mod.load_config()
    assert cfg2["controller_token"] == "tok-heal2"


def test_load_no_backup_falls_back_to_defaults(tmp_config):
    """无备份 → 默认值（不抛）；备份也坏/非对象 → 默认值（不抛）。"""
    cfg = config_mod.load_config()  # 主文件不存在、无备份
    assert cfg["controller_token"] == ""
    assert cfg["address_mode"] == "auto"
    assert not tmp_config.exists()  # load 不凭空造主文件

    config_mod.update_config({"controller_token": "x"})
    tmp_config.write_text("corrupt", encoding="utf-8")
    bak = config_mod._config_bak_path()
    bak.write_text("also corrupt", encoding="utf-8")
    cfg2 = config_mod.load_config()
    assert cfg2["controller_token"] == ""

    bak.write_text("[1, 2]", encoding="utf-8")  # 备份非对象
    tmp_config.write_text("corrupt", encoding="utf-8")
    cfg3 = config_mod.load_config()
    assert cfg3["controller_token"] == ""


# ── 3) GET /config/export：v4 自包含密文信封（响应无明文凭据）──────────


def test_export_returns_v4_envelope_not_plaintext(client):
    """导出 = v4 密文信封；明文凭据不出现在响应里；解出后与配置一致。"""
    tc = client
    with tc:
        config_mod.update_config(
            {
                "controller_token": "real-token-123",
                "admin_password": "real-pass",
                "matrix": {
                    "user_id": "@user1:example.com",
                    "access_token": "matrix-tok",
                    "device_id": "dev1",
                },
            }
        )
        r_exp = tc.get("/config/export", headers=EXPORT_HDR)
        r_cfg = tc.get("/config")
    assert r_exp.status_code == 200
    env = r_exp.json()
    assert env["v"] == 4
    assert env["alg"] == "AES-256-GCM"
    assert set(env) == {"v", "alg", "salt", "iter", "wrappedKey", "iv", "ct"}
    assert len(env["salt"]) == 32
    assert len(env["wrappedKey"]) == 120
    assert len(env["iv"]) == 24
    body = r_exp.text
    assert "real-token-123" not in body
    assert "real-pass" not in body
    assert "matrix-tok" not in body
    assert EXPORT_PW not in body

    plain = json.loads(export_envelope.decrypt_envelope(EXPORT_PW, env))
    assert plain["controller_token"] == "real-token-123"
    assert plain["admin_password"] == "real-pass"
    assert plain["matrix"]["access_token"] == "matrix-tok"

    assert r_cfg.status_code == 200
    red = r_cfg.json()
    assert red["controller_token"] == "***"
    assert red["admin_password"] == "***"
    assert red["matrix"]["access_token"] == "***"


def test_export_requires_password_header_and_min_length(client):
    """导出密码每次自选（≥8 位）——缺失/过短 400；合法密码 200。"""
    tc = client
    with tc:
        config_mod.update_config({"controller_token": "secret-1"})
        r_none = tc.get("/config/export")
        r_short = tc.get("/config/export", headers={"X-AT-Export-Password": "short"})
        r_ok = tc.get("/config/export", headers=EXPORT_HDR)
    assert r_none.status_code == 400
    assert r_short.status_code == 400
    assert r_ok.status_code == 200


def test_export_password_endpoints_removed(client):
    """持久门密码（export_key.json）全链删除：旧端点 404，不再有「先设密码」。"""
    tc = client
    with tc:
        # 未注册端点落到通用代理 catch-all（400 unknown proxy target）或 404/405。
        assert tc.get("/config/export-password-status").status_code in (400, 404, 405)
        assert tc.post("/config/export-password", json={"password": EXPORT_PW}).status_code in (400, 404, 405)
        assert tc.delete("/config/export-password").status_code in (400, 404, 405)


# ── 4) POST /config/import：v4 信封解密 → 校验 → 覆盖 ─────────────────────


def test_import_requires_envelope_and_password(client):
    """import：无密码/短密码 400；旧明文配置 400；v4 信封 + 正确密码 200。"""
    tc = client
    with tc:
        r_no = tc.post("/config/import", json=_envelope_cfg({"controller_token": "x"}))
        assert r_no.status_code == 400
        r_short = tc.post(
            "/config/import",
            json=_envelope_cfg({"controller_token": "x"}),
            headers={"X-AT-Export-Password": "short"},
        )
        assert r_short.status_code == 400
        r_plain = tc.post(
            "/config/import",
            json={"controller_token": "imported-tok"},
            headers=EXPORT_HDR,
        )
        assert r_plain.status_code == 400
        assert "v4" in r_plain.json()["detail"]
        r_ok = tc.post(
            "/config/import",
            json=_envelope_cfg({"controller_token": "imported-tok"}),
            headers=EXPORT_HDR,
        )
    assert r_ok.status_code == 200
    assert config_mod.load_config()["controller_token"] == "imported-tok"


def test_import_wrong_password_or_tampered_refused(client):
    """错密码 / 篡改密文 → 400 可读错误，零落盘。"""
    tc = client
    with tc:
        config_mod.update_config({"controller_token": "keep-me"})
        env = _envelope_cfg({"controller_token": "new-token"})
        r_wrong = tc.post(
            "/config/import",
            json=env,
            headers={"X-AT-Export-Password": "another-password-9"},
        )
        tampered = dict(env)
        tampered["ct"] = ("0" if env["ct"][0] != "0" else "1") + env["ct"][1:]
        r_tampered = tc.post("/config/import", json=tampered, headers=EXPORT_HDR)
    assert r_wrong.status_code == 400
    assert "解密失败" in r_wrong.json()["detail"]
    assert r_tampered.status_code == 400
    assert "解密失败" in r_tampered.json()["detail"]
    assert config_mod.load_config()["controller_token"] == "keep-me"


def test_import_validation_failures_400_and_zero_write(client):
    """解密后的配置 schema 失败 → 400 可读错误；现有配置零改动。"""
    tc = client
    with tc:
        config_mod.update_config({"controller_token": "keep-me"})

        # 顶层非对象（信封内是数组）
        r1 = tc.post(
            "/config/import",
            json=_envelope_plain(json.dumps(["a", "list"])),
            headers=EXPORT_HDR,
        )
        assert r1.status_code == 400
        assert "JSON 对象" in r1.json()["detail"]

        # 关键键类型错误
        r2 = tc.post(
            "/config/import",
            json=_envelope_cfg(
                {"matrix_homeservers": "http://x", "controller_token": "t"}
            ),
            headers=EXPORT_HDR,
        )
        assert r2.status_code == 400
        d2 = r2.json()["detail"]
        assert "matrix_homeservers" in d2
        assert "list" in d2

        # 无已知配置键（包裹结构）
        r3 = tc.post(
            "/config/import",
            json=_envelope_cfg({"foo": 1}),
            headers=EXPORT_HDR,
        )
        assert r3.status_code == 400
        assert "未识别任何配置键" in r3.json()["detail"]

        # 脱敏占位符拒收
        r4 = tc.post(
            "/config/import",
            json=_envelope_cfg(
                {"controller_token": "***", "matrix_homeservers": []}
            ),
            headers=EXPORT_HDR,
        )
        assert r4.status_code == 400
        assert "***" in r4.json()["detail"]

        # 请求体非 JSON
        r5 = tc.post(
            "/config/import",
            content=b"not json",
            headers={**EXPORT_HDR, "Content-Type": "application/json"},
        )
        assert r5.status_code == 400

        # 全程零落盘
        assert config_mod.load_config()["controller_token"] == "keep-me"


def test_import_success_overwrites_and_keeps_pre_import_backup(client):
    """成功导入 → 主文件=导入值；备份=覆盖前状态（回滚点）；响应脱敏。"""
    tc = client
    with tc:
        config_mod.update_config(
            {
                "controller_token": "old-token",
                "matrix_homeservers": ["http://old-lan:6867"],
                "matrix": {
                    "user_id": "@old:hs",
                    "access_token": "old-matrix-tok",
                    "device_id": "old-dev",
                },
            }
        )
        r = tc.post(
            "/config/import",
            json=_envelope_cfg(
                {
                    "controller_token": "new-token",
                    "matrix_homeservers": ["http://new-lan:6867"],
                    "matrix": {
                        "user_id": "@old:hs",
                        "access_token": "new-matrix-tok",
                        "device_id": "new-dev",
                    },
                }
            ),
            headers=EXPORT_HDR,
        )
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["restart"] == "page"  # 同身份 → 页面级
    assert body["config"]["controller_token"] == "***"  # 响应仍脱敏
    assert not _restart_calls  # 未触发同步重启

    main_disk = json.loads(config_mod._CONFIG_PATH.read_text(encoding="utf-8"))
    assert main_disk["controller_token"] == "new-token"
    assert main_disk["matrix"]["access_token"] == "new-matrix-tok"

    bak_disk = json.loads(config_mod._config_bak_path().read_text(encoding="utf-8"))
    assert bak_disk["controller_token"] == "old-token"
    assert bak_disk["matrix_homeservers"] == ["http://old-lan:6867"]
    assert bak_disk["matrix"]["access_token"] == "old-matrix-tok"


def test_import_wrapped_body_unwrapped(client):
    """解密后 {"config": {...}} 包裹（PUT 同形）→ 拆包后正常导入。"""
    tc = client
    with tc:
        r = tc.post(
            "/config/import",
            json=_envelope_cfg(
                {"config": {"address_mode": "wan", "controller_token": "w-tok"}}
            ),
            headers=EXPORT_HDR,
        )
    assert r.status_code == 200
    main_disk = json.loads(config_mod._CONFIG_PATH.read_text(encoding="utf-8"))
    assert main_disk["address_mode"] == "wan"
    assert main_disk["controller_token"] == "w-tok"


def test_import_identity_change_restarts_sync(client):
    """matrix.user_id 变更 → 同步自动重启（restart="none"）。"""
    tc = client
    with tc:
        config_mod.update_config(
            {
                "matrix": {
                    "user_id": "@a:hs",
                    "access_token": "t1",
                    "device_id": "d1",
                }
            }
        )
        r = tc.post(
            "/config/import",
            json=_envelope_cfg(
                {
                    "matrix": {
                        "user_id": "@b:hs",
                        "access_token": "t2",
                        "device_id": "d2",
                    }
                }
            ),
            headers=EXPORT_HDR,
        )
    assert r.status_code == 200
    assert r.json()["restart"] == "none"
    assert "config.import" in _restart_calls


# ── 5) v4 信封加解密（AES-256-GCM + PBKDF2-SHA256，与鸿蒙 App 同格式）──


def test_envelope_roundtrip_and_wrong_password():
    env = export_envelope.build_envelope(EXPORT_PW, '{"a":1,"token":"secret"}')
    assert env["v"] == 4
    assert export_envelope.decrypt_envelope(EXPORT_PW, env) == '{"a":1,"token":"secret"}'
    with pytest.raises(export_envelope.ExportEnvelopeError):
        export_envelope.decrypt_envelope("wrong-password-9", env)
    with pytest.raises(export_envelope.ExportEnvelopeError):
        export_envelope.build_envelope("short", "{}")
