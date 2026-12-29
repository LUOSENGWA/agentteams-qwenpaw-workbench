from __future__ import annotations

import asyncio
import re
import time
import urllib.parse

from typing import Any, Dict, List, Optional, Tuple

import httpx
from fastapi import APIRouter, HTTPException, Request, Response

from .. import config as config_mod, controller_auth, selfcheck
from .. import workspace_files_policy
from ..dial_gate import GatedAsyncClient, should_failover_status
from ..router import (
    CONTROLLER_ALLOWED_PREFIXES,
    _APPROVAL_LIST_TTL_SECONDS,
    _FILE_PROXY_TIMEOUT,
    _PROXY_TIMEOUT,
    _approval_list_cache,
    _room_name_cache,
    _ctl_json,
    _headers_for,
    _mark_working,
    _ordered_addresses,
    _pinned_note,
    logger,
)

# QR-status long-poll: iLink holds get_qrcode_status up to ~30s server-side
# (the QwenPaw client allows 60s; the Controller's long-poll route allows
# 45s). The generic proxy read timeout (6s) would abort every poll, so the
# worker could never read "confirmed" and a QR login would never complete
# through the plugin. Same intent as the Controller's qrcodeStatusTimeout.
_LONG_POLL_TIMEOUT = httpx.Timeout(connect=5.0, read=45.0, write=10.0, pool=5.0)

# coding-cli install/config writes can block on the controller side (fetches,
# installs); allow the long read that the upstream slow-write path needs.
_CLI_WRITE_TIMEOUT = httpx.Timeout(connect=5.0, read=180.0, write=10.0, pool=5.0)

# 控制器条件写请求头：仅在变更类方法上透传（#429 共享文件 create-only PUT
# 需 If-None-Match:*、带 SHA 校验的 DELETE 需 X-File-SHA256；人工在线编辑
# 的 If-Match 乐观并发同走这里）。GET/HEAD 不转发——既有读缓存/条件读
# 语义不在本次变更面内，避免无意改变所有控制器 GET 的缓存行为。
_CONTROLLER_FORWARD_HEADERS = (
    "If-Match",
    "If-None-Match",
    "Idempotency-Key",
    "X-File-SHA256",
)
_CONTROLLER_MUTATING_METHODS = ("POST", "PUT", "PATCH", "DELETE")

# AgentTeams 1.3.1 的 `.agent-exports` 只是 workspaceAccess 的私有前缀，服务端
# 不拒绝本人/管理员的直接写入；工作台侧统一 fail-closed（#428）：经 Controller
# 代理写 human files 时，根级 `.agent-exports` 下的任何变更方法直接 403，不
# 转发上游（读仍放行——只读 Agent 文件视图需要）。
_AGENT_EXPORTS_WRITE_RE = re.compile(
    r"^/api/v1/humans/[^/]+/files/\.agent-exports(?:/|$)"
)

# 回收站恢复 guard（A1）：恢复的原始路径只在 trash 列表里，URL 里只有 id。
# 路由形状与 Controller `POST /api/v1/humans/{name}/trash/{id}/restore`
# 对齐；name/id 取归一化后的路径段（与上游 Go mux 的 clean 语义同向）。
_TRASH_RESTORE_RE = re.compile(
    r"^/api/v1/humans/([^/]+)/trash/([^/]+)/restore$"
)

# trash 列表查询是 restore 前的低频只读拨号；比通用 6s 读超时宽松，避免
# 回收站条目多/存储慢时把合法恢复误判成「无法确认」；连接/池仍短超时。
_TRASH_GUARD_TIMEOUT = httpx.Timeout(
    connect=5.0, read=30.0, write=10.0, pool=5.0
)


def _normalize_guard_path(path: str) -> str:
    """安全判定用路径归一（纯函数）：反复 percent-decode、反斜杠视作分隔符、
    压掉空段与 `.` 段、`..` 回退一段；越界 `..` 在根处丢弃（与 Go
    path.Clean 同向）。返回以 `/` 开头的规范路径。

    只用于匹配 guard 规则，不改写真正转发给上游的路径（尾斜杠/编码语义
    保持原样）。decode 循环覆盖多重编码（`%252e` 等）。"""
    raw = (path or "").split("?", 1)[0]
    for _ in range(4):
        decoded = urllib.parse.unquote(raw)
        if decoded == raw:
            break
        raw = decoded
    raw = raw.replace("\\", "/")
    segs: List[str] = []
    for seg in raw.split("/"):
        if seg in ("", "."):
            continue
        if seg == "..":
            if segs:
                segs.pop()
            continue
        segs.append(seg)
    return "/" + "/".join(segs)


def _is_agent_exports_write(method: str, path: str) -> bool:
    """变更方法 + 归一后根级 `.agent-exports` 路径 → True（纯函数，便于单测）。

    归一化覆盖：`%2e`/`%2f`/`%5c` 等编码、连续 `/`、`.`/`..` 段、反斜杠
    （视作分隔符）。例：`/files/docs/../.agent-exports/x`、
    `/files/docs\\..\\.agent-exports\\x` 均命中。读方法恒 False。"""
    if (method or "").upper() not in _CONTROLLER_MUTATING_METHODS:
        return False
    return bool(_AGENT_EXPORTS_WRITE_RE.match(_normalize_guard_path(path)))


def _match_trash_restore(path: str) -> Optional[Tuple[str, str]]:
    """归一后命中回收站恢复路由 → (human, trash_id)，否则 None。"""
    m = _TRASH_RESTORE_RE.match(_normalize_guard_path(path))
    if not m:
        return None
    return m.group(1), m.group(2)


