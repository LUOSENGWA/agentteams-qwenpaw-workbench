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
from typing import Any, Dict, List, Optional

from . import config as config_mod
from .config_entries import address_candidates
from .dial_gate import GatedAsyncClient

logger = logging.getLogger("qwenpaw.plugins.agentteams_qwenpaw_workbench")

# 入口登录/探测短超时：设置页保存与能力探测的轻探针，不是业务请求。
_ENTRY_TIMEOUT = 8.0


def _slots_from(
    entry_lan: Any,
    entry_wan: Any,
    auth_lan: Any,
    auth_wan: Any,
    address_mode: Any,
) -> List[Dict[str, Any]]:
    """双槽 + 鉴权 + 地址模式 → 本次可用槽（内网在前/外网在后）。"""
    slots: List[Dict[str, Any]] = []
    lan = config_mod.normalize_entry_url(entry_lan)
    wan = config_mod.normalize_entry_url(entry_wan)
    if lan:
        slots.append(
            {"url": lan, "auth": config_mod.normalize_entry_auth(auth_lan)}
        )
    if wan:
        slots.append(
            {"url": wan, "auth": config_mod.normalize_entry_auth(auth_wan)}
        )
    mode = str(address_mode or "auto")
    if mode == "lan":
        return [s for s in slots if s["url"] == lan][:1] or slots[:1]
    if mode == "wan":
        return [s for s in slots if s["url"] == wan][:1] or slots[:1]
    return slots


def entry_slots(cfg: Dict[str, Any]) -> List[Dict[str, Any]]:
    """统一入口可用槽（按地址模式）：_slots_from(cfg) 的薄封装。"""
    cfg = cfg or {}
    return _slots_from(
        cfg.get("entry_url"),
        cfg.get("entry_url_wan"),
        cfg.get("entry_auth_lan"),
        cfg.get("entry_auth_wan"),
        cfg.get("address_mode"),
    )


def _decrypt_secret(value: str) -> str:
    """解密宿主加密的秘密字段值（``ENC:...`` → 明文）。

    宿主 QwenPaw 以 ``ENC:`` 前缀落盘敏感字段（如 ``admin_password``）；
    登录前必须还原明文，否则把密文当密码提交 → 401。委托
    ``qwenpaw.security.secret_store.decrypt``（非 ``ENC:`` 值原样透传，
    解密失败返回原值）。宿主模块不可用（独立测试/离线导入）时原样返回，
    永不抛异常、永不记录值。
    """
    text = str(value or "")
    if not text.startswith("ENC:"):
        return text
    try:
        from qwenpaw.security.secret_store import decrypt  # noqa: PLC0415
    except Exception:  # noqa: BLE001 - 宿主不可用时降级为原值
        return text
    try:
        return decrypt(text)
    except Exception:  # noqa: BLE001 - 解密异常不掩盖登录流程
        return text


def entry_base(cfg: Dict[str, Any]) -> str:
    """当前单一入口地址（内网优先，其次外网；空=旧多地址形态/未配置）。"""
    slots = entry_slots(cfg)
    return slots[0]["url"] if slots else ""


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


async def _slot_gateway_denied(
    candidate: str, headers: Dict[str, str], timeout: float
) -> bool:
    """登录 401 后归类：同一候选 + 同一请求头 GET /_matrix/client/versions。

 Matrix 的 /versions 是公开端点——401/403 只可能来自网关/地址层认证
 （例如 Caddy Basic），200 则说明请求到了 Matrix 本体（登录被判=账号问题）。
 探测异常一律按「不是网关拒绝」处理（保持原有账号错误口径）。
 """
    try:
        async with GatedAsyncClient(timeout=timeout, verify=False) as client:
            resp = await client.get(
                candidate.rstrip("/") + "/_matrix/client/versions",
                headers=headers,
            )
        return int(resp.status_code) in (401, 403)
    except Exception:  # noqa: BLE001 - 探测失败不改变分类
        return False


def _gateway_auth_error(base: str, auth: Optional[Dict[str, str]]) -> str:
    kind = str((auth or {}).get("type") or "none").strip().lower()
    if kind == "basic":
        return (
            f"入口网关认证被拒（{base}）：该槽的 Basic 认证凭据无效——"
            "请检查该槽的认证方式/用户名密码（不是 Matrix 账号密码问题）"
        )
    if kind == "bearer":
        return (
            f"入口网关认证被拒（{base}）：该槽的 API Key 无效——"
            "请检查该槽的认证方式/令牌（不是 Matrix 账号密码问题）"
        )
    return (
        f"入口地址要求网关认证（{base}）：该槽的认证方式是「服务自身认证」——"
        "请选择 Basic 认证/API Key 并填写凭据（不是 Matrix 账号密码问题）"
    )


