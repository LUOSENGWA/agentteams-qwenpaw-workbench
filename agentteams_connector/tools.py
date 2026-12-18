"""AgentTeams workbench agent tools.

- ``agentteams_qwenpaw_workbench_status``: Matrix /sync based team status.
- ``agentteams_qwenpaw_workbench_memory``: Phase 1 owner-anchor memory reads
  for the bound external assistant.
- ``agentteams_qwenpaw_workbench_knowledge``: Phase 1 owner knowledge scopes
  and tree reads for the bound external assistant.
"""

from __future__ import annotations

import asyncio
from typing import Any, Dict


def _worker_teams(parsed: Dict[str, Any]) -> list[Dict[str, Any]]:
    """Return the worker tree as a team list for both legacy and current shapes.

    ``_parse_sync_rooms`` returns a list of team entries; older callers/tests
    still use a ``{"teams": [...]}`` wrapper. Accept both without moving the
    canonical shape.
    """
    tree = parsed.get("worker_tree") or []
    if isinstance(tree, dict):
        teams = tree.get("teams") or []
        return [team for team in teams if isinstance(team, dict)]
    if isinstance(tree, list):
        return [team for team in tree if isinstance(team, dict)]
    return []


def _team_lines(parsed: Dict[str, Any], limit: int = 8) -> str:
    """worker_tree → 紧凑的每团队行。"""
    teams = _worker_teams(parsed)
    if not teams:
        return "（worker 树为空——Controller 未接入时为房间聚合）"
    lines = []
    for t in teams[:limit]:
        tname = t.get("team_name") or "?"
        workers = t.get("workers") or []
        names = [w.get("worker_name") or "?" for w in workers][:6]
        more = len(workers) - len(names)
        lines.append(f"- {tname}: {len(workers)} Worker（{', '.join(names)}{'…' if more > 0 else ''}）")
    if len(teams) > limit:
        lines.append(f"…另有 {len(teams) - limit} 个团队")
    return "\n".join(lines) if lines else "（无团队）"


async def agentteams_qwenpaw_workbench_status(scope: str = "overview") -> str:
    """查询当前登录用户的 AgentTeams 团队状态（零 LLM 部署下为人工/agent 通用查询口）。

 数据 = Matrix /sync 会话快照（与工作台「团队管理」同源，60s 缓存之外的直连查询）。

 Args:
 scope: ``"overview"``（默认，团队/房间/Worker 摘要）| ``"rooms"``
 （全部房间含未读与最后消息）| ``"teams"``（Worker 树明细）。

 Returns:
 纯文本摘要（供 agent 直接引用；失败时返回带原因的错误文本）。
 """
    from agentteams_connector import config as config_mod
    from agentteams_connector import matrix_client, router as router_mod

    cfg = config_mod.load_config()
    matrix_cfg = cfg.get("matrix") or {}
    token = (matrix_cfg.get("access_token") or "").strip()
    user_id = (matrix_cfg.get("user_id") or "").strip()
    if not token or not user_id:
        return "工作台未登录：请先在插件配置页登录 Matrix 账号，再重试。"
    homeservers = cfg.get("matrix_homeservers") or []
    # 条目 str | {url, auth?}——统一取 url；列表可含空槽占位（内网未填），
    # 取首个非空条目（只配外网时不能误报未配置）。
    homeserver = next(
        (u for u in (config_mod.address_url(e) for e in homeservers) if u), ""
    )
    if not homeserver:
        return "未配置 Matrix 地址（插件配置页 matrix_homeservers 为空）。"

    # Reuse the teams/sync 60s cache when the workbench UI (or another
    # caller) already fetched the same account snapshot; otherwise do the
    # one-shot sync as before. Cache invalidation on login/account switch is
    # handled by router.invalidate_data_caches().
    parsed = None
    try:
        import time as time_mod

        with router_mod._rooms_cache_lock:
            cached = router_mod._rooms_cache.get("data")
            cached_ts = router_mod._rooms_cache.get("ts") or 0.0
            cached_uid = str((cached or {}).get("user_id") or "")
            if (
                cached
                and time_mod.time() - cached_ts < router_mod._ROOMS_CACHE_TTL
                and (not cached_uid or cached_uid == user_id)
            ):
                parsed = {
                    "rooms": cached.get("rooms") or [],
                    "worker_tree": cached.get("worker_tree") or [],
                }
        if parsed is None:
            # timeout_ms=0 立即返回快照（同 router /teams/sync 调用方式；
            # 注意 sync() 第三位置参是 since(str)，不能传 0）。
            sync_resp = await asyncio.to_thread(
                matrix_client.sync,
                homeserver,
                token,
                timeout_ms=0,
                sync_filter=router_mod._SYNC_FILTER,
            )
            dm_peers = await asyncio.to_thread(
                matrix_client.direct_rooms, homeserver, token, user_id
            )
            parsed = router_mod._parse_sync_rooms(sync_resp, user_id, dm_peers)
    except Exception as exc:  # noqa: BLE001 —— 工具返回文本而非 HTTP
        return f"查询失败：{type(exc).__name__}: {exc}"

    rooms = parsed.get("rooms") or []
    dms = [r for r in rooms if (r.get("member_count") or 0) <= 2]
    team_rooms = [r for r in rooms if r not in dms]
    unread_rooms = [r for r in rooms if r.get("unread")]
    teams = _worker_teams(parsed)
    n_teams = len(teams)
    n_workers = sum(len(t.get("workers") or []) for t in teams)

    out = [
        f"AgentTeams 工作台状态（{user_id}）",
        f"房间 {len(rooms)}（团队房间 {len(team_rooms)} / DM {len(dms)}）；"
        f"Worker 树 {n_teams} 团队 / {n_workers} Worker",
    ]
    if scope == "rooms":
        for r in sorted(rooms, key=lambda x: -(x.get("unread") or 0))[:20]:
            mark = f"[未读{r['unread']}]" if r.get("unread") else ""
            last = (r.get("last_body") or "")[:40].replace("\n", " ")
            out.append(f"- {r.get('name') or r.get('room_id')} {mark} {last}")
    elif scope == "teams":
        out.append(_team_lines(parsed))
    else:  # overview
        out.append(_team_lines(parsed))
        if unread_rooms:
            top = unread_rooms[:3]
            out.append(
                "未读："
                + "、".join(
                    f"{r.get('name') or r.get('room_id')}({r.get('unread')})"
                    for r in top
                )
                + (f" 等{len(unread_rooms)}个" if len(unread_rooms) > 3 else "")
            )
        else:
            out.append("无未读")
    return "\n".join(out)