def _trash_entry_original_state(entries: Any, trash_id: str) -> str:
    """在 trash 列表 entries 里按 id 判定原路径状态（纯函数，便于单测）。

    返回：`protected`（归一后在根 `.agent-exports` 下）｜`safe`（在
    `files/` 下且不在该前缀）｜`unknown`（条目在但 path 缺失/不可解析，
    或不在 `files/` 下）｜`ambiguous`（同 id 重复条目）｜`absent`
    （列表里没有该 id，交给上游按 404 处理）。"""
    matches = [
        item for item in entries
        if isinstance(item, dict) and str(item.get("id") or "") == trash_id
    ]
    if not matches:
        return "absent"
    if len(matches) > 1:
        return "ambiguous"
    raw_path = matches[0].get("path")
    if not isinstance(raw_path, str) or not raw_path.strip():
        return "unknown"
    norm = _normalize_guard_path(raw_path)
    if norm == "/files/.agent-exports" or norm.startswith("/files/.agent-exports/"):
        return "protected"
    if not norm.startswith("/files/"):
        return "unknown"
    return "safe"


async def _guard_trash_restore(
    cfg: Dict[str, Any],
    base_urls: List[str],
    headers: Dict[str, str],
    human: str,
    trash_id: str,
) -> str:
    """恢复前用同一上游凭据查 trash 列表，按 id 确认原路径（A1 guard）。

    返回成功应答的 base（调用方据此把恢复请求优先钉到同一地址）。
    - 原路径归一后位于根 `.agent-exports` 下 → 403（不转发恢复请求）；
    - 列表查询失败（全部地址传输错误/非 200/响应不可解析）或条目在但
      path 无法确认 → 502（fail-closed，不静默放行）；
    - 列表成功且条目安全、或 id 不存在 → 正常返回，恢复请求继续转发
      （id 不存在时由上游按 404 处理，取舍见证据）。

    读探测沿用 proxy 的地址级 failover（可换下一地址）与同址传输层重试
    一次；写请求的「不跨址重放」语义不变。"""
    # 条件写头（If-Match/If-None-Match/X-File-SHA256）只属于恢复请求，
    # 不带给列表 GET（可能触发 304/条件语义）；Authorization 照旧经
    # _headers_for 按地址覆盖。
    probe_headers = {
        k: v for k, v in headers.items()
        if k not in _CONTROLLER_FORWARD_HEADERS
    }
    list_path = (
        f"/api/v1/humans/{urllib.parse.quote(human, safe='')}/trash"
    )
    last_error = "无可用地址"
    for base in base_urls:
        addr_headers = _headers_for(cfg, "controller", base, probe_headers)
        url = f"{base.rstrip('/')}{list_path}"
        resp = None
        try:
            for attempt in (1, 2):
                try:
                    async with GatedAsyncClient(
                        timeout=_TRASH_GUARD_TIMEOUT, verify=False
                    ) as client:
                        resp = await client.get(url, headers=addr_headers)
                    break
                except (
                    httpx.ConnectError,
                    httpx.ConnectTimeout,
                    httpx.ReadTimeout,
                    httpx.ReadError,
                    httpx.RemoteProtocolError,
                ) as t_exc:
                    if attempt == 2:
                        raise
                    logger.info(
                        "trash guard GET %s via %s 传输层错误，同址重试: %s",
                        list_path, base, selfcheck._classify_error(t_exc),
                    )
                    await asyncio.sleep(0.3)
        except Exception as exc:  # noqa: BLE001 - try the next address
            last_error = selfcheck._classify_error(exc)
            logger.warning(
                "trash guard GET %s failed via %s: %s",
                list_path, base, last_error,
            )
            continue
        if resp.status_code == 200:
            try:
                payload = resp.json()
            except Exception:  # noqa: BLE001
                payload = None
            entries = (
                payload.get("entries") if isinstance(payload, dict) else None
            )
            if not isinstance(entries, list):
                raise HTTPException(
                    status_code=502,
                    detail=(
                        "无法确认回收站条目原路径（trash 列表响应格式异常），"
                        "已拒绝恢复"
                    ),
                )
            state = _trash_entry_original_state(entries, trash_id)
            if state == "protected":
                logger.warning(
                    "trash guard 拒绝恢复：原路径位于 .agent-exports"
                    "（human=%s id=%s）",
                    human, trash_id,
                )
                raise HTTPException(
                    status_code=403,
                    detail=(
                        "Agent files are read-only：不能将回收站条目恢复到"
                        " .agent-exports"
                    ),
                )
            if state in ("unknown", "ambiguous"):
                raise HTTPException(
                    status_code=502,
                    detail=(
                        "无法确认回收站条目原路径（trash 条目缺少可解析的"
                        " path 或存在重复 id），已拒绝恢复"
                    ),
                )
            return base
        last_error = f"HTTP {resp.status_code}"
        if should_failover_status(resp.status_code):
            logger.info(
                "trash guard GET %s via %s -> %d（换下一地址）",
                list_path, base, resp.status_code,
            )
            continue
        break
    raise HTTPException(
        status_code=502,
        detail=(
            f"无法确认回收站条目原路径（trash 列表查询失败：{last_error}），"
            "已拒绝恢复"
        ),
    )


def _is_controller_file_io(method: str, path: str) -> bool:
    """Controller 文件读写判定（PATCH-1666b）：PUT/POST /humans/…/files/…
    上传与 GET /files/… 下载走 minio 路径，上游慢（256KB PUT 实测 ~34s），
    须用 _FILE_PROXY_TIMEOUT。纯函数（method+path 无副作用）便于单测；
    调用方（proxy）另以 target == "controller" 门控，防 matrix 同名
    /files/ 端点误判。"""
    m = (method or "").upper()
    return ("/humans/" in path and m in ("PUT", "POST")) or (
        "/files/" in path and m == "GET"
    )


def _is_controller_slow_write(method: str, path: str) -> bool:
    """Controller 同步慢写判定：coding-cli settings PUT（及 install 启动）。
    纯函数（method+path 无副作用）便于单测；调用方以 target == "controller" 门控。"""
    m = (method or "").upper()
    return m in ("PUT", "POST") and "/coding-cli" in (path or "")