async def login_admin(
    base: str,
    username: str,
    password: str,
    timeout: float = _ENTRY_TIMEOUT,
    auth: Optional[Dict[str, str]] = None,
) -> Dict[str, Any]:
    """入口 Matrix 登录：账密 → access_token（返回数据，不抛）。

 auth = 该入口槽的地址级鉴权（basic/bearer，对齐鸿蒙 A8b）；None=服务自身认证。
 """
    user = str(username or "").strip()
    pw = str(password or "")
    last_error = ""
    headers = config_mod.headers_with_auth(auth, {})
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
                    headers=headers,
                )
        except Exception as exc:  # noqa: BLE001 - 逐候选降级
            last_error = f"{type(exc).__name__}: {exc}"
            continue
        if resp.status_code == 429:
            # Matrix homeserver 的密码登录限流（M_LIMIT_EXCEEDED）——连续
            # 尝试/失败过多会 429，等 retry_after 再试；与账号密码无关。
            retry_s = 0
            try:
                j = resp.json() if callable(getattr(resp, "json", None)) else {}
                ms = (j or {}).get("retry_after_ms")
                if isinstance(ms, (int, float)) and ms > 0:
                    retry_s = int(ms // 1000) + 1
            except Exception:  # noqa: BLE001 - 非 JSON 响应无 retry_after
                retry_s = 0
            hint = f"，约 {retry_s} 秒后可重试" if retry_s else "，请稍后再试"
            return {
                "ok": False,
                "base": candidate.rstrip("/"),
                "error": (
                    f"Matrix 登录被限流（HTTP 429）{hint}——这是 Matrix homeserver "
                    "的密码登录限流（连续尝试/失败过多），不是账号密码错误"
                ),
                "reason": "rate_limited",
                "retry_after": retry_s,
            }
        if resp.status_code in (401, 403):
            # 先分清是「网关/地址层认证」还是「Matrix 账号密码」：两者都
            # 返回 401，旧口径一律说账号密码不正确，会让人反复重填 Matrix
            # 账号（实测：WAN 槽 Caddy Basic 凭据不对 → 误报账号密码错）。
            if await _slot_gateway_denied(candidate, headers, timeout):
                return {
                    "ok": False,
                    "base": candidate.rstrip("/"),
                    "error": _gateway_auth_error(candidate.rstrip("/"), auth),
                    "reason": "gateway_auth",
                }
            return {
                "ok": False,
                "base": candidate.rstrip("/"),
                "error": "管理员账号或密码不正确",
                "reason": "matrix_auth",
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
    base: str,
    token: str,
    timeout: float = _ENTRY_TIMEOUT,
    auth: Optional[Dict[str, str]] = None,
) -> Dict[str, Any]:
    """GET {entry}/api/v1/me → 权限等级/身份（返回数据，不抛）。

 auth = 该入口槽地址级鉴权；非空时覆盖 Authorization（与鸿蒙 matrixHeaders 同口径）。
 """
    tok = str(token or "").strip()
    if not tok:
        return {"ok": False, "error": "无 Matrix token"}
    last_error = ""
    headers = config_mod.headers_with_auth(
        auth, {"Authorization": f"Bearer {tok}"}
    )
    for candidate in _entry_candidates(base):
        url = candidate.rstrip("/") + "/api/v1/me"
        try:
            async with GatedAsyncClient(timeout=timeout, verify=False) as client:
                resp = await client.get(url, headers=headers)
        except Exception as exc:  # noqa: BLE001
            last_error = f"{type(exc).__name__}: {exc}"
            continue
        if resp.status_code == 401:
            # 分类：网关认证（versions 401）/ 地址认证覆盖了 Bearer / 真的
            # 身份被 Controller 拒绝。A8b 语义下每槽地址认证会覆盖
            # Authorization——若该槽配了 Basic/API Key，Controller 收到的
            # 是网关凭据而不是 Matrix Bearer → /me 401（实测：WAN Caddy
            # Basic + Bearer 同请求只能带一个 Authorization）。
            if await _slot_gateway_denied(candidate, headers, timeout):
                return {
                    "ok": False,
                    "base": candidate.rstrip("/"),
                    "error": _gateway_auth_error(candidate.rstrip("/"), auth),
                    "reason": "gateway_auth",
                }
            if auth and str((auth or {}).get("type") or "none").lower() in (
                "basic",
                "bearer",
            ):
                return {
                    "ok": False,
                    "base": candidate.rstrip("/"),
                    "error": (
                        "入口地址的每槽认证覆盖了 Authorization，Controller 收不到 "
                        "Matrix Bearer（/api/v1/me 401）——该地址的网关认证与 "
                        "Controller Bearer 不能同用一条 Authorization 头：请让该"
                        "部署的 /api 路由透传 Authorization（不要用 Basic 拦 /api），"
                        "或取消该槽的地址认证；Matrix 登录本身不受影响"
                    ),
                    "reason": "slot_auth_overrides_bearer",
                }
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


async def probe_dashboard(
    base: str,
    timeout: float = 5.0,
    auth: Optional[Dict[str, str]] = None,
) -> Dict[str, Any]:
    """GET {entry}/dashboard → 探测统一入口是否启用 dashboard 路由。

    Core ≥1.2.8 统一入口（AGENTTEAMS_UNIFIED_ENTRY=1）只暴露一个网关地址，
    Dashboard 挂在 <entry>/dashboard 子路径（可选路由）：
    - 200/3xx/401/403 = 路由已发布（可能重定向到 sign-in 或需要鉴权）；
    - 404/405 = 未发布该路由；全部候选不可达 → unknown（available=None）。
    只读探测，返回数据不抛。
    """
    last_status: int | None = None
    headers = config_mod.headers_with_auth(auth, {})
    for candidate in _entry_candidates(base):
        origin = candidate.rstrip("/")
        try:
            async with GatedAsyncClient(timeout=timeout, verify=False) as client:
                resp = await client.get(origin + "/dashboard", allow_redirects=False, headers=headers)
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


async def _login_any(
    slots: List[Dict[str, Any]],
    username: str,
    password: str,
    timeout: float,
) -> Dict[str, Any]:
    """按槽序登录；成功结果附带命中的槽 auth（供后续 /me、dashboard 探测）。"""
    last: Dict[str, Any] = {"ok": False, "error": "入口地址不可达或登录失败（unknown）"}
    for slot in slots:
        res = await login_admin(
            slot["url"], username, password, timeout=timeout, auth=slot.get("auth")
        )
        if res.get("ok"):
            res["auth"] = slot.get("auth")
            return res
        last = res
    return last


async def verify_entry(
    entry_url: str,
    username: str,
    password: str,
    timeout: float = _ENTRY_TIMEOUT,
    *,
    entry_url_wan: str = "",
    auth_lan: Optional[Dict[str, Any]] = None,
    auth_wan: Optional[Dict[str, Any]] = None,
    address_mode: str = "auto",
    existing_token: str = "",
    existing_user_id: str = "",
) -> Dict[str, Any]:
    """验证草稿入口双槽 + 管理员账密（登录 + /api/v1/me），不落盘。

 对齐鸿蒙 A8/A8b：草稿内/外网双槽按地址模式取候选；每槽按自己的地址鉴权
 附带 Authorization；固定档只验证该槽（失败不静默切另一槽）。

 existing_token/existing_user_id：与已存配置同一账号/入口且 token 仍在时，
 先用现有 token 调 GET {entry}/api/v1/me 验证（不重新做密码登录）→ 连续点
 「测试连接」不会触发 Matrix 登录限流（429）。
 """
    slots = _slots_from(
        entry_url, entry_url_wan, auth_lan, auth_wan, address_mode
    )
    if not slots:
        return {"ok": False, "error": "请填写 AgentTeams 入口地址"}
    base = slots[0]["url"]
    if (
        existing_token
        and existing_user_id
        and _user_localpart(existing_user_id) == username
    ):
        blocked: Optional[Dict[str, Any]] = None
        for slot in slots:
            me0 = await probe_me(
                slot["url"],
                existing_token,
                timeout=timeout,
                auth=slot.get("auth"),
            )
            if not me0.get("ok"):
                # 网关认证/每槽地址认证挡住 /me 时，重新密码登录也不会改变
                # 结果（还会消耗 Matrix 登录配额）→ 直接返回该诊断。
                if me0.get("reason") in (
                    "gateway_auth",
                    "slot_auth_overrides_bearer",
                ):
                    blocked = me0
                continue
            out0: Dict[str, Any] = {
                "ok": True,
                "mode": "entry",
                "base": me0.get("base") or slot["url"],
                "user_id": existing_user_id or me0.get("user_id") or "",
                "permissionLevel": me0.get("permissionLevel", 0),
                "admin": bool(me0.get("admin")),
                "state": me0.get("state") or "unknown",
                "error": None,
                "reused_session": True,
            }
            if not out0["admin"]:
                out0["note"] = (
                    "L2/L3 只读账号，单入口登录成功（权限等级 {level}）——"
                    "管理面按 Controller /me 授权范围开放".format(
                        level=out0["permissionLevel"]
                    )
                )
            dash = await probe_dashboard(out0["base"], auth=slot.get("auth"))
            out0["dashboard"] = {
                "url": out0["base"] + "/dashboard",
                "available": dash.get("available"),
                "status": dash.get("status"),
            }
            return out0
        if blocked is not None:
            return {
                "ok": False,
                "base": blocked.get("base") or base,
                "error": blocked.get("error") or "入口地址认证被拒",
                "reason": blocked.get("reason"),
            }
        # 调用方可能回填已存的 ENC: 密文——登录前解密为明文；草稿明文原样透传。
    login = await _login_any(slots, username, _decrypt_secret(password), timeout)
    if not login.get("ok"):
        return {
            "ok": False,
            "base": login.get("base") or base,
            "error": login.get("error") or "登录失败",
            "reason": login.get("reason"),
            "retry_after": login.get("retry_after"),
        }
    matched_auth = login.get("auth")
    me = await probe_me(
        login["base"], login["access_token"], timeout=timeout, auth=matched_auth
    )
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
        dash = await probe_dashboard(login["base"], auth=matched_auth)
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
  - 已有同账号 token 且 /me 可用（任一可用槽，按地址模式）→ 不重复登录；
  - 登录成功 → token 落盘 matrix.*（脱敏展示，redact 永不回前端）。
"""
    slots = entry_slots(cfg)
    if not slots:
        return {"ok": False, "skipped": True, "error": "未配置单一入口地址"}
    base = slots[0]["url"]
    username = str((cfg or {}).get("admin_username") or "").strip()
    # cfg.admin_password 可能为宿主 ENC: 密文——登录前解密为明文，
    # 否则把密文当密码提交会被入口以 401 拒绝。
    password = _decrypt_secret(str((cfg or {}).get("admin_password") or "").strip())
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
        blocked = None
        for slot in slots:
            me = await probe_me(
                slot["url"], token, auth=slot.get("auth")
            )
            if me.get("ok"):
                return {
                    "ok": True,
                    "logged_in": False,
                    "base": me.get("base") or slot["url"],
                    "user_id": user_id or me.get("user_id") or "",
                    "permissionLevel": me.get("permissionLevel", 0),
                    "admin": bool(me.get("admin")),
                    "state": me.get("state") or "unknown",
                }
            if me.get("reason") in (
                "gateway_auth",
                "slot_auth_overrides_bearer",
            ):
                blocked = me
        if blocked is not None:
            # 网关/地址认证挡住 /me：不再做密码登录（也会被同一网关挡住，
            # 且白白消耗 Matrix 登录配额 → 429）。
            return {
                "ok": False,
                "logged_in": False,
                "base": blocked.get("base") or base,
                "error": blocked.get("error") or "入口地址认证被拒",
                "reason": blocked.get("reason"),
            }
    login = await _login_any(slots, username, password, _ENTRY_TIMEOUT)
    if not login.get("ok"):
        # 旧身份的 token 不能继续冒充当前账号（实测：入口账号改成另一个账号、
        # 登录失败后页面仍显示 @admin 当前身份）。账号已不一致 → 清掉旧
        # Matrix 会话，让界面诚实显示未登录；同一账号登录失败则保留旧
        # token（可能仍有效，例如只是临时网络失败）。
        stale_cleared = False
        if (
            token
            and user_id
            and _user_localpart(user_id) != username
        ):
            try:
                config_mod.update_config(
                    {
                        "matrix": {
                            "user_id": "",
                            "access_token": "",
                            "device_id": "",
                        }
                    },
                    source="entry-admin-login-failed",
                )
                stale_cleared = True
            except Exception as exc:  # noqa: BLE001 - 清理失败不掩盖登录错误
                logger.warning("stale matrix token clear failed: %s", exc)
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
            "stale_identity_cleared": stale_cleared,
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
    # 换 Matrix 用户卫生（对齐鸿蒙 App）：旧共享 controller_token /
    # console_session 不得继承给新账号（尤其是 L2 不能沿用旧 L1 管理 token）。
    _new_user = str(login.get("user_id") or "")
    if (
        _new_user
        and _user_localpart(user_id) != _user_localpart(_new_user)
        and (
            str(cfg.get("entry_url") or "").strip()
            or str(cfg.get("entry_url_wan") or "").strip()
        )
    ):
        try:
            if config_mod.clear_legacy_credentials("entry-admin-login.identity"):
                logger.warning("legacy credentials cleared after Matrix user change")
        except Exception as exc:  # noqa: BLE001 - 清理失败不掩盖登录结果
            logger.warning("legacy credential cleanup failed: %s", exc)
    me = await probe_me(
        login["base"], login["access_token"], auth=login.get("auth")
    )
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