# ---------------------------------------------------------------------------
# Phase 1 external-assistant memory / knowledge tools.
#
# These tools use the local external-agent binding token (never exposed to
# the model) and the existing controller failover client. Reads are limited
# to the assistant's owner anchors by the controller/service side.
# ---------------------------------------------------------------------------

_MEMORY_TOOL_USAGE = "用法：action=anchors（列出可读锚点）或 action=entries（需 anchor，例如 team:deepteam）。"
_KNOWLEDGE_TOOL_USAGE = "用法：action=scopes，或 tree/search/content（需 scope；search 需 query，content 需 path）。"


def _bounded_limit(limit: Any, default: int = 8, maximum: int = 20) -> int:
    try:
        value = int(limit)
    except (TypeError, ValueError):
        return default
    return max(1, min(value, maximum))


def _binding_context(allow_worker: bool = False) -> tuple[dict[str, str], str]:
    """Return the local external-agent binding or a user-facing error string.

    Memory/KB tools call this without ``allow_worker`` and therefore remain
    assistant-only. Task tools allow both external roles, matching the
    controller's external task API.
    """
    from agentteams_connector.routers import join_api

    binding = join_api.load_local_binding()
    token = str(binding.get("bindingToken") or "").strip()
    if not token:
        return {}, "当前工作台尚未绑定外部秘书身份；请先通过 /join <接入码> 完成绑定。"
    agent = binding.get("agent") if isinstance(binding.get("agent"), dict) else {}
    role = str(binding.get("role") or agent.get("role") or "").strip()
    allowed = role == "assistant" or (allow_worker and role == "worker")
    if not allowed:
        if allow_worker:
            message = "该工具要求 external assistant 或 external worker 绑定。"
        else:
            message = "Phase 1 记忆/KB 只读仅 external assistant 可用。"
        return {}, f"当前绑定角色为 {role or 'unknown'}；{message}"
    expires_at = str(binding.get("expiresAt") or "").strip()
    if expires_at:
        try:
            from datetime import datetime, timezone

            expires = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
            if expires.tzinfo is None:
                expires = expires.replace(tzinfo=timezone.utc)
            if expires <= datetime.now(timezone.utc):
                return {}, "当前外部绑定已过期；请重新执行 /join <接入码> 绑定。"
        except ValueError:
            pass
    name = str(agent.get("name") or agent.get("id") or "").strip()
    owner = str(agent.get("ownerHuman") or "").strip()
    return {
        "token": token,
        "agent": name,
        "owner": owner,
        "role": role,
    }, ""


def _actor_label(ctx: dict[str, str]) -> str:
    parts = [p for p in (ctx.get("agent"), f"owner={ctx['owner']}" if ctx.get("owner") else "") if p]
    return f"（{', '.join(parts)}）" if parts else ""


def _format_memory_anchors(data: Dict[str, Any], ctx: dict[str, str], limit: int = 20) -> str:
    anchors = data.get("anchors") if isinstance(data, dict) else None
    anchors = [a for a in anchors if isinstance(a, str)] if isinstance(anchors, list) else []
    if not anchors:
        return f"AgentTeams 记忆锚点{_actor_label(ctx)}\n（无可读锚点）"
    shown = anchors[:limit]
    lines = [f"AgentTeams 记忆锚点{_actor_label(ctx)}（{len(anchors)} 个）"]
    lines.extend(f"- {a}" for a in shown)
    if len(anchors) > len(shown):
        lines.append(f"…另有 {len(anchors) - len(shown)} 个")
    return "\n".join(lines)


def _format_memory_entries(data: Dict[str, Any], anchor: str, ctx: dict[str, str], limit: int = 8) -> str:
    entries = data.get("entries") if isinstance(data, dict) else None
    entries = [e for e in entries if isinstance(e, dict)] if isinstance(entries, list) else []
    if not entries:
        return f"AgentTeams 记忆条目 {anchor}{_actor_label(ctx)}\n（无条目）"
    lines = [f"AgentTeams 记忆条目 {anchor}{_actor_label(ctx)}（{len(entries)} 条）"]
    for index, entry in enumerate(entries[:limit], 1):
        kind = str(entry.get("content_type") or "entry")
        text = str(entry.get("text") or "").replace("\n", " ").strip()
        if len(text) > 300:
            text = text[:300] + "…"
        lines.append(f"{index}. [{kind}] {text}")
    if len(entries) > limit:
        lines.append(f"…另有 {len(entries) - limit} 条")
    return "\n".join(lines)


