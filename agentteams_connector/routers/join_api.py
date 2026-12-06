# -*- coding: utf-8 -*-
"""外部纳管 Agent 接入码域（#1681 Phase 1 插件侧契约）。

契约冻结 = 方案与设计/AgentTeams/1.2.6-1.2.9+/17-产品线/外部纳管Agent接入码-
契约冻结-20261201.md「插件侧契约」段：

- POST /join/exchange  body {"code": "JN-…"} = 透传 Controller C-4
  （POST /api/v1/join，无前置鉴权——码即凭证）→ 成功后绑定凭证落本地
  独立文件（chmod 600，不进 config.json → 天然排除在 /config/export
  完整备份之外）→ 返回绑定摘要（matrix password 仅此一次下发，供断线
  重登；永不出日志）。
- GET /join/status = 带本地绑定凭证透传 C-5（Bearer bt-…）。
  本地无绑定凭证 → 200 {"bound": false, "reason": "no_local_binding"}
  （诚实降级，不拨号、不 500）。
- POST /join/revoke = 带本地绑定凭证透传 C-6；成功后清除本地凭证。

管理面（C-1 建 Agent / C-2 发码 / C-3 列码 / C-7 解绑）= L1 插件管理页
小节，走既有 catch-all Controller 透传（CONTROLLER_ALLOWED_PREFIXES 含
/api/，复用现有 admin-token 鉴权链），本域不重复实现。

安全：绑定凭证与 matrix access token/password 属秘密——响应仅经本插件
API 回给本机前端/斜杠命令（同源），不写日志（Authorization/凭证字段
脱敏）；落盘原子写（tmp + os.replace）+ chmod 600。
"""
from __future__ import annotations

import json
import logging
import os
import tempfile
from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import APIRouter, HTTPException

from .. import config as config_mod
from ..router import _ctl_json

logger = logging.getLogger("agentteams_connector.join_api")

# 本地绑定凭证文件（_CONFIG_DIR = SECRET_DIR/agentteams-qwenpaw-workbench，
# 与 config.json 同目录但独立文件 → /config/export 不触碰它；
# 模式同 export_key.json 的「秘密不进主配置」约定）。
_BINDING_PATH = config_mod._CONFIG_DIR / "binding.json"

# 接入码形态门控（JN- 前缀粗筛；Controller 侧哈希比对是权威判定点，
# 插件不校验字符集——防误拨号用，非安全边界）。
_CODE_PREFIX = "JN-"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _atomic_write_binding(payload: Dict[str, Any]) -> None:
    """绑定凭证原子落盘（tmp 同目录 + os.replace + chmod 600）。"""
    directory = _BINDING_PATH.parent
    directory.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".binding-", dir=str(directory))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=2)
        os.chmod(tmp, 0o600)
        os.replace(tmp, str(_BINDING_PATH))
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def _remove_binding() -> None:
    try:
        _BINDING_PATH.unlink()
    except FileNotFoundError:
        pass


