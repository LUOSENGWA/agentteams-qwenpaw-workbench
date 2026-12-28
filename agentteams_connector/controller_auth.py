# -*- coding: utf-8 -*-
"""Controller 双认证能力探测（Matrix L1 / 旧版管理员 token）。

新 Controller（main / #1573+）：Human 权限等级 1（L1）用 Matrix 登录即可
直接调管理 API；``GET /api/v1/me`` 返回 ``permissionLevel`` 等能力字段。
旧 Controller 1.2.6 没有该路由（404/405），管理面仍需 Controller 管理员
token（粘贴或 env ``AGENTTEAMS_CONTROLLER_TOKEN``）。

本模块提供唯一的能力口径：
- ``probe_controller_auth(cfg)``：探测 ``/me`` → 归一化状态（30s 缓存，
  缓存键含 Matrix token 身份哈希 + Controller 地址列表 + 显式 token 身份
  哈希；token 值不进日志/响应）；显式 token 另用 ``GET /api/v1/audit``
  实测有效性（配置了 token ≠ token 可用：陈旧的 token 会被 401/403 拒绝）；
  存 Matrix token 被拒（``matrix_invalid``）且配置了 entry admin 账密时，
  用账密密码重登一次并刷新落盘 token，再以新 token 重探（只一次，不循环）；
  探测端点必须管理员专属——``/api/v1/teams`` 对 L2 也返回 200（authorizer
  允许 ``ActionList`` 且 handler 只过滤可见团队），不能用来判定管理员；
- ``preferred_controller_token(cfg)``：按能力状态选择拨号凭据
 （身份化：matrix_scoped=L2 会话恒用自己的 Matrix token，显式
 controller_token 只供 L1/legacy 会话；Matrix L1 → Matrix token）；
- ``explicit_controller_token(cfg)``：仅显式配置（config/env）的 token；
- ``invalidate_controller_auth_cache()``：登录/配置变更时清缓存。

状态语义：
- ``matrix_l1``：``/me`` 200 且 permissionLevel==1 → Matrix 即管理员；
- ``matrix_scoped``：``/me`` 200 且 permissionLevel∈(2,3)（只读）；
- ``legacy``：``/me`` 404/405/501 → 旧 Controller，管理面要管理员 token；
- ``matrix_invalid``：``/me`` 401/403 → Matrix 身份不被 Controller 接受；
- ``unreachable``：连接/超时/未知 5xx → 无法判定（不弹 token 框）；
- ``none``：没有 Matrix 访问 token（未登录）。
"""
from __future__ import annotations

import asyncio
import hashlib
import os
import threading
import time
from typing import Any, Dict, Optional, Tuple

import httpx

from .dial_gate import GatedAsyncClient
from .config_entries import is_single_entry
from .router_models import TokenValidationError, _sanitize_token

_CACHE_TTL_SECONDS = 30.0
# 瞬时不可达（连接失败/超时/未知 5xx）不是稳定能力结论：不缓存 30s，只做
# 极短窗口（2s）合并同一瞬间的并发探测；前端 2s 退避重试即可重新探测，
# 不再「一次 /me 抖动 → 30s 内 L1 项全隐藏」。
_UNREACHABLE_TTL_SECONDS = 2.0
# 键 = "<controller 地址列表>|<matrix token 哈希>|<是否配置管理员 token>|
#       <显式 token 哈希>|<显式 token 是否非法>"
# 值 = (expiry_monotonic, payload)。并发首探由 _probe_lock 单飞合并。
_controller_auth_cache: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_cache_lock = threading.Lock()
_probe_lock: Optional[asyncio.Lock] = None
_probe_lock_loop: Optional[asyncio.AbstractEventLoop] = None

