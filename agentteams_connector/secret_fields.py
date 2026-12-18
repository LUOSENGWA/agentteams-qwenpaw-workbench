# -*- coding: utf-8 -*-
"""凭据落盘加密（对齐鸿蒙 App 凭据库的「不落明文」口径）。

使用 QwenPaw 宿主的 ``qwenpaw.security.secret_store``（系统 keyring 或 0600
master key，Fernet，密文带 ``ENC:`` 前缀）：
- 配置：admin_password / controller_token / console_session / matrix.access_token；
  entry_auth_lan/wan 与地址条目 auth 的 password/token；
- 账号档案：admin_password / matrix_access_token / entry_auth_* 秘密。

宿主未提供 secret_store（独立测试环境）时原样保留（no-op）；生产 QwenPaw
宿主始终可用。密文不重复加密（ENC: 幂等），读取时透明解密。
"""
from __future__ import annotations

import copy
import logging
from typing import Any, Dict

logger = logging.getLogger("qwenpaw.plugins.agentteams_qwenpaw_workbench")

_ENC_PREFIX = "ENC:"
_TOP_SECRETS = ("admin_password", "controller_token", "console_session")
_ADDRESS_LISTS = ("matrix_homeservers", "controller_urls", "gateway_admin_urls")
_ENTRY_AUTH_KEYS = ("entry_auth_lan", "entry_auth_wan")
_AUTH_SECRET_KEYS = ("password", "token")


def _host_available() -> bool:
    try:
        from qwenpaw.security import secret_store  # noqa: F401
    except Exception:  # noqa: BLE001 - 非 QwenPaw 宿主/旧版本
        return False
    return True


def _encrypt_text(value: str) -> str:
    if not value or value.startswith(_ENC_PREFIX) or not _host_available():
        return value
    from qwenpaw.security.secret_store import encrypt

    return encrypt(value)


def _decrypt_text(value: str) -> str:
    if not value.startswith(_ENC_PREFIX) or not _host_available():
        return value
    from qwenpaw.security.secret_store import decrypt

    return decrypt(value)


def host_available() -> bool:
    """宿主 secret_store 是否可用（QwenPaw 生产=True；独立测试=False）。"""
    return _host_available()


def _is_plain(value: Any) -> bool:
    return isinstance(value, str) and bool(value) and not value.startswith(_ENC_PREFIX)


def _auth_has_plain(auth: Any) -> bool:
    if not isinstance(auth, dict):
        return False
    return any(_is_plain(auth.get(key)) for key in _AUTH_SECRET_KEYS)


def _entries_have_plain(entries: Any) -> bool:
    if not isinstance(entries, list):
        return False
    for entry in entries:
        if isinstance(entry, dict) and _auth_has_plain(entry.get("auth")):
            return True
    return False


def has_plaintext_config_secrets(cfg: Any) -> bool:
    """旧配置是否含明文凭据（用于读取后一次性迁移为密文）。"""
    if not isinstance(cfg, dict):
        return False
    if any(_is_plain(cfg.get(key)) for key in _TOP_SECRETS):
        return True
    matrix = cfg.get("matrix")
    if isinstance(matrix, dict) and _is_plain(matrix.get("access_token")):
        return True
    if any(_auth_has_plain(cfg.get(key)) for key in _ENTRY_AUTH_KEYS):
        return True
    if any(_entries_have_plain(cfg.get(key)) for key in _ADDRESS_LISTS):
        return True
    sg = cfg.get("sglang")
    if isinstance(sg, dict) and _entries_have_plain(sg.get("urls")):
        return True
    return False


def has_plaintext_account(rec: Any) -> bool:
    if not isinstance(rec, dict):
        return False
    if any(_is_plain(rec.get(key)) for key in ("admin_password", "matrix_access_token")):
        return True
    return any(_auth_has_plain(rec.get(key)) for key in _ENTRY_AUTH_KEYS)


def _transform_auth(auth: Any, fn) -> Any:
    if not isinstance(auth, dict):
        return auth
    out = dict(auth)
    for key in _AUTH_SECRET_KEYS:
        if isinstance(out.get(key), str) and out[key]:
            out[key] = fn(out[key])
    return out


def _transform_entries(entries: Any, fn) -> Any:
    if not isinstance(entries, list):
        return entries
    out = []
    for entry in entries:
        if isinstance(entry, dict):
            item = dict(entry)
            if "auth" in item:
                item["auth"] = _transform_auth(item["auth"], fn)
            out.append(item)
        else:
            out.append(entry)
    return out


def _transform_config(cfg: Any, fn) -> Any:
    if not isinstance(cfg, dict):
        return cfg
    out = copy.deepcopy(cfg)
    for key in _TOP_SECRETS:
        if isinstance(out.get(key), str) and out[key]:
            out[key] = fn(out[key])
    matrix = out.get("matrix")
    if isinstance(matrix, dict) and isinstance(matrix.get("access_token"), str):
        if matrix["access_token"]:
            matrix["access_token"] = fn(matrix["access_token"])
    for key in _ENTRY_AUTH_KEYS:
        if key in out:
            out[key] = _transform_auth(out[key], fn)
    for key in _ADDRESS_LISTS:
        if key in out:
            out[key] = _transform_entries(out[key], fn)
    sg = out.get("sglang")
    if isinstance(sg, dict) and "urls" in sg:
        sg["urls"] = _transform_entries(sg["urls"], fn)
    return out


def encrypt_config(cfg: Any) -> Any:
    return _transform_config(cfg, _encrypt_text)


def decrypt_config(cfg: Any) -> Any:
    return _transform_config(cfg, _decrypt_text)


def encrypt_account(rec: Any) -> Any:
    if not isinstance(rec, dict):
        return rec
    out = copy.deepcopy(rec)
    for key in ("admin_password", "matrix_access_token"):
        if isinstance(out.get(key), str) and out[key]:
            out[key] = _encrypt_text(out[key])
    for key in _ENTRY_AUTH_KEYS:
        if key in out:
            out[key] = _transform_auth(out[key], _encrypt_text)
    return out


def decrypt_account(rec: Any) -> Any:
    if not isinstance(rec, dict):
        return rec
    out = copy.deepcopy(rec)
    for key in ("admin_password", "matrix_access_token"):
        if isinstance(out.get(key), str) and out[key]:
            out[key] = _decrypt_text(out[key])
    for key in _ENTRY_AUTH_KEYS:
        if key in out:
            out[key] = _transform_auth(out[key], _decrypt_text)
    return out