def _rewrite_location(
    location: str, target: Optional[str], base: Optional[str]
) -> str:
    """上游 3xx Location → 代理内部路径（否则客户端跟随重定向直达上游，
    落进宿主不存在的 /api/v1/... 路径）。

    规则：
    - 已以 /api/agentteams-proxy/ 开头 → 原样（已是代理内部路径）；
    - 绝对 URL 且 scheme+host 命中本次请求用的 base → 取 path+query，
      再按相对路径规则处理；
    - /api/... 或 /healthz... 开头 → 加 /api/agentteams-proxy/{target} 前缀
      （与 CONTROLLER_ALLOWED_PREFIXES 白名单同形，matrix target 同理生效）；
    - 其它外部域 / 不可映射路径 → 不改写，原样透传。"""
    if location.startswith("/api/agentteams-proxy/"):
        return location
    import urllib.parse as _urlparse_mod

    parsed = _urlparse_mod.urlparse(location)
    loc_path = location
    if parsed.scheme and parsed.netloc:
        if not base:
            return location
        b = _urlparse_mod.urlparse(base)
        if (parsed.scheme, parsed.netloc) != (b.scheme, b.netloc):
            return location  # 外部域：原样透传
        loc_path = parsed.path or "/"
        if parsed.query:
            loc_path = f"{loc_path}?{parsed.query}"
    if loc_path.startswith("/api/") or loc_path.startswith("/healthz"):
        if target:
            return f"/api/agentteams-proxy/{target}{loc_path}"
        return loc_path
    if parsed.scheme and parsed.netloc:
        return location  # 同源但非白名单前缀：不改写，不伪造
    return location


def _passthrough_headers(
    resp: httpx.Response,
    target: Optional[str] = None,
    base: Optional[str] = None,
) -> Dict[str, str]:
    """透传 X-Consistency 响应头（强一致读契约，#1407）：上游 workflow
    端点 ETag 复核通过时带 ``X-Consistency: strong``，前端据此显示
    「已同步（强一致）」标记；无头不伪造（诚实降级 eventual）。

    另透传上游 ETag/Last-Modified（条件请求缓存层）：路由层包装器
    优先采用上游 ETag 作为缓存键；X-Upstream-ETag 标记上游来源
    （与路由层本地合成的 W/"<sha256>" 弱 ETag 区分）。

    另透传 Location 并按 _rewrite_location 归一为代理内部路径：
    旧版丢弃 Location → 上游 301（尾斜杠规范化）客户端拿到无 Location
    的 301，点进 body 里的宿主链接 → 宿主 404。"""
    out: Dict[str, str] = {}
    v = resp.headers.get("x-consistency")
    if v:
        out["X-Consistency"] = v
    e = resp.headers.get("etag")
    if e:
        out["ETag"] = e
        out["X-Upstream-ETag"] = e
    lm = resp.headers.get("last-modified")
    if lm:
        out["Last-Modified"] = lm
    loc = resp.headers.get("location")
    if loc:
        out["Location"] = _rewrite_location(loc, target, base)
    return out