# 短超时：能力探测只是页面加载时的轻探针，不是业务请求。
_PROBE_TIMEOUT = httpx.Timeout(connect=2.0, read=4.0, write=4.0, pool=2.0)
# /me 瞬时失败后的一次轻量重试：更短超时（最多多等 2.5s），换瞬断自愈而
# 不把最坏等待翻倍。
_PROBE_RETRY_TIMEOUT = httpx.Timeout(connect=1.0, read=2.5, write=2.5, pool=1.0)
_PROBE_RETRY_DELAY = 0.1

_LEGACY_STATUSES = (404, 405, 501)
_DENIED_STATUSES = (401, 403)
# 400 = ``GET /api/v1/audit`` 被 handler 拒（它要求 ``?team=`` 作用域）：
# authorizer 允许 L2/L3 读审计，但无团队作用域的读取被 400 拒 → 非管理员。
# 这正是 /audit 能区分管理员、而 /teams 不能的原因。
_NON_ADMIN_STATUSES = (400,)


def _matrix_token(cfg: Dict[str, Any]) -> str:
    matrix = cfg.get("matrix") or {}
    try:
        return _sanitize_token(str(matrix.get("access_token") or ""))
    except TokenValidationError:
        # Matrix token 内容非法 = 不可用；错误由 /auth-status 报，探测不裸抛。
        return ""


def explicit_controller_token(cfg: Dict[str, Any]) -> Tuple[str, str]:
    """显式配置的 Controller 管理员 token（不探测、不含 Matrix token）。

 返回 (token, source)；source ∈ {"", "config", "env"}。token 内容非法 →
 抛 TokenValidationError（与旧 ``_resolve_controller_token`` 语义一致，
 调用方报明确错误）。统一入口模式恒返回 ("", "")——旧凭据被忽略。
 """
    # 统一入口与旧多地址/Controller token 是二选一的两套登录形态：单入口
    # 激活时旧凭据一律忽略（不删除，清空入口地址后可回退旧模式）。
    if is_single_entry(cfg):
        return "", ""
    t = _sanitize_token(str(cfg.get("controller_token") or ""))
    if t and t != "***":
        return t, "config"
    e = _sanitize_token(os.environ.get("AGENTTEAMS_CONTROLLER_TOKEN", ""))
    if e:
        return e, "env"
    return "", ""


def _explicit_configured(cfg: Dict[str, Any]) -> Tuple[str, str, bool, bool]:
    """(token, source, configured, invalid) —— 非法 token 不抛，标记 invalid。"""
    try:
        token, source = explicit_controller_token(cfg)
        return token, source, bool(token), False
    except TokenValidationError:
        return "", "", True, True


def _controller_urls(cfg: Dict[str, Any]) -> list:
    from .router import _address_list  # noqa: PLC0415 - 避免模块级循环导入

    return [str(u).rstrip("/") for u in _address_list(cfg, "controller") if u]


def _probe_urls(cfg: Dict[str, Any]) -> list:
    """探测拨号顺序（working-cache 优先 + 固定档组内候选，同全部拨号点）。"""
    from .router import _ordered_addresses  # noqa: PLC0415 - 避免模块级循环导入

    return [str(u).rstrip("/") for u in _ordered_addresses(cfg, "controller") if u]


def _controller_headers(
    cfg: Dict[str, Any], base: str, token: str
) -> Dict[str, str]:
    """探测/验证请求头——与所有 Controller 拨号点同一凭据策略：
 该地址配置了 Basic/Bearer 覆盖凭据则整体替换原生 Authorization。"""
    from .router import _headers_for  # noqa: PLC0415 - 避免模块级循环导入

    return _headers_for(cfg, "controller", base, {"Authorization": f"Bearer {token}"})


