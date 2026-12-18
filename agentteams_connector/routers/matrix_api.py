from __future__ import annotations

import asyncio
import json
import urllib.parse

from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from .. import config as config_mod, matrix_client, selfcheck
from ..dial_gate import GatedAsyncClient
from ..router import (
    DmRequest,
    LoginRequest,
    NotifyRequest,
    SearchRequest,
    _headers_for,
    _json_dumps,
    _mark_working,
    _ordered_addresses,
    _parse_docker_stream,
    _pick_address,
    _pinned_note,
    _rooms_cache,
    _rooms_cache_lock,
    _token_or_none,
    invalidate_data_caches,
    logger,
)


async def _registered_leader_dm_room(cfg: Dict[str, Any], target_mxid: str) -> str:
    """Controller-registered Leader DM room for *target_mxid* (or "").

    Queries GET /api/v1/teams on the controller and matches the target
    localpart against each team leaderName. The registered
    leaderDMRoomID is the authoritative intake room: task registration
    from an ad-hoc DM room fails on the controller side (403 "task
    source or Leader route unavailable"), so reusing the registered
    room is the only DM surface where task dispatch works. Any lookup
    failure returns "" and the caller degrades to the legacy
    create_dm path.
    """
    localpart = (target_mxid or "").lstrip("@").split(":", 1)[0] or ""
    if not localpart:
        return ""
    try:
        matrix_cfg = cfg.get("matrix") or {}
        ctl_token = _token_or_none(cfg) or ""
        headers: Dict[str, str] = {}
        if ctl_token:
            headers["Authorization"] = f"Bearer {ctl_token}"
        elif (matrix_cfg.get("access_token") or "").strip():
            headers["Authorization"] = (
                f"Bearer {matrix_cfg.get('access_token')}"
            )
        base_urls = _ordered_addresses(cfg, "controller")
        if not base_urls:
            return ""
        for base in base_urls:
            url = f"{base.rstrip('/')}/api/v1/teams"
            try:
                async with GatedAsyncClient(timeout=15.0, verify=False) as client:
                    resp = await client.get(
                        url,
                        headers=_headers_for(cfg, "controller", base, headers),
                    )
            except Exception:  # noqa: BLE001 - try the next address
                continue
            if resp.status_code != 200:
                continue
            try:
                payload = resp.json() or {}
            except Exception:  # noqa: BLE001
                continue
            teams = payload.get("teams") if isinstance(payload, dict) else None
            if not isinstance(teams, list):
                continue
            for t in teams:
                if not isinstance(t, dict):
                    continue
                if str(t.get("leaderName") or "") == localpart:
                    return str(t.get("leaderDMRoomID") or "")
            return ""
    except Exception:  # noqa: BLE001 - degrade to legacy create_dm path
        return ""
    return ""
class MatrixAvatarRequest(BaseModel):
    """当前账号头像设置（content_uri = /matrix/upload 返回的 mxc:// 地址）。"""

    content_uri: str = ""


class MarkReadRequest(BaseModel):
    """已读回执请求体。

    必须定义在模块级：`from __future__ import annotations` 下，FastAPI 用
    `get_type_hints`（模块 globals）解析注解；函数内局部类解析不到，会把
    `req` 当成必填 query 参数 → 正常 JSON body 反被 422。"""

    room_id: str = ""
    event_id: str = ""
    room_ids: List[str] = []


# 头像上传约束（对齐 Dashboard：#400 / 2MB / 4 种图片类型）。
_MAX_AVATAR_BYTES = 2 * 1024 * 1024
_AVATAR_TYPES = {
    "image/png": (b"\x89PNG\r\n\x1a\n",),
    "image/jpeg": (b"\xff\xd8\xff",),
    "image/gif": (b"GIF87a", b"GIF89a"),
    "image/webp": (b"RIFF",),
}


def _avatar_magic_ok(content_type: str, data: bytes) -> bool:
    """头像字节魔数粗校验（防「改扩展名/声明类型」的伪装上传）。"""
    if content_type == "image/webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return any(data.startswith(sig) for sig in _AVATAR_TYPES.get(content_type, ()))


def _validate_avatar_upload(content_type: str, data: bytes) -> None:
    """头像上传约束（类型 / 2MB / 魔数）；不满足抛 400/413。"""
    ctype = content_type.split(";", 1)[0].strip().lower()
    if ctype not in _AVATAR_TYPES:
        raise HTTPException(
            status_code=400, detail="头像仅支持 PNG/JPEG/WebP/GIF 图片"
        )
    if len(data) > _MAX_AVATAR_BYTES:
        raise HTTPException(status_code=413, detail="头像图片不能超过 2MB")
    if not _avatar_magic_ok(ctype, data):
        raise HTTPException(status_code=400, detail="头像图片内容与文件类型不符")


def _matrix_self_target() -> tuple[Dict[str, Any], str, Dict[str, str]]:
    """当前配置的 Matrix 自身请求目标（cfg / base / headers），未登录抛错。"""
    cfg = config_mod.load_config()
    homeserver = _pick_address(cfg, "matrix")
    token = (cfg.get("matrix") or {}).get("access_token") or ""
    if not homeserver:
        raise HTTPException(status_code=502, detail="未配置 Matrix 地址")
    if not token:
        raise HTTPException(status_code=401, detail="未登录，请先在配置页登录")
    base = homeserver.rstrip("/")
    headers = _headers_for(
        cfg, "matrix", homeserver, {"Authorization": f"Bearer {token}"}
    )
    return cfg, base, headers


async def _matrix_self_user_id(client: Any, base: str, headers: Dict[str, str]) -> str:
    """用当前 token 调 whoami，得到本人 userId（只能改自己的资料）。"""
    w = await client.get(
        f"{base}/_matrix/client/v3/account/whoami", headers=headers
    )
    if w.status_code != 200:
        raise HTTPException(
            status_code=401 if w.status_code == 401 else 502,
            detail=f"Matrix 身份读取失败 HTTP {w.status_code}",
        )
    user_id = str((w.json() or {}).get("user_id") or "")
    if not user_id:
        raise HTTPException(status_code=502, detail="Matrix 未返回 user_id")
    return user_id


