# -*- coding: utf-8 -*-
"""projects-workflow task/v1 代际切流单测。

新 Controller（task/v1 代际）/projects 条目带 project_uid（无
project_id），逐项目 /workflow 子端点不存在（实测 404）→ 切流：
名单归一化补旧契约键 + 整名单任务一次 /api/v1/tasks 往返按
project_uid 分组本地装配（零扇出）。以下钉死切流语义与回落边界。

取数注入点同 14_9（monkeypatch worker_status._ctl_get，零真实网络）。
"""
from __future__ import annotations

import asyncio
import json
import urllib.parse as _up

import pytest

from agentteams_connector import config as cfgmod
from agentteams_connector import projects_workflow as pw
from agentteams_connector import worker_status as ws

CFG = {
    "address_mode": "auto",
    "controller_urls": ["http://ctl.test"],
    "controller_token": "tok",
}

# 新代际 /projects 条目（task/v1 面：uid/key/owner_team_id/name/status）。
NEWGEN_PROJECTS = {
    "projects": [
        {
            "project_uid": "uid-a",
            "project_key": "team-a-proj1",
            "owner_scope": "team",
            "owner_team_id": "team-a",
            "name": "项目一",
            "status": "active",
        },
        {
            "project_uid": "uid-b",
            "project_key": "team-a-proj2",
            "owner_scope": "team",
            "owner_team_id": "team-a",
            "name": "项目二",
            "status": "paused",
        },
    ],
    "total": 2,
}

TASKS = {
    "tasks": [
        {
            "id": "task-1",
            "project_uid": "uid-a",
            "task_kind": "main",
            "status": "in_progress",
            "assignee_id": "w1",
            "title": "步骤一",
            "description": "干步骤一",
        },
        {
            "id": "task-2",
            "project_uid": "uid-a",
            "task_kind": "main",
            "status": "cancelled",
            "cancel_reason": "验收不通过",
        },
        {
            "id": "task-3",
            "project_uid": "uid-b",
            "task_kind": "main",
            "status": "pending",
        },
    ],
}


class _FakeCtlGetNewgen:
    """假取数：新代际名单 + /api/v1/tasks 枚举 + 逐项目
    GET /api/v1/workflows/{uid} 模板钉子；tasks_status / workflow_status
    可配（回落/钉子失败边界测试）。"""

    def __init__(self, tasks_status=200, workflow_status=200):
        self.tasks_status = tasks_status
        self.workflow_status = workflow_status
        self.calls: list[str] = []

    async def __call__(self, url: str, token: str):
        self.calls.append(url)
        p = _up.urlparse(url)
        if p.path == "/api/v1/projects":
            return 200, json.loads(json.dumps(NEWGEN_PROJECTS)), ""
        if p.path == "/api/v1/tasks":
            if self.tasks_status != 200:
                return self.tasks_status, {}, "upstream down"
            return 200, json.loads(json.dumps(TASKS)), ""
        if p.path.startswith("/api/v1/workflows/"):
            if self.workflow_status != 200:
                return self.workflow_status, {}, "upstream down"
            uid = p.path.rsplit("/", 1)[-1]
            if uid == "uid-a":
                return 200, {"instance_id": "inst-a", "status": "active",
                             "version": 7, "template_id": "tpl-1",
                             "template_version": 3}, ""
            return 404, {}, "not found"  # 未实例化 → 无钉子
        return 404, {}, "not found"  # 逐项目 /workflow 新面不存在


@pytest.fixture(autouse=True)
def _reset_and_cfg(monkeypatch):
    pw._snap["projects"] = []
    pw._snap["workflows"] = {}
    pw._snap["projects_status"] = 0
    pw._snap["projects_error"] = ""
    pw._snap["scan_at"] = 0.0
    pw._snap["scanning"] = False
    monkeypatch.setattr(
        cfgmod, "load_config", lambda: json.loads(json.dumps(CFG))
    )
    yield
    # 本文件直接调用 _sweep 写模块级 _snap（非 *_cache），全量跑时若不清理
    # 会泄漏进后续 /workflow/events 等用例。
    pw._snap["projects"] = []
    pw._snap["workflows"] = {}
    pw._snap["projects_status"] = 0
    pw._snap["projects_error"] = ""
    pw._snap["scan_at"] = 0.0
    pw._snap["scanning"] = False