def _format_knowledge_scopes(data: Dict[str, Any], ctx: dict[str, str], limit: int = 20) -> str:
    scopes = data.get("scopes") if isinstance(data, dict) else None
    scopes = [s for s in scopes if isinstance(s, dict)] if isinstance(scopes, list) else []
    if not scopes:
        return f"AgentTeams 知识库 scope{_actor_label(ctx)}\n（无可读 scope）"
    lines = [f"AgentTeams 知识库 scope{_actor_label(ctx)}（{len(scopes)} 个）"]
    for scope in scopes[:limit]:
        sid = str(scope.get("id") or "")
        kind = str(scope.get("kind") or "")
        caps = ",".join(str(c) for c in (scope.get("capabilities") or []) if c)
        extras = [x for x in (kind, f"stale={scope['stale']}" if scope.get("stale") else "", caps) if x]
        lines.append(f"- {sid}" + (f" ({'; '.join(extras)})" if extras else ""))
    if len(scopes) > limit:
        lines.append(f"…另有 {len(scopes) - limit} 个")
    return "\n".join(lines)


def _format_knowledge_tree(data: Dict[str, Any], scope: str, ctx: dict[str, str], limit: int = 12) -> str:
    nodes = data.get("nodes") if isinstance(data, dict) else None
    nodes = [n for n in nodes if isinstance(n, dict)] if isinstance(nodes, list) else []
    if not nodes:
        return f"AgentTeams 知识库树 {scope}{_actor_label(ctx)}\n（无节点）"
    lines = [f"AgentTeams 知识库树 {scope}{_actor_label(ctx)}（{len(nodes)} 个节点）"]
    for node in nodes[:limit]:
        label = str(node.get("label") or node.get("path") or node.get("id") or "?")
        kind = str(node.get("kind") or "")
        group = str(node.get("group") or "")
        suffix = ", ".join(x for x in (kind, group) if x)
        lines.append(f"- {label}" + (f" [{suffix}]" if suffix else ""))
    if len(nodes) > limit:
        lines.append(f"…另有 {len(nodes) - limit} 个节点")
    return "\n".join(lines)


def _format_knowledge_search(
    data: Dict[str, Any], scope: str, query: str, ctx: dict[str, str], limit: int = 8
) -> str:
    hits = data.get("hits") if isinstance(data, dict) else None
    hits = [h for h in hits if isinstance(h, dict)] if isinstance(hits, list) else []
    mode = str(data.get("mode") or "keyword") if isinstance(data, dict) else "keyword"
    degraded = bool(data.get("degraded")) if isinstance(data, dict) else False
    total = data.get("total") if isinstance(data, dict) else len(hits)
    if not hits:
        return f"AgentTeams 知识库搜索 {scope}{_actor_label(ctx)}（q={query}，mode={mode}）\n（无命中）"
    flags = [f"q={query}", f"mode={mode}", f"total={total}"]
    if degraded:
        flags.append("degraded=keyword-only")
    lines = [f"AgentTeams 知识库搜索 {scope}{_actor_label(ctx)}（{'，'.join(flags)}）"]
    for hit in hits[:limit]:
        node = hit.get("node") if isinstance(hit.get("node"), dict) else {}
        path = str(node.get("path") or node.get("label") or node.get("id") or "?")
        snippet = str(hit.get("snippet") or "").replace("\n", " ").strip()
        if len(snippet) > 240:
            snippet = snippet[:240] + "…"
        score = hit.get("score")
        suffix = f"（score={score}）" if score is not None else ""
        lines.append(f"- {path}{suffix}: {snippet}")
    if len(hits) > limit:
        lines.append(f"…另有 {len(hits) - limit} 条")
    return "\n".join(lines)


def _format_knowledge_content(
    data: Dict[str, Any], scope: str, path: str, ctx: dict[str, str], limit: int = 2000
) -> str:
    content = str(data.get("content") or "") if isinstance(data, dict) else ""
    content_type = str(data.get("content_type") or "") if isinstance(data, dict) else ""
    header = f"AgentTeams 知识库内容 {scope} / {path}{_actor_label(ctx)}"
    if content_type:
        header += f"（{content_type}）"
    if not content:
        return header + "\n（空内容）"
    if len(content) > limit:
        return header + "\n" + content[:limit] + f"\n…（已截断，原长 {len(content)} 字符）"
    return header + "\n" + content


async def _controller_get(path: str, token: str) -> tuple[int, Any, str]:
    from agentteams_connector.ctl_client import ctl_json

    return await ctl_json("GET", path, token)


def _error_detail(data: Any, text: str) -> str:
    if isinstance(data, dict):
        err = data.get("error")
        if isinstance(err, dict):
            detail = str(err.get("message") or "")
        else:
            detail = str(err or data.get("message") or data.get("error") or data.get("detail") or "")
    else:
        detail = ""
    return detail.strip() or str(text or "").strip()


def _read_error(status: int, data: Any, text: str) -> str:
    detail = _error_detail(data, text)
    if status == 401:
        hint = "外部绑定可能已过期或已吊销；请重新执行 /join <接入码> 绑定。"
        return f"读取失败：HTTP 401（{hint}）" + (f"：{detail[:240]}" if detail else "")
    return f"读取失败：HTTP {status}" + (f"：{detail[:240]}" if detail else "")


