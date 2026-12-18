# -*- coding: utf-8 -*-
"""工作台多账号（对齐鸿蒙 App A2）：账号档案存取与切换。

账号档案 = 服务器统一入口（内网/外网双槽 + 每槽鉴权 + 地址模式）+ 管理员账号。
当前生效配置仍以 config.json 为准（PUT /config 行为不变）；accounts.json 只保存
可切换的账号档案，并在 PUT /config 成功后把当前账号同步进去（upsert_current）。
秘密（admin_password / entry_auth_* secret）只在本机账号文件（600 权限），
GET 一律脱敏（***）。serverKey = 地址集（双槽归一化去重）短指纹 + 账号名。
"""
from __future__ import annotations

import copy
import hashlib
import json
import logging
import os
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional

from . import config as config_mod
from . import secret_fields
from .config_entries import normalize_entry_auth, normalize_entry_url

logger = logging.getLogger("qwenpaw.plugins.agentteams_qwenpaw_workbench")
_lock = threading.Lock()


def _path() -> Path:
    return Path(config_mod._CONFIG_DIR) / "accounts.json"


def _server_key(cfg: Dict[str, Any]) -> str:
    addrs = sorted(
        {
            a
            for a in (
                normalize_entry_url(cfg.get("entry_url")),
                normalize_entry_url(cfg.get("entry_url_wan")),
            )
            if a
        }
    )
    return hashlib.sha256("\n".join(addrs).encode("utf-8")).hexdigest()[:16]


def _account_id(server_key: str, username: str) -> str:
    return "acct-" + hashlib.sha256(
        (server_key + "\n" + username).encode("utf-8")
    ).hexdigest()[:12]


def load_store() -> Dict[str, Any]:
    try:
        data = json.loads(_path().read_text(encoding="utf-8"))
        if isinstance(data, dict) and isinstance(data.get("accounts"), list):
            _plain = secret_fields.host_available() and any(
                secret_fields.has_plaintext_account(rec)
                for rec in data["accounts"]
            )
            store = {
                "version": 1,
                "current": str(data.get("current") or ""),
                "accounts": [
                    secret_fields.decrypt_account(rec) for rec in data["accounts"]
                ],
            }
            if _plain:
                try:
                    _save(store)  # 旧明文账号档案一次性迁移为密文
                except Exception as exc:  # noqa: BLE001
                    logger.warning("accounts secret migration failed: %s", exc)
            return store
    except FileNotFoundError:
        pass
    except Exception as exc:  # noqa: BLE001 - 损坏账号文件不拖垮配置
        logger.warning("accounts store read failed: %s", exc)
    return {"version": 1, "current": "", "accounts": []}


def _save(store: Dict[str, Any]) -> None:
    path = _path()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".json.tmp")
    payload = {
        **store,
        "accounts": [
            secret_fields.encrypt_account(rec)
            for rec in (store.get("accounts") or [])
        ],
    }
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    try:
        os.chmod(tmp, 0o600)
    except OSError:
        pass
    os.replace(tmp, path)


def redact_account(rec: Dict[str, Any]) -> Dict[str, Any]:
    out = copy.deepcopy(rec)
    if out.get("admin_password"):
        out["admin_password"] = "***"
    if out.get("matrix_access_token"):
        out["matrix_access_token"] = "***"
    for key in ("entry_auth_lan", "entry_auth_wan"):
        auth = out.get(key)
        if isinstance(auth, dict):
            if auth.get("password"):
                auth["password"] = "***"
            if auth.get("token"):
                auth["token"] = "***"
    return out


def record_from_config(cfg: Dict[str, Any], label: str = "") -> Dict[str, Any]:
    username = str(cfg.get("admin_username") or "").strip()
    sk = _server_key(cfg)
    return {
        "id": _account_id(sk, username),
        "label": label,
        "server_key": sk,
        "entry_url": normalize_entry_url(cfg.get("entry_url")),
        "entry_url_wan": normalize_entry_url(cfg.get("entry_url_wan")),
        "entry_auth_lan": normalize_entry_auth(cfg.get("entry_auth_lan")),
        "entry_auth_wan": normalize_entry_auth(cfg.get("entry_auth_wan")),
        "address_mode": str(cfg.get("address_mode") or "auto"),
        "admin_username": username,
        "admin_password": str(cfg.get("admin_password") or ""),
        # 该账号最近一次成功登录的 Matrix 会话（切换时若仍有效可免密码登录，
        # 对齐鸿蒙 A2「切换不重登」；GET /accounts 脱敏）。
        "matrix_user_id": str(((cfg.get("matrix") or {}).get("user_id")) or ""),
        "matrix_access_token": str(
            ((cfg.get("matrix") or {}).get("access_token")) or ""
        ),
        "matrix_device_id": str(
            ((cfg.get("matrix") or {}).get("device_id")) or ""
        ),
    }