async def _validate_explicit_token(
    cfg: Dict[str, Any], token: str, urls: list
) -> str:
    """显式管理员 token 对 Controller 管理 API 的有效性。

 同一端点/口径同 ``verify-admin`` 的 token 路径（``GET /api/v1/audit``，
 不带 ``?team=``）：200 → ``valid``（管理员读全量审计）；401/403/400 →
 ``invalid``（凭据错/被拒，地址无关，立即定论——400 是 L2/L3 无团队作用域
 读审计被 handler 拒绝）；连接失败/超时/其他状态（404/5xx）→ 换下一地址，
 全败 = ``unverified``（审计后端缺失/网关故障 ≠ token 无效）。
 端点必须管理员专属：``/api/v1/teams`` 对 L2 返回 200（authorizer 允许
 ``ActionList``，handler 只过滤可见团队），会把 Matrix L2 token 谎报成
 管理员 token。
 token 值只进请求头，不进响应/日志/缓存。
 """
    for base in urls:
        try:
            async with GatedAsyncClient(
                timeout=_PROBE_TIMEOUT, verify=False
            ) as client:
                resp = await client.get(
                    f"{base}/api/v1/audit",
                    headers=_controller_headers(cfg, base, token),
                )
        except Exception:  # noqa: BLE001 - 逐地址降级
            continue
        if resp.status_code == 200:
            return "valid"
        if resp.status_code in _DENIED_STATUSES + _NON_ADMIN_STATUSES:
            return "invalid"
    return "unverified"


def _token_digest(token: str) -> str:
    return (
        hashlib.sha256(token.encode("utf-8", "replace")).hexdigest()[:16]
        if token
        else ""
    )


def _cache_key(cfg: Dict[str, Any]) -> str:
    ctl_token, _src, configured, invalid = _explicit_configured(cfg)
    return "|".join(
        (
            "|".join(_controller_urls(cfg)),
            _token_digest(_matrix_token(cfg)),
            "1" if configured else "0",
            # 显式 token 身份入键：token 轮换（含新旧都「有效」）不能复用
            # 旧的验证结果；invalidate_controller_auth_cache() 仍是主通道。
            _token_digest(ctl_token),
            "1" if invalid else "0",
        )
    )


