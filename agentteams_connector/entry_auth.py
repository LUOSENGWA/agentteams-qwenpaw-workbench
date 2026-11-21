# -*- coding: utf-8 -*-
"""D41 单一入口管理员会话（entry_url + 一个 L1 管理员账密）。

AgentTeams 已收敛为单一入口（Higress 只暴露一个地址）：
/api/* → Controller、/_matrix/* → Matrix homeserver、/v1/* → 模型网关；
Console 不对外。插件只需「入口地址 + 一个管理员账号」：

- 管理员账号 = Matrix 账号（Controller Human L1）；用账密在
  POST {entry}/_matrix/client/v3/login 换 access_token；
- 用该 token 调 GET {entry}/api/v1/me → permissionLevel == 1 即 L1
  （Controller 统一鉴权 L1/L2），无需再手工粘贴 controller token；
- token 落盘 matrix.access_token（config.redact 已脱敏，永不回前端），
  Matrix 登录态同时供聊天/通知等数据面使用；
- 旧配置的 controller_token / console_session / 多地址字段全部保留读取
  （兼容/回退），本模块只在单入口形态下工作。

所有失败都以数据返回，不向调用方抛异常（保存/探测路径不因登录失败 500）。
"""
from __future__ import annotations

import logging
from typing import Any, Dict, List

from . import config as config_mod
from .config_entries import address_candidates
from .dial_gate import GatedAsyncClient

logger = logging.getLogger("qwenpaw.plugins.agentteams_qwenpaw_workbench")

# 入口登录/探测短超时：设置页保存与能力探测的轻探针，不是业务请求。
_ENTRY_TIMEOUT = 8.0


def entry_base(cfg: Dict[str, Any]) -> str:
    """当前单一入口地址（空=旧多地址形态/未配置）。"""
    return config_mod.normalize_entry_url((cfg or {}).get("entry_url"))


def _user_localpart(user_id: str) -> str:
    """@admin:server → admin（非 Matrix ID 原样返回）。"""
    uid = str(user_id or "").strip()
    if uid.startswith("@"):
        uid = uid[1:]
    return uid.split(":", 1)[0]


def _matrix_token(cfg: Dict[str, Any]) -> str:
    matrix = (cfg or {}).get("matrix") or {}
    return str(matrix.get("access_token") or "").strip()


def _entry_candidates(base: str) -> List[str]:
    """入口地址 → 可拨号候选（无协议草稿先按 http/https 双候选试）。"""
    return address_candidates(base)


async def login_admin(
    base: str,
    username: str,
    password: str,
    timeout: float = _ENTRY_TIMEOUT,
) -> Dict[str, Any]:
    """入口 Matrix 登录：账密 → access_token（返回数据，不抛）。"""
    user = str(username or "").strip()
    pw = str(password or "")
    last_error = ""
    for candidate in _entry_candidates(base):
        url = candidate.rstrip("/") + "/_matrix/client/v3/login"
        try:
            async with GatedAsyncClient(timeout=timeout, verify=False) as client:
                resp = await client.post(
                    url,
                    json={
                        "type": "m.login.password",
                        "identifier": {"type": "m.id.user", "user": user},
                        "password": pw,
                    },
                )
        except Exception as exc:  # noqa: BLE001 - 逐候选降级
            last_error = f"{type(exc).__name__}: {exc}"
            continue
        if resp.status_code in (401, 403):
            return {
                "ok": False,
                "base": candidate.rstrip("/"),
                "error": "管理员账号或密码不正确",
            }
        if resp.status_code != 200:
            last_error = f"HTTP {resp.status_code}"
            continue
        try:
            data = resp.json() if callable(getattr(resp, "json", None)) else {}
        except Exception:  # noqa: BLE001
            data = {}
        token = str((data or {}).get("access_token") or "").strip()
        if not token:
            last_error = "登录响应缺 access_token"
            continue
        return {
            "ok": True,
            "base": candidate.rstrip("/"),
            "user_id": str((data or {}).get("user_id") or "").strip(),
            "access_token": token,
            "device_id": str((data or {}).get("device_id") or "").strip(),
        }
    return {
        "ok": False,
        "base": str(base or "").rstrip("/"),
        "error": f"入口地址不可达或登录失败（{last_error or 'unknown'}）",
    }