def load_local_binding() -> Dict[str, Any]:
    """读本地绑定凭证；无文件/损坏 → {}（不抛——降级判断由调用方做）。"""
    try:
        with open(_BINDING_PATH, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


async def exchange_core(code: str) -> Dict[str, Any]:
    """C-4 兑换核心逻辑（HTTP 路由与 /join 斜杠命令共用）。

    成功 → 落盘绑定凭证 + 返回绑定摘要；Controller 4xx → 原样映射抛
    HTTPException（detail 诚实中文）；传输全败 → 502。
    """
    code = (code or "").strip()
    if not code.startswith(_CODE_PREFIX):
        raise HTTPException(
            status_code=422,
            detail="接入码格式无效（应以 JN- 开头）",
        )
    st, data, _text = await _ctl_json(
        "POST", "/api/v1/join", "", {"code": code}
    )
    if st == 0:
        raise HTTPException(
            status_code=502,
            detail="Controller 不可达（无可用地址或拨号失败）",
        )
    if st == 404:
        raise HTTPException(status_code=404, detail="接入码不存在或已被消费")
    if st == 409:
        raise HTTPException(status_code=409, detail="接入码已被消费（不可重用）")
    if st == 410:
        raise HTTPException(status_code=410, detail="接入码已过期")
    if st == 423:
        raise HTTPException(status_code=423, detail="接入码已被撤销")
    if st >= 400:
        raise HTTPException(status_code=st, detail="Controller 返回 HTTP " + str(st))

    binding_token = str((data or {}).get("bindingToken") or "")
    if not binding_token:
        raise HTTPException(
            status_code=502, detail="Controller 兑换成功但未返回绑定凭证"
        )
    # 落盘本地凭证（含 matrix password = 仅此一次拿到，存本地供断线重登）。
    _atomic_write_binding({
        "bindingToken": binding_token,
        "agent": (data or {}).get("agent") or {},
        "team": str((data or {}).get("team") or ""),
        "matrix": (data or {}).get("matrix") or {},
        "rooms": (data or {}).get("rooms") or [],
        "expiresAt": str((data or {}).get("expiresAt") or ""),
        "boundAt": _now_iso(),
    })
    logger.info(
        "join exchange ok: agent=%s team=%s expiresAt=%s",
        ((data or {}).get("agent") or {}).get("name"),
        (data or {}).get("team"),
        (data or {}).get("expiresAt"),
    )
    return data


async def exchange_http(code: str) -> Dict[str, Any]:
    """POST /join/exchange = exchange_core（路由薄壳）。"""
    return await exchange_core(code)


async def status_http() -> Dict[str, Any]:
    """GET /join/status = 本地凭证在位 → 透传 C-5；不在位 → bound=false。"""
    local = load_local_binding()
    binding_token = str(local.get("bindingToken") or "")
    if not binding_token:
        return {"bound": False, "reason": "no_local_binding"}
    st, data, _text = await _ctl_json("GET", "/api/v1/join/status", binding_token)
    if st == 0:
        raise HTTPException(
            status_code=502,
            detail="Controller 不可达（无可用地址或拨号失败）",
        )
    if st in (401, 403):
        # 凭证已失效（Controller 侧撤销/过期）——诚实回报 + 清本地。
        _remove_binding()
        return {
            "bound": False,
            "reason": "binding_token_invalid",
            "httpStatus": st,
        }
    if st >= 400:
        raise HTTPException(status_code=st, detail="Controller 返回 HTTP " + str(st))
    out = dict(data or {})
    out["bound"] = True
    out["localBoundAt"] = str(local.get("boundAt") or "")
    return out


async def revoke_http(reason: str = "") -> Dict[str, Any]:
    """POST /join/revoke = 本地凭证透传 C-6 → 成功清本地凭证。"""
    local = load_local_binding()
    binding_token = str(local.get("bindingToken") or "")
    if not binding_token:
        raise HTTPException(status_code=409, detail="本地无绑定凭证（未兑换或已撤销）")
    body = {"reason": reason} if reason else {}
    st, data, _text = await _ctl_json(
        "POST", "/api/v1/join/revoke", binding_token, body or None
    )
    if st == 0:
        raise HTTPException(
            status_code=502,
            detail="Controller 不可达（无可用地址或拨号失败）",
        )
    if st >= 400:
        raise HTTPException(status_code=st, detail="Controller 返回 HTTP " + str(st))
    _remove_binding()
    logger.info("join revoke ok: local binding cleared")
    out = dict(data or {})
    out["local_cleared"] = True
    return out


def startup_binding_check() -> None:
    """startup hook（契约「startup hook：绑定态检查」）：

    本地绑定凭证在位 → 异步拨一次 C-5 验活（凭证有效 + Controller 连接
    正常）；结果只记日志（valid → info；失效 → warning + 清本地）。
    无绑定凭证 → 静默返回（大多数 QwenPaw 宿主不是外部纳管 Agent，
    这是正常态不是错误）。
    """
    local = load_local_binding()
    binding_token = str(local.get("bindingToken") or "")
    if not binding_token:
        return
    import asyncio

    async def _probe() -> None:
        try:
            st, data, _text = await _ctl_json(
                "GET", "/api/v1/join/status", binding_token
            )
            if st == 200:
                logger.info(
                    "startup binding check: valid (agent=%s)",
                    ((data or {}).get("agent") or {}).get("name"),
                )
            elif st in (401, 403):
                _remove_binding()
                logger.warning(
                    "startup binding check: binding token invalid "
                    "(HTTP %s); local binding cleared", st
                )
            else:
                logger.warning("startup binding check: controller HTTP %s", st)
        except Exception:  # noqa: BLE001 - 启动钩子绝不打断宿主
            logger.warning("startup binding check failed", exc_info=True)

    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return
    loop.create_task(_probe())


def build_join_router() -> APIRouter:
    """装配 join 域固定路径路由（须在 catch-all 之前注册）。"""
    router = APIRouter()

    @router.post("/join/exchange")
    async def exchange(body: Dict[str, Any]) -> Dict[str, Any]:
        code = str((body or {}).get("code") or "")
        return await exchange_http(code)

    @router.get("/join/status")
    async def status() -> Dict[str, Any]:
        return await status_http()

    @router.post("/join/revoke")
    async def revoke(body: Dict[str, Any] = None) -> Dict[str, Any]:
        reason = str((body or {}).get("reason") or "")
        return await revoke_http(reason)

    return router
