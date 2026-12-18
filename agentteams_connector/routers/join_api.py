# -*- coding: utf-8 -*-
"""外部纳管 Agent 接入码域（#1681 Phase 1 插件侧契约）。

契约冻结 = 方案与设计/AgentTeams/1.2.6-1.2.9+/17-产品线/外部纳管Agent接入码-
契约冻结-20261201.md「插件侧契约」段：

- POST /join/exchange  body {"code": "JN-…"} = 透传 Controller C-4
  （POST /api/v1/join，无前置鉴权——码即凭证）→ 成功后绑定凭证落本地
  独立文件（chmod 600，不进 config.json → 天然排除在 /config/export
  完整备份之外）→ 把返回的 Matrix 凭据写入本机 Agent 的 Matrix 频道
  配置（join_channel）→ 返回绑定摘要（matrix password 仅此一次下发，
  供断线重登；永不出日志，也不进 /join 聊天回复）。
- GET /join/status = 带本地绑定凭证透传 C-5（Bearer bt-…）。
  本地无绑定凭证 → 200 {"bound": false, "reason": "no_local_binding"}
  （诚实降级，不拨号、不 500）。
  另带非秘密显示字段：state=bound|unbound|revoked（撤销/失效后由本地
  binding-state.json 非秘密标记保留）、matrix={userId,homeserverUrl}、
  rooms、channelAgentId；绝不回显 accessToken/password/bindingToken。
- POST /join/revoke = 带本地绑定凭证透传 C-6；成功后清除本地凭证。

管理面（C-1 建 Agent / C-2 发码 / C-3 列码 / C-7 解绑）= L1 插件管理页
小节，走既有 catch-all Controller 透传（CONTROLLER_ALLOWED_PREFIXES 含
/api/，复用现有 admin-token 鉴权链），本域不重复实现。

安全：绑定凭证与 matrix access token/password 属秘密——HTTP 响应只回给
本机前端（同源），斜杠命令只展示脱敏摘要；不写日志（只记 agent/team/
过期时间等非秘密字段）；落盘原子写（tmp + os.replace）+ chmod 600。
"""
from __future__ import annotations

import json
import logging
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import APIRouter, HTTPException

from .. import config as config_mod
from .. import join_channel
from ..router import _ctl_json

logger = logging.getLogger("agentteams_connector.join_api")

# 接入码形态门控（JN- 前缀粗筛；Controller 侧哈希比对是权威判定点，
# 插件不校验字符集——防误拨号用，非安全边界）。
_CODE_PREFIX = "JN-"

_CHANNEL_REASON_TEXT = {
    "host_unavailable": "宿主频道配置接口不可用",
    "incomplete_credentials": "Controller 未返回完整 Matrix 凭据",
    "agent_unavailable": "无法确定本机 Agent",
    "config_write_failed": "写入本机频道配置失败",
}


def _binding_path() -> Path:
    """本地绑定凭证路径（_CONFIG_DIR = SECRET_DIR/agentteams-qwenpaw-workbench）。

    与 config.json 同目录但独立文件 → /config/export 不触碰它；模式同
    export_key.json 的「秘密不进主配置」约定。按当前配置目录动态派生，
    测试或宿主重定向配置目录时绑定文件随之隔离。
    """
    return config_mod._CONFIG_DIR / "binding.json"


def _state_path() -> Path:
    """Non-secret binding-state marker next to the binding credential.

    The binding file disappears on revoke/invalid-token cleanup, but the UI
    still needs to distinguish "never joined / local credential removed"
    (unbound) from "revoked" (explicitly revoked or rejected by the
    controller). This marker only carries the state name and a timestamp,
    never a token, password or Matrix credential.
    """
    return config_mod._CONFIG_DIR / "binding-state.json"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _atomic_write_binding(payload: Dict[str, Any]) -> None:
    """绑定凭证原子落盘（tmp 同目录 + os.replace + chmod 600）。"""
    path = _binding_path()
    directory = path.parent
    directory.mkdir(parents=True, exist_ok=True)
    try:
        os.chmod(directory, 0o700)
    except OSError:
        pass
    fd, tmp = tempfile.mkstemp(prefix=".binding-", dir=str(directory))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=2)
        os.chmod(tmp, 0o600)
        os.replace(tmp, str(path))
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def _remove_binding() -> None:
    try:
        _binding_path().unlink()
    except FileNotFoundError:
        pass


def _write_binding_state(state: str) -> None:
    """Persist a non-secret binding state marker (atomic, chmod 600)."""
    path = _state_path()
    directory = path.parent
    directory.mkdir(parents=True, exist_ok=True)
    payload: Dict[str, Any] = {"state": state, "updatedAt": _now_iso()}
    if state == "revoked":
        payload["revokedAt"] = payload["updatedAt"]
    fd, tmp = tempfile.mkstemp(prefix=".binding-state-", dir=str(directory))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=2)
        os.chmod(tmp, 0o600)
        os.replace(tmp, str(path))
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        # State marker is a UI convenience; never fail binding cleanup over it.
        logger.warning("binding state marker write failed: %s", state)


