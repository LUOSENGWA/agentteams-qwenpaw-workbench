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
            return {
                "version": 1,
                "current": str(data.get("current") or ""),
                "accounts": data["accounts"],
            }
    except FileNotFoundError:
        pass
    except Exception as exc:  # noqa: BLE001 - 损坏账号文件不拖垮配置
        logger.warning("accounts store read failed: %s", exc)
    return {"version": 1, "current": "", "accounts": []}


def _save(store: Dict[str, Any]) -> None:
    path = _path()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(store, ensure_ascii=False, indent=2), encoding="utf-8")
    try:
        os.chmod(tmp, 0o600)
    except OSError:
        pass
    os.replace(tmp, path)


def redact_account(rec: Dict[str, Any]) -> Dict[str, Any]:
    out = copy.deepcopy(rec)
    if out.get("admin_password"):
        out["admin_password"] = "***"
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
        before = len(store["accounts"])
        store["accounts"] = [
            a for a in store["accounts"] if a.get("id") != account_id
        ]
        removed = before - len(store["accounts"])
        if removed and store.get("current") == account_id:
            store["current"] = ""
        _save(store)
    return {"removed": bool(removed), "current": store.get("current") or ""}


def get_account(account_id: str) -> Optional[Dict[str, Any]]:
    for acc in load_store()["accounts"]:
        if acc.get("id") == account_id:
            return acc
    return None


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
    """切换到指定账号：写 config → 自动登录（ensure_admin_session）→ 清缓存。"""
    rec = get_account(account_id)
    if rec is None:
        raise KeyError(account_id)
    prev = config_mod.load_config()
    merged = config_mod.update_config(_account_patch(rec), source="accounts.activate")
    from . import entry_auth  # noqa: PLC0415 - 避免循环导入

    session = await entry_auth.ensure_admin_session(merged, force=True)
    merged = config_mod.load_config()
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
    return {"ok": bool(session.get("ok")), "current": account_id, "login": session}