def _address_set(rec: Dict[str, Any]) -> set:
    return {
        a
        for a in (
            normalize_entry_url(rec.get("entry_url")),
            normalize_entry_url(rec.get("entry_url_wan")),
        )
        if a
    }


def upsert_current(cfg: Dict[str, Any], label: str = "") -> Optional[str]:
    """把当前配置写入/更新账号档案并设为当前账号。无统一入口/账号 → 跳过。

 同一账号名且地址集兼容（相等或一方是另一方子集，如仅内网 ↔ 内网+外网，
 对齐鸿蒙 A2 的同 server 迁移）→ 原地更新旧档案（换新 id），不产生重复行。
 """
    rec = record_from_config(cfg, label=label)
    if not (rec["entry_url"] or rec["entry_url_wan"]) or not rec["admin_username"]:
        return None
    with _lock:
        store = load_store()
        accounts: List[Dict[str, Any]] = store["accounts"]
        rec_addrs = _address_set(rec)
        for i, acc in enumerate(accounts):
            same_id = acc.get("id") == rec["id"]
            same_user = (
                str(acc.get("admin_username") or "") == rec["admin_username"]
                and bool(rec["admin_username"])
            )
            acc_addrs = _address_set(acc)
            compatible = bool(acc_addrs) and bool(rec_addrs) and (
                acc_addrs <= rec_addrs or rec_addrs <= acc_addrs
            )
            if same_id or (same_user and compatible):
                if not label:
                    rec["label"] = str(acc.get("label") or "")
                rec["updated_at"] = acc.get("updated_at")
                if (
                    not rec.get("matrix_access_token")
                    and acc.get("matrix_access_token")
                    and str(acc.get("admin_username") or "") == rec["admin_username"]
                ):
                    # 新配置没带 token（例如本次只是保存别的字段）：保留同账号
                    # 已缓存的会话，避免切换时无谓地重新登录。
                    rec["matrix_user_id"] = acc.get("matrix_user_id") or ""
                    rec["matrix_access_token"] = acc.get("matrix_access_token") or ""
                    rec["matrix_device_id"] = acc.get("matrix_device_id") or ""
                accounts[i] = rec
                break
        else:
            accounts.append(rec)
        store["current"] = rec["id"]
        _save(store)
    return rec["id"]


def listed() -> Dict[str, Any]:
    store = load_store()
    return {
        "current": store.get("current") or "",
        "accounts": [redact_account(a) for a in store["accounts"]],
    }


def remove(account_id: str) -> Dict[str, Any]:
    with _lock:
        store = load_store()
        if store.get("current") == account_id:
            # 当前账号不允许直接移除（先切到别的账号）——避免「移除后当前
            # 配置无主又不知道从哪恢复」。
            return {
                "removed": False,
                "reason": "current",
                "current": store.get("current") or "",
            }
        before = len(store["accounts"])
        store["accounts"] = [
            a for a in store["accounts"] if a.get("id") != account_id
        ]
        removed = before - len(store["accounts"])
        _save(store)
    return {
        "removed": bool(removed),
        "reason": "" if removed else "not_found",
        "current": store.get("current") or "",
    }


def get_account(account_id: str) -> Optional[Dict[str, Any]]:
    for acc in load_store()["accounts"]:
        if acc.get("id") == account_id:
            return acc
    return None


def set_current(account_id: str) -> bool:
    """仅把当前标记指向已存在的账号（不改配置、不登录）。"""
    with _lock:
        store = load_store()
        if not any(a.get("id") == account_id for a in store["accounts"]):
            return False
        store["current"] = account_id
        _save(store)
    return True


def _account_patch(rec: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "entry_url": rec.get("entry_url") or "",
        "entry_url_wan": rec.get("entry_url_wan") or "",
        "entry_auth_lan": rec.get("entry_auth_lan"),
        "entry_auth_wan": rec.get("entry_auth_wan"),
        "address_mode": rec.get("address_mode") or "auto",
        "admin_username": rec.get("admin_username") or "",
        "admin_password": rec.get("admin_password") or "",
    }