def build_matrix_router() -> APIRouter:
    """matrix 域子路由（build_router 原段逐字搬移）。"""
    router = APIRouter()
    @router.get("/teams/rooms")
    # 【历史替代，勿删】实时聚合版；现役用 /teams/sync（缓存+force）。排查缓存问题时的对照端点。
    async def teams_rooms() -> Dict[str, Any]:
        """Aggregated room list: joined_rooms + name + members per room.

 Concurrent with a semaphore (58 rooms serial ≈ minutes → concurrent
 ≈ seconds). Falls back to a DM-style name when a room has no
 m.room.name. Uses the cached working homeserver.
 """
        import asyncio
        import time as time_mod

        started = time_mod.time()
        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        user_id = (matrix_cfg.get("user_id") or "").strip()
        homeserver = _pick_address(cfg, "matrix")
        if not homeserver:
            raise HTTPException(status_code=502, detail="未配置 Matrix 地址")
        if not token:
            raise HTTPException(status_code=401, detail="未登录，请先在配置页登录")

        try:
            # 上游调用 async 化 + 4s deadline（原实现同步 httpx 20s 超时；
            # 叠加逐房 members 同步拨号经 8 槽闸门串行化，76 房实测 21.9s，
            # 退化时远超 120s——本次修复的根因）。
            async with GatedAsyncClient(timeout=4.0, verify=False) as client:
                resp = await client.get(
                    f"{homeserver.rstrip('/')}/_matrix/client/v3/joined_rooms",
                    headers=_headers_for(cfg, "matrix", homeserver,
                        {"Authorization": f"Bearer {token}"}),
                )
            if resp.status_code >= 400:
                raise matrix_client.MatrixError(
                    f"joined_rooms HTTP {resp.status_code}"
                )
            rooms = resp.json().get("joined_rooms") or []
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=502,
                detail=f"{selfcheck._classify_error(exc)}{_pinned_note(cfg)}",
            ) from exc

        logger.info(
            "teams/rooms: %d rooms on %s",
            len(rooms),
            homeserver,
        )

        # 并发 12（×2 请求/房 = 24，恰为 GatedAsyncClient 总闸上限）。
        sem = asyncio.Semaphore(12)

        async def _room_info(room_id: str) -> Dict[str, Any]:
            entry: Dict[str, Any] = {
                "room_id": room_id,
                "name": "",
                "members": {},
                "member_count": 0,
                "name_fallback": False,
            }
            # 单房两往返（成员 + 房名）并发——原串行 2×RTT/房，
            # 75 房叠加 WAN 实测 11.3s。best-effort 容错与日志语义不变。
            async def _members() -> None:
                try:
                    # 同步拨号改 async + 4s deadline：原 to_thread 路径经
                    # sync_dial_slot（8 槽）串行化，是 76 房 21.9s 的主因。
                    async with GatedAsyncClient(timeout=4.0, verify=False) as client:
                        resp = await client.get(
                            f"{homeserver.rstrip('/')}/_matrix/client/v3/rooms/{room_id}/joined_members",
                            headers=_headers_for(cfg, "matrix", homeserver,
                                {"Authorization": f"Bearer {token}"}),
                        )
                    if resp.status_code != 200:
                        raise RuntimeError(
                            f"joined_members HTTP {resp.status_code}"
                        )
                    joined = resp.json().get("joined") or {}
                    entry["members"] = joined
                    entry["member_count"] = len(joined)
                except Exception as exc:  # noqa: BLE001 - best-effort
                    logger.warning(
                        "teams/rooms: joined_members failed for %s: %s",
                        room_id,
                        exc,
                    )

            async def _name() -> None:
                try:
                    async with GatedAsyncClient(timeout=4.0, verify=False) as client:
                        resp = await client.get(
                            f"{homeserver.rstrip('/')}/_matrix/client/v3/rooms/{room_id}/state/m.room.name",
                            headers=_headers_for(cfg, "matrix", homeserver,
                                {"Authorization": f"Bearer {token}"}),
                        )
                    if resp.status_code == 200:
                        entry["name"] = (resp.json().get("name") or "").strip() or ""
                except Exception as exc:  # noqa: BLE001 - best-effort
                    logger.debug(
                        "teams/rooms: name lookup failed for %s: %s",
                        room_id,
                        exc,
                    )

            async with sem:
                await asyncio.gather(_members(), _name())
            if not entry["name"]:
                others = [
                    (m.get("display_name") or uid)
                    for uid, m in entry["members"].items()
                    if uid != user_id
                ]
                entry["name"] = "、".join(others[:3]) or "（空房间）"
                entry["name_fallback"] = True
            return entry

        # 端点整体 deadline 10s：超时取消未完成任务、返回已完成的部分
        # 结果（best-effort 语义与原 best-effort 容错一致，但端点整体有界：
        # 最坏 4s(joined_rooms) + 10s(fanout) ≈ 14s << 120s）。
        tasks = [asyncio.create_task(_room_info(r)) for r in rooms]
        done, pending = await asyncio.wait(tasks, timeout=10.0)
        for t in pending:
            t.cancel()
        result: List[Dict[str, Any]] = []
        for t in done:
            try:
                result.append(t.result())
            except Exception as exc:  # noqa: BLE001 - 单房失败不拖垮整体
                logger.warning("teams/rooms: room task failed: %s", exc)
        if pending:
            logger.warning(
                "teams/rooms: 10s deadline reached, %d/%d rooms incomplete "
                "(partial results returned)",
                len(pending),
                len(rooms),
            )

        all_members: Dict[str, Dict[str, Any]] = {}
        for entry in result:
            # Only group rooms (>2 members) contribute to the Worker tree —
            # DM contacts are not team Workers.
            if entry["member_count"] > 2:
                for mxid, profile in entry["members"].items():
                    if mxid not in all_members:
                        all_members[mxid] = profile if isinstance(profile, dict) else {}

        result.sort(key=lambda r: (r["name_fallback"], r["name"]))
        # Worker-dimension groups for the SpawnTree view (design):
        # Leader and Workers are all Workers; spawn lists stay empty until
        # the spawn endpoint merges (adapter swaps the data source).
        from .. import spawn_tree as spawn_tree_mod

        worker_groups = spawn_tree_mod.build_worker_groups(all_members, user_id)
        elapsed = time_mod.time() - started
        logger.info(
            "teams/rooms: done %d rooms / %d workers in %.1fs",
            len(result),
            len(worker_groups),
            elapsed,
        )
        return {
            "ok": True,
            "rooms": result,
            "user_id": user_id,
            "worker_groups": worker_groups,
            "elapsed": round(elapsed, 1),
        }

    @router.post("/matrix/upload")
    async def matrix_upload(request: Request) -> Dict[str, Any]:
        """文件上传：multipart form → Matrix media upload → 返回 content_uri。

 用户向房间发文件/图片的反向交付通道（先上传拿 mxc，再发 m.file/m.image）。
 """
        import urllib.parse as _up

        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        homeserver = _pick_address(cfg, "matrix")
        if not homeserver:
            raise HTTPException(status_code=502, detail="未配置 Matrix 地址")
        if not token:
            raise HTTPException(status_code=401, detail="未登录，请先在配置页登录")

        try:
            form = await request.form()
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=400, detail="需要 multipart 表单（file 字段）"
            ) from exc
        file_obj = form.get("file")
        if file_obj is None:
            raise HTTPException(status_code=400, detail="缺少 file 字段")
        data = await file_obj.read()
        if not data:
            raise HTTPException(status_code=400, detail="文件为空")
        filename = (file_obj.filename or "file").strip() or "file"
        content_type = file_obj.content_type or "application/octet-stream"
        purpose = str(form.get("purpose") or "").strip().lower()
        if purpose == "avatar":
            _validate_avatar_upload(content_type, data)

        url = (
            f"{homeserver.rstrip('/')}/_matrix/media/v3/upload"
            f"?filename={_up.quote(filename, safe='')}"
        )
        try:
            async with GatedAsyncClient(timeout=60.0, verify=False) as client:
                resp = await client.post(
                    url,
                    content=data,
                    headers=_headers_for(
                        cfg, "matrix", homeserver,
                        {
                            "Authorization": f"Bearer {token}",
                            "Content-Type": content_type,
                        },
                    ),
                )
            if resp.status_code != 200:
                raise HTTPException(
                    status_code=502,
                    detail=f"Matrix 上传失败 HTTP {resp.status_code}",
                )
            payload = resp.json()
            content_uri = payload.get("content_uri") or ""
            if not content_uri:
                raise HTTPException(status_code=502, detail="Matrix 未返回 content_uri")
            return {"ok": True, "content_uri": content_uri, "filename": filename}
        except HTTPException:
            raise
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=502,
                detail=f"{selfcheck._classify_error(exc)}{_pinned_note(cfg)}",
            ) from exc

    @router.get("/matrix/profile/me")
    async def matrix_profile_me() -> Dict[str, Any]:
        """当前 Matrix 账号资料（whoami + profile）：显示名与头像 mxc 地址。"""
        cfg, base, headers = _matrix_self_target()
        try:
            async with GatedAsyncClient(timeout=15.0, verify=False) as client:
                user_id = await _matrix_self_user_id(client, base, headers)
                p = await client.get(
                    f"{base}/_matrix/client/v3/profile/"
                    f"{urllib.parse.quote(user_id, safe='')}",
                    headers=headers,
                )
                if p.status_code == 404:
                    return {"user_id": user_id, "display_name": "", "avatar_url": ""}
                if p.status_code != 200:
                    raise HTTPException(
                        status_code=502,
                        detail=f"Matrix 资料读取失败 HTTP {p.status_code}",
                    )
                data = p.json() or {}
                return {
                    "user_id": user_id,
                    "display_name": str(data.get("display_name") or ""),
                    "avatar_url": str(data.get("avatar_url") or ""),
                }
        except HTTPException:
            raise
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=502,
                detail=f"{selfcheck._classify_error(exc)}{_pinned_note(cfg)}",
            ) from exc

    @router.put("/matrix/profile/avatar")
    async def matrix_profile_avatar(req: MatrixAvatarRequest) -> Dict[str, Any]:
        """设置当前 Matrix 账号头像（content_uri 需先经受校验的 /matrix/upload 上传）。"""
        content_uri = (req.content_uri or "").strip()
        if not content_uri.startswith("mxc://") or len(content_uri) <= 6:
            raise HTTPException(status_code=400, detail="content_uri 必须是 mxc:// 地址")
        cfg, base, headers = _matrix_self_target()
        try:
            async with GatedAsyncClient(timeout=15.0, verify=False) as client:
                user_id = await _matrix_self_user_id(client, base, headers)
                put = await client.put(
                    f"{base}/_matrix/client/v3/profile/"
                    f"{urllib.parse.quote(user_id, safe='')}/avatar_url",
                    headers={**headers, "Content-Type": "application/json"},
                    json={"avatar_url": content_uri},
                )
                if put.status_code != 200:
                    raise HTTPException(
                        status_code=502,
                        detail=f"Matrix 头像设置失败 HTTP {put.status_code}",
                    )
                return {"ok": True, "avatar_url": content_uri}
        except HTTPException:
            raise
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=502,
                detail=f"{selfcheck._classify_error(exc)}{_pinned_note(cfg)}",
            ) from exc

    @router.get("/docker-logs/{component}")
    async def docker_logs(component: str, tail: int = 300) -> Dict[str, Any]:
        """组件日志：经 Controller Docker API 反向代理拉容器日志并解析。

 上游：Controller /docker/v1.41/containers/{name}/logs（http.go L145
 Docker API 代理）。docker 流 = 8 字节头（type+size）+ payload，
 在此解析成行列表（dashboard 同款 parseDockerLogs 逻辑）。
 """
        import httpx as _httpx

        cfg = config_mod.load_config()
        ctl_token = _token_or_none(cfg)
        matrix_cfg = cfg.get("matrix") or {}
        headers: Dict[str, str] = {}
        if ctl_token:
            headers["Authorization"] = f"Bearer {ctl_token}"
        elif (matrix_cfg.get("access_token") or "").strip():
            headers["Authorization"] = f"Bearer {matrix_cfg.get('access_token')}"
        # 组件名 → 容器名（dashboard resolveContainerName 同款映射）。
        container = {
            "controller": "agentteams-controller",
            "manager": "agentteams-manager",
            "matrix": "agentteams-controller",
            "minio": "agentteams-controller",
            "higress": "agentteams-controller",
        }.get(component, component)
        # 容器名白名单：仅字母数字._-（防注入）。
        import re as _re
        if not _re.match(r"^[A-Za-z0-9][A-Za-z0-9._-]*$", container):
            raise HTTPException(status_code=400, detail="非法组件名")

        # path 与 query 分离：quote 只编码 path（safe 不含 ? & =），
        # query string 原样拼接——否则 ?stdout=1 会被编码成 %3F... 塞进 path。
        raw_path = f"/docker/v1.41/containers/{container}/logs"
        query_string = (
            f"?stdout=1&stderr=1&timestamps=1&tail={max(1, min(int(tail), 2000))}"
        )
        encoded = __import__("urllib.parse", fromlist=["quote"]).quote(
            raw_path, safe="/._-~"
        )
        base_urls = _ordered_addresses(cfg, "controller")
        if not base_urls:
            raise HTTPException(status_code=502, detail="未配置 Controller 地址")
        last_error = "无可用地址"
        for base in base_urls:
            target = f"{base.rstrip('/')}{encoded}{query_string}"
            try:
                # （14.17 「运行日志 HTTP 502: Docker API
                # 401」根因）：该端点漏在 14.3 的 _headers_for 覆盖凭据修复面
                # 外——外网固定档（address_mode=wan）经公网网关时只发 Bearer，
                # 网关 Basic 门拒收 → 401 → 本端点转 502。其余 15+ 拨号点早已
                # 逐地址走 _headers_for（该地址配了覆盖凭据则替换 Authorization，
                # 未配则原样 Bearer）；此处补上，全族一致。
                async with GatedAsyncClient(timeout=30.0, verify=False) as client:
                    resp = await client.get(
                        target, headers=_headers_for(cfg, "controller", base, headers)
                    )
                if resp.status_code == 401 and not ctl_token:
                    raise HTTPException(
                        status_code=401,
                        detail="查看日志需要 Controller 管理员 token（配置页填写）",
                    )
                if resp.status_code != 200:
                    # 透传上游响应体前 200 字（诊断 500/403 根因用）。
                    body_preview = ""
                    try:
                        body_preview = (resp.text or "")[:200]
                    except Exception:  # noqa: BLE001
                        body_preview = ""
                    raise HTTPException(
                        status_code=502,
                        detail=(
                            f"Docker API {resp.status_code}"
                            + (f"：{body_preview}" if body_preview else "")
                        ),
                    )
                _mark_working("controller", base)
                lines = _parse_docker_stream(resp.content, component)
                return {
                    "ok": True,
                    "component": component,
                    "container": container,
                    "lines": lines,
                }
            except HTTPException:
                raise
            except Exception as exc:  # noqa: BLE001
                last_error = selfcheck._classify_error(exc)
        raise HTTPException(
            status_code=502, detail=f"日志拉取失败：{last_error}{_pinned_note(cfg)}"
        )

    @router.post("/dm")
    async def open_dm(req: DmRequest) -> Dict[str, Any]:
        """Open (create-or-reuse) a DM room with a team member.

 Body: {user: target MXID or bare localpart, name?, topic?}.
 name/topic 透传 create_dm——建房即命名（无名空房间根因修复）。
 """
        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        homeserver = _pick_address(cfg, "matrix")
        if not homeserver:
            raise HTTPException(status_code=502, detail="未配置 Matrix 地址")
        if not token:
            raise HTTPException(status_code=401, detail="未登录，请先在配置页登录")

        target = req.user.strip()
        if not target.startswith("@"):
            # Bare localpart → construct MXID with the server part of the
            # configured user (same homeserver).
            me = (matrix_cfg.get("user_id") or "").strip()
            server = me.split(":", 1)[1] if ":" in me else ""
            if not server:
                raise HTTPException(
                    status_code=400, detail="无法确定 homeserver 域名，请填完整 MXID"
                )
            target = f"@{target}:{server}"
        # Registered Leader DM lookup (root-cause fix of the 403
        # family): when the target is a team leader with a
        # controller-registered DM room, reuse it directly
        # (created=False) instead of spawning an ad-hoc room. Ad-hoc
        # DM rooms cannot register tasks controller-side (403 "task
        # source or Leader route unavailable"); the registered room
        # is the intake surface. Lookup failure degrades to the
        # legacy create_dm path below.
        registered_room = await _registered_leader_dm_room(cfg, target)
        if registered_room:
            return {
                "ok": True,
                "target": target,
                "room_id": registered_room,
                "created": False,
            }

        try:
            # to_thread（同步 httpx，最长 20s）。
            result = await asyncio.to_thread(
                matrix_client.create_dm,
                homeserver,
                token,
                target,
                req.name or "",
                req.topic or "",
            )
        except matrix_client.MatrixError as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=502,
                detail=f"{selfcheck._classify_error(exc)}{_pinned_note(cfg)}",
            ) from exc
        return {"ok": True, "target": target, **result}

    @router.get("/matrix/member/messages")
    async def member_messages(
        roomId: str,
        sender: str,
        limit: int = 5,
        maxPages: int = 6,
    ) -> Dict[str, Any]:
        """成员最近消息（成员详情卡）：/messages 翻页按 sender 过滤。

 Matrix /search 的 filter.senders 虽有效（实测 Tuwunel），但
 search_term 必须命中正文（AND 语义）——无法表达"该成员全部最近
 消息"。改用 /messages dir=b 逐页扫（每页 50，最多 maxPages 页），
 收集该 sender 的 m.room.message 直到 limit 条。语义准确且复用
 已验证的 messages 端点。
 """
        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        homeservers = _ordered_addresses(cfg, "matrix")
        if not homeservers:
            raise HTTPException(status_code=502, detail="未配置 Matrix 地址")
        if not token:
            raise HTTPException(status_code=401, detail="未登录，请先在配置页登录")

        limit = max(1, min(int(limit), 20))
        # 上限 10→5 页。limit≤20 条
        # 散在 500+ 条之外=该成员在此房近乎沉默，抽屉价值低；5 页
        # （250 条）覆盖正常场景，省最坏 5×~250KB 上游拨号。
        max_pages = max(1, min(int(maxPages), 5))
        import urllib.parse as _urlparse_mod

        found: List[Dict[str, Any]] = []
        from_token = ""
        last_error = "无可用地址"
        for page in range(max_pages):
            params = {
                "dir": "b",
                "limit": "50",
                # 只要 message 事件。
                "filter": '{"types":["m.room.message"]}',
            }
            if from_token:
                params["from"] = from_token
            qs = _urlparse_mod.urlencode(params)
            raw_path = (
                f"/_matrix/client/v3/rooms/{_urlparse_mod.quote(roomId, safe='')}"
                f"/messages?{qs}"
            )
            payload: Optional[Dict[str, Any]] = None
            for hs in homeservers:
                try:
                    async with GatedAsyncClient(
                        timeout=12.0, verify=False
                    ) as client:
                        resp = await client.get(
                            f"{hs.rstrip('/')}{raw_path}",
                            headers=_headers_for(cfg, "matrix", hs,
                                {"Authorization": f"Bearer {token}"}),
                        )
                    if resp.status_code >= 400:
                        raise matrix_client.MatrixError(
                            f"Matrix GET /messages -> {resp.status_code}: "
                            f"{resp.text[:200]}"
                        )
                    payload = resp.json()
                    _mark_working("matrix", hs)
                    break
                except matrix_client.MatrixError as exc:
                    raise HTTPException(
                        status_code=502, detail=f"Matrix messages 失败：{exc}"
                    ) from exc
                except Exception as exc:  # noqa: BLE001
                    last_error = selfcheck._classify_error(exc)
            if payload is None:
                raise HTTPException(
                    status_code=502, detail=f"messages 请求失败：{last_error}{_pinned_note(cfg)}"
                )
            chunk = payload.get("chunk") or []
            for ev in chunk:
                if not isinstance(ev, dict):
                    continue
                if ev.get("type") != "m.room.message":
                    continue
                if str(ev.get("sender") or "") != sender:
                    continue
                content = ev.get("content") or {}
                # 协议内部投影（assistant_digest 等 agent 调度输入）不是聊天内容。
                from ..sync_watcher import is_agent_internal_projection
                if is_agent_internal_projection(content):
                    continue
                body = str(content.get("body") or "")
                if not body:
                    continue
                found.append(
                    {
                        "event_id": str(ev.get("event_id") or ""),
                        "sender": sender,
                        "body": body[:600],
                        "origin_server_ts": int(ev.get("origin_server_ts") or 0),
                    }
                )
                if len(found) >= limit:
                    break
            if len(found) >= limit:
                break
            end = str(payload.get("end") or "")
            if not end or end == from_token:
                break
            from_token = end
        return {"ok": True, "messages": found}

    @router.get("/matrix/rooms/{room_id}/messages")
    async def room_messages(
        room_id: str,
        limit: int = 50,
        from_: str = Query("", alias="from"),
        direction: str = Query("b", alias="dir"),
    ) -> Dict[str, Any]:
        """房间消息时间线（全 sender；dir=b/f + from 游标翻页）。

        raw `chunk/end/start` 供 workbench 聊天页（保留 content/formatted/
        relates_to 与历史游标）；`messages` 是 DSH 会话视图的裁剪时间线。
        DSH worker 的「会话」= Matrix 房间（适配器为每个房间分配稳定 DSH
        会话并持久化到对象存储）；Controller 的 /chats 端点仅支持 qwenpaw
        worker（DSH 恒 400），故 DSH 会话视图走 Matrix 房间历史（本路由）。
        """
        import json as _json
        import urllib.parse as _urlparse_mod
        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        homeservers = _ordered_addresses(cfg, "matrix")
        if not homeservers:
            raise HTTPException(status_code=502, detail="未配置 Matrix 地址")
        if not token:
            raise HTTPException(status_code=401, detail="未登录，请先在配置页登录")
        limit = max(1, min(int(limit), 100))

        direction = direction if direction in ("b", "f") else "b"
        params = {
            "dir": direction,
            "limit": str(limit),
            "filter": _json.dumps({"types": ["m.room.message"]}),
        }
        if from_:
            # Matrix /messages 的翻页游标；缺省 = 从最新端开始。
            params["from"] = from_
        qs = _urlparse_mod.urlencode(params)
        raw_path = (
            f"/_matrix/client/v3/rooms/{_urlparse_mod.quote(room_id, safe='')}"
            f"/messages?{qs}"
        )
        payload: Optional[Dict[str, Any]] = None
        last_error = "无可用地址"
        for hs in homeservers:
            try:
                async with GatedAsyncClient(timeout=12.0, verify=False) as client:
                    resp = await client.get(
                        hs.rstrip("/") + raw_path,
                        headers=_headers_for(
                            cfg, "matrix", hs,
                            {"Authorization": f"Bearer {token}"}),
                    )
                if resp.status_code >= 400:
                    raise matrix_client.MatrixError(
                        f"Matrix GET /messages -> {resp.status_code}: "
                        f"{resp.text[:200]}"
                    )
                payload = resp.json()
                _mark_working("matrix", hs)
                break
            except matrix_client.MatrixError as exc:
                raise HTTPException(
                    status_code=502, detail=f"Matrix messages 失败：{exc}"
                ) from exc
            except Exception as exc:  # noqa: BLE001
                last_error = selfcheck._classify_error(exc)
        if payload is None:
            raise HTTPException(
                status_code=502,
                detail=f"messages 请求失败：{last_error}{_pinned_note(cfg)}",
            )
        from ..sync_watcher import is_agent_internal_projection
        out: List[Dict[str, Any]] = []
        for ev in (payload.get("chunk") or []):
            if not isinstance(ev, dict) or ev.get("type") != "m.room.message":
                continue
            content = ev.get("content") or {}
            if is_agent_internal_projection(content):
                continue
            body = str(content.get("body") or "")
            if not body:
                continue
            out.append({
                "event_id": str(ev.get("event_id") or ""),
                "sender": str(ev.get("sender") or ""),
                "body": body[:2000],
                "msgtype": str(content.get("msgtype") or ""),
                "origin_server_ts": int(ev.get("origin_server_ts") or 0),
            })
        # 兼容两代客户端：
        # · workbench 聊天页 = raw Matrix chunk/end/start（保留 content/
        #   formatted/relates_to，编辑/线程/附件映射在前端完成；历史翻页依赖
        #   end token）；
        # · DSH 会话视图 = 已裁剪的 messages（仅时间线字段）。
        return {
            "ok": True,
            "room_id": room_id,
            "messages": out,
            "chunk": payload.get("chunk") or [],
            "end": str(payload.get("end") or ""),
            "start": str(payload.get("start") or ""),
        }

    @router.get("/matrix/rooms/{room_id}/info")
    async def room_info_endpoint(room_id: str) -> Dict[str, Any]:
        """房间详情信息（Element 同款房间详情面板数据源）。

 聚合 matrix_client.room_info（7 个 state 事件 + joined_members）：
 name/topic/canonical_alias/creator/join_rule/encrypted/member_count +
 members（power level → Element 同款角色映射 owner/moderator/member）。
 错误映射：401 → 401（未登录/token 失效）；403/404 → 502（附 Matrix
 返回摘要）。
 """
        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        homeserver = _pick_address(cfg, "matrix")
        if not homeserver:
            raise HTTPException(status_code=502, detail="未配置 Matrix 地址")
        if not token:
            raise HTTPException(status_code=401, detail="未登录，请先在配置页登录")
        try:
            # to_thread（同步 httpx，8 个上游拨号点）。
            result = await asyncio.to_thread(
                matrix_client.room_info, homeserver, token, room_id
            )
        except matrix_client.MatrixError as exc:
            if "-> 401:" in str(exc):
                raise HTTPException(
                    status_code=401, detail="Matrix token 无效或已过期，请重新登录"
                ) from exc
            raise HTTPException(
                status_code=502, detail=f"房间信息拉取失败：{exc}"
            ) from exc
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=502,
                detail=f"{selfcheck._classify_error(exc)}{_pinned_note(cfg)}",
            ) from exc
        return {"ok": True, **result}

    @router.get("/events")
    async def events_stream(request: Request) -> Any:
        """SSE 事件流（IM 式触发）：sync watcher 检测到 @提到我 时推送。

 前端 EventSource 订阅（无 Authorization header——宿主 auth 启用
 时需 allow_no_auth_hosts 或回退轮询）。心跳 comment 每 15s 保活。
 ``?debug=1``（R1-A3）：连接期间打开 sync_watcher 诊断日志（逐广播
 type/room/sender + room_message 跳过原因），断开自动恢复（计数制，
 多 debug 连接并存安全）。
 """
        import asyncio as _asyncio

        from .. import sync_watcher

        queue = sync_watcher.subscribe()
        is_debug = request.query_params.get("debug") in ("1", "true", "yes")
        if is_debug:
            sync_watcher.debug_acquire()

        async def gen():
            try:
                # 即时首块：宿主 ResponseCompressionMiddleware 将
                # http.response.start（headers）扣到首个 body chunk 才发出
                # （宿主层根因，建议给宿主开 issue）；无此块时 headers
                # 要等 15s 心跳才到，客户端表现为 45s 无响应。
                yield ": connected\n\n"
                while True:
                    try:
                        event = await _asyncio.wait_for(queue.get(), timeout=15.0)
                        data = _json_dumps(event)
                        yield f"data: {data}\n\n"
                    except _asyncio.TimeoutError:
                        yield ": keepalive\n\n"
            finally:
                sync_watcher.unsubscribe(queue)
                if is_debug:
                    sync_watcher.debug_release()

        return StreamingResponse(
            gen(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "X-Accel-Buffering": "no",
            },
        )

    @router.post("/notify")
    # 【预埋，勿删】UI 主动推送通知通用入口（产物完成通知等未来触发点；@mention 已由 sync_watcher 直写 inbox_store 覆盖）。
    async def notify(req: NotifyRequest) -> Dict[str, Any]:
        """写入宿主收件箱（inbox_store.append_event 内部通道）。

 宿主 OS 通知轮询器只认白名单 source_type（console/src/utils/
 inboxEvents.ts PUSH_MESSAGE_SOURCES）；非 QwenPaw 宿主环境（无
 inbox_store）→ 501，前端静默降级。
 """
        try:
            from qwenpaw.app.inbox_store import append_event
        except ImportError:
            raise HTTPException(
                status_code=501, detail="宿主收件箱不可用"
            ) from None
        # OS 通知白名单映射：os_notify 时用 "cron"（白名单内），否则用
        # 自定义 source_type（只进收件箱不打扰）。
        source = "cron" if req.os_notify else req.source_type
        severity = str(req.severity or "info").lower()
        if severity not in ("info", "warning", "critical"):
            severity = "info"
        try:
            event = await append_event(
                agent_id=None,
                source_type=source,
                source_id="agentteams-qwenpaw-workbench",
                event_type="plugin",
                status="info",
                title=req.title.strip(),
                body=req.body.strip(),
                severity=severity,
            )
        except Exception as exc:  # noqa: BLE001 - 收件箱满/IO 失败不阻塞插件
            logger.warning("inbox append failed: %s", exc)
            raise HTTPException(
                status_code=502, detail=f"收件箱写入失败：{exc}"
            ) from exc
        return {"ok": True, "event_id": str(event.get("id") or "")}

    @router.post("/matrix/mark-read")
    async def matrix_mark_read(request: Request) -> Dict[str, Any]:
        """已读回执双写（m.read + m.fully_read）。

 协议与 dashboard 对齐（交叉验证基准）：
 - m.read: POST /receipt/m.read/{eventId}（event 级）
 - m.fully_read: PUT /user/{uid}/rooms/{rid}/account_data/m.fully_read
 body {"event_id"}（房间级读线，清 Element 未读）

 两种模式：
 - 单房间：room_id（+ 可选 event_id，缺省取房间最新消息）。
 - 批量：room_ids（一键全部已读）——逐房间取最新消息后双写，
 空房间/无历史跳过。best-effort：单房间失败不拖垮其余。

 0.5.2-beta7.1 缺陷2：body 解析改为宽容模式——无论 Content-Type
 是什么（text/plain/缺失/非标准），只要 raw body 是 JSON 对象就按
 JSON 解析；此前走 Pydantic 强校验，客户端少带一个
 application/json 头即整端点 422（"Input should be a valid
dictionary"），纯传输头问题。仅 body 完全非 JSON 才 400。
 """
        data: Dict[str, Any] = {}
        raw = await request.body()
        if raw:
            try:
                parsed = json.loads(raw.decode("utf-8", "replace"))
            except Exception:  # noqa: BLE001 - 非 JSON body
                raise HTTPException(
                    status_code=400, detail="body 必须是 JSON 对象（room_id/room_ids）"
                )
            if isinstance(parsed, dict):
                data = parsed
        room_id = str(data.get("room_id") or "").strip()
        event_id = str(data.get("event_id") or "").strip()
        raw_ids = data.get("room_ids")
        room_ids = (
            [str(x).strip() for x in raw_ids if str(x or "").strip()]
            if isinstance(raw_ids, list)
            else []
        )

        from .. import matrix_client as _mc

        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        user_id = (matrix_cfg.get("user_id") or "").strip()
        homeservers = _ordered_addresses(cfg, "matrix")
        if not homeservers:
            raise HTTPException(status_code=502, detail="未配置 Matrix 地址")
        if not token:
            raise HTTPException(status_code=401, detail="未登录，请先在配置页登录")
        hs = homeservers[0]

        if room_ids:
            targets = [
                (rid, "") for rid in dict.fromkeys(rid for rid in room_ids if rid)
            ]
        elif room_id:
            targets = [(room_id, event_id)]
        else:
            raise HTTPException(status_code=400, detail="room_id 或 room_ids 必填")

        import asyncio as _asyncio

        marked = 0
        skipped = 0
        errors: List[str] = []
        for rid, eid in targets:
            try:
                # 同步 httpx 走线程池——不阻塞 event loop（matrix/search
                # 同类问题，搜索慢主因）。
                event_id = eid or await _asyncio.to_thread(
                    _mc.latest_event_id, hs, token, rid
                )
                if not event_id:
                    skipped += 1
                    continue
                await _asyncio.to_thread(
                    _mc.send_read_receipt, hs, token, rid, event_id
                )
                if user_id:
                    await _asyncio.to_thread(
                        _mc.set_fully_read, hs, token, user_id, rid, event_id
                    )
                marked += 1
            except Exception as exc:  # noqa: BLE001 - best-effort 逐房间
                errors.append(f"{rid}: {str(exc)[:120]}")
        return {"ok": True, "marked": marked, "skipped": skipped, "errors": errors}

    @router.post("/matrix/search")
    async def matrix_search(req: SearchRequest) -> Dict[str, Any]:
        """Matrix /search 全文检索（消息搜索）。

 Tuwunel 已验证支持（实测：filter 必填、中文/分页/group_by
 全可用）。房间内搜索传 roomId 过滤；跨房间不传。房间名从 /sync
 聚合缓存映射；缓存未就绪时 fallback 房间 ID 截断名。结果按时间
 倒序，nextBatch 透传分页。
 """
        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        homeservers = _ordered_addresses(cfg, "matrix")
        if not homeservers:
            raise HTTPException(status_code=502, detail="未配置 Matrix 地址")
        if not token:
            raise HTTPException(status_code=401, detail="未登录，请先在配置页登录")

        last_error = "无可用地址"
        payload: Optional[Dict[str, Any]] = None
        # 异步直连：同步 httpx 会阻塞 FastAPI event loop（搜索慢的主因，
        # "搜索再快一点"），改用 AsyncClient + 手组 body。
        search_body: Dict[str, Any] = {
            "search_term": req.term.strip(),
            "filter": {"rooms": [req.roomId]} if req.roomId else {},
            "order_by": "recent",
            "groupings": {"group_by": [{"key": "room_id"}]},
            "include_profile": True,
            "limit": req.limit,
        }
        if req.nextBatch:
            search_body["next_batch"] = req.nextBatch
        matrix_body = {"search_categories": {"room_events": search_body}}
        for hs in homeservers:
            try:
                async with GatedAsyncClient(
                    timeout=12.0, verify=False
                ) as client:
                    resp = await client.post(
                        f"{hs.rstrip('/')}/_matrix/client/v3/search",
                        json=matrix_body,
                        headers=_headers_for(cfg, "matrix", hs,
                                {"Authorization": f"Bearer {token}"}),
                    )
                if resp.status_code >= 400:
                    raise matrix_client.MatrixError(
                        f"Matrix POST /search -> {resp.status_code}: "
                        f"{resp.text[:200]}"
                    )
                payload = resp.json()
                _mark_working("matrix", hs)
                break
            except matrix_client.MatrixError as exc:
                # 404/405 = homeserver 不支持搜索端点——直接透传，不换路。
                raise HTTPException(
                    status_code=502,
                    detail=f"Matrix 搜索失败：{exc}",
                ) from exc
            except Exception as exc:  # noqa: BLE001 - network-level, try next
                last_error = selfcheck._classify_error(exc)
        if payload is None:
            raise HTTPException(
                status_code=502, detail=f"搜索请求失败：{last_error}{_pinned_note(cfg)}"
            )

        room_events = (
            (payload.get("search_categories") or {}).get("room_events") or {}
        )
        count = int(room_events.get("count") or 0)
        next_batch = str(room_events.get("next_batch") or "")

        # 房间名映射：/sync 聚合缓存（60s TTL）里有完整房间列表。
        room_names: Dict[str, str] = {}
        with _rooms_cache_lock:
            cached_entry = _rooms_cache["data"]
        if cached_entry:
            for r in (cached_entry or {}).get("rooms") or []:
                if isinstance(r, dict) and r.get("room_id"):
                    room_names[str(r["room_id"])] = str(r.get("name") or "")

        def _fallback_room_name(rid: str) -> str:
            short = rid.split(":", 1)[0]
            return short[:16] + ("…" if len(short) > 16 else "")

        results: List[Dict[str, Any]] = []
        for item in room_events.get("results") or []:
            ev = (item or {}).get("result") or {}
            if not isinstance(ev, dict):
                continue
            content = ev.get("content") or {}
            body = str(content.get("body") or "")
            rid = str(ev.get("room_id") or "")
            if not rid or not body:
                continue
            results.append(
                {
                    "room_id": rid,
                    "room_name": room_names.get(rid) or _fallback_room_name(rid),
                    "event_id": str(ev.get("event_id") or ""),
                    "sender": str(ev.get("sender") or ""),
                    "body": body[:400],
                    "origin_server_ts": int(ev.get("origin_server_ts") or 0),
                }
            )
        return {
            "ok": True,
            "count": count,
            "next_batch": next_batch,
            "results": results,
        }

    @router.post("/login")
    async def login(req: LoginRequest) -> Dict[str, Any]:
        """Matrix password login with failover across homeserver paths."""
        cfg = config_mod.load_config()
        homeservers = _ordered_addresses(cfg, "matrix")
        if not homeservers:
            raise HTTPException(
                status_code=400, detail="未配置 Matrix 地址，先保存配置"
            )
        last_error = "无可用地址"
        for hs in homeservers:
            try:
                # to_thread（同步 httpx，最长 20s）。
                data = await asyncio.to_thread(
                    matrix_client.login, hs, req.user, req.password
                )
                _mark_working("matrix", hs)
                merged = config_mod.update_config(
                    {
                        "matrix": {
                            "user_id": data.get("user_id", ""),
                            "access_token": data.get("access_token", ""),
                            "device_id": data.get("device_id", ""),
                        }
                    },
                    source="matrix login",
                )
                logger.info(
                    "login ok: %s via %s (device %s)",
                    data.get("user_id"),
                    hs,
                    data.get("device_id", "?"),
                )
                # 切账号 = 数据源切换——清 60s 聚合缓存（手动刷新不再
                # 命中旧账号数据）+ 重置 sync 游标（since 跨账号无效，旧游标
                # 会让 /sync 一直 401、@通知链全断）。
                invalidate_data_caches("login")
                # 新 Matrix 身份 → Controller 能力（/me 等级）重新探测。
                try:
                    from .. import controller_auth as _ca  # noqa: PLC0415

                    _ca.invalidate_controller_auth_cache()
                except Exception:  # noqa: BLE001 - 缓存清理不影响登录
                    pass
                from .. import sync_watcher as _sw  # noqa: PLC0415

                await _sw.restart("login")
                return config_mod.redact(merged)
            except matrix_client.MatrixError as exc:
                last_error = str(exc)
                logger.warning(
                    "login failed (auth) for %s via %s: %s",
                    req.user,
                    hs,
                    last_error,
                )
                # Auth errors are definitive — do not try the other path.
                raise HTTPException(status_code=401, detail=last_error) from exc
            except Exception as exc:  # noqa: BLE001 - network-level, try next
                last_error = selfcheck._classify_error(exc)
                logger.warning("login failed (network) via %s: %s", hs, last_error)
        raise HTTPException(
            status_code=502, detail=f"所有地址登录失败：{last_error}{_pinned_note(cfg)}"
        )

    @router.post("/selfcheck/{level}")
    async def run_selfcheck(level: str) -> Dict[str, Any]:
        """Run L0/L1/L2/all self-check against the current config."""
        cfg = config_mod.load_config()
        if level == "l0":
            return selfcheck.run_l0()
        if level == "l1":
            return await selfcheck.run_l1(cfg)
        if level == "l2":
            # run_l2 全同步（httpx 10s+15s）——to_thread 化。
            return await asyncio.to_thread(selfcheck.run_l2, cfg)
        if level == "l3":
            return await selfcheck.run_l3(cfg)
        if level == "l4":
            return await selfcheck.run_l4(cfg)
        if level == "all":
            return await selfcheck.run_all(cfg)
        raise HTTPException(status_code=400, detail="unknown level (l0-l4/all)")

    @router.get("/member-audit")
    async def member_audit(audit: bool = False) -> Dict[str, Any]:
        """OBS-4 a+ 纵深防御：房间成员数缓存 vs /joined_members 抽样对账。

        audit=1 → 立即跑一轮（只读、限流、最多 200 房）；返回 last-run 摘要
        （checked/drift/items/runs/error）。drift>0 时见后端日志 warning。
        """
        from .. import sync_watcher as _sync_watcher

        state = (
            await _sync_watcher.run_member_audit()
            if audit
            else _sync_watcher.member_audit_state()
        )
        return {"ok": True, "member_audit": state}

    @router.get("/media/proxy")
    async def proxy_direct_url(url: str) -> Response:
        """Server-side fetch of a direct http(s) file URL ().

 Worker m.file 事件的 url 除 mxc:// 外也可能是直链（内网 MinIO/
 本地 http 服务等）。浏览器 fetch 跨域会被 CORS 拦、<img>/a[download]
 跨域下载变导航——后端与服务器同网段可达，代抓后经宿主鉴权链
 （host.fetch）回流前端，预览/下载/图片缩略图统一走此路径。
 仅放行 http/https（file:// 等本地协议不进代理）。
 """
        if not url.startswith(("http://", "https://")):
            raise HTTPException(
                status_code=400, detail="仅支持 http(s) 直链代抓"
            )
        try:
            async with GatedAsyncClient(
                timeout=60.0, verify=False, follow_redirects=True
            ) as client:
                resp = await client.get(url)
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=502,
                detail=f"直链代抓失败：{selfcheck._classify_error(exc)}",
            ) from exc
        return Response(
            content=resp.content,
            status_code=resp.status_code,
            media_type=resp.headers.get("content-type"),
            headers={
                "Content-Disposition": resp.headers.get(
                    "content-disposition", "inline"
                )
            },
        )

    @router.get("/media/{server}/{media_id:path}")
    async def download_media(server: str, media_id: str) -> Response:
        """Download Matrix media (mxc://server/mediaId) via the homeserver.

 RoomChat files/images use this endpoint — browser auth-free download
 of m.file/m.image attachments with the stored Matrix token.
 """
        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        homeserver = _pick_address(cfg, "matrix")
        if not homeserver:
            raise HTTPException(status_code=502, detail="未配置 Matrix 地址")
        if not token:
            raise HTTPException(status_code=401, detail="未登录")
        import urllib.parse as _urlparse_mod

        encoded_media = _urlparse_mod.quote(media_id, safe="/._-~")
        # 双路径回退——Tuwunel 媒体路由在不同构建间有漂移：
        # 旧版 /_matrix/media/v3/* 与新版 /_matrix/client/v1/media/*
        # 内网实锤（真实 mxc 带 token）两条都 200；外网构建无法
        # 从开发容器验证（DPI 拦截 TLS）。先旧版后新版，4xx 回退另一条；
        # 两条都 4xx → 透传 errcode 诊断（M_NOT_FOUND=媒体缺失/联邦源
        # 不可达，M_UNRECOGNIZED=该构建无此路由）。
        base = homeserver.rstrip("/")
        media_paths = (
            f"{base}/_matrix/media/v3/download/{server}/{encoded_media}",
            f"{base}/_matrix/client/v1/media/download/{server}/{encoded_media}",
        )
        attempts: List[str] = []
        resp = None
        try:
            async with GatedAsyncClient(timeout=60.0, verify=False) as client:
                for url in media_paths:
                    r = await client.get(
                        url, headers=_headers_for(cfg, "matrix", base,
                            {"Authorization": f"Bearer {token}"})
                    )
                    if r.status_code < 400:
                        resp = r
                        break
                    errcode = ""
                    try:
                        errcode = r.json().get("errcode", "")
                    except Exception:  # noqa: BLE001
                        pass
                    attempts.append(
                        f"{url.replace(base, '')}→{r.status_code}"
                        + (f" {errcode}" if errcode else "")
                    )
                    resp = r  # 兜底：末次响应（全失败时透传）
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=502,
                detail=f"媒体下载失败：{selfcheck._classify_error(exc)}{_pinned_note(cfg)}",
            ) from exc
        if resp is None or resp.status_code >= 400:
            detail = (
                f"媒体下载失败（mxc://{server}/{media_id[:24]}…）："
                + "；".join(attempts)
                + "——M_NOT_FOUND=媒体不存在或联邦源不可达，"
                + "M_UNRECOGNIZED=该服务器无此路由"
            )
            raise HTTPException(status_code=resp.status_code, detail=detail)
        return Response(
            content=resp.content,
            status_code=resp.status_code,
            media_type=resp.headers.get("content-type"),
            headers={
                "Content-Disposition": resp.headers.get(
                    "content-disposition", "inline"
                )
            },
        )

    return router
