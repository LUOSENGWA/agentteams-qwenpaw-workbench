# -*- coding: utf-8 -*-
"""attention 决策面（读聚合 + 人类身份答回）。

背景：AgentTeams 生产已有 attention 模型（request_attention #1206/#1229）——
worker 卡住时往任务房间发 ``ATTENTION_<KIND>: <task-id> - <question>`` 并
@ leader + 人类。本模块把工作台升级为**结构化决策弹窗**的数据面：

- ``GET /attention``：读侧。复用现有 controller 代理取项目列表，逐项目拉
  ``GET /api/v1/projects/{id}/attention?include_resolved=0&limit=200``
  合并；过滤 resolved；按 ``requested_at`` 倒序；30s 进程内缓存
  （``refresh=1`` 绕过）。**controller 404 = 端点未部署（旧版本）→ 返回
  ``{"deployed": false, "items": []}``**（HTTP 200，UI 诚实降级：不显示
  badge，不报错）；逐项目失败不致命（记 ``errors`` 数组，其余照常返回）。
- ``POST /attention/answer``：答侧。以**人类身份**（Matrix 登录 token）把
  决策发回任务房间——复用现有 matrix 代理发送路径（``matrix_client.
  send_message``），不写任务 meta、不改 worker。消息固定格式：
  ``DECISION: <task_id> → <answer>`` +（option_id 存在时附一行
  ``option: <id>``）+（basis 存在时换行 ``basis: ...``）。
  校验：有 options 时 answer 必须是该请求 option id 之一；无 options 时
  自由文本 ≤500。本地持久化 ``<state>/attention-answered.json``（key =
  ``task_id:kind:attempt``）用于去重（重复回答 → 409）与 UI 状态；
  room 缺失 / 发送失败 → 502。

NMH §8 对齐（只体现在字段/文案，不新增协议）：选项=options、推荐=
suggested（仅提示，绝不自动选中/提交）、期限=expires_at、依据=basis
（写入答案消息）、兜底=模式切换类选项 human-only（不做自动执行）。

挂接：``router.build_router()`` 在 catch-all（approval_api）之前 include
本域 router（``/attention*`` 固定路径必须排在 ``/{target}/{path:path}`` 前）。
本模块**不做模块级 router 导入**（函数内惰性导入，同 ctl_client 模式）——
router.py 在模块尾部 import 本模块，模块级互导会成环。
"""
from __future__ import annotations

import asyncio
import json
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import quote as _quote

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

# 30s 进程内聚合缓存（GET /attention 的重复轮询不再打 controller）。
_CACHE_TTL = 30.0
#: 未部署（旧 controller）结果缓存更久：每 30s 重扫 N 个项目是纯浪费。
_NOT_DEPLOYED_TTL = 120.0
# 模块级缓存——名字以 ``_cache`` 结尾（tests/conftest 的
# ``_clear_module_caches`` 按此约定统一清，防跨测试泄漏）。
_attention_cache: Dict[str, Any] = {}
# answered 文件读写锁（进程内；单进程插件）。
_LOCK = threading.Lock()

_ANSWERED_FILENAME = "attention-answered.json"
_MAX_ANSWER_LEN = 500  # 无 options 时自由文本上限（契约）
_MAX_PROJECTS = 100  # 项目数上限（与 projects_workflow 一致，防失控）
_CONCURRENCY = 4  # 逐项目并发（与 projects_workflow 一致）
_TASK_LIST_LIMIT = 200  # task List 默认 50 / 上限 200（显式取满，防静默截断）


# ── 本地 answered 持久化（去重 + UI 状态） ──────────────────────────


def _answered_path():
    from . import config as config_mod  # 惰性（conftest 重定向 _CONFIG_DIR）

    return config_mod._CONFIG_DIR / _ANSWERED_FILENAME