def build_approval_router(kb_shared: Dict[str, Any]) -> APIRouter:
    """approval + catch-all proxy 域子路由（build_router 原段逐字搬移；catch-all /{target}/{path:path} 必须装配最后）。"""
    router = APIRouter()

    # 跨域共享（kb builder 内定义，装配方显式传入）：
    _KB_AGENT_RE = kb_shared["agent_re"]
    _kb_require_token = kb_shared["require_token"]
    _kb_docker = kb_shared["docker"]
    _kb_docker_available = kb_shared["docker_available"]


    # ── Worker 工具执行安全（QwenPaw 原生四模式
    # approval_level 对接，L1 only）──────────────────────────────
    # 链路实测：Worker 容器内 qwenpaw app 监听 8088（entrypoint
    # AGENTTEAMS_CONSOLE_PORT 默认 8088），API 前缀 /api；
    # PUT /api/workspace/running-config 收完整 AgentsRunningConfig（pydantic
    # 整对象）→ 只改 approval_level 单字段必须 GET→改→整 PUT（部分 body
    # 会把其余字段洗成默认值）；live 生效（schedule_agent_reload，无需
    # 重启）；agent.json 落盘后 push_loop（5s）推 MinIO → 重启不丢。
    # Manager 容器 app 端口 18799（start-qwenpaw-manager.sh L347）。
    # 写通道：Controller Docker 代理放行 POST /containers/{n}/exec +
    # POST /exec/{id}/start（GET/HEAD 恒放行）；exec stdout 被代理吞
    # （实测）→ 结果写容器 /tmp 文件 + archive 回读验证。

    _APPROVAL_LEVELS = ("OFF", "AUTO", "SMART", "STRICT")

    def _approval_container_of(agent: str) -> str:
        return (
            "agentteams-manager" if agent == "manager"
            else f"agentteams-worker-{agent}"
        )

    async def _approval_read_tmp(
        container: str, token: str, base: str, path: str,
    ) -> Optional[str]:
        import io as _io
        import tarfile as _tf
        import urllib.parse as _up
        st, data = await _kb_docker(
            token, base,
            f"/containers/{container}/archive?path={_up.quote(path)}",
            timeout=30.0,
        )
        if st not in (200, 304) or not data:
            return None
        try:
            with _tf.open(fileobj=_io.BytesIO(data), mode="r:*") as tf:
                for m in tf.getmembers():
                    if m.isfile():
                        fobj = tf.extractfile(m)
                        if fobj:
                            return fobj.read().decode("utf-8", "replace")
        except Exception:  # noqa: BLE001
            return None
        return None

    async def _approval_exec(
        container: str, token: str, base: str,
        py_code: str, tmp_path: str,
    ) -> str:
        """exec base64 python → 结果写容器 /tmp → archive 回读。"""
        import asyncio as _aio
        import base64 as _b64

        import httpx as _h
        cmd = (
            f"echo {_b64.b64encode(py_code.encode()).decode()} | "
            f"base64 -d | /opt/venv/qwenpaw/bin/python > {tmp_path} 2>&1; "
            f"echo rc=$? >> {tmp_path}"
        )
        # 与全族一致走 _headers_for（controller 地址覆盖
        # 凭据替换，未配则原样 Bearer）——外网审批 exec 同族 401 缺口。
        headers = _headers_for(
            config_mod.load_config(), "controller", base,
            {"Authorization": f"Bearer {token}"},
        )
        async with GatedAsyncClient(timeout=60.0, verify=False) as client:
            r = await client.post(
                f"{base}/docker/v1.41/containers/{container}/exec",
                json={
                    "Cmd": ["sh", "-c", cmd],
                    "Detach": True,
                    "Tty": False,
                },
                headers={**headers, "Content-Type": "application/json"},
            )
            if r.status_code not in (200, 201):
                raise HTTPException(
                    status_code=502,
                    detail=f"exec 创建失败（Docker API {r.status_code}）：{r.text[:120]}",
                )
            eid = (r.json() or {}).get("Id") or ""
            s2 = await client.post(
                f"{base}/docker/v1.41/exec/{eid}/start",
                json={"Detach": True, "Tty": False},
                headers=headers,
            )
            if s2.status_code not in (200, 204):
                raise HTTPException(
                    status_code=502,
                    detail=f"exec 启动失败（Docker API {s2.status_code}）",
                )
            # 轮询结果文件（exec 退出后文件就位；15s 上限）。
            for _ in range(15):
                await _aio.sleep(1)
                out = await _approval_read_tmp(container, token, base, tmp_path)
                if out and "rc=" in out:
                    break
            else:
                raise HTTPException(
                    status_code=502, detail="容器内命令 15s 未完成（结果文件未出现）"
                )
            # 清理临时文件（失败无害——/tmp 重启即清）。
            try:
                rc = await client.post(
                    f"{base}/docker/v1.41/containers/{container}/exec",
                    json={
                        "Cmd": ["sh", "-c", f"rm -f {tmp_path}"],
                        "Detach": True,
                        "Tty": False,
                    },
                    headers={**headers, "Content-Type": "application/json"},
                )
                if rc.status_code in (200, 201):
                    cid = (rc.json() or {}).get("Id") or ""
                    if cid:
                        await client.post(
                            f"{base}/docker/v1.41/exec/{cid}/start",
                            json={"Detach": True, "Tty": False},
                            headers=headers,
                        )
            except Exception:  # noqa: BLE001
                pass
        return out  # type: ignore[name-defined]

    # ── #1216 approval 兜底数据面（L2 team-scoped / Docker 不可用）────────
    # 上游 #1216：GET/PUT /api/v1/workers/{name}/approval（worker only，无
    # manager 端点）。L2 可读写本团队 Worker（OFF 除外→403）；team leader
    # 只读；跨团队→404（W8）；旧 Controller（未合 #1216）→404（版本门控）。

    async def _approval_list_wsf(token: str, base: str, agent: str) -> Dict[str, Any]:
        """#1216 兜底列表（L2/docker 不可用）：worker 走 GET /api/v1/workers
 + 逐个 GET approval；Manager 无 #1216 端点 → 错误标记（L1-only）。"""
        items: List[Dict[str, Any]] = []
        st, data, _ = await _ctl_json("GET", f"{base}/api/v1/workers", token)
        if st != 200:
            raise HTTPException(status_code=502,
                                detail=f"Worker 列表获取失败（Controller {st}）")
        workers = (data.get("workers") or []) if isinstance(data, dict) else []
        for w in workers:
            if not isinstance(w, dict):
                continue
            wn = str(w.get("name") or "")
            if not wn:
                continue
            if agent and agent not in ("manager", wn):
                continue
            item: Dict[str, Any] = {
                "agent": wn, "container": f"agentteams-worker-{wn}",
                "kind": "worker",
                "state": str(w.get("state") or w.get("phase") or ""),
                "approval_level": None, "error": "",
            }
            st2, data2, _ = await _ctl_json(
                "GET", f"{base}/api/v1/workers/{wn}/approval", token)
            if st2 == 200 and isinstance(data2, dict):
                item["approval_level"] = str(
                    data2.get("approval_level") or "AUTO").upper()
            elif st2 == 404:
                item["error"] = "审批端点不可用（Controller < #1216 版本或该 Worker 不在团队 scope）"
            else:
                item["error"] = f"审批查询失败（{st2}）"
            items.append(item)
        if (not agent) or agent == "manager":
            items.append({
                "agent": "manager", "container": "agentteams-manager",
                "kind": "manager", "state": "", "approval_level": None,
                "error": "Manager 审批仅 L1 可查（无 #1216 端点）",
            })
        items.sort(key=lambda x: (x["kind"] != "worker", x["agent"]))
        return {"items": items, "levels": list(_APPROVAL_LEVELS),
                "source": "controller"}

    async def _approval_set_wsf(token: str, base: str, agent: str,
                                level: str) -> Dict[str, Any]:
        """#1216 PUT 兜底（L2/docker 不可用，worker only）。
 L2 仅可设 STRICT/SMART/AUTO（OFF→403 透传）；team leader 只读→403；
 404=Controller < #1216 版本或跨团队；409=并发冲突。"""
        url = f"{base}/api/v1/workers/{agent}/approval"
        st, data, text = await _ctl_json(
            "PUT", url, token, json_body={"approval_level": level})
        if st == 200:
            verified = None
            st2, data2, _ = await _ctl_json("GET", url, token)
            if st2 == 200 and isinstance(data2, dict):
                verified = str(data2.get("approval_level") or "").upper()
            return {
                "ok": True, "agent": agent, "level": level,
                "verified": verified, "source": "controller",
                "note": (
                    "已 live 生效（#1216 Controller 审批端点，无需重启）。"
                    if verified == level
                    else "设置命令成功但未回读到新值——请刷新列表确认。"
                ),
            }
        detail = ""
        if isinstance(data, dict):
            detail = str(data.get("detail") or data.get("message") or "")
        if not detail:
            detail = (text or "")[:200]
        if st == 404:
            raise HTTPException(
                status_code=404,
                detail="审批端点不可用（Controller < #1216 版本，或 Worker 不在团队 scope）")
        if st == 409:
            raise HTTPException(
                status_code=409, detail=f"Worker 更新中（并发冲突），请稍后重试：{detail}")
        if st == 403:
            raise HTTPException(
                status_code=403,
                detail=detail or "无权限设置该级别（L2 不能设 OFF；team leader 只读）")
        raise HTTPException(status_code=st or 502,
                            detail=detail or f"设置失败（{st}）")

    @router.get("/debug/dial-stats")
    async def debug_dial_stats() -> Dict[str, Any]:
        """拨号计数快照（，）——修复验收/排障对账用。"""
        from .. import dial_gate as _dg  # noqa: PLC0415

        return _dg.dial_stats()

    @router.get("/approval/list")
    async def approval_list(agent: str = "") -> Dict[str, Any]:
        """各 Worker/Manager 当前 approval_level（只读：archive 直读
 agent.json——与 KB 同通道，零新端点依赖）。
 ?agent=xxx 过滤单个（Worker 管理展开行懒加载用，避免全量扫）。"""
        token, base = _kb_require_token()
        # 20s TTL 缓存命中即返（成功响应才写；异常路径不缓存）。
        _cached = _approval_list_cache.get(agent)
        if _cached and _cached[0] > time.monotonic():
            return _cached[1]
        # L2（403）/ Docker 挂（502）→ #1216 兜底（worker 走 Controller；
        # manager L1-only）。
        try:
            st, data = await _kb_docker(token, base, "/containers/json")
        except HTTPException:
            return await _approval_list_wsf(token, base, agent)
        if st in (401, 403, 502):
            return await _approval_list_wsf(token, base, agent)
        if st != 200:
            raise HTTPException(
                status_code=502, detail=f"容器列表获取失败（Docker API {st}）"
            )
        import json as _json
        try:
            containers = _json.loads(data or b"[]")
        except Exception:  # noqa: BLE001
            containers = []
        if agent:
            if not _KB_AGENT_RE.match(agent):
                raise HTTPException(status_code=400, detail="非法 agent 名")
            # 修：此前过滤元组恒含 agentteams-manager →
            # 指定 worker 过滤时 manager 混入结果（单 worker 查询变全量 manager）。
            wanted = (
                {"agentteams-manager"}
                if agent == "manager"
                else {f"agentteams-worker-{agent}"}
            )
            containers = [
                c for c in containers
                if (c.get("Names") or [""])[0].lstrip("/") in wanted
            ]

        async def _one(agent: str, cname: str, kind: str, state: str):
            item: Dict[str, Any] = {
                "agent": agent, "container": cname, "kind": kind,
                "state": state, "approval_level": None, "error": "",
            }
            try:
                home = "/root/agentteams-fs/agents" + (
                    "/manager" if kind == "manager" else f"/{agent}"
                )
                # qwenpaw 布局优先，copaw 布局兜底（与 _kb_workspace 候选一致）。
                text = None
                for cand in (
                    f"{home}/.qwenpaw/workspaces/default/agent.json",
                    f"{home}/.copaw/workspaces/default/agent.json",
                ):
                    text = await _approval_read_tmp(cname, token, base, cand)
                    if text:
                        break
                if text:
                    try:
                        item["approval_level"] = str(
                            (_json.loads(text) or {}).get("approval_level") or "AUTO"
                        ).upper()
                    except Exception:  # noqa: BLE001
                        item["error"] = "agent.json 解析失败"
                else:
                    item["error"] = "agent.json 读取失败（容器布局差异或 API 超时）"
            except HTTPException as exc:
                item["error"] = str(exc.detail)
            return item

        seen = set()
        if agent and not containers:
            # 指定 agent 但容器列表无匹配——明确报错而非空列表
            return {
                "items": [{
                    "agent": agent, "container": _approval_container_of(agent),
                    "kind": "manager" if agent == "manager" else "worker",
                    "state": "", "approval_level": None,
                    "error": "容器未找到（Worker 不存在或已删除，或容器已停止）",
                }],
                "levels": list(_APPROVAL_LEVELS),
            }
        # 串行 → 并发（原 for ... await _one() 串行 ≈23s@WAN）。
        # 先收集目标（manager/worker 去重与 agent 过滤语义与旧版一致），再
        # asyncio.gather 并发执行；并发上限 12（对 Controller Docker API 礼貌）。
        targets: List[tuple] = []
        for c in containers:
            name = (c.get("Names") or [""])[0].lstrip("/")
            state = c.get("State") or ""
            if name == "agentteams-manager" and "manager" not in seen:
                seen.add("manager")
                targets.append(("manager", name, "manager", state))
            elif name.startswith("agentteams-worker-"):
                wn = name[len("agentteams-worker-"):]
                if wn and wn not in seen:
                    seen.add(wn)
                    targets.append((wn, name, "worker", state))
        _al_sem = asyncio.Semaphore(12)

        async def _one_limited(a: str, cname: str, kind: str, state: str):
            async with _al_sem:
                return await _one(a, cname, kind, state)

        items: List[Dict[str, Any]] = list(
            await asyncio.gather(*(_one_limited(*t) for t in targets))
        )
        items.sort(key=lambda x: (x["kind"] != "worker", x["agent"]))
        payload = {"items": items, "levels": list(_APPROVAL_LEVELS)}
        _approval_list_cache[agent] = (
            time.monotonic() + _APPROVAL_LIST_TTL_SECONDS,
            payload,
        )
        return payload

    @router.post("/approval/set")
    async def approval_set(request: Request) -> Dict[str, Any]:
        """设 Worker/Manager 工具执行安全级别（L1 only；live 生效）。"""
        import json as _json
        token, base = _kb_require_token()
        try:
            body = await request.json()
        except Exception:  # noqa: BLE001
            raise HTTPException(status_code=400, detail="请求体需为 JSON")
        agent = str(body.get("agent") or "").strip()
        level = str(body.get("level") or "").strip().upper()
        if not _KB_AGENT_RE.match(agent):
            raise HTTPException(status_code=400, detail="非法 agent 名")
        # 写路径先失效缓存（防写窗口内列表缓存旧值）。
        _approval_list_cache.pop("", None)
        _approval_list_cache.pop(agent, None)
        if level not in _APPROVAL_LEVELS:
            raise HTTPException(
                status_code=400,
                detail=f"level 必须是 {_APPROVAL_LEVELS} 之一",
            )
        container = _approval_container_of(agent)
        # 兜底（worker only）：Docker 不可用（L2 403 / 挂 502）→ #1216 PUT。
        # Manager 无 #1216 端点 → 保持 docker exec 路径（L1 only）。
        if agent != "manager":
            if not await _kb_docker_available(token, base, container):
                _res = await _approval_set_wsf(token, base, agent, level)
                # 兜底写成功后同样失效缓存。
                _approval_list_cache.pop("", None)
                _approval_list_cache.pop(agent, None)
                return _res
        port = 18799 if agent == "manager" else 8088
        ts = str(int(time.time()))
        tmp = f"/tmp/.at-appr-{ts}"
        py_code = (
            "import urllib.request, json\n"
            f"LEVEL = {level!r}\n"
            f"BASE = 'http://127.0.0.1:{port}'\n"
            "def req(method, path, data=None):\n"
            "    r = urllib.request.Request(BASE + path, data=data,\n"
            "        headers={'Content-Type': 'application/json'}, method=method)\n"
            "    return urllib.request.urlopen(r, timeout=20)\n"
            "try:\n"
            "    cfg = json.loads(req('GET', '/api/workspace/running-config').read().decode())\n"
            "    cfg['approval_level'] = LEVEL\n"
            "    r = req('PUT', '/api/workspace/running-config', json.dumps(cfg).encode())\n"
            "    print('OK', LEVEL, r.status, r.read().decode()[:160])\n"
            "except Exception as e:\n"
            "    print('ERR', repr(e))\n"
        )
        try:
            out = await _approval_exec(container, token, base, py_code, tmp)
        except HTTPException:
            raise
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(status_code=502, detail=f"容器内执行失败：{exc}")
        # 验证 agent.json 落地（archive 直读）。
        import urllib.parse as _up
        import io as _io
        import tarfile as _tf
        home = "/root/agentteams-fs/agents" + (
            "/manager" if agent == "manager" else f"/{agent}"
        )
        verified = None
        for cand in (
            f"{home}/.qwenpaw/workspaces/default/agent.json",
            f"{home}/.copaw/workspaces/default/agent.json",
        ):
            st2, data2 = await _kb_docker(
                token, base,
                f"/containers/{container}/archive?path={_up.quote(cand)}",
                timeout=30.0,
            )
            if st2 in (200, 304) and data2:
                try:
                    with _tf.open(fileobj=_io.BytesIO(data2), mode="r:*") as tf:
                        for m in tf.getmembers():
                            if m.isfile():
                                fobj = tf.extractfile(m)
                                if fobj:
                                    j = _json.loads(fobj.read().decode("utf-8"))
                                    verified = str(
                                        j.get("approval_level") or ""
                                    ).upper()
                                    break
                except Exception:  # noqa: BLE001
                    pass
                break
        if out.startswith("OK"):
            # 写成功后再次失效（清掉写窗口内缓存的旧值）。
            _approval_list_cache.pop("", None)
            _approval_list_cache.pop(agent, None)
            return {
                "ok": True,
                "agent": agent,
                "level": level,
                "verified": verified,
                "note": (
                    "已 live 生效（容器内 app 已热加载，无需重启）；"
                    "agent.json 由 push_loop 在数秒内同步 MinIO，重启不丢。"
                    if verified == level
                    else "命令执行成功但 agent.json 未回读到新值——请刷新列表确认。"
                ),
            }
        raise HTTPException(
            status_code=502,
            detail=f"容器内执行未成功：{out.strip()[:300]}",
        )

    # ── Catch-all proxy ────────────────────────────────────────────────

    @router.api_route(
        "/{target}/{path:path}",
        methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    )
    async def proxy(
        request: Request,
        target: str,
        path: str,
    ) -> Response:
        if target not in ("matrix", "controller"):
            raise HTTPException(
                status_code=400, detail="unknown proxy target (matrix/controller)"
            )
        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}

        if target == "matrix":
            base_urls = _ordered_addresses(cfg, "matrix")
            token = (matrix_cfg.get("access_token") or "").strip()
            raw_path = path.lstrip("/")
            # 前端可能省略前缀：传完整 /_matrix/client/v3/... 则原样；
            # 否则自动补 /_matrix/client/v3/（v3 是 CS API 版本段，缺它 → 404）。
            if raw_path.startswith("_matrix/client/"):
                full_path = f"/{raw_path}"
            else:
                full_path = f"/_matrix/client/v3/{raw_path}"
            headers: Dict[str, str] = {}
            if token:
                headers["Authorization"] = f"Bearer {token}"
        else:  # controller
            base_urls = _ordered_addresses(cfg, "controller")
            # 只压连续重复斜杠，末尾斜杠必须保留——上游 Go mux 把
            # /files 与 /files/ 当不同路由（前者 301 到后者）；旧式
            # split 丢空段把尾斜杠吃掉 → 上游 301 → 客户端重定向落进
            # 宿主不存在的路径。/  + path 再压 {2,}：前导双斜杠
            # （path 自带 "/" 的畸形输入）也一并收敛。
            full_path = re.sub(r"/{2,}", "/", "/" + path)
            if not full_path.startswith(CONTROLLER_ALLOWED_PREFIXES):
                raise HTTPException(
                    status_code=400,
                    detail="Controller 代理仅允许 /api/ 与 /healthz 路径",
                )
            if _is_agent_exports_write(request.method, full_path):
                return Response(
                    content=b'{"message":"Agent files are read-only"}',
                    status_code=403,
                    media_type="application/json",
                )
            # Workspace-files writes use the generic Controller catch-all (the
            # plugin has no dedicated write BFF route). Pre-flight the same KB
            # allowlist as the Controller so read-only files never round-trip
            # only to fail there with 400 (mirrors the Dashboard BFF gate).
            wf_error = workspace_files_policy.workspace_files_write_path_error(
                request.method, full_path, request.url.query or ""
            )
            if wf_error:
                raise HTTPException(status_code=400, detail=wf_error)
            headers = {}
            # 拨号前先刷能力探测（30s 缓存 + 单飞，命中不发请求）：凭据
            # 选择依赖探测缓存，缓存过期/未探时 controller_bearer 会回落
            # 到可能已失效的显式 token（QP002 实测：Matrix L1 有效但显式
            # token controllerTokenValid=false）→ diff/restore-draft 间歇
            # 401（GET 换地址同 token 照样 401、POST 不跨址重放）。
            # 与后台 dialer 同款 ensure_probe_before_dial（D3）。
            await controller_auth.ensure_probe_before_dial(cfg)
            # 唯一凭据策略（controller_auth.controller_bearer）：Matrix L1 /
            # L2 scoped → Matrix token；否则显式 token > Matrix 兜底；非法显式
            # token 回落 Matrix（校验错误由 /config 的 tokenPath 显形）。
            from ..controller_auth import controller_bearer  # noqa: PLC0415

            cred = controller_bearer(cfg)
            if cred:
                headers["Authorization"] = f"Bearer {cred}"
            # 条件写头透传（白名单，仅变更类方法）：共享文件 create-only /
            # 摘要校验删除 / 人类文件 If-Match 等均由 Controller 最终裁决。
            # 只透传客户端自带值，不覆盖上面的 Authorization。
            if request.method in _CONTROLLER_MUTATING_METHODS:
                for _hname in _CONTROLLER_FORWARD_HEADERS:
                    _hval = request.headers.get(_hname)
                    if _hval:
                        headers[_hname] = _hval

        if not base_urls:
            raise HTTPException(
                status_code=502,
                detail="未配置任何地址" if target == "controller" else "未配置 Matrix 地址",
            )

        # 回收站恢复 guard（A1）：恢复的原始路径不在 URL 里，转发前必须
        # 用同一 Controller 凭据查同上游 trash 列表，按 id 确认原路径。
        # 仅 controller target；只拦 POST restore，读请求/其它方法不查列表。
        if target == "controller" and request.method.upper() == "POST":
            _restore_match = _match_trash_restore(full_path)
            if _restore_match is not None:
                _restore_human, _restore_id = _restore_match
                _guard_base = await _guard_trash_restore(
                    cfg, base_urls, headers, _restore_human, _restore_id
                )
                # 恢复请求优先沿用以同一地址查到的 trash 列表（「同上游」），
                # 其余地址保持原顺序作为传输层失败后备。
                base_urls = [_guard_base] + [
                    b for b in base_urls if b != _guard_base
                ]

        # multipart/form-data
        # 原样透传——读原始字节 + 连同 boundary 的 Content-Type 一起转发；
        # 旧版一律 request.json() → multipart 解析失败 body=None → 上游收
        # 空体（技能 zip 上传必 400）。
        body = None
        raw_body: Optional[bytes] = None
        req_ct = request.headers.get("content-type", "")
        # PATCH 与 POST/PUT 同语义读 body（Controller
        # tools 端点 = PATCH /workers/{name}/tools/{tool}，beta.12.3 起
        # catch-all 漏了 PATCH → 405 Method Not Allowed，打地鼠前的
        # 方法表对账：Go mux 注册的方法集合=GET/PUT/POST/PATCH/DELETE）。
        # content-type 分支：application/json（含 +json）→ request.json()
        # 语义不变；其它（multipart / octet-stream / text/* / 无 CT）→
        # 原始字节透传并转发原 Content-Type（旧版一律 request.json()
        # → 二进制解析失败 body=None → 上游收空体，文件上传被清空为
        # 0 字节）；非法 JSON → 回退原始体不丢体。
        if request.method in ("POST", "PUT", "PATCH"):
            _ct_main = req_ct.split(";", 1)[0].strip().lower()
            if _ct_main == "application/json" or (
                _ct_main.startswith("application/") and _ct_main.endswith("+json")
            ):
                try:
                    body = await request.json()
                except Exception:  # noqa: BLE001
                    # Starlette body() 有缓存，json() 失败后仍可取回原字节
                    raw_body = await request.body()
            else:
                raw_body = await request.body()

        last_error = "无可用地址"
        query_string = ""
        if request.url.query:
            query_string = f"?{request.url.query}"
        # Matrix room ids contain '!' and ':' — percent-encode the path when
        # building the upstream URL (Element 同款做法，Tuwunel 要求编码)。
        import urllib.parse as _urlparse_mod

        encoded_path = _urlparse_mod.quote(full_path, safe="/._-~")
        # /messages 默认只取 message 事件（实测
        # 5.2KB→1KB/页，5Mbps 链路显著）；调用方显式传 filter= 时尊重其选择。
        if (
            target == "matrix"
            and full_path.endswith("/messages")
            and "/_matrix/client/v3/rooms/" in full_path
            and "filter=" not in (request.url.query or "")
        ):
            _flt = _urlparse_mod.quote('{"types":["m.room.message"]}', safe="")
            query_string += ("&" if query_string else "?") + f"filter={_flt}"
        # ①4xx 不再标记 working
        # （旧版任何 HTTP 响应都 _mark_working——一次 401 即污染 working
        # cache，切回内网后死地址仍居首恒 401）；②GET/HEAD 遇 4xx/5xx 继续
        # 下一地址（首个 401 地址可能是网关代理的会话门、直连控制器健康
        # → 换地址即通）；变更类方法（POST/PUT/DELETE）遇 4xx 原样返回不
        # 试下一地址（副作用安全：不在另一地址重放写请求）。全部失败 →
        # 首个非 2xx 响应原样返回（上游 401 body 自带诊断），否则 502。
        first_bad: Optional[tuple] = None
        for base in base_urls:
            url = f"{base.rstrip('/')}{encoded_path}{query_string}"
            # 该地址的覆盖凭据（basic/bearer）——无则原生认证。
            addr_headers = _headers_for(cfg, target, base, headers)
            try:
                # 连接类错误同址重试一次（300ms 退避）——
                # 切网瞬间/偶发抖动不应直接放弃该地址（用户「连通失败重试」）。
                # 只重试传输层错误；已拿到 HTTP 响应（含 5xx）的不重试。
                resp = None
                for attempt in (1, 2):
                    try:
                        req_started = time.time()
                        # QR status is an iLink long-poll (up to ~30s): the
                        # generic 6s read timeout would abort every poll.
                        # 三分支顺序固定：① qrcode/status 长轮询 →
                        # ② controller 文件读写（PATCH-1666b，上游 minio
                        # 慢路径 256KB ~34s，6s 读必 502）→ ③ 通用。
                        proxy_timeout = (
                            _LONG_POLL_TIMEOUT
                            if full_path.endswith("/qrcode/status")
                            else (
                                _FILE_PROXY_TIMEOUT
                                if target == "controller"
                                and _is_controller_file_io(
                                    request.method, full_path
                                )
                                else (
                                    _CLI_WRITE_TIMEOUT
                                    if target == "controller"
                                    and _is_controller_slow_write(
                                        request.method, full_path
                                    )
                                    else _PROXY_TIMEOUT
                                )
                            )
                        )
                        async with GatedAsyncClient(
                            timeout=proxy_timeout, verify=False
                        ) as client:
                            if raw_body is not None:
                                send_headers = dict(addr_headers)
                                if req_ct:
                                    send_headers["Content-Type"] = req_ct
                                resp = await client.request(
                                    request.method,
                                    url,
                                    content=raw_body,
                                    headers=send_headers,
                                )
                            else:
                                resp = await client.request(
                                    request.method, url, json=body, headers=addr_headers
                                )
                        break
                    except (
                        httpx.ConnectError,
                        httpx.ConnectTimeout,
                        httpx.ReadTimeout,
                        httpx.ReadError,
                        httpx.RemoteProtocolError,
                    ) as t_exc:
                        if attempt == 2:
                            raise
                        logger.info(
                            "proxy %s %s via %s 传输层错误，同址重试: %s",
                            target, full_path, base,
                            selfcheck._classify_error(t_exc),
                        )
                        await asyncio.sleep(0.3)
                if resp.status_code < 400:
                    _mark_working(target, base)
                    if (
                        target == "matrix"
                        and "/state/m.room.name" in full_path
                        and request.method in ("PUT", "POST")
                    ):
                        # 改房名后清 connector 内存房名缓存（live_api 的
                        # _room_name_cache 无 TTL，不失效会读到旧名）。
                        _m = re.search(
                            r"/rooms/([^/]+)/state/m\.room\.name", full_path)
                        if _m:
                            _room_name_cache.pop(
                                _urlparse_mod.unquote(_m.group(1)), None)
                    elapsed_ms = int((time.time() - req_started) * 1000)
                    logger.debug(
                        "proxy %s %s -> %d (%dms)",
                        target,
                        full_path,
                        resp.status_code,
                        elapsed_ms,
                    )
                    return Response(
                        content=resp.content,
                        status_code=resp.status_code,
                        media_type=resp.headers.get("content-type"),
                        headers=_passthrough_headers(resp, target=target, base=base),
                    )
                # 4xx/5xx：不标记 working，首个非 2xx 留作最终返回。
                if first_bad is None:
                    first_bad = (
                        resp.status_code, resp.content,
                        resp.headers.get("content-type"),
                        _passthrough_headers(resp, target=target, base=base),
                    )
                # GET/HEAD 仅在地址相关/瞬时错误时换下
                # 一地址（401/403 网关门、408/429、5xx）；确定性 4xx（400/404/
                # 409…）地址无关 → 原样立即返回（不再跨址重试）。
                if request.method in ("GET", "HEAD") and should_failover_status(
                    resp.status_code
                ):
                    logger.info(
                        "proxy %s %s via %s -> %d（换下一地址）",
                        target, full_path, base, resp.status_code,
                    )
                    continue
                # 写路径（POST/PUT/PATCH/DELETE）非 2xx
                # 即终态（副作用安全不跨址重放）——warning 留痕（方法+路径
                # +上游状态+body 前 200B），405 这类「上游方法表不符」问题
                # 从此一眼可辨（此前静默透传，只能靠前端文案反推）。
                if request.method not in ("GET", "HEAD") and resp.status_code >= 400:
                    logger.warning(
                        "proxy write %s %s via %s -> %d（body 头：%s）",
                        request.method, full_path, base, resp.status_code,
                        resp.content[:200],
                    )
                return Response(
                    content=resp.content,
                    status_code=resp.status_code,
                    media_type=resp.headers.get("content-type"),
                    headers=_passthrough_headers(resp, target=target, base=base),
                )
            except Exception as exc:  # noqa: BLE001 - try the next address
                last_error = selfcheck._classify_error(exc)
                logger.warning(
                    "proxy %s %s failed via %s: %s",
                    target, full_path, base,
                    last_error,
                )
        if first_bad is not None:
            return Response(
                content=first_bad[1],
                status_code=first_bad[0],
                media_type=first_bad[2],
                headers=first_bad[3],
            )
        raise HTTPException(
            status_code=502, detail=f"所有地址请求失败：{last_error}{_pinned_note(cfg)}"
        )
    return router