def test_sweep_taskv1_normalized_and_grouped(monkeypatch):
    """1) 新代际 sweep：名单归一化（project_id←uid / team_id←owner_team_id /
    title←name）+ 任务单飞分组（零逐项目扇出）+ tasks_detail 契约映射。"""
    fake = _FakeCtlGetNewgen()
    monkeypatch.setattr(ws, "_ctl_get", fake)

    asyncio.run(pw._sweep())

    # 取数：1 次名单 + 1 次任务枚举 + 逐项目 GET /workflows/{uid}
    # （模板钉子，无列表端点）；无逐项目 /projects/{id}/workflow 拨号。
    assert [_up.urlparse(u).path for u in fake.calls][:2] == [
        "/api/v1/projects",
        "/api/v1/tasks",
    ]
    assert "limit=200" in fake.calls[1]
    assert sorted(_up.urlparse(u).path for u in fake.calls[2:]) == [
        "/api/v1/workflows/uid-a",
        "/api/v1/workflows/uid-b",
    ]
    # 归一化：快照 projects 恒旧契约键。
    projects = {p["project_id"]: p for p in pw._snap["projects"]}
    assert set(projects) == {"uid-a", "uid-b"}
    assert projects["uid-a"]["team_id"] == "team-a"
    assert projects["uid-a"]["title"] == "项目一"
    # 键域不重叠：新代际条目保留原键（只补不改）。
    assert projects["uid-a"]["project_uid"] == "uid-a"
    # workflows 按 uid 键表；uid-a 两任务、uid-b 一任务。
    wf_a = pw._snap["workflows"]["uid-a"]
    assert [d["task_id"] for d in wf_a["tasks_detail"]] == ["task-1", "task-2"]
    d1, d2 = wf_a["tasks_detail"]
    assert d1 == {
        "task_id": "task-1",
        "project_id": "uid-a",
        "status": "in_progress",
        "assigned_to": "w1",
        "summary": "干步骤一",
        "title": "步骤一",
        "task_kind": "main",
    }
    assert d2["status"] == "cancelled"
    assert d2["cancel_reason"] == "验收不通过"
    assert d2.get("summary") is None  # 无描述 → 缺省（不造假）
    wf_b = pw._snap["workflows"]["uid-b"]
    assert len(wf_b["tasks_detail"]) == 1
    # 新面无 DAG/中断 → 恒空（诚实降级，看板面接管渲染）。
    for wf in (wf_a, wf_b):
        assert wf["nodes"] == [] and wf["edges"] == [] and wf["interrupts"] == []
    # 项目级元数据透传：title/status 来自项目条目。
    assert wf_a["title"] == "项目一"
    assert wf_b["status"] == "paused"
    # T-59 模板钉子透传：uid-a 实例化钉子 tpl-1/3 落入聚合；
    # uid-b GET 404 → 恒空值 ""/0（不造假）。
    assert wf_a["template_id"] == "tpl-1"
    assert wf_a["template_version"] == 3
    assert wf_b["template_id"] == ""
    assert wf_b["template_version"] == 0
    assert pw._snap["projects_status"] == 200


def test_sweep_taskv1_taskless_project_lands_empty(monkeypatch):
    """2) 无任务项目：tasks 枚举无该 uid 条目 → 空 tasks_detail 照常落地
    （项目进快照、前端按无任务渲染；不落 = 项目整体消失，误）。"""
    fake = _FakeCtlGetNewgen()
    monkeypatch.setattr(ws, "_ctl_get", fake)
    monkeypatch.setitem(
        TASKS, "tasks", [t for t in TASKS["tasks"] if t["project_uid"] == "uid-a"]
    )

    asyncio.run(pw._sweep())

    assert pw._snap["workflows"]["uid-b"]["tasks_detail"] == []
    assert pw._snap["workflows"]["uid-b"]["title"] == "项目二"
    assert "uid-b" in {p["project_id"] for p in pw._snap["projects"]}