async def probe_me(
    base: str, token: str, timeout: float = _ENTRY_TIMEOUT
) -> Dict[str, Any]:
    """GET {entry}/api/v1/me → 权限等级/身份（返回数据，不抛）。"""
    tok = str(token or "").strip()
    if not tok:
        return {"ok": False, "error": "无 Matrix token"}
    last_error = ""
    for candidate in _entry_candidates(base):
        url = candidate.rstrip("/") + "/api/v1/me"
        try:
            async with GatedAsyncClient(timeout=timeout, verify=False) as client:
                resp = await client.get(
                    url, headers={"Authorization": f"Bearer {tok}"}
                )
        except Exception as exc:  # noqa: BLE001
            last_error = f"{type(exc).__name__}: {exc}"
            continue
        if resp.status_code == 401:
            return {
                "ok": False,
                "base": candidate.rstrip("/"),
                "error": "Matrix 身份被 Controller 拒绝（401）",
            }
        if resp.status_code != 200:
            last_error = f"HTTP {resp.status_code}"
            continue
        try:
            data = resp.json() if callable(getattr(resp, "json", None)) else {}
        except Exception:  # noqa: BLE001
            data = {}
        data = data if isinstance(data, dict) else {}
        level = data.get("permissionLevel")
        try:
            level_int = int(level)
        except (TypeError, ValueError):
            level_int = 0
        return {
            "ok": True,
            "base": candidate.rstrip("/"),
            "user_id": str(data.get("user_id") or "").strip(),
            "name": str(data.get("name") or "").strip(),
            "permissionLevel": level_int,
            "admin": level_int == 1,
            "state": (
                "matrix_l1"
                if level_int == 1
                else ("matrix_scoped" if level_int in (2, 3) else "unknown")
            ),
            "accessibleTeams": data.get("accessibleTeams") or [],
        }
    return {
        "ok": False,
        "base": str(base or "").rstrip("/"),
        "error": f"入口地址不可达（{last_error or 'unknown'}）",
    }


async def probe_dashboard(base: str, timeout: float = 5.0) -> Dict[str, Any]:
    """GET {entry}/dashboard → 探测统一入口是否启用 dashboard 路由。

    Core ≥1.2.8 统一入口（AGENTTEAMS_UNIFIED_ENTRY=1）只暴露一个网关地址，
    Dashboard 挂在 <entry>/dashboard 子路径（可选路由）：
    - 200/3xx/401/403 = 路由已发布（可能重定向到 sign-in 或需要鉴权）；
    - 404/405 = 未发布该路由；全部候选不可达 → unknown（available=None）。
    只读探测，返回数据不抛。
    """
    last_status: int | None = None
    for candidate in _entry_candidates(base):
        origin = candidate.rstrip("/")
        try:
            async with GatedAsyncClient(timeout=timeout, verify=False) as client:
                resp = await client.get(origin + "/dashboard", allow_redirects=False)
        except Exception:  # noqa: BLE001
            continue
        code = int(resp.status_code)
        if code in (200, 301, 302, 307, 308, 401, 403):
            return {"ok": True, "url": origin + "/dashboard", "available": True, "status": code}
        if code in (404, 405):
            return {"ok": True, "url": origin + "/dashboard", "available": False, "status": code}
        last_status = code
    return {
        "ok": False,
        "url": str(base or "").rstrip("/") + "/dashboard",
        "available": None,
        "status": last_status,
    }