def _write_error(status: int, data: Any, text: str, task_id: str) -> str:
    detail = _error_detail(data, text)
    if status == 401:
        hint = "外部绑定可能已过期或已吊销；请重新执行 /join <接入码> 绑定。"
        return f"登记失败：HTTP 401（{hint}）" + (f"：{detail[:240]}" if detail else "")
    if status == 403:
        return "登记失败：HTTP 403（无该任务产物登记权限）" + (f"：{detail[:240]}" if detail else "")
    if status == 422:
        return f"产物登记被拒绝：HTTP 422（参数校验失败）" + (f"：{detail[:240]}" if detail else "")
    return f"登记失败：HTTP {status}" + (f"：{detail[:240]}" if detail else "")


async def agentteams_qwenpaw_workbench_memory(action: str = "anchors", anchor: str = "", limit: int = 8) -> str:
    """Read AgentTeams memory anchors or entries for the bound external assistant.

    Args:
        action: ``"anchors"`` or ``"entries"``.
        anchor: Required for ``entries`` (for example ``team:deepteam`` or
            ``human:admin``).
        limit: Maximum entries to show (1-20).
    """
    ctx, error = _binding_context()
    if error:
        return error
    action = (action or "anchors").strip().lower()
    if action not in ("anchors", "entries"):
        return _MEMORY_TOOL_USAGE
    from urllib.parse import quote

    if action == "anchors":
        status, data, text = await _controller_get("/api/v1/memory/anchors", ctx["token"])
        if status != 200:
            return _read_error(status, data, text)
        return _format_memory_anchors(data, ctx)
    anchor = (anchor or "").strip()
    if not anchor:
        return _MEMORY_TOOL_USAGE
    status, data, text = await _controller_get(
        "/api/v1/memory/anchors/" + quote(anchor, safe=":") + "/entries",
        ctx["token"],
    )
    if status != 200:
        return _read_error(status, data, text)
    return _format_memory_entries(data, anchor, ctx, _bounded_limit(limit))


async def agentteams_qwenpaw_workbench_knowledge(
    action: str = "scopes",
    scope: str = "",
    query: str = "",
    path: str = "",
    mode: str = "keyword",
    limit: int = 8,
) -> str:
    """Read AgentTeams knowledge scopes, tree, search or content for the assistant.

    Args:
        action: ``"scopes"``, ``"tree"``, ``"search"`` or ``"content"``.
        scope: Required for tree/search/content (for example ``team:deepteam``).
        query: Search query for ``search``.
        path: Node path for ``content``.
        mode: Search mode for ``search``: ``keyword`` (default) or ``hybrid``.
        limit: Maximum tree/search items to show (1-20).
    """
    ctx, error = _binding_context()
    if error:
        return error
    action = (action or "scopes").strip().lower()
    if action not in ("scopes", "tree", "search", "content"):
        return _KNOWLEDGE_TOOL_USAGE
    from urllib.parse import quote
    from urllib.parse import urlencode

    if action == "scopes":
        status, data, text = await _controller_get("/api/v1/knowledge/scopes", ctx["token"])
        if status != 200:
            return _read_error(status, data, text)
        return _format_knowledge_scopes(data, ctx)
    scope = (scope or "").strip()
    if not scope:
        return _KNOWLEDGE_TOOL_USAGE
    scope_path = "/api/v1/knowledge/" + quote(scope, safe=":")
    if action == "tree":
        status, data, text = await _controller_get(scope_path + "/tree", ctx["token"])
        if status != 200:
            return _read_error(status, data, text)
        return _format_knowledge_tree(data, scope, ctx, _bounded_limit(limit))
    if action == "search":
        query = (query or "").strip()
        if not query:
            return _KNOWLEDGE_TOOL_USAGE
        mode = (mode or "keyword").strip().lower()
        if mode not in ("keyword", "hybrid"):
            return "mode 必须是 keyword 或 hybrid。"
        params = urlencode({"q": query, "mode": mode})
        status, data, text = await _controller_get(scope_path + "/search?" + params, ctx["token"])
        if status != 200:
            return _read_error(status, data, text)
        return _format_knowledge_search(data, scope, query, ctx, _bounded_limit(limit))
    path = (path or "").strip()
    if not path:
        return _KNOWLEDGE_TOOL_USAGE
    params = urlencode({"path": path})
    status, data, text = await _controller_get(scope_path + "/content?" + params, ctx["token"])
    if status != 200:
        return _read_error(status, data, text)
    return _format_knowledge_content(data, scope, path, ctx)


# ---------------------------------------------------------------------------
# External-agent task tools.
# ---------------------------------------------------------------------------

_TASKS_TOOL_USAGE = (
    "用法：action=list（默认，列出分配给当前绑定 Agent 的任务）；"
    "action=get|claim|progress|submit|artifacts|timeline|artifact_register|reviews|attention|files|traces 需要 task_id；"
    "progress 可带 notes；submit 可带 summary/result_status；artifacts 只读列出任务产物；"
    "timeline 只读最近任务事件；reviews 只读任务评审记录（verdict/reviewer/note）；"
    "attention 只读任务关注请求（kind/question/options/suggested/resolved）；"
    "files 只读任务文件清单（带 file_name 读文本，file_offset/file_version 续读，file_limit 4-32768）；"
    "traces 只读任务链路 Trace（可带 include_related）；"
    "artifact_register 登记任务产物引用；"
    "list 可带 status（如 in_progress/submitted/completed）按状态过滤"
    "（需要 artifact_name/artifact_key/artifact_sha256，可带 artifact_size）。"
)


def _task_payload(data: Any) -> Dict[str, Any]:
    if isinstance(data, dict):
        task = data.get("task")
        if isinstance(task, dict):
            return task
        return data
    return {}