async def activate(account_id: str) -> Dict[str, Any]:
    """切换到指定账号：先验证登录 → 写 config → 自动登录 → 清缓存。

 先验证（verify_entry，不落盘）：验证失败不切换、不改 config、不覆盖当前
 账号——避免把用户留在「已切到新账号但登录失败」的半坏状态（实测：旧
 实现先写 config 再登录失败，界面还显示旧身份 @admin）。
 """
    rec = get_account(account_id)
    if rec is None:
        raise KeyError(account_id)
    from . import entry_auth  # noqa: PLC0415 - 避免循环导入

    prev = config_mod.load_config()
    patch = _account_patch(rec)
    username = str(rec.get("admin_username") or "")
    stored_token = str(rec.get("matrix_access_token") or "")
    stored_user = str(rec.get("matrix_user_id") or "")
    reuse = bool(
        stored_token
        and stored_user
        and entry_auth._user_localpart(stored_user) == username
    )
    if reuse:
        patch["matrix"] = {
            "user_id": stored_user,
            "access_token": stored_token,
            "device_id": str(rec.get("matrix_device_id") or ""),
        }
    merged = config_mod.update_config(patch, source="accounts.activate")
    # 有该账号自己的仍有效会话 → 免密码登录（对齐鸿蒙 A2 切换不重登）；
    # 否则用账密登录一次。失败回滚，不把当前账号留在半切状态。
    session = await entry_auth.ensure_admin_session(merged, force=not reuse)
    if not session.get("ok"):
        try:
            config_mod.update_config(
                {
                    "entry_url": prev.get("entry_url") or "",
                    "entry_url_wan": prev.get("entry_url_wan") or "",
                    "entry_auth_lan": prev.get("entry_auth_lan"),
                    "entry_auth_wan": prev.get("entry_auth_wan"),
                    "address_mode": prev.get("address_mode") or "auto",
                    "admin_username": prev.get("admin_username") or "",
                    "admin_password": prev.get("admin_password") or "",
                    "matrix": {
                        "user_id": (prev.get("matrix") or {}).get("user_id") or "",
                        "access_token": (prev.get("matrix") or {}).get("access_token") or "",
                        "device_id": (prev.get("matrix") or {}).get("device_id") or "",
                    },
                },
                source="accounts.activate-rollback",
            )
        except Exception as exc:  # noqa: BLE001 - 回滚失败仍报告登录失败
            logger.warning("accounts.activate rollback failed: %s", exc)
        return {
            "ok": False,
            "switched": False,
            "current": load_store().get("current") or "",
            "error": session.get("error") or "入口登录失败",
        }
    merged = config_mod.load_config()
    # 换账号卫生（对齐鸿蒙 App）：清掉旧共享 legacy 凭据（controller_token /
    # console_session），L2 账号不能继承旧 L1 管理 token。
    try:
        if config_mod.clear_legacy_credentials("accounts.activate.identity"):
            merged = config_mod.load_config()
    except Exception as exc:  # noqa: BLE001 - 清理失败不影响切换结果（已登录）
        logger.warning("accounts.activate legacy credential cleanup failed: %s", exc)
    try:
        from . import controller_auth as _ca  # noqa: PLC0415

        _ca.invalidate_controller_auth_cache()
    except Exception:  # noqa: BLE001
        pass
    try:
        # 把刚登录/复用的会话回写到该账号（下次切换可免登录）。
        upsert_current(merged)
    except Exception as exc:  # noqa: BLE001 - 回写失败不影响切换
        logger.warning("accounts.activate session cache failed: %s", exc)
    try:
        from .router import invalidate_data_caches  # noqa: PLC0415

        invalidate_data_caches("accounts.activate")
    except Exception as exc:  # noqa: BLE001 - 清缓存失败不拖垮切换
        logger.warning("accounts.activate invalidate caches failed: %s", exc)
    if (prev.get("matrix") or {}).get("user_id") != (
        merged.get("matrix") or {}
    ).get("user_id"):
        try:
            from . import sync_watcher as _sw  # noqa: PLC0415

            await _sw.restart("accounts.activate")
        except Exception as exc:  # noqa: BLE001
            logger.warning("accounts.activate sync restart failed: %s", exc)
    with _lock:
        store = load_store()
        store["current"] = account_id
        _save(store)
    return {
        "ok": True,
        "switched": True,
        "current": account_id,
        "login": session,
        "sessionReused": reuse,
    }


async def update_account(account_id: str, patch: Dict[str, Any]) -> Dict[str, Any]:
    """改账号档案（label / 密码）。改密码需先验证新密码可登录。"""
    rec = get_account(account_id)
    if rec is None:
        return {"ok": False, "error": "账号不存在"}
    new_label: Optional[str] = None
    if "label" in patch:
        new_label = str(patch.get("label") or "").strip()
    new_password: Optional[str] = None
    if "admin_password" in patch:
        new_password = str(patch.get("admin_password") or "")
        if not new_password:
            return {"ok": False, "error": "密码不能为空"}
        from . import entry_auth  # noqa: PLC0415

        verify = await entry_auth.verify_entry(
            str(rec.get("entry_url") or ""),
            str(rec.get("admin_username") or ""),
            new_password,
            timeout=8.0,
            entry_url_wan=str(rec.get("entry_url_wan") or ""),
            auth_lan=rec.get("entry_auth_lan"),
            auth_wan=rec.get("entry_auth_wan"),
            address_mode=str(rec.get("address_mode") or "auto"),
        )
        if not verify.get("ok"):
            return {"ok": False, "error": verify.get("error") or "登录验证失败"}
    with _lock:
        store = load_store()
        for acc in store["accounts"]:
            if acc.get("id") != account_id:
                continue
            if new_label is not None:
                acc["label"] = new_label
            if new_password is not None:
                acc["admin_password"] = new_password
            _save(store)
            return {"ok": True, "account": redact_account(acc)}
    return {"ok": False, "error": "账号不存在"}