def _peek_cached(cfg: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """已缓存且未过期的能力快照（不触发探测）。"""
    try:
        key = _cache_key(cfg)
    except Exception:  # noqa: BLE001 - 缓存键异常不阻塞凭据解析
        return None
    with _cache_lock:
        hit = _controller_auth_cache.get(key)
    if hit and hit[0] > time.monotonic():
        return hit[1]
    return None


def cached_controller_auth_state(cfg: Dict[str, Any]) -> str:
    """缓存中的能力状态（"" = 尚未探测）。"""
    hit = _peek_cached(cfg)
    return str(hit.get("state") or "") if hit else ""


def invalidate_controller_auth_cache() -> None:
    """Matrix 登录/配置变更后清空能力缓存（下次请求重新探测）。"""
    with _cache_lock:
        _controller_auth_cache.clear()


def _get_probe_lock() -> asyncio.Lock:
    """按事件循环惰性建锁（测试逐 loop 重建）——并发首探只发一次。"""
    global _probe_lock, _probe_lock_loop
    loop = asyncio.get_running_loop()
    if _probe_lock is None or _probe_lock_loop is not loop:
        _probe_lock = asyncio.Lock()
        _probe_lock_loop = loop
    return _probe_lock


def _base_payload(configured: bool) -> Dict[str, Any]:
    return {
        "state": "none",
        "name": "",
        "permissionLevel": 0,
        "accessibleTeams": [],
        "accessibleWorkers": [],
        "capabilities": [],
        "credentialSource": "none",
        "controllerTokenConfigured": configured,
        "controllerTokenValid": False,
        "tokenRequired": False,
        "admin": False,
        "legacy": False,
        "reachable": False,
    }


def _str_list(value: Any) -> list:
    if not isinstance(value, list):
        return []
    return [str(v) for v in value]


async def _probe_uncached(cfg: Dict[str, Any]) -> Dict[str, Any]:
    matrix_token = _matrix_token(cfg)
    ctl_token, ctl_source, configured, ctl_invalid = _explicit_configured(cfg)
    # 配置了但内容非法仍算「已配置」——否则前端会把用户填过的 token 当成
    # 未填，丢掉「token 非法」的真实状态。
    payload = _base_payload(configured)
    if ctl_invalid:
        payload["detail"] = "Controller token 内容非法（含非 ASCII 字符）"
    urls = _probe_urls(cfg)

    # 显式 token「已配置」≠「可用」：陈旧/无权限的 token 会被管理 API 拒绝，
    # 不实测就会把 admin 谎报为 true、token 框永不弹出。内容非法则无法
    # 进入 HTTP header，直接判定无效、不发起验证请求。
    ctl_result = "unverified"
    if not ctl_invalid and ctl_token and urls:
        ctl_result = await _validate_explicit_token(cfg, ctl_token, urls)
    token_valid = ctl_result == "valid"
    payload["controllerTokenValid"] = token_valid
    if ctl_result == "invalid":
        payload["detail"] = "已配置的 Controller token 无效或无管理员权限"

    if not matrix_token:
        # 无 Matrix 登录：state=none，但显式 token 仍按实测结果定 admin。
        payload["credentialSource"] = ctl_source if token_valid else "none"
        payload["admin"] = token_valid
        # 内容非法 = 凭据错误（不是网络问题）→ 要求重新填写。
        payload["tokenRequired"] = ctl_invalid or ctl_result == "invalid"
        payload["reachable"] = ctl_result in ("valid", "invalid")
        if ctl_token and not urls:
            payload["detail"] = "未配置 Controller 地址，无法验证 Controller token"
        elif ctl_token and ctl_result == "unverified":
            # 连接问题 ≠ 凭据问题：只透出 detail，不弹 token 框。
            payload["detail"] = "已配置的 Controller token 无法验证（Controller 不可达）"
        return payload

    if not urls:
        payload["state"] = "unreachable"
        payload["detail"] = "未配置 Controller 地址"
        payload["credentialSource"] = ctl_source if token_valid else "matrix"
        return payload

    for base in urls:
        resp = None
        for attempt in range(2):
            try:
                async with GatedAsyncClient(
                    timeout=_PROBE_TIMEOUT if attempt == 0 else _PROBE_RETRY_TIMEOUT,
                    verify=False,
                ) as client:
                    resp = await client.get(
                        f"{base}/api/v1/me",
                        # 与所有 Controller 拨号点同一凭据策略：该地址的覆盖
                        # 凭据（Basic/Bearer）替换原生 Authorization。
                        headers=_controller_headers(cfg, base, matrix_token),
                    )
            except Exception as exc:  # noqa: BLE001 - 逐地址降级
                payload["detail"] = exc.__class__.__name__
                resp = None
                if attempt == 0:
                    # /me 瞬时失败（read timeout / 连接错误）→ 等 0.1s 用更短
                    # 超时重试一次；仍失败再换下一地址（全败 = unreachable）。
                    await asyncio.sleep(_PROBE_RETRY_DELAY)
                    continue
            break
        if resp is None:
            continue

        if resp.status_code == 200:
            try:
                body = resp.json()
            except Exception:  # noqa: BLE001 - 非 JSON 视作无法判定
                body = {}
            if not isinstance(body, dict):
                body = {}
            try:
                level = int(body.get("permissionLevel"))
            except (TypeError, ValueError):
                level = 0
            payload.update(
                {
                    "state": "matrix_l1" if level == 1 else "matrix_scoped",
                    "name": str(body.get("name") or ""),
                    "permissionLevel": level,
                    "accessibleTeams": _str_list(body.get("accessibleTeams")),
                    "accessibleWorkers": _str_list(body.get("accessibleWorkers")),
                    "capabilities": _str_list(body.get("capabilities")),
                    "reachable": True,
                }
            )
            break
        if resp.status_code in _LEGACY_STATUSES:
            payload.update(
                {"state": "legacy", "legacy": True, "reachable": True}
            )
            break
        if resp.status_code in _DENIED_STATUSES:
            payload.update({"state": "matrix_invalid", "reachable": True})
            # 该地址配了覆盖凭据（Basic/API Key）时，401 更可能是 Authorization
            # 被网关凭据替换、Controller 收不到 Matrix Bearer（A8b：地址认证
            # 覆盖 Authorization）——给前端一个可区分的标记，不误报成「身份被拒」。
            try:
                from .config_entries import auth_for_url  # noqa: PLC0415

                _override = auth_for_url(cfg.get("controller_urls"), base)
            except Exception:  # noqa: BLE001 - 判定失败不影响主状态
                _override = None
            if _override:
                payload["authOverride"] = True
            break
        # 其他状态（5xx/网关异常）：换下一地址再判；全败=unreachable。
        payload["detail"] = f"HTTP {resp.status_code}"
    else:
        payload["state"] = "unreachable"

    state = payload["state"]
    if state == "matrix_l1":
        payload["credentialSource"] = "matrix"
    elif token_valid:
        payload["credentialSource"] = ctl_source
    elif state != "none":
        payload["credentialSource"] = "matrix"
    else:
        payload["credentialSource"] = "none"
    payload["admin"] = state == "matrix_l1" or token_valid
    # unreachable 绝不升级成 token 提示（网络错误 ≠ 凭据错误）；matrix_l1
    # 时 Matrix 即管理员，陈旧/非法 token 也不弹框（用户可自行去设置页替换）。
    payload["tokenRequired"] = state not in ("unreachable", "matrix_l1") and (
        ctl_invalid
        or ctl_result == "invalid"
        or (state in ("legacy", "matrix_invalid") and not token_valid)
    )
    return payload


def _has_entry_relogin_creds(cfg: Dict[str, Any]) -> bool:
    """单入口密码重登所需三件套齐全（entry_url + admin 账密）。"""
    return bool(
        str((cfg or {}).get("entry_url") or "").strip()
        and str((cfg or {}).get("admin_username") or "").strip()
        and str((cfg or {}).get("admin_password") or "").strip()
    )


async def probe_controller_auth(cfg: Dict[str, Any]) -> Dict[str, Any]:
    """探测/返回 Controller 认证能力（真实状态 30s 缓存 + 并发单飞；
    unreachable 仅 2s 短缓存，避免一次瞬时抖动把能力锁死 30s）。

    存 Matrix token 被 Controller 拒（``matrix_invalid``）且配了 entry
    admin 账密时，用账密密码重登一次并刷新落盘 token，再以新 token
    重探——重启后 token 过期不再停在 ``matrix_invalid``。重登只做一次
    （失败/新 token 仍被拒都保留原始判定，不循环）；无账密则不重登。
    """
    key = _cache_key(cfg)
    with _cache_lock:
        hit = _controller_auth_cache.get(key)
        if hit and hit[0] > time.monotonic():
            return dict(hit[1])

    async with _get_probe_lock():
        with _cache_lock:
            hit = _controller_auth_cache.get(key)
            if hit and hit[0] > time.monotonic():
                return dict(hit[1])
        payload = await _probe_uncached(cfg)
        if payload.get("state") == "matrix_invalid" and _has_entry_relogin_creds(cfg):
            try:
                from . import entry_auth  # noqa: PLC0415 - 避免模块级循环导入

                session = await entry_auth.ensure_admin_session(cfg, force=True)
            except Exception:  # noqa: BLE001 - 重登异常按原判定报
                session = {}
            if session.get("logged_in"):
                try:
                    from . import config as config_mod  # noqa: PLC0415

                    cfg = config_mod.load_config()
                except Exception:  # noqa: BLE001 - 重载失败用原 cfg 重探
                    pass
                invalidate_controller_auth_cache()
                payload = await _probe_uncached(cfg)
        # 重登可能换了 cfg（token 刷新）→ 缓存键按重探后的 cfg 重算。
        key = _cache_key(cfg)
        ttl = (
            _UNREACHABLE_TTL_SECONDS
            if payload.get("state") == "unreachable"
            else _CACHE_TTL_SECONDS
        )
        with _cache_lock:
            _controller_auth_cache[key] = (time.monotonic() + ttl, payload)
        return dict(payload)


# ── 拨号侧能力探测保证（WB-REGRESSION D3）───────────────────────────────────
# 能力缓存 TTL=30s 原只由前台请求路径刷新（/controller-auth、gateway 透传、
# projects-workflow sweep）；后台 dialer（file-sync 定时轮、worker-status
# sweep）到达时缓存必已过期 → _token_or_none 恒 None → 无凭据裸请求 →
# 后端正确 401 → 自持循环（两容器实测 file-sync 每 5min 永久 401、
# worker-status 静默零扫描）。后台 dialer 拨号前若 token 为空，应调
# ensure_probe_before_dial() 主动探测一次（30s 缓存 + 单飞，不重复拨号）。
_probe_backoff_until = 0.0


async def ensure_probe_before_dial(cfg: Dict[str, Any]) -> str:
    """后台 dialer 侧：无可用 token 时主动执行一次能力探测。

    语义 = probe_controller_auth()（30s 缓存 + 单飞，并发只发一次）；
    探测 unreachable → 退避 60s（窗口内不再直探，避免对死 controller
    每轮拨号）。返回探测后的能力状态（"" = 探测异常）。
    """
    global _probe_backoff_until
    if time.monotonic() < _probe_backoff_until:
        return cached_controller_auth_state(cfg)
    try:
        payload = await probe_controller_auth(cfg)
    except Exception:  # noqa: BLE001 - 探测异常按 unreachable 处理
        payload = {"state": "unreachable"}
    state = str(payload.get("state") or "")
    if state == "unreachable":
        _probe_backoff_until = time.monotonic() + 60.0
    return state


def preferred_controller_token(cfg: Dict[str, Any]) -> Tuple[str, str]:
    """Controller 拨号凭据（唯一策略，身份化）。

 1. 缓存状态 = ``matrix_scoped``（L2/L3 只读会话）→ 恒用会话自己的
    Matrix 访问 token（source ``matrix``）——显式 controller_token（L1
    管理员凭证）不再全局反超、替 L2 会话发请求（L2 团队管理缺陷修复）；
 2. 缓存状态 = ``matrix_l1`` → Matrix 访问 token（Matrix 即管理员）；
 3. 显式配置的管理员 token（config/env，供 L1/legacy 会话）；
 4. 兜底 Matrix 访问 token（旧 Controller 上只读路径可能被接受）。

 返回 (token, source)；source ∈ {"", "config", "env", "matrix"}。
 显式 token 内容非法 → 抛 TokenValidationError（调用方报明确错误）。
 """
    ctl_token, ctl_source = explicit_controller_token(cfg)
    matrix_token = _matrix_token(cfg)
    state = cached_controller_auth_state(cfg)
    if state == "matrix_scoped":
        if matrix_token:
            return matrix_token, "matrix"
        # matrix_scoped 态必有 matrix token（探测据此判定）；防御性回落。
        if ctl_token:
            return ctl_token, ctl_source
        return "", ""
    if state == "matrix_l1" and matrix_token:
        return matrix_token, "matrix"
    if ctl_token:
        return ctl_token, ctl_source
    if matrix_token:
        return matrix_token, "matrix"
    return "", ""


def controller_bearer(cfg: Dict[str, Any]) -> str:
    """Controller 拨号 Bearer 值（唯一兜底策略，P1-4）。

    与 ``preferred_controller_token`` 同策略；显式 token 内容非法
    （``TokenValidationError``，历史配置混入不可见字符）时回落 Matrix
    access token（校验错误由 /config 的 tokenPath 字段显形）。无任何
    凭据 → ""（调用方按既有语义报 401/403/503）。
    """
    try:
        token, _source = preferred_controller_token(cfg)
    except TokenValidationError:
        token = ""
    if token:
        return str(token).strip()
    return str(((cfg.get("matrix") or {}).get("access_token")) or "").strip()