def _format_task_line(task: Dict[str, Any]) -> str:
    status = str(task.get("status") or "?")
    result = str(task.get("result_status") or "")
    kind = str(task.get("task_kind") or "task")
    title = str(task.get("title") or "").replace("\n", " ").strip()
    project = str(task.get("project_uid") or "")
    suffix = f"（项目 {project}）" if project else ""
    state = f"{kind}/{status}" + (f"/{result}" if result else "")
    return f"- {task.get('id') or '?'} [{state}] {title}{suffix}"


def _format_task_list(data: Dict[str, Any], ctx: dict[str, str], limit: int = 5) -> str:
    tasks = data.get("tasks") if isinstance(data, dict) else None
    tasks = [task for task in tasks if isinstance(task, dict)] if isinstance(tasks, list) else []
    if not tasks:
        return f"AgentTeams 任务{_actor_label(ctx)}\n（当前没有分配给该绑定的任务）"
    lines = [f"AgentTeams 任务{_actor_label(ctx)}（{len(tasks)} 条）"]
    shown = tasks[:limit]
    lines.extend(_format_task_line(task) for task in shown)
    if len(tasks) > len(shown):
        lines.append(f"…另有 {len(tasks) - len(shown)} 条")
    return "\n".join(lines)


def _format_task_artifacts(
    data: Dict[str, Any], task_id: str, ctx: dict[str, str], limit: int = 10
) -> str:
    artifacts = data.get("artifacts") if isinstance(data, dict) else None
    artifacts = [a for a in artifacts if isinstance(a, dict)] if isinstance(artifacts, list) else []
    if not artifacts:
        return f"AgentTeams 任务产物 {task_id}{_actor_label(ctx)}\n（无产物）"
    lines = [f"AgentTeams 任务产物 {task_id}{_actor_label(ctx)}（{len(artifacts)} 个）"]
    for artifact in artifacts[:limit]:
        name = artifact.get("Name") or artifact.get("name") or "?"
        object_key = artifact.get("ObjectKey") or artifact.get("object_key") or ""
        sha = str(artifact.get("Sha256") or artifact.get("sha256") or "")
        size = artifact.get("Size", artifact.get("size"))
        details = [x for x in (f"size={size}" if size is not None else "", f"sha256={sha}" if sha else "") if x]
        lines.append(f"- {name}" + (f" ({'; '.join(details)})" if details else "") + (f" key={object_key}" if object_key else ""))
    if len(artifacts) > limit:
        lines.append(f"…另有 {len(artifacts) - limit} 个")
    return "\n".join(lines)


def _format_task_timeline(
    data: Dict[str, Any], task_id: str, ctx: dict[str, str], limit: int = 10
) -> str:
    events = data.get("events") if isinstance(data, dict) else None
    events = [e for e in events if isinstance(e, dict)] if isinstance(events, list) else []
    if not events:
        return f"AgentTeams 任务时间线 {task_id}{_actor_label(ctx)}\n（无时间线事件）"
    lines = [f"AgentTeams 任务时间线 {task_id}{_actor_label(ctx)}（最近 {min(len(events), limit)} 条）"]
    for event in events[:limit]:
        seq = event.get("Seq", event.get("seq"))
        kind = event.get("Kind") or event.get("kind") or "?"
        actor = f"{event.get('ActorType', event.get('actor_type', '?'))}:{event.get('ActorID', event.get('actor_id', '?'))}"
        action = event.get("Action") or event.get("action") or ""
        before = event.get("FromStatus") or event.get("from_status") or "?"
        after = event.get("ToStatus") or event.get("to_status") or "?"
        created = str(event.get("CreatedAt") or event.get("created_at") or "")[:19]
        actions = " ".join(x for x in (kind, action) if x)
        line = f"- #{seq} {actions} {before}->{after} by {actor}"
        if created:
            line += f" at {created}"
        lines.append(line)
    if len(events) > limit:
        lines.append(f"…另有 {len(events) - limit} 条历史事件")
    return "\n".join(lines)


def _format_task_reviews(
    data: Any, task_id: str, ctx: dict[str, str], limit: int = 10
) -> str:
    reviews: List[Dict[str, Any]] = []
    if isinstance(data, dict):
        single = data.get("review")
        if isinstance(single, dict):
            reviews = [single]
        items = data.get("reviews")
        if isinstance(items, list):
            reviews = [r for r in items if isinstance(r, dict)] or reviews
    header = f"AgentTeams 任务评审 {task_id}{_actor_label(ctx)}"
    if not reviews:
        return header + "\n（暂无评审记录）"
    lines = [header + f"（{min(len(reviews), limit)} 条）"]
    for review in reviews[:limit]:
        verdict = review.get("verdict") or review.get("Verdict") or "?"
        reviewer = review.get("reviewer") or review.get("Reviewer") or "?"
        review_id = review.get("review_id") or review.get("ReviewID") or review.get("id") or "?"
        created = str(review.get("created_at") or review.get("CreatedAt") or "")[:19]
        note = str(review.get("note") or review.get("Note") or "").replace("\n", " ").strip()
        line = f"- {review_id} [{verdict}] {reviewer}"
        if created:
            line += f" at {created}"
        if note:
            line += f"：{note[:300]}"
        lines.append(line)
    if len(reviews) > limit:
        lines.append(f"…另有 {len(reviews) - limit} 条评审记录")
    return "\n".join(lines)