def test_sweep_taskv1_enum_fail_fallback_keep_old(monkeypatch):
    """3) 任务枚举失败（500）→ 回落逐项目旧面（新面 404）→ 无旧值不落、
    有旧值保旧（与旧代际失败语义一致）。"""
    fake = _FakeCtlGetNewgen(tasks_status=500)
    monkeypatch.setattr(ws, "_ctl_get", fake)
    pw._snap["workflows"] = {"uid-a": {"nodes": []}}  # uid-a 有旧值

    asyncio.run(pw._sweep())

    # 回落扇出：名单 + 任务枚举（失败）+ 逐项目旧面 ×2（404）。
    paths = [_up.urlparse(u).path for u in fake.calls]
    assert paths[0] == "/api/v1/projects"
    assert paths[1] == "/api/v1/tasks"
    assert "/api/v1/projects/uid-a/workflow" in paths
    assert "/api/v1/projects/uid-b/workflow" in paths
    # uid-a 保旧值；uid-b 无旧值不落。
    assert pw._snap["workflows"]["uid-a"] == {"nodes": []}
    assert "uid-b" not in pw._snap["workflows"]
    assert pw._snap["projects_status"] == 200  # 名单本身成功


# ── 指派身份回退（契约缺口 G1，LIVE 2026-11-27 实测）───────────────────
#
# 服务行顶层 assignee_id 不存在（公开序列化器不投影），真实指派在
# metadata_json.assigned_to，两形态并存：主行 = MXID（@d41-w2:domain[:port]）、
# execution/子任务行 = 纯名。顶层缺时回退 + MXID→纯名归一；顶层值存在
# （legacy 形态）= 原样保留（零行为变化）。


def test_taskv1_assignee_fallback_metadata_mxid():
    """4) 顶层 assignee_id 缺 + metadata_json.assigned_to = MXID（对象形态）
    → 回退 + 归一为纯名（domain 带端口 = 按第一个冒号截断）。"""
    row = {
        "id": "t-main",
        "project_uid": "uid-a",
        "status": "assigned",
        "title": "主任务",
        "metadata_json": {"assigned_to": "@d41-w2:matrix-local.agentteams.io:18080"},
    }
    d = pw._task_v1_to_detail(row)
    assert d["assigned_to"] == "d41-w2"


def test_taskv1_assignee_fallback_metadata_plain_and_string():
    """5) metadata_json.assigned_to = 纯名（幂等）；metadata_json 为 JSON 串
    形态同样回退（两代际兼容）。"""
    d1 = pw._task_v1_to_detail(
        {"id": "t-exec", "project_uid": "uid-a", "status": "assigned",
         "metadata_json": {"assigned_to": "d41-w3"}}
    )
    assert d1["assigned_to"] == "d41-w3"
    d2 = pw._task_v1_to_detail(
        {"id": "t-exec2", "project_uid": "uid-a", "status": "assigned",
         "metadata_json": json.dumps({"assigned_to": "@d41-w3:matrix-local.agentteams.io:18080"})}
    )
    assert d2["assigned_to"] == "d41-w3"


def test_taskv1_assignee_top_level_wins_and_bad_meta_ignored():
    """6) 顶层 assignee_id 存在 = 原样保留（不回退、不归一 = legacy 零行为变化）；
    坏形 metadata_json（非 JSON 串）= 静默忽略不炸。"""
    d1 = pw._task_v1_to_detail(
        {"id": "t-legacy", "project_uid": "uid-a", "status": "assigned",
         "assignee_id": "@raw-legacy:should-stay",
         "metadata_json": {"assigned_to": "other"}}
    )
    assert d1["assigned_to"] == "@raw-legacy:should-stay"
    d2 = pw._task_v1_to_detail(
        {"id": "t-bad", "project_uid": "uid-a", "status": "assigned",
         "metadata_json": "not-a-json{{"}
    )
    assert d2.get("assigned_to") is None