def _read_binding_state() -> Dict[str, Any]:
    try:
        with open(_state_path(), "r", encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def _clear_binding_state() -> None:
    try:
        _state_path().unlink()
    except FileNotFoundError:
        pass


def load_local_binding() -> Dict[str, Any]:
    """读本地绑定凭证；无文件/损坏 → {}（不抛——降级判断由调用方做）。"""
    try:
        with open(_binding_path(), "r", encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def _normalize_join_payload(data: Any) -> Dict[str, Any]:
    """Expose team/role at the top level for both exchange and status."""
    out = dict(data) if isinstance(data, dict) else {}
    agent = out.get("agent")
    agent = agent if isinstance(agent, dict) else {}
    for key in ("team", "role"):
        value = out.get(key)
        if isinstance(value, str) and value.strip():
            out[key] = value
            continue
        fallback = agent.get(key)
        out[key] = str(fallback or "")
    return out


def _clear_local_binding(local: Dict[str, Any]) -> Dict[str, Any]:
    """Clear the local channel identity, then the binding file."""
    matrix = local.get("matrix")
    matrix = matrix if isinstance(matrix, dict) else {}
    expected_user_id = str(
        matrix.get("userId") or matrix.get("user_id") or ""
    ).strip()
    try:
        result = join_channel.clear_matrix_channel(
            agent_id=str(local.get("channelAgentId") or ""),
            expected_user_id=expected_user_id,
        )
    except Exception as exc:  # noqa: BLE001 - never keep a dead binding
        logger.warning(
            "join channel clear failed unexpectedly: %s", type(exc).__name__
        )
        result = {"cleared": False, "reason": "unexpected_error"}
    _remove_binding()
    _write_binding_state("revoked")
    return result


def _safe_local_identity(local: Dict[str, Any]) -> Dict[str, Any]:
    """Return only non-secret local identity fields for the frontend.

    The binding file also holds the Matrix access token/password and the
    opaque binding token. Those must never be echoed back by the status
    endpoint; the panel only needs the local Matrix account, homeserver and
    joined-room list.
    """
    matrix = local.get("matrix")
    matrix = matrix if isinstance(matrix, dict) else {}
    out: Dict[str, Any] = {}
    user_id = str(matrix.get("userId") or matrix.get("user_id") or "").strip()
    homeserver = str(
        matrix.get("homeserverUrl") or matrix.get("homeserver") or ""
    ).strip()
    if user_id or homeserver:
        out["matrix"] = {}
        if user_id:
            out["matrix"]["userId"] = user_id
        if homeserver:
            out["matrix"]["homeserverUrl"] = homeserver
    rooms = local.get("rooms")
    if isinstance(rooms, list):
        out["rooms"] = [str(room) for room in rooms if str(room)]
    channel_agent = str(local.get("channelAgentId") or "").strip()
    if channel_agent:
        out["channelAgentId"] = channel_agent
    return out


def format_join_reply(result: Dict[str, Any]) -> str:
    """Render a secret-free /join chat summary for the slash command."""
    data = _normalize_join_payload(result)
    agent = data.get("agent")
    agent = agent if isinstance(agent, dict) else {}
    matrix = data.get("matrix")
    matrix = matrix if isinstance(matrix, dict) else {}
    rooms = data.get("rooms")
    rooms = rooms if isinstance(rooms, list) else []
    lines = [
        "✅ 兑换成功，已以外部纳管 Agent 身份绑定 AgentTeams：",
        f"  Agent：{agent.get('name')}（{agent.get('id')}）",
        f"  团队：{data.get('team') or '—'}    角色："
        f"{data.get('role') or agent.get('role') or '—'}",
        f"  Matrix 账号：{matrix.get('userId') or matrix.get('user_id') or '—'}",
        "  Homeserver："
        + str(matrix.get("homeserverUrl") or matrix.get("homeserver") or "—"),
        f"  加入房间：{len(rooms)} 个",
        f"  绑定凭证有效期至：{data.get('expiresAt') or '—'}",
    ]
    channel = data.get("localChannel")
    if isinstance(channel, dict):
        if channel.get("applied"):
            target = str(channel.get("agentId") or "").strip()
            suffix = f"（Agent：{target}）" if target else ""
            lines.append(f"  本机 Matrix 频道：已配置{suffix}")
        else:
            reason = str(channel.get("reason") or "apply_failed")
            lines.append(
                "  本机 Matrix 频道：未自动配置（"
                + _CHANNEL_REASON_TEXT.get(reason, "请检查 QwenPaw 频道配置")
                + "）"
            )
    lines.extend(
        [
            "",
            "Matrix 凭据已保存到本地安全存储，不在此消息中显示；"
            "下次启动将自动检查绑定态。",
        ]
    )
    return "\n".join(lines)


async def exchange_core(
    code: str, agent_id: Optional[str] = None
) -> Dict[str, Any]:
    """C-4 兑换核心逻辑（HTTP 路由与 /join 斜杠命令共用）。

    成功 → 落盘绑定凭证 + 把 Matrix 凭据写入本机 Agent 的 Matrix 频道 +
    返回绑定摘要；Controller 4xx → 原样映射抛 HTTPException（detail
    诚实中文）；传输全败 → 502。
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

    data = _normalize_join_payload(data)
    binding_token = str(data.get("bindingToken") or "")
    if not binding_token:
        raise HTTPException(
            status_code=502, detail="Controller 兑换成功但未返回绑定凭证"
        )
    agent = data.get("agent")
    agent = agent if isinstance(agent, dict) else {}
    matrix = data.get("matrix")
    matrix = matrix if isinstance(matrix, dict) else {}
    rooms = data.get("rooms")
    rooms = rooms if isinstance(rooms, list) else []
    target_agent_id = join_channel.resolve_agent_id(agent_id)

    # 落盘本地凭证（含 matrix password = 仅此一次拿到，存本地供断线重登）。
    _atomic_write_binding({
        "bindingToken": binding_token,
        "agent": agent,
        "team": str(data.get("team") or ""),
        "role": str(data.get("role") or ""),
        "matrix": matrix,
        "rooms": rooms,
        "expiresAt": str(data.get("expiresAt") or ""),
        "boundAt": _now_iso(),
        "channelAgentId": target_agent_id,
    })
    # A fresh exchange supersedes any previous revoked/unbound marker.
    _clear_binding_state()

    channel_result = join_channel.apply_matrix_credentials(
        matrix, agent_id=target_agent_id or agent_id
    )
    if not channel_result.get("applied"):
        logger.warning(
            "join local channel not applied: agent=%s reason=%s",
            target_agent_id or "-",
            channel_result.get("reason"),
        )

    logger.info(
        "join exchange ok: agent=%s team=%s expiresAt=%s",
        agent.get("name"),
        data.get("team"),
        data.get("expiresAt"),
    )
    out = dict(data)
    out["localChannel"] = channel_result
    return out


async def exchange_http(
    code: str, agent_id: Optional[str] = None
) -> Dict[str, Any]:
    """POST /join/exchange = exchange_core（路由薄壳）。"""
    return await exchange_core(code, agent_id=agent_id)


async def status_http() -> Dict[str, Any]:
    """GET /join/status = 本地凭证在位 → 透传 C-5；不在位 → bound=false。"""
    local = load_local_binding()
    binding_token = str(local.get("bindingToken") or "")
    if not binding_token:
        marker = _read_binding_state()
        out: Dict[str, Any] = {
            "bound": False,
            "reason": "no_local_binding",
            "state": str(marker.get("state") or "unbound"),
        }
        if marker.get("revokedAt"):
            out["revokedAt"] = str(marker["revokedAt"])
        return out
    st, data, _text = await _ctl_json("GET", "/api/v1/join/status", binding_token)
    if st == 0:
        raise HTTPException(
            status_code=502,
            detail="Controller 不可达（无可用地址或拨号失败）",
        )
    if st in (401, 403):
        # 凭证已失效（Controller 侧撤销/unbind/过期）——诚实回报 + 清本地
        # 绑定与本机 Matrix 频道身份。
        _clear_local_binding(local)
        return {
            "bound": False,
            "reason": "binding_token_invalid",
            "httpStatus": st,
            "state": "revoked",
        }
    if st >= 400:
        raise HTTPException(status_code=st, detail="Controller 返回 HTTP " + str(st))
    out = _normalize_join_payload(data)
    out["bound"] = True
    out["state"] = "bound"
    out["localBoundAt"] = str(local.get("boundAt") or "")
    out.update(_safe_local_identity(local))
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
    channel_result = _clear_local_binding(local)
    logger.info(
        "join revoke ok: local binding cleared (channel cleared=%s)",
        bool(channel_result.get("cleared")),
    )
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
                _clear_local_binding(local)
                logger.warning(
                    "startup binding check: binding token invalid "
                    "(HTTP %s); local binding cleared", st
                )
            else:
                logger.warning("startup binding check: controller HTTP %s", st)
        except Exception as exc:  # noqa: BLE001 - 启动钩子绝不打断宿主
            # 只记异常类型：避免把可能含凭据的异常值写进日志。
            logger.warning(
                "startup binding check failed: %s", type(exc).__name__
            )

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
        agent_id = str((body or {}).get("agentId") or "")
        return await exchange_http(code, agent_id=agent_id or None)

    @router.get("/join/status")
    async def status() -> Dict[str, Any]:
        return await status_http()

    @router.post("/join/revoke")
    async def revoke(body: Dict[str, Any] = None) -> Dict[str, Any]:
        reason = str((body or {}).get("reason") or "")
        return await revoke_http(reason)

    return router