def _format_task_attention(
    data: Any, task_id: str, ctx: dict[str, str], limit: int = 10
) -> str:
    items = data.get("attention") if isinstance(data, dict) else None
    items = [i for i in items if isinstance(i, dict)] if isinstance(items, list) else []
    header = f"AgentTeams 任务关注请求 {task_id}{_actor_label(ctx)}"
    if not items:
        return header + "\n（暂无关注请求）"
    lines = [header + f"（{min(len(items), limit)} 条）"]
    for item in items[:limit]:
        attention_id = item.get("attention_id") or item.get("AttentionID") or "?"
        kind = item.get("kind") or item.get("Kind") or "?"
        resolved = bool(item.get("resolved") or item.get("Resolved"))
        state = "已解决" if resolved else "待处理"
        attempt = item.get("attempt", item.get("Attempt"))
        question = str(item.get("question") or item.get("Question") or "").replace("\n", " ").strip()
        line = f"- {attention_id} [{kind}/{state}]"
        if attempt not in (None, ""):
            line += f" attempt={attempt}"
        if question:
            line += f"：{question[:200]}"
        lines.append(line)
        options = item.get("options") or item.get("Options") or []
        if isinstance(options, list) and options:
            labels = []
            for option in options[:10]:
                if isinstance(option, dict):
                    oid = option.get("id") or option.get("ID") or ""
                    label = option.get("label") or option.get("Label") or ""
                    labels.append(f"{oid}={label}" if oid and label else (label or oid))
                else:
                    labels.append(str(option))
            lines.append("  options: " + " | ".join(labels))
        suggested = item.get("suggested") or item.get("Suggested") or ""
        if suggested:
            lines.append(f"  suggested: {suggested}")
        timeout = item.get("timeout_at") or item.get("TimeoutAt") or ""
        if timeout:
            lines.append(f"  timeout: {str(timeout)[:19]}")
        if resolved:
            resolution = str(item.get("resolution") or item.get("Resolution") or "")[:200]
            resolver = item.get("resolved_by") or item.get("resolved_actor") or ""
            summary = " ".join(x for x in (resolution, f"by {resolver}" if resolver else "") if x)
            if summary:
                lines.append("  resolved: " + summary)
    if len(items) > limit:
        lines.append(f"…另有 {len(items) - limit} 条关注请求")
    return "\n".join(lines)


async def _register_task_artifact(
    task_path: str, task_id: str, ctx: dict[str, str], name: str, object_key: str, sha256: str, size: int
) -> str:
    """Register an artifact reference on the bound agent's own task."""
    import re

    if not name:
        return "artifact_register 需要 artifact_name（产物文件名）。"
    if not object_key or object_key.startswith("/") or ".." in object_key:
        return "artifact_key 必须是非绝对、不含 .. 的相对存储键。"
    if not re.fullmatch(r"[0-9a-f]{64}", sha256):
        return "artifact_sha256 必须是 64 位十六进制字符。"
    body: Dict[str, Any] = {"name": name, "object_key": object_key, "sha256": sha256}
    if size > 0:
        body["size"] = int(size)
    status, data, text = await _controller_call("POST", task_path + "/artifacts", ctx["token"], body)
    if status not in (200, 201):
        return _write_error(status, data, text, task_id)
    art = data if isinstance(data, dict) else {}
    lines = [f"AgentTeams 任务产物已登记 {task_id}{_actor_label(ctx)}"]
    artifact_id = art.get("artifact_id") or art.get("id") or ""
    if artifact_id:
        lines.append(f"- artifact_id: {artifact_id}")
    lines.append(f"- 名称: {art.get('name') or name}")
    lines.append(f"- object_key: {art.get('object_key') or object_key}")
    lines.append(f"- sha256: {art.get('sha256') or sha256}")
    if art.get("size") is not None:
        lines.append(f"- size: {art.get('size')}")
    version = art.get("version")
    if version is not None:
        lines.append(f"- version: {version}")
    return "\n".join(lines)



def _format_task_files(data: Any, task_id: str, limit: int = 20) -> str:
    files = data.get("files") if isinstance(data, dict) else None
    files = [f for f in files if isinstance(f, dict)] if isinstance(files, list) else []
    header = f"AgentTeams 任务文件 {task_id}"
    if not files:
        return header + "\n（暂无任务文件）"
    lines = [header + f"（{min(len(files), limit)} 个）"]
    for f in files[:limit]:
        name = f.get("name") or f.get("Name") or "?"
        kind = f.get("kind") or f.get("Kind") or ""
        size = f.get("size", f.get("Size"))
        version = str(f.get("version") or f.get("Version") or "")
        sha = str(f.get("sha256") or f.get("Sha256") or "")
        sensitive = bool(f.get("sensitive") or f.get("Sensitive"))
        parts = [f"- {name}"]
        if kind:
            parts.append(f"kind={kind}")
        if size not in (None, ""):
            parts.append(f"size={size}")
        if version:
            parts.append("v=" + version[:16])
        if sha:
            parts.append("sha256=" + sha[:16])
        if sensitive:
            parts.append("敏感")
        lines.append(" · ".join(parts))
    if len(files) > limit:
        lines.append(f"…另有 {len(files) - limit} 个文件")
    return "\n".join(lines)