def test_normalize_matrix_handle_pure():
    """7) 归一化纯函数语义：MXID（带/不带端口）→ 纯名；纯名/空 = 幂等。"""
    assert pw._normalize_matrix_handle("@d41-w2:matrix-local.agentteams.io:18080") == "d41-w2"
    assert pw._normalize_matrix_handle("@d41-w2:d41.example") == "d41-w2"
    assert pw._normalize_matrix_handle("d41-w2") == "d41-w2"
    assert pw._normalize_matrix_handle("") == ""


def test_build_task_v1_workflow_carries_template_pin():
    """8) T-59：_build_task_v1_workflow 透传模板钉子；缺省恒空值
    ""/0（前端按空判定无钉子，不造假）。"""
    wf = pw._build_task_v1_workflow(
        {"name": "P", "status": "active"}, [], template_id="tpl-9", template_version=2
    )
    assert wf["template_id"] == "tpl-9"
    assert wf["template_version"] == 2
    bare = pw._build_task_v1_workflow({"name": "P"}, [])
    assert bare["template_id"] == ""
    assert bare["template_version"] == 0


def test_sweep_taskv1_workflow_fetch_fail_still_lands_tasks(monkeypatch):
    """9) T-59：GET /workflows/{uid} 失败（500）→ 任务仍本地装配
    落地，钉子恒空值（不因钉子拉取失败丢任务/保旧误导）。"""
    fake = _FakeCtlGetNewgen(workflow_status=500)
    monkeypatch.setattr(ws, "_ctl_get", fake)

    asyncio.run(pw._sweep())

    assert [d["task_id"] for d in pw._snap["workflows"]["uid-a"]["tasks_detail"]] == [
        "task-1",
        "task-2",
    ]
    assert pw._snap["workflows"]["uid-a"]["template_id"] == ""
    assert pw._snap["workflows"]["uid-a"]["template_version"] == 0
    assert pw._normalize_matrix_handle("  @x:dom  ") == "x"


def test_sweep_taskv1_follows_task_list_has_more(monkeypatch):
    """A project task list with >200 rows must follow has_more instead of
    silently dropping the second page (the backend's SQL page cap)."""
    tasks = [
        {"id": "task-1", "project_uid": "uid-a", "status": "in_progress"},
        {"id": "task-2", "project_uid": "uid-a", "status": "cancelled"},
        {"id": "task-3", "project_uid": "uid-b", "status": "pending"},
    ]

    class _Paged:
        def __init__(self):
            self.calls = []

        async def __call__(self, url, token):
            self.calls.append(url)
            p = _up.urlparse(url)
            if p.path == "/api/v1/projects":
                return 200, json.loads(json.dumps(NEWGEN_PROJECTS)), ""
            if p.path == "/api/v1/tasks":
                q = _up.parse_qs(p.query)
                if q.get("offset") == ["0"]:
                    return 200, {
                        "tasks": [tasks[0]],
                        "limit": 200,
                        "offset": 0,
                        "has_more": True,
                    }, ""
                return 200, {
                    "tasks": [tasks[1], tasks[2]],
                    "limit": 200,
                    "offset": 200,
                    "has_more": False,
                }, ""
            return 404, {}, "not found"

    fake = _Paged()
    monkeypatch.setattr(ws, "_ctl_get", fake)
    asyncio.run(pw._sweep())
    calls = [u for u in fake.calls if _up.urlparse(u).path == "/api/v1/tasks"]
    assert len(calls) == 2
    assert "offset=0" in calls[0] and "offset=200" in calls[1]
    wf_a = pw._snap["workflows"]["uid-a"]
    assert [d["task_id"] for d in wf_a["tasks_detail"]] == ["task-1", "task-2"]
    wf_b = pw._snap["workflows"]["uid-b"]
    assert [d["task_id"] for d in wf_b["tasks_detail"]] == ["task-3"]