def _load_answered() -> Dict[str, Any]:
    p = _answered_path()
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def _save_answered(entries: Dict[str, Any]) -> None:
    p = _answered_path()
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_name(p.name + ".tmp")
    tmp.write_text(
        json.dumps(entries, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    tmp.replace(p)


def _answer_key(task_id: Any, kind: Any, attempt: Any) -> str:
    """去重键 = ``task_id:kind:attempt``（同一请求的重复回答被 409 挡下）。"""
    return f"{task_id or ''}:{kind or 'other'}:{attempt if attempt is not None else 1}"


def _attempt_eq(a: Any, b: Any) -> bool:
    try:
        return int(a) == int(b)
    except (TypeError, ValueError):
        return str(a or "") == str(b or "")


def _requested_ts(v: Any) -> float:
    """requested_at → epoch（排序用；解析失败 → 0 = 排最后，不伪造）。"""
    s = str(v or "").strip()
    if not s:
        return 0.0
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.timestamp()
    except ValueError:
        return 0.0


# ── 读侧：聚合 ─────────────────────────────────────────────────────


async def _fetch_all(include_resolved: bool) -> Dict[str, Any]:
    """双域 attention 聚合（TaskForge task-level 主 + legacy project-level 补）。

 Pass1（TaskForge 域）：`GET /api/v1/tasks` → 逐 task
 `GET /api/v1/tasks/{id}/attention`（service 契约：无记录 = 200 空数组；
 404 = 该 task 不在此域 → 跳过）。
 Pass2（legacy 域）：`GET /api/v1/projects` → 逐项目
 `GET /api/v1/projects/{uid}/attention`（MinIO meta.json 域；TaskForge
 项目在该域无 meta → 404 JSON 体 = 正常跳过）。
 跨域按 `task_id:kind:attempt` 去重（TaskForge 域优先）。

 返回 `{"deployed": bool, "items": [...], "errors": [...]}`：
 - 两域端点均缺席（旧 controller：/tasks 与项目 attention 均 plain-404
   非 JSON 体）→ `deployed=False, items=[]`（诚实降级信号）；
 - 任一列表 403 = 权限契约 → `errors[]` 说明原因（该域降级，另一域
   的 items 照常返回）；
 - 无 token / 无地址 → 抛 502；列表 5xx/不可达 → 记 `errors`（另一域
   仍可返回 items，不致命）；
 - 逐 task / 逐项目失败（5xx/异常）→ 记 `errors`，其余照常。
 """
    from . import config as config_mod
    from . import controller_auth
    from . import router as router_mod
    from . import worker_status

    cfg = config_mod.load_config()
    # 管理面凭据：显式管理员 token，或能力探测已确认可用的 Matrix token
    # （matrix_l1/matrix_scoped）——0.5.2-beta9.9 D7：attention 是最后未接
    # ensure_probe_before_dial 的端点（beta9.8 已接 file-sync/worker-status，
    # attention 漏接）→ 前端无流量时探测缓存恒空 → _token_or_none 恒 None
    # → 首调 502「未配置 Controller token」。现拨号前先主动探测一次（30s
    # 缓存 + 单飞 + unreachable 退避 60s，与其他端点同一退避钟）；旧
    # Controller/未探测保持旧语义（502）。
    await controller_auth.ensure_probe_before_dial(cfg)
    token = router_mod._token_or_none(cfg) or ""
    if not token:
        raise HTTPException(
            status_code=502, detail="未配置 Controller token，无法拉取 attention"
        )
    base_urls = router_mod._ordered_addresses(cfg, "controller")
    if not base_urls:
        raise HTTPException(status_code=502, detail="未配置 Controller 地址")
    base = base_urls[0].rstrip("/")

    errors: List[str] = []
    items: List[Dict[str, Any]] = []
    not_deployed = False          # legacy 域：端点未部署（旧 controller plain-404）
    legacy_plain_404 = False      # legacy 域 plain-404 证据（projects 列表或 attention 端点）
    taskforge_plain_404 = False   # TaskForge 域 plain-404 证据（/api/v1/tasks 旧 controller 无路由）
    sem = asyncio.Semaphore(_CONCURRENCY)

    # ── Pass1: TaskForge task-level attention（主数据源）──────────────
    # service 契约：无 attention 记录的 task = 200 + {"attention": []}；
    # 404 = task 不在此域（legacy 形 id）或无读权限 → 跳过。
    raw_tasks: List[Any] = []
    projects_prefetched: Optional[tuple] = None
    st, data, _text = await worker_status._ctl_get(
        f"{base}/api/v1/tasks?limit={_TASK_LIST_LIMIT}", token
    )
    if st == 200:
        if isinstance(data, dict):
            raw_tasks = data.get("tasks") or []
        elif isinstance(data, list):
            raw_tasks = data
    elif st == 404:
        # 旧 controller（mux 无 /api/v1/tasks 路由）= 非 JSON 体。
        taskforge_plain_404 = True
    elif st == 403:
        # L2 team-scoped identity may be denied the unfiltered global list but
        # allowed to read accessible projects and their project-scoped tasks.
        # Reuse this project fetch for Pass2 instead of issuing it twice.
        pst, pdata, ptext = await worker_status._ctl_get(
            f"{base}/api/v1/projects", token
        )
        projects_prefetched = (pst, pdata, ptext)
        if pst == 200:
            raw_projects = (
                pdata
                if isinstance(pdata, list)
                else (pdata.get("projects", []) if isinstance(pdata, dict) else [])
            )
            projects_for_tasks: List[Dict[str, Any]] = []
            seen_projects: set = set()
            for p in raw_projects if isinstance(raw_projects, list) else []:
                if not isinstance(p, dict):
                    continue
                pid = str(p.get("project_uid") or p.get("project_id") or "")
                if not pid or pid in seen_projects:
                    continue
                seen_projects.add(pid)
                projects_for_tasks.append(p)
            projects_for_tasks = projects_for_tasks[:_MAX_PROJECTS]

            async def _one_project_tasks(proj: Dict[str, Any]) -> None:
                pid = str(proj.get("project_uid") or proj.get("project_id") or "")
                if not pid:
                    return
                async with sem:
                    try:
                        tst, tdata, _ttext = await worker_status._ctl_get(
                            f"{base}/api/v1/tasks?project_uid={_quote(pid, safe='')}"
                            f"&limit={_TASK_LIST_LIMIT}",
                            token,
                        )
                    except Exception as exc:  # noqa: BLE001
                        errors.append(f"{pid}: {str(exc)[:120]}")
                        return
                if tst == 200:
                    if isinstance(tdata, dict):
                        raw_tasks.extend(tdata.get("tasks") or [])
                    elif isinstance(tdata, list):
                        raw_tasks.extend(tdata)
                elif tst == 404:
                    return
                elif tst == 403:
                    errors.append(
                        f"{pid}: Controller 403（权限契约——当前身份无 project tasks 读权限）"
                    )
                else:
                    errors.append(
                        f"{pid}: " + ("unreachable" if tst == 0 else f"Controller {tst}")
                    )

            if projects_for_tasks:
                await asyncio.gather(
                    *(_one_project_tasks(p) for p in projects_for_tasks)
                )
        else:
            errors.append(
                "任务列表不可用：Controller 403（权限契约——当前身份无 /tasks 读权限，"
                + ("且项目列表 unreachable" if pst == 0 else f"且项目列表 Controller {pst}")
                + "）"
            )
    else:
        errors.append("任务列表: " + ("unreachable" if st == 0 else f"Controller {st}"))

    tasks = [t for t in raw_tasks if isinstance(t, dict) and t.get("id")][
        :_TASK_LIST_LIMIT
    ]

    async def _one_task(t: Dict[str, Any]) -> None:
        tid = str(t.get("id") or "")
        url = f"{base}/api/v1/tasks/{_quote(tid, safe='')}/attention"
        async with sem:
            try:
                st2, data2, _t2 = await worker_status._ctl_get(url, token)
            except Exception as exc:
                errors.append(f"{tid}: {str(exc)[:120]}")
                return
        if st2 == 404:
            # task 不在此域 / 无读权限 → 跳过（正常情形）。
            return
        if st2 != 200:
            errors.append(
                f"{tid}: " + ("unreachable" if st2 == 0 else f"Controller {st2}")
            )
            return
        payload = data2 if isinstance(data2, dict) else {}
        for it in payload.get("attention") or []:
            if not isinstance(it, dict):
                continue
            if not include_resolved and it.get("resolved"):
                continue
            it2 = dict(it)
            # 字段对齐（本端点 item 契约 ← service attentionView）：
            # requested_at ← created_at（UI 按此倒序）；project_id ←
            # task.project_uid（展示 + 前端 resolveAttentionRoom 兜底
            # 字段；TaskForge task 可能无 Matrix room → 答侧诚实
            # 502，resolve 走 API POST /tasks/{id}/attention/resolve，
            # 本端点不覆盖）。
            it2.setdefault("task_id", tid)
            it2.setdefault("task_title", str(t.get("title") or ""))
            it2.setdefault("task_status", str(t.get("status") or ""))
            it2.setdefault(
                "requested_at", str(it.get("created_at") or it.get("updated_at") or "")
            )
            it2.setdefault("project_id", str(t.get("project_uid") or ""))
            items.append(it2)

    if tasks:
        await asyncio.gather(*(_one_task(t) for t in tasks))

    # ── Pass2: legacy project-level attention（补充数据源）────────────
    if projects_prefetched is not None:
        st, data, _text = projects_prefetched
    else:
        st, data, _text = await worker_status._ctl_get(f"{base}/api/v1/projects", token)
    if st == 404:
        # /api/v1/projects 本身未部署（很旧 controller）→ legacy 域缺席，
        # deployed 判定交给 Pass1 结果。
        legacy_plain_404 = True
    elif st == 403:
        # 权限契约（ND-2）：当前身份无 /projects 读权限 → 只影响该域；
        # Pass1（TaskForge）结果照常返回（旧行为此处直接返回契约体 =
        # TaskForge 项丢失）。
        errors.append(
            "项目列表不可用：Controller 403（权限契约——当前身份无"
            " /projects 读权限，该域 attention 项无法枚举）"
        )
    elif st != 200:
        errors.append(
            "项目列表: " + ("unreachable" if st == 0 else f"Controller {st}")
        )
    else:
        raw_list = (
            data
            if isinstance(data, list)
            else (data.get("projects", []) if isinstance(data, dict) else [])
        )
        # 项目去重（同前端 fetchProjectSummaries 约定：按项目 id，优先带 team 者）。
        # LIVE /projects schema 的项目标识字段 = project_uid（旧客户端曾假设
        # project_id；两者都认，project_uid 优先）。
        by_id: Dict[str, Any] = {}
        for p in raw_list if isinstance(raw_list, list) else []:
            if not isinstance(p, dict):
                continue
            pid = str(p.get("project_uid") or p.get("project_id") or "")
            if not pid:
                continue
            cur = by_id.get(pid)
            if cur is None:
                by_id[pid] = p
            elif not str(cur.get("owner_team_id") or cur.get("team_id") or "") and str(p.get("owner_team_id") or p.get("team_id") or ""):
                by_id[pid] = p
        projects = list(by_id.values())[:_MAX_PROJECTS]

        async def _one(proj: Dict[str, Any]) -> None:
            nonlocal not_deployed, legacy_plain_404
            # plain-404（端点未部署）一旦出现即整体降级：其余项目（含排队
            # 中的协程）不再发请求，否则旧 controller 下每次轮询要顺序扫
            # 完全部项目（实测 36s）。
            if not_deployed:
                return
            pid = str(proj.get("project_uid") or proj.get("project_id") or "")
            team = proj.get("owner_team_id") or proj.get("team_id")
            team_q = (
                f"&team={_quote(team, safe='')}"
                if isinstance(team, str) and team
                else ""
            )
            inc = 1 if include_resolved else 0
            url = (
                f"{base}/api/v1/projects/{_quote(pid, safe='')}"
                f"/attention?include_resolved={inc}&limit=200{team_q}"
            )
            async with sem:
                try:
                    st2, data2, _t2 = await worker_status._ctl_get(url, token)
                except Exception as exc:
                    errors.append(f"{pid}: {str(exc)[:120]}")
                    return
            if st2 == 404:
                if isinstance(data2, dict) and data2.get("message"):
                    # 新 controller：项目不在 MinIO 域（TaskForge 项目无
                    # 该域 meta.json）= 正常情形，跳过（404 非 JSON 体才
                    # 判端点未部署）。
                    return
                # 非 JSON 体 404 = 旧 controller 端点未部署（mux 404）→
                # 整体诚实降级（404 不会触发 ctl_client 地址级 failover：
                # 确定性 4xx 立即返回）。
                not_deployed = True
                legacy_plain_404 = True
                return
            if st2 != 200:
                errors.append(
                    f"{pid}: " + ("unreachable" if st2 == 0 else f"Controller {st2}")
                )
                return
            payload = data2 if isinstance(data2, dict) else {}
            for it in payload.get("items") or []:
                if not isinstance(it, dict):
                    continue
                if not include_resolved and it.get("resolved"):
                    continue
                it2 = dict(it)
                it2.setdefault("project_id", str(payload.get("project_id") or pid))
                items.append(it2)

        if projects:
            await asyncio.gather(*(_one(p) for p in projects))

    # 跨域去重（task_id:kind:attempt = 答侧去重键；保首次出现 = TaskForge
    # 域优先）。
    deduped: List[Dict[str, Any]] = []
    seen: set = set()
    for it in items:
        k = _answer_key(it.get("task_id"), it.get("kind"), it.get("attempt"))
        if k in seen:
            continue
        seen.add(k)
        deduped.append(it)

    # deployed 判定（旧契约语义保持）：旧 controller = 两域 attention 端点
    # 均缺席（Pass1 /tasks plain-404 且 Pass2 plain-404）→ 诚实降级信号；
    # 新 controller = 至少一域端点存在 → True。
    if taskforge_plain_404 and legacy_plain_404:
        return {"deployed": False, "items": [], "errors": errors}

    # requested_at 倒序（解析失败的排最后，不伪造）。
    deduped.sort(key=lambda it: _requested_ts(it.get("requested_at")), reverse=True)
    return {"deployed": True, "items": deduped, "errors": errors}


def _with_answered(result: Dict[str, Any]) -> Dict[str, Any]:
    """聚合结果 + 本地 answered 状态（UI 去重标记 + 历史段）。

 每项补 ``answered_locally``；顶层补 ``count`` / ``cached`` / ``errors`` /
 ``answered_history``（本地已答记录，answered_at 倒序）。
 """
    answered = _load_answered()
    out_items = []
    for it in result.get("items", []):
        key = _answer_key(it.get("task_id"), it.get("kind"), it.get("attempt"))
        out_items.append({**it, "answered_locally": bool(answered.get(key))})
    history = [
        rec
        for rec in sorted(
            answered.values(),
            key=lambda r: str((r or {}).get("answered_at") or ""),
            reverse=True,
        )
        if isinstance(rec, dict)
    ]
    return {
        "deployed": bool(result.get("deployed", True)),
        "items": out_items,
        "count": len(out_items),
        "errors": list(result.get("errors", [])),
        "cached": bool(result.get("cached", False)),
        "answered_history": history,
    }


#: 溯源富化字段（#1394，上游 taskflow.py 写入 attention item 的解决面）。
_PROVENANCE_FIELDS = (
    "resolvedVia",
    "resolvedBy",
    "resolveEvidence",
    "resolvedAt",
    "notification_log",
)


async def _enrich_history(payload: Dict[str, Any]) -> Dict[str, Any]:
    """给 ``answered_history`` 附解决溯源（#1394 S0+S4a）。

 历史 = 本地已答记录（回答时落盘的字段）；``resolved*`` / ``notification_log``
 写在**上游 attention item**（任务流解决时）。富化：取 include_resolved=1
 聚合（优先用新鲜缓存，未命中现扫一次并存缓存），按
 ``task_id:kind:attempt`` 建 item map，逐条 history 拷贝**存在**的溯源
 字段（缺席 → 字段不落，UI 不显示——诚实降级）。当前 Controller
 attention 端点为固定结构体不透传这些字段 → 拷贝全部落空、payload 原样
 返回（零行为变化）；上游端点扩展后自动生效。items/count 语义不变。
 """
    history = payload.get("answered_history") or []
    if not history:
        return payload
    resolved_result: Optional[Dict[str, Any]] = None
    hit = _attention_cache.get("1")
    if hit and hit[0] > time.monotonic():
        resolved_result = hit[1]
    if resolved_result is None:
        try:
            resolved_result = await _fetch_all(True)
        except HTTPException:
            resolved_result = None
        else:
            ttl = (
                _CACHE_TTL
                if resolved_result.get("deployed", True)
                else _NOT_DEPLOYED_TTL
            )
            _attention_cache["1"] = (
                time.monotonic() + ttl,
                dict(resolved_result),
            )
    if not resolved_result or not resolved_result.get("deployed"):
        return payload
    by_key: Dict[str, Dict[str, Any]] = {}
    for it in resolved_result.get("items", []):
        if not isinstance(it, dict) or not it.get("resolved"):
            continue
        by_key[_answer_key(it.get("task_id"), it.get("kind"), it.get("attempt"))] = it
    enriched = []
    for rec in history:
        if not isinstance(rec, dict):
            enriched.append(rec)
            continue
        src = by_key.get(str(rec.get("key") or ""))
        if not src:
            enriched.append(rec)
            continue
        r = dict(rec)
        for f in _PROVENANCE_FIELDS:
            v = src.get(f)
            if v is not None:
                r[f] = v
        enriched.append(r)
    payload["answered_history"] = enriched
    return payload


async def _find_item(task_id: str, kind: str, attempt: Any) -> Optional[Dict[str, Any]]:
    """定位被回答的原请求（options 校验用）：先查 30s 聚合缓存（未答项
 都在里面），未命中则绕过缓存现扫一次（回答是低频人工动作，成本可接受）。
 找不到 → None（按无 options 处理：自由文本 ≤500）。"""
    hit = _attention_cache.get("0")
    if hit and hit[0] > time.monotonic():
        for it in hit[1].get("items", []):
            if (
                str(it.get("task_id") or "") == task_id
                and str(it.get("kind") or "other") == str(kind or "other")
                and _attempt_eq(it.get("attempt"), attempt)
            ):
                return it
    try:
        result = await _fetch_all(False)
    except HTTPException:
        return None
    for it in result.get("items", []):
        if (
            str(it.get("task_id") or "") == task_id
            and str(it.get("kind") or "other") == str(kind or "other")
            and _attempt_eq(it.get("attempt"), attempt)
        ):
            return it
    return None


# ── 端点 ───────────────────────────────────────────────────────────


class AttentionAnswerRequest(BaseModel):
    """人类身份答回请求（字段 = NMH §8 对齐的答案面）。"""

    room_id: str = ""  # 任务房间（! 开头）；缺失 → 502（定位不到房间）
    task_id: str = ""
    kind: str = "other"
    attempt: int = 1
    answer: str = ""  # 有 options = option id 之一；无 = 自由文本 ≤500
    option_id: Optional[str] = None  # 点选的结构化选项 id（#1449）；自由文本不带
    text: Optional[str] = None  # 可选补充（答案消息的第二行）
    basis: Optional[str] = None  # 可选依据（写入答案消息 ``basis: ...`` 行）


def build_attention_router() -> APIRouter:
    """attention 决策域 router（挂在 /agentteams-proxy 前缀下）。

 固定路径（/attention、/attention/answer）——必须注册在 catch-all
 （approval_api，``/{target}/{path:path}``）之前，否则会被吞。
 """
    router = APIRouter(tags=["attention"])

    @router.get("/attention")
    async def attention_list(include_resolved: int = 0, refresh: int = 0) -> Dict[str, Any]:
        """聚合未答（默认）/全部 attention 项：30s 进程内缓存，refresh=1 绕过。

 controller 404（端点未部署）→ HTTP 200 + ``{"deployed": false, "items": []}``
 （UI 诚实降级：不显示 badge，不报错）；controller 不可用（无 token/
 5xx）→ 502（前端保留旧值/隐藏入口）。
 """
        inc = 1 if int(include_resolved) == 1 else 0
        key = str(inc)
        if not int(refresh):
            hit = _attention_cache.get(key)
            if hit and hit[0] > time.monotonic():
                result = dict(hit[1])
                result["cached"] = True
                return await _enrich_history(_with_answered(result))
        result = await _fetch_all(inc == 1)
        result["cached"] = False
        ttl = _CACHE_TTL if result.get("deployed", True) else _NOT_DEPLOYED_TTL
        _attention_cache[key] = (time.monotonic() + ttl, result)
        return await _enrich_history(_with_answered(result))

    @router.post("/attention/answer")
    async def attention_answer(req: AttentionAnswerRequest) -> Dict[str, Any]:
        """以人类身份把决策发回任务房间（Matrix 消息，DECISION 行格式）。

 校验链：task_id/answer 必填 → 400；room 缺失 → 502；本地已答（key 命中）
 → 409；有 options 时 answer 必须是 option id 之一 → 否则 400；无 options
 时自由文本 ≤500 → 否则 400；Matrix 发送失败 → 502。成功：写本地记录
 （key=task_id:kind:attempt）+ 返回 event_id。
 """
        from . import config as config_mod
        from . import matrix_client
        from . import router as router_mod

        task_id = (req.task_id or "").strip()
        answer = (req.answer or "").strip()
        if not task_id:
            raise HTTPException(status_code=400, detail="task_id 必填")
        if not answer:
            raise HTTPException(status_code=400, detail="answer 必填")

        room_id = (req.room_id or "").strip()
        if not room_id:
            raise HTTPException(
                status_code=502, detail="未定位到任务房间（room_id 缺失），无法发送回答"
            )

        key = _answer_key(task_id, req.kind, req.attempt)
        with _LOCK:
            if key in _load_answered():
                raise HTTPException(
                    status_code=409, detail="该决策已回答（本地去重拦截）"
                )

        # answer 校验：有 options → option id 之一；无 → 自由文本 ≤500。
        item = await _find_item(task_id, req.kind, req.attempt)
        options = (item or {}).get("options") or []
        option_ids = [
            str(o.get("id") or "")
            for o in options
            if isinstance(o, dict) and o.get("id")
        ]
        if option_ids:
            if answer not in option_ids:
                raise HTTPException(
                    status_code=400,
                    detail=f"answer 必须是该请求的选项之一：{', '.join(option_ids)}",
                )
        elif len(answer) > _MAX_ANSWER_LEN:
            raise HTTPException(
                status_code=400,
                detail=f"自由文本回答不得超过 {_MAX_ANSWER_LEN} 字符",
            )

        # option_id（#1449）：点结构化选项时带 option 的 id（非 label）；
        # 自由文本不带。失配 fail-closed（带 option_id 且 ≠ answer = 契约
        # 不一致）；合法域已由上方「answer ∈ option_ids」校验覆盖。
        option_id = (req.option_id or "").strip()
        if option_id and option_id != answer:
            raise HTTPException(
                status_code=400,
                detail="optionId 与 answer 不一致（点选项时两者应为同一 option id）",
            )
        option_label = (
            next(
                (
                    str(o.get("label") or "")
                    for o in options
                    if isinstance(o, dict) and str(o.get("id") or "") == option_id
                ),
                "",
            )
            if option_id
            else ""
        )

        # 人类身份发送（Matrix 登录 token = 当前登录人类账号本身）。
        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        if not token:
            raise HTTPException(
                status_code=401, detail="未登录 Matrix，无法以人类身份回答"
            )
        homeserver = router_mod._pick_address(cfg, "matrix")
        if not homeserver:
            raise HTTPException(status_code=502, detail="未配置 Matrix 地址")

        lines = [f"DECISION: {task_id} → {answer}"]
        if option_id:
            lines.append(f"option: {option_id}")
        text_supplement = (req.text or "").strip()
        if text_supplement:
            lines.append(text_supplement)
        basis = (req.basis or "").strip()
        if basis:
            lines.append(f"basis: {basis}")
        body = "\n".join(lines)

        try:
            result = await asyncio.to_thread(
                matrix_client.send_message, homeserver, token, room_id, body
            )
        except matrix_client.MatrixError as exc:
            raise HTTPException(status_code=502, detail=f"发送回答失败：{exc}") from exc
        except Exception as exc:  # noqa: BLE001 — 网络/超时族 → 502 + 归因
            from . import selfcheck

            raise HTTPException(
                status_code=502,
                detail=f"发送回答失败：{selfcheck._classify_error(exc)}"
                f"{router_mod._pinned_note(cfg)}",
            ) from exc

        answered_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        record = {
            "key": key,
            "task_id": task_id,
            "kind": req.kind,
            "attempt": req.attempt,
            "answer": answer,
            # #1449：点选的结构化选项 id + label（展示便利）；自由文本不带。
            "optionId": option_id or None,
            "optionLabel": option_label or None,
            "basis": basis or None,
            "room_id": room_id,
            "answered_at": answered_at,
            "event_id": str((result or {}).get("event_id") or ""),
        }
        with _LOCK:
            entries = _load_answered()
            if key in entries:
                raise HTTPException(
                    status_code=409, detail="该决策已回答（本地去重拦截）"
                )
            entries[key] = record
            _save_answered(entries)
        return {
            "ok": True,
            "key": key,
            "room_id": room_id,
            "event_id": record["event_id"],
            "answered_at": answered_at,
        }

    return router