async def verify_entry(
    entry_url: str,
    username: str,
    password: str,
    timeout: float = _ENTRY_TIMEOUT,
) -> Dict[str, Any]:
    """验证草稿入口 + 管理员账密（登录 + /api/v1/me），不落盘。"""
    base = config_mod.normalize_entry_url(entry_url)
    if not base:
        return {"ok": False, "error": "请填写 AgentTeams 入口地址"}
    login = await login_admin(base, username, password, timeout=timeout)
    if not login.get("ok"):
        return {
            "ok": False,
            "base": login.get("base") or base,
            "error": login.get("error") or "登录失败",
        }
    me = await probe_me(login["base"], login["access_token"], timeout=timeout)
    out: Dict[str, Any] = {
        "ok": bool(me.get("ok")),
        "mode": "entry",
        "base": login["base"],
        "user_id": login.get("user_id") or me.get("user_id") or "",
        "permissionLevel": me.get("permissionLevel", 0),
        "admin": bool(me.get("admin")),
        "state": me.get("state") or "unknown",
        "error": me.get("error") if not me.get("ok") else None,
    }
    if out["ok"] and not out["admin"]:
        # 非 L1 账号同样单入口登录成功（L2/L3 只读）——不再附「需要 L1
        # 管理员账号」误导措辞；管理面按 Controller /me 授权范围开放。
        out["note"] = "L2/L3 只读账号，单入口登录成功（权限等级 {level}）——管理面按 Controller /me 授权范围开放".format(
            level=out["permissionLevel"]
        )
    if out["ok"]:
        # 统一入口部署下 Dashboard 挂在 <entry>/dashboard：顺手探测并给出
        # 建议值（前端仅在 Dashboard 地址为空时自动填入，保存仍由用户确认）。
        dash = await probe_dashboard(login["base"])
        out["dashboard"] = {
            "url": out["base"] + "/dashboard",
            "available": dash.get("available"),
            "status": dash.get("status"),
        }
    return out


async def ensure_admin_session(
    cfg: Dict[str, Any], force: bool = False
) -> Dict[str, Any]:
    """单入口形态：保证 matrix token 可用（必要时用管理员账密自动登录）。

  - 非单入口 / 未配置账密 → {"ok": False, "skipped": True, ...}；
  - 已有同账号 token 且 /me 可用 → 不重复登录（logged_in=False）；
  - 登录成功 → token 落盘 matrix.*（脱敏展示，redact 永不回前端）。
"""
    base = entry_base(cfg)
    if not base:
        return {"ok": False, "skipped": True, "error": "未配置单一入口地址"}
    username = str((cfg or {}).get("admin_username") or "").strip()
    password = str((cfg or {}).get("admin_password") or "").strip()
    if not username or not password:
        return {
            "ok": False,
            "skipped": True,
            "error": "未配置管理员账号/密码（单入口模式必填）",
        }
    matrix = (cfg or {}).get("matrix") or {}
    token = _matrix_token(cfg)
    user_id = str(matrix.get("user_id") or "").strip()
    if token and not force and _user_localpart(user_id) == username:
        me = await probe_me(base, token)
        if me.get("ok"):
            return {
                "ok": True,
                "logged_in": False,
                "base": me.get("base") or base,
                "user_id": user_id or me.get("user_id") or "",
                "permissionLevel": me.get("permissionLevel", 0),
                "admin": bool(me.get("admin")),
                "state": me.get("state") or "unknown",
            }
    login = await login_admin(base, username, password)
    if not login.get("ok"):
        logger.warning(
            "entry admin login failed (entry=%s user=%s): %s",
            base,
            username,
            login.get("error"),
        )
        return {
            "ok": False,
            "logged_in": False,
            "base": login.get("base") or base,
            "error": login.get("error") or "登录失败",
        }
    try:
        config_mod.update_config(
            {
                "matrix": {
                    "user_id": login.get("user_id") or "",
                    "access_token": login["access_token"],
                    "device_id": login.get("device_id") or "",
                }
            },
            source="entry-admin-login",
        )
    except Exception as exc:  # noqa: BLE001 - 落盘失败不掩盖登录结果
        logger.warning("entry admin token persist failed: %s", exc)
    me = await probe_me(login["base"], login["access_token"])
    return {
        "ok": bool(me.get("ok")),
        "logged_in": True,
        "base": login["base"],
        "user_id": login.get("user_id") or me.get("user_id") or "",
        "permissionLevel": me.get("permissionLevel", 0),
        "admin": bool(me.get("admin")),
        "state": me.get("state") or "unknown",
        "error": me.get("error") if not me.get("ok") else None,
    }