def _format_task_file_text(data: Any, task_id: str, name: str = "") -> str:
    if not isinstance(data, dict):
        return f"AgentTeams 任务文件内容 {task_id}\n（无内容）"
    fname = data.get("name") or name or "?"
    version = str(data.get("version") or "")
    text = str(data.get("text") or "")
    truncated = bool(data.get("truncated"))
    next_offset = data.get("nextOffset")
    lines = [
        f"AgentTeams 任务文件内容 {task_id} · {fname}"
        + (f" · version={version}" if version else "")
    ]
    if data.get("sensitive"):
        lines.append("（敏感文件：谨慎引用/转发）")
    if truncated:
        lines.append(
            f"…已截断，nextOffset={next_offset}"
            + (f"（续读：file_offset={next_offset}、file_version={version}）" if version else "")
        )
    lines.append("")
    lines.append(text)
    return "\n".join(lines)


def _format_task_traces(data: Any, task_id: str, limit: int = 5) -> str:
    if not isinstance(data, dict):
        return f"AgentTeams 任务 Trace {task_id}\n（无数据）"
    traces = [t for t in (data.get("traces") or []) if isinstance(t, dict)]
    evidence = data.get("evidence") or []
    links = data.get("causal_links") or []
    gaps = data.get("gaps") or []
    lines = [
        f"AgentTeams 任务 Trace {task_id} · team={data.get('team_id') or '?'} · complete={bool(data.get('retrieval_complete'))}",
        f"traces={len(traces)} · evidence={len(evidence)} · causal_links={len(links)} · gaps={len(gaps)}",
    ]
    for t in traces[:limit]:
        tr = t.get("trace") if isinstance(t.get("trace"), dict) else {}
        name = tr.get("name") or t.get("correlation") or "?"
        trace_id = tr.get("id") or tr.get("traceId") or ""
        obs = t.get("observations") or []
        line = f"- {t.get('task_id') or '?'} · {name}"
        if trace_id:
            line += f" · id={str(trace_id)[:24]}"
        if isinstance(obs, list):
            line += f" · observations={len(obs)}"
        lines.append(line)
    if len(traces) > limit:
        lines.append(f"…另有 {len(traces) - limit} 条 trace")
    if gaps:
        lines.append("gaps: " + "; ".join(str(g)[:160] for g in gaps[:5]))
    return "\n".join(lines)

def _format_task_detail(task: Dict[str, Any], ctx: dict[str, str]) -> str:
    if not task:
        return f"AgentTeams 任务{_actor_label(ctx)}\n（无任务详情）"
    lines = [
        f"AgentTeams 任务{_actor_label(ctx)}",
        f"- id: {task.get('id') or task.get('task_id') or '?'}",
        f"- 标题: {str(task.get('title') or '').replace(chr(10), ' ')[:300]}",
        f"- 类型: {task.get('task_kind') or '?'}；状态: {task.get('status') or '?'}；结果: {task.get('result_status') or '—'}",
    ]
    for key in ("assignee_id", "project_uid", "team_id", "submission_id"):
        if task.get(key):
            lines.append(f"- {key}: {task[key]}")
    spec = str(task.get("spec") or task.get("description") or "").replace("\n", " ").strip()
    if spec:
        lines.append(f"- spec: {spec[:500]}{'…' if len(spec) > 500 else ''}")
    result = task.get("result")
    if result is not None:
        import json

        try:
            rendered = json.dumps(result, ensure_ascii=False)
        except TypeError:
            rendered = str(result)
        rendered = rendered.replace("\n", " ")
        lines.append(f"- result: {rendered[:500]}{'…' if len(rendered) > 500 else ''}")
    return "\n".join(lines)


async def _controller_call(method: str, path: str, token: str, body: Any = None) -> tuple[int, Any, str]:
    from agentteams_connector.ctl_client import ctl_json

    return await ctl_json(method, path, token, body)


