# -*- coding: utf-8 -*-
"""projects-workflow 取数聚合器。

背景：前端装载/每 30s 对全部项目逐个打
GET /api/v1/projects/{id}/workflow?includeTasks=true（实测 36 路并发，
尾延迟 6-9s，多窗口各打一份）。改为连接器侧后台单点聚合（缓存 + 后台
刷 + 闸门），前端 1 请求取 {projects, workflows} 原始件，装配（
mapProjectWorkflow 等）仍在前端（零移植漂移）。

设计（完全照 worker_status（T9）的任务生命周期/快照/单飞模式）：

- tick 30s；sweep: GET /api/v1/projects（信封/裸数组兼容 + 按 project_id
 去重，与前端 fetchProjectSummaries 逐行对齐）→ 逐项目
 /workflow?includeTasks=true（teamQ 规则与前端真源一致）→ 快照。
- 名单/枚举失败：projects_status 记录（供前端横幅分类）、projects 保旧、
 scan_at 照常推进（避免 ensure_fresh 每次都重打）；workflows 保旧。
- 单项目失败：该 pid 保旧值（无旧值则不落 → 前端 mapProjectWorkflow
 跳过）。
- 取数复用 worker_status._ctl_get（本模块唯一取数注入点，测试 monkeypatch
 它；ordered failover + GatedAsyncClient 全局闸门与 T9 一致行为）。
- 扫描并发 4（Semaphore）；单飞：扫描中不重入；ensure_fresh
 fire-and-forget（端点路径零等待）；stop 优雅退出。
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from typing import Any, Dict, Optional
from urllib.parse import quote as _quote

from . import config as config_mod
from . import controller_auth
from . import router as router_mod
from . import worker_status
# tick 生命周期骨架抽 bg_aggregator.BgTicker
# （与 worker_status 去克隆）。本模块保留数据态 _snap 与扫描体
# _do_sweep；取数注入点仍复用 worker_status._ctl_get（测试 monkeypatch 面不变）。
from .bg_aggregator import BgTicker
# 前台让权需读全局拨号在飞数（聊天忙则 sweep 退避）。
from .dial_gate import dial_stats
from .task_paging import fetch_all_tasks

logger = logging.getLogger(
    "qwenpaw.plugins.agentteams_qwenpaw_workbench.projects_workflow"
)

_TICK = 30.0
_TTL = 30.0  # 快照新鲜度阈值（ensure_fresh 判据）
_DEMAND_TTL = 120.0  # 无端点调用超过此秒数 → tick 停止扫描（需求租约）
_CONCURRENCY = 4  # 扫描并发（与旧前端扇出同档）
_STARTUP_DELAY = 6.0  # 启动让行（比 worker_status 稍后，避开启动风暴）
_MAX_PROJECTS = 100  # 逐项目扇出安全上限（与旧前端 slice(0, 100) 一致）
_TASK_LIST_LIMIT = 200  # task List 分页步长（service 上限 200）


def _project_pid(p: Dict[str, Any]) -> str:
    """项目寻址键：task/v1 代际（新 Controller）= project_uid；
    旧代际 = project_id。两代键域不重叠（ULID vs 任意 id），前端
    snap.workflows 按键查表，键名归一后契约不变。"""
    return str(p.get("project_uid") or p.get("project_id") or "")


def _is_newgen(p: Dict[str, Any]) -> bool:
    """代际判定：项目条目带 project_uid = task/v1 代际 Controller。
    名单任一条目命中即整名单该代际（同一次 /projects 响应同代）。"""
    return bool(p.get("project_uid"))


def _normalize_project(p: Dict[str, Any]) -> Dict[str, Any]:
    """新代际条目补旧契约键（原条目只读透传 + 补键，不改原键）。
    project_id ← project_uid；team_id ← owner_team_id；title ← name。
    旧代际条目原样返回（键已在）。"""
    if not _is_newgen(p):
        return p
    out = dict(p)
    if not out.get("project_id"):
        out["project_id"] = p.get("project_uid")
    if not out.get("team_id") and p.get("owner_team_id"):
        out["team_id"] = p.get("owner_team_id")
    if not out.get("title") and p.get("name"):
        out["title"] = p.get("name")
    return out


def _normalize_matrix_handle(value: str) -> str:
    """Matrix handle 归一化（MXID → 纯名）："@d41-w2:domain[:port]" → "d41-w2"；
    纯名幂等不变。LIVE 服务行 metadata_json.assigned_to 两形态并存（主行 = MXID、
    execution/子任务行 = 纯名，2026-11-27 实测）= 展示层统一纯名。"""
    v = (value or "").strip()
    if v.startswith("@"):
        v = v[1:]
    idx = v.find(":")
    if idx > 0:
        v = v[:idx]
    return v


def _task_v1_to_detail(t: Dict[str, Any]) -> Dict[str, Any]:
    """task/v1 任务对象 → 旧 tasks_detail 条目（前端 TaskDetail 契约 +
    title 扩展键）。新面只有任务状态协议：status/指派/取消原因/描述；
    spec/产物/历史/房间号不在该面 → 缺省（前端按缺省渲染）。
    指派身份回退（契约缺口 G1，LIVE 2026-11-27 实测）：顶层 assignee_id
    在服务行不存在，真实指派在 metadata_json.assigned_to → 顶层缺时回退
    + MXID→纯名归一；顶层值存在（legacy 形态）= 原样保留。"""
    d: Dict[str, Any] = {
        "task_id": str(t.get("id") or ""),
        "project_id": str(t.get("project_uid") or ""),
    }
    for src, dst in (
        ("status", "status"),
        ("assignee_id", "assigned_to"),
        ("description", "summary"),
        ("cancel_reason", "cancel_reason"),
    ):
        v = t.get(src)
        if isinstance(v, str) and v:
            d[dst] = v
    if not d.get("assigned_to"):
        meta = t.get("metadata_json")
        if isinstance(meta, str):
            try:
                meta = json.loads(meta)
            except (TypeError, ValueError):
                meta = None
        if isinstance(meta, dict):
            v = meta.get("assigned_to")
            if isinstance(v, str) and v.strip():
                d["assigned_to"] = _normalize_matrix_handle(v)
    # beta9.127：task/v1 → 旧 tasks_detail 契约补层级/房间字段（否则首页
    # 拓扑只能按 task_id 猜层级，每个 task 都会变成无意义的“子项目”）。
    # 服务行 main_task_id（主任务归属）/task_kind（main|exec）/origin_room_id
    # （任务房）直接透传；room 标题先用行内 room_title，缺省由前端显示房号。
    for src, dst in (
        ("main_task_id", "main_task_id"),
        ("task_kind", "task_kind"),
        ("room_id", "room_id"),
        ("room_title", "room_title"),
        ("origin_room_id", "room_id"),
    ):
        v = t.get(src)
        if isinstance(v, str) and v and not d.get(dst):
            d[dst] = v
    title = t.get("title")
    if isinstance(title, str) and title:
        d["title"] = title
    return d


def _build_task_v1_workflow(
    project: Dict[str, Any],
    tasks: list,
    template_id: str = "",
    template_version: int = 0,
) -> Dict[str, Any]:
    """task/v1 扁平任务列表 → 旧 /workflow 响应形状（前端
    mapProjectWorkflow 契约：nodes/edges/interrupts/tasks_detail/
    title/status/summary）。DAG 拓扑与人工中断不在新面 →
    nodes/edges/interrupts 恒空（诚实降级，看板面接管渲染），
    tasks_detail 全量任务状态。

    T-59：模板钉子（template_id/template_version）来自
    ``GET /api/v1/workflows/{project_uid}``（服务层 getWorkflow 已
    透出 workflow_instances 钉子）；任务枚举面不含该字段，此前装配
    丢弃 → 前端模板版本面板开关无源。未拉到（非 200/无钉子）时
    恒落空值 ``""``/``0``（与服务层 COALESCE 语义一致，不造假）。"""
    return {
        "nodes": [],
        "edges": [],
        "interrupts": [],
        "tasks_detail": [_task_v1_to_detail(t) for t in tasks if isinstance(t, dict)],
        "title": str(project.get("name") or ""),
        "status": str(project.get("status") or ""),
        "summary": "",
        "template_id": str(template_id or ""),
        "template_version": int(template_version or 0),
    }

# ── 前台让权参数（sweep 逐项目拨号前退避） ─────────────
# bg_slot 只在 sweep **开始时**让权一次（inflight>12 跳过整轮）；但一轮扫描
# 在外网（5M WAN，36+ 项目扇出）可持续数十秒——期间用户随时切去聊天/开房间，
# 前台流量起来后 sweep 仍占着共享拨号闸 + 同一 WAN 上行抢带宽（实测聊天
# 房间消息单条 0.8-2.5MB，与 sweep 同闸同链）→「工作流加载时聊天也慢」。
# 这里补「执行中持续让权」：每个项目**即将拨号前**看全局 async inflight，
# 前台忙（>阈值）则退避让行，直到前台闲下来或本项让权预算耗尽。
# 阈值 8 < bg_slot 的 12：后台扫描本就更应礼让前台交互。
_SWEEP_YIELD_INFLIGHT = 8
_SWEEP_YIELD_POLL = 0.5
_SWEEP_YIELD_MAX_WAIT = 10.0  # 单项最大让权（秒）——预算耗尽即走（本轮新鲜度 > 单项目）


async def _yield_to_foreground() -> None:
    """持续前台让权（不占并发槽）。

 前台忙（async inflight > _SWEEP_YIELD_INFLIGHT）→ 每 0.5s 复检，最多等
 _SWEEP_YIELD_MAX_WAIT 秒；预算耗尽或前台转闲即返回。仅影响 sweep 逐项目
 拨号节奏，不改快照语义（单飞/保旧值/清消失项不变）。
 """
    waited = 0.0
    while dial_stats()["async"]["inflight"] > _SWEEP_YIELD_INFLIGHT:
        if waited >= _SWEEP_YIELD_MAX_WAIT:
            return  # 让权预算耗尽 → 走（不让单个项目饿死整轮）
        await asyncio.sleep(_SWEEP_YIELD_POLL)
        waited += _SWEEP_YIELD_POLL


_snap: Dict[str, Any] = {
    "projects": [],  # 去重后项目摘要列表（与前端 fetchProjectSummaries 语义一致）
    "workflows": {},
    "projects_status": 0,  # 最近一次 /projects 的 HTTP 状态（0=未跑）
    "projects_error": "",  # 失败 detail（供前端横幅分类）
    "scan_at": 0.0,
    "scanning": False,
}


def snapshot() -> Dict[str, Any]:
    """当前聚合快照（端点直读；不触发扫描）。"""
    return {
        "ok": True,
        "projects": _snap["projects"],
        "workflows": _snap["workflows"],
        "projectsStatus": _snap["projects_status"],
        "projectsError": _snap["projects_error"],
        "scanAt": int(_snap["scan_at"]),
        "scanning": bool(_snap["scanning"]),
    }


# 骨架实例在 _do_sweep 定义后构造（模块尾 _ticker = BgTicker(...)）；
# 模块级薄委托保持测试/前端既有注入点与断言面（pw._snap 状态容器、
# pw._sweep 直跑、snapshot 形状）。
_ticker: Optional[BgTicker] = None


def _ticker_ref() -> BgTicker:
    assert _ticker is not None, "projects_workflow ticker 未初始化（模块加载顺序）"
    return _ticker


def ensure_fresh(force: bool = False) -> None:
    """过期（或 force=True 无视 TTL）且未扫描中 → 起后台扫描
 （fire-and-forget；端点路径零等待）。实现见 BgTicker.ensure_fresh。"""
    _ticker_ref().ensure_fresh(force)


async def _sweep() -> None:
    """单飞门 + 后台共用通道（让权/90s 超时放弃本轮）。
 实现见 BgTicker._sweep；扫描体=_do_sweep（本模块）。"""
    await _ticker_ref()._sweep()


# 0.5.2-beta7.1 缺陷4（插件侧加固）：sweep 自探测的退避钟。
# 能力探测缓存 TTL 30s；此前探测只由前台调用（/controller-auth 端点、
# gateway 透传）刷新——前端无流量时缓存恒空/过期 → _token_or_none 恒
# None → sweep 每轮静默 no-op（scan_at 不推进、快照冻结，「工作流加载
# 不出来」的插件侧根因）。现 sweep 无 token 时主动探测一次；探测
# unreachable 后退避 60s，避免对死 controller 每轮拨号。
async def _sweep_token(cfg: Dict[str, Any]) -> str:
    """sweep 拨号凭据：显式管理员 token，或能力探测确认的 Matrix token。

    _token_or_none 返回 None（探测缓存空/过期）时由共享
    ``controller_auth.ensure_probe_before_dial`` 主动探测一次（内部 30s
    缓存 + 单飞，不会并发重复拨号；unreachable 退避 60s）。0.5.2-beta9.9：
    此前本函数私有退避钟（_sweep_probe_backoff_until）→ 四端点（file-sync/
    worker-status/sweep/attention）各自退避 = 对死 controller 多重拨号；
    现统一共享同一退避钟。
    """
    await controller_auth.ensure_probe_before_dial(cfg)
    return router_mod._token_or_none(cfg) or ""


async def _do_sweep() -> None:
    """一轮：/projects（去重）→ 逐项目 /workflow?includeTasks=true → 快照。

 - 名单/枚举失败：projects_status 记录、projects 保旧、scan_at 照常
 推进（避免 ensure_fresh 每次都重打）；workflows 保旧。
 - 单项目失败：该 pid 保旧值（无旧值则不落 → 前端 mapProjectWorkflow
 跳过）。
 - teamQ 规则与前端真源一致：proj.team_id 非空 → "&team=<urlencode>"。
 """
    cfg = config_mod.load_config()
    # 0.5.2-beta7.1 缺陷4：无 token（探测缓存空/过期）时主动探测一次刷新
    # 缓存（此前探测只由前台调用刷新——无前端流量 = 恒无 token = 快照
    # 冻结）；探测 unreachable 退避 60s。旧 Controller/未探测 → 不拨号
    # （保旧表；错误由 /config 显形）。
    token = await _sweep_token(cfg)
    if not token:
        return

    base_urls = router_mod._ordered_addresses(cfg, "controller")
    if not base_urls:
        return
    base = base_urls[0].rstrip("/")

    st, data, text = await worker_status._ctl_get(
        f"{base}/api/v1/projects", token
    )
    if st != 200:
        logger.info(
            "projects_workflow sweep: 项目名单获取失败（%s），保留旧值", st
        )
        _snap["projects_status"] = int(st)
        _snap["projects_error"] = str(text or "")
        _snap["scan_at"] = time.time()
        return

    raw_list = (
        data
        if isinstance(data, list)
        else (data.get("projects", []) if isinstance(data, dict) else [])
    )
    # 去重与前端 fetchProjectSummaries 逐行对齐：同一寻址键（新代际
    # project_uid / 旧代际 project_id，见 _project_pid）留一条，优先带
    # team_id 的记录（它是 ?team= 寻址的有效键）。新代际条目归一化补
    # 旧契约键（project_id/team_id/title）后入表——快照对前端恒旧型。
    by_id: Dict[str, Any] = {}
    for p in raw_list:
        if not isinstance(p, dict):
            continue
        pid = _project_pid(p)
        if not pid:
            continue
        cur = by_id.get(pid)
        if cur is None:
            by_id[pid] = _normalize_project(p)
        elif not str(cur.get("team_id") or "") and str(p.get("team_id") or ""):
            by_id[pid] = _normalize_project(p)
    projects = list(by_id.values())[:_MAX_PROJECTS]
    if not projects:
        # 空名单不轻信（端点异常可能返回空 → 会清掉全部工作流）；
        # 保旧表，scan_at 照常推进（T9 空名单同款语义）。
        logger.info("projects_workflow sweep: 项目名单为空，保留旧值")
        _snap["projects_status"] = 200
        _snap["projects_error"] = ""
        _snap["scan_at"] = time.time()
        return

    # ── 渐进落地 + 执行中持续让权 ────────────────────
    # 旧版整批 gather 到全部项目完成才一次性写快照 → 外网首扫空窗 1-3 分钟
    # （前端首载状态机 Spin 空转、聊天期间 sweep 又占满共享闸/WAN 上行）。
    # 现在：
    # ① 名单先行——projects 立即落地（前端首屏只等 1 次 /projects 往返，
    #    不再等全量 workflow 扫完）；
    # ② 逐项目 /workflow 完成即写 _snap["workflows"][pid]（前端 15s 轮询
    #    逐步看见，首屏秒级、渐进填满）；失败保旧（不动该 pid）；
    # ③ 每项拨号前 _yield_to_foreground()（聊天忙则退避让行）；
    # ④ 收尾清消失项目（新名单无的旧 pid）。单飞/保旧语义不变。
    _snap["projects"] = projects
    _snap["projects_status"] = 200
    _snap["projects_error"] = ""
    _snap["scan_at"] = time.time()  # 本轮开始即记新鲜（单飞防 ensure_fresh 重入）

    # 2) 工作流取数，两代际（代际判定见 _is_newgen）：
    #    - task/v1 代际：整名单任务按 /api/v1/tasks 的 has_more 分页读全，
    #      再按 project_uid 分组（新面没有逐项目 /projects/{id}/workflow
    #      子端点，实测 404）→ 本地装配快照；模板钉子另逐项目
    #      GET /api/v1/workflows/{pid}（并发 4 + 让权，见 _one）；
    #    - 旧代际：逐项目 /workflow?includeTasks=true（并发 4 + 渐进 + 让权）。
    newgen = any(_is_newgen(p) for p in projects)
    tasks_by_project: Optional[Dict[str, list]] = None
    if newgen:
        # 单飞一次（前台让权与逐项目同规格；失败 → None → _one 回落旧面，
        # 旧面 404 → 该 pid 保旧值，与旧行为一致）。
        await _yield_to_foreground()
        try:
            tst, tdata, _ttext = await fetch_all_tasks(
                base, token, limit=_TASK_LIST_LIMIT
            )
        except Exception:  # noqa: BLE001 - 枚举失败按回落处理
            tst, tdata = 0, {}
        if tst == 200:
            raw_tasks = (
                tdata
                if isinstance(tdata, list)
                else (tdata.get("tasks", []) if isinstance(tdata, dict) else [])
            )
            tasks_by_project = {}
            for t in raw_tasks:
                if isinstance(t, dict):
                    uid = str(t.get("project_uid") or "")
                    if uid:
                        tasks_by_project.setdefault(uid, []).append(t)
        else:
            logger.info(
                "projects_workflow sweep: task/v1 枚举失败（%s），改为逐项目任务列表",
                tst,
            )
    # Team-scoped identities (L2) may be denied the global task list but are
    # allowed per-project lists; fetch per project when the global call failed.
    per_project_tasks = newgen and tasks_by_project is None
    sem = asyncio.Semaphore(_CONCURRENCY)

    async def _one(proj: Dict[str, Any]) -> tuple:
        pid = _project_pid(proj)
        if per_project_tasks:
            await _yield_to_foreground()
            async with sem:
                try:
                    pst, pdata, _ptext = await fetch_all_tasks(
                        base, token, project_uid=pid, limit=_TASK_LIST_LIMIT
                    )
                except Exception:  # noqa: BLE001
                    pst, pdata = 0, {}
            if pst == 200:
                raw_tasks = (
                    pdata
                    if isinstance(pdata, list)
                    else (pdata.get("tasks", []) if isinstance(pdata, dict) else [])
                )
                _snap["workflows"][pid] = _build_task_v1_workflow(proj, raw_tasks)
                return pid, (200, {}, "")
        if newgen and tasks_by_project is not None:
            # task/v1 代际：任务面单飞枚举后本地装配；模板钉子需
            # 逐项目 GET /api/v1/workflows/{pid}（无列表端点，服务层
            # getWorkflow 透出钉子）。并发 4 + 前台让权（与旧面同规格），
            # 拉取失败/非 200 → 无钉子装配（任务仍落地，钉子恒空值
            # 不造假）；不保旧值——钉子随实例钉子走，过期由下一轮
            # 重新拉取纠正。
            template_id, template_version = "", 0
            await _yield_to_foreground()
            async with sem:
                try:
                    wst, wdata, _wtext = await worker_status._ctl_get(
                        f"{base}/api/v1/workflows/{_quote(pid, safe='')}",
                        token,
                    )
                except Exception:  # noqa: BLE001 - 钉子拉取失败不拖垮任务装配
                    wst, wdata = 0, {}
            if wst == 200 and isinstance(wdata, dict):
                tid = wdata.get("template_id")
                if isinstance(tid, str):
                    template_id = tid
                tv = wdata.get("template_version")
                if isinstance(tv, int) and not isinstance(tv, bool):
                    template_version = tv
            # 无任务的项目 → 空 tasks_detail（项目本身照常进快照，
            # 前端按无任务渲染）。
            _snap["workflows"][pid] = _build_task_v1_workflow(
                proj,
                tasks_by_project.get(pid, []),
                template_id=template_id,
                template_version=template_version,
            )
            return pid, (200, {}, "")
        team = proj.get("team_id")
        team_q = (
            f"&team={_quote(team, safe='')}"
            if isinstance(team, str) and team
            else ""
        )
        url = (
            f"{base}/api/v1/projects/{_quote(pid, safe='')}/workflow"
            f"?includeTasks=true{team_q}"
        )
        await _yield_to_foreground()
        async with sem:
            try:
                wst, wdata, wtext = await worker_status._ctl_get(url, token)
            except Exception:  # noqa: BLE001 - 单项目失败不影响同轮其他
                wst, wdata, wtext = 0, {}, ""
        if wst == 200 and isinstance(wdata, dict):
            _snap["workflows"][pid] = wdata
        return pid, (wst, wdata, wtext)

    # gather 保既有调度顺序（测试断言 _ctl_get 调用序 p1→p2）；渐进写已在
    # 任务内完成，这里只等全部收口。
    await asyncio.gather(*[_one(p) for p in projects])

    keep = {_project_pid(p) for p in projects}
    for pid in list(_snap["workflows"].keys()):
        if pid not in keep:
            del _snap["workflows"][pid]


def mark_demand() -> None:
    """记录一次 /projects-workflow 需求（tick 需求租约）。"""
    _ticker_ref().mark_demand()

def start() -> None:
    """启动 tick 循环（幂等，进程内单实例）。由 plugin.register_startup_hook 调用。"""
    _ticker_ref().start()


async def stop() -> None:
    """停止 tick 循环。由 plugin.register_shutdown_hook 调用。"""
    await _ticker_ref().stop()


# 扫描体（_do_sweep）定义完成 → 骨架实例就位（启动让行 6s，晚于
# worker_status 3s，避开启动风暴）。
_ticker = BgTicker(
    "projects_workflow",
    _snap,
    _do_sweep,
    tick=_TICK,
    ttl=_TTL,
    startup_delay=_STARTUP_DELAY,
    demand_ttl=_DEMAND_TTL,
)
logger.info(
    "projects workflow aggregator configured (tick=%.0fs, ttl=%.0fs)",
    _TICK,
    _TTL,
)