async def agentteams_qwenpaw_workbench_tasks(
    action: str = "list",
    task_id: str = "",
    summary: str = "",
    notes: str = "",
    result_status: str = "SUCCESS",
    limit: int = 5,
    status: str = "",
    artifact_name: str = "",
    artifact_key: str = "",
    artifact_sha256: str = "",
    artifact_size: int = 0,
    file_name: str = "",
    file_version: str = "",
    file_offset: int = 0,
    file_limit: int = 8192,
    include_related: bool = False,
) -> str:
    """List or act on AgentTeams tasks assigned to the bound external agent.

    Args:
        action: ``list``, ``get``, ``claim``, ``progress``, ``submit``, ``artifacts``, ``timeline``, ``artifact_register``, ``reviews``, ``attention``, ``files`` or ``traces``.
        task_id: Required for all actions except ``list``.
        summary: Short result summary for ``submit``.
        notes: Progress note for ``progress``.
        result_status: ``SUCCESS`` (default) or failure status for ``submit``.
        limit: Maximum tasks shown for ``list`` (1-20).
        status: Optional task status filter for ``list`` (for example ``in_progress``, ``submitted`` or ``completed``); empty shows all.
        artifact_name: Artifact file name for ``artifact_register``.
        artifact_key: Relative object-storage key for ``artifact_register``.
        artifact_sha256: 64-hex sha256 of the artifact bytes for ``artifact_register``.
        artifact_size: Optional artifact size in bytes for ``artifact_register``.
        file_name: Task file name for ``files`` (empty lists the catalog; set to read text).
        file_version: Task file version for ``files`` text reads past offset 0.
        file_offset: Text read offset in bytes for ``files`` (default 0).
        file_limit: Text read length in bytes for ``files`` (4-32768, default 8192).
        include_related: Include related task traces for ``traces`` (default false).
    """
    ctx, error = _binding_context(allow_worker=True)
    if error:
        return error
    action = (action or "list").strip().lower()
    if action not in (
        "list",
        "get",
        "claim",
        "progress",
        "submit",
        "artifacts",
        "timeline",
        "artifact_register",
        "reviews",
        "attention",
        "files",
        "traces",
    ):
        return _TASKS_TOOL_USAGE
    from urllib.parse import quote
    from urllib.parse import urlencode

    if action == "list":
        if not ctx.get("agent"):
            return "当前绑定缺少 agent 名称，无法按 assignee 查询任务。"
        query = urlencode({"assignee_id": ctx["agent"], "limit": _bounded_limit(limit, 5)})
        status_code, data, text = await _controller_get("/api/v1/tasks?" + query, ctx["token"])
        if status_code != 200:
            return _read_error(status_code, data, text)
        wanted_status = (status or "").strip().lower()
        if wanted_status:
            tasks = data.get("tasks") if isinstance(data, dict) else None
            matched = [
                task for task in (tasks if isinstance(tasks, list) else [])
                if isinstance(task, dict) and str(task.get("status") or "").strip().lower() == wanted_status
            ]
            if not matched:
                return f"AgentTeams 任务{_actor_label(ctx)}（status={wanted_status} 无匹配）"
            data = {**data, "tasks": matched}
        return _format_task_list(data, ctx, _bounded_limit(limit, 5))
    task_id = (task_id or "").strip()
    if not task_id:
        return _TASKS_TOOL_USAGE
    task_path = "/api/v1/tasks/" + quote(task_id, safe="")
    if action == "get":
        status, data, text = await _controller_get(task_path, ctx["token"])
        if status != 200:
            return _read_error(status, data, text)
        return _format_task_detail(_task_payload(data), ctx)
    if action == "artifacts":
        status, data, text = await _controller_get(task_path + "/artifacts", ctx["token"])
        if status != 200:
            return _read_error(status, data, text)
        return _format_task_artifacts(data, task_id, ctx, _bounded_limit(limit, 10, maximum=50))
    if action == "timeline":
        status, data, text = await _controller_get(task_path + "/timeline", ctx["token"])
        if status != 200:
            return _read_error(status, data, text)
        return _format_task_timeline(data, task_id, ctx, _bounded_limit(limit, 10, maximum=50))
    if action == "reviews":
        status, data, text = await _controller_get(task_path + "/reviews", ctx["token"])
        if status != 200:
            return _read_error(status, data, text)
        return _format_task_reviews(data, task_id, ctx, _bounded_limit(limit, 10, maximum=50))
    if action == "attention":
        status, data, text = await _controller_get(task_path + "/attention", ctx["token"])
        if status != 200:
            return _read_error(status, data, text)
        return _format_task_attention(data, task_id, ctx, _bounded_limit(limit, 10, maximum=50))
    if action == "files":
        if (file_name or "").strip():
            try:
                limit_bytes = int(file_limit)
            except (TypeError, ValueError):
                limit_bytes = 8192
            limit_bytes = max(4, min(32768, limit_bytes))
            query: Dict[str, str] = {
                "name": file_name.strip(),
                "view": "text",
                "limit": str(limit_bytes),
            }
            if file_offset and file_offset > 0:
                if not (file_version or "").strip():
                    return "读取任务文件 offset>0 时必须带 file_version（上一次返回的 version）。"
                query["offset"] = str(int(file_offset))
                query["version"] = file_version.strip()
            status, data, text = await _controller_get(
                task_path + "/files?" + urlencode(query), ctx["token"]
            )
            if status != 200:
                return _read_error(status, data, text)
            return _format_task_file_text(data, task_id, file_name.strip())
        status, data, text = await _controller_get(
            task_path + "/files", ctx["token"]
        )
        if status != 200:
            return _read_error(status, data, text)
        return _format_task_files(data, task_id, _bounded_limit(limit, 20, maximum=50))
    if action == "traces":
        query_suffix = "?includeRelated=true" if include_related else ""
        status, data, text = await _controller_get(
            task_path + "/traces" + query_suffix, ctx["token"]
        )
        if status != 200:
            return _read_error(status, data, text)
        return _format_task_traces(data, task_id, _bounded_limit(limit, 5, maximum=20))
    if action == "artifact_register":
        return await _register_task_artifact(
            task_path, task_id, ctx,
            (artifact_name or "").strip(),
            (artifact_key or "").strip(),
            (artifact_sha256 or "").strip().lower(),
            artifact_size or 0,
        )
    if action == "claim":
        status, data, text = await _controller_call(
            "POST",
            task_path + "/claim",
            ctx["token"],
            {
                "holder_type": "external",
                "holder_id": ctx["agent"],
                "ttl_seconds": 600,
            },
        )
    elif action == "progress":
        status, data, text = await _controller_call(
            "POST",
            task_path + "/progress",
            ctx["token"],
            {"status": "in_progress", "notes": (notes or "working").strip()},
        )
    else:  # submit
        status, data, text = await _controller_call(
            "POST",
            task_path + "/submit",
            ctx["token"],
            {
                "result_status": (result_status or "SUCCESS").strip().upper(),
                "result": {"summary": (summary or "completed by QwenPaw assistant").strip()},
            },
        )
    if status != 200:
        return _read_error(status, data, text)
    # Some external task action responses are summary receipts rather than
    # full task objects. Refresh the task so the agent always sees the
    # current id/title/status/result.
    refreshed_status, refreshed_data, refreshed_text = await _controller_get(task_path, ctx["token"])
    if refreshed_status == 200:
        return _format_task_detail(_task_payload(refreshed_data), ctx)
    return _format_task_detail(_task_payload(data), ctx)
