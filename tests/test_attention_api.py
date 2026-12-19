# -*- coding: utf-8 -*-
"""attention 决策面回归（GET /attention 聚合 + POST /attention/answer）。

数据契约 = 双域 attention 聚合：Pass1 TaskForge 域
``GET /api/v1/tasks`` → 逐 task ``GET /api/v1/tasks/{id}/attention``
（service 契约：无记录 = 200 空数组；404 = task 不在此域 → 跳过）；
Pass2 legacy 域 ``GET /api/v1/projects`` → 逐项目
``GET /api/v1/projects/{uid}/attention``（MinIO meta.json 域）。
404 非 JSON 体 = 端点未部署（旧 controller）→ 诚实降级
``{"deployed": false, "items": []}``（HTTP 200）；404 JSON 体 = 该域
无此项（正常跳过）。答 = 工作台以人类身份（Matrix 登录 token）发
``DECISION: <task_id> → <answer>`` 回任务房间，不写任务 meta。

护栏：
- A1 聚合：双域合并（TaskForge task-level 主 + legacy project-level
  补）+ resolved 过滤 + requested_at 倒序 + count + 跨域去重。
- A2 旧 controller 404（两域端点均缺席）→ HTTP 200 + deployed=false（不报错）。
- A3 逐项目/逐 task 失败不致命：一目标 500 → errors 非空 + 其余照常返回。
- A6 项目列表 403（L2 权限契约，ND-2）→ HTTP 200 + errors[] 原因（该域
   降级，另一域 items 照常返回；不再 502）。
- A7 TaskForge 项字段映射：requested_at ← created_at、project_id ←
  task.project_uid、task_title/task_status 补全。
- A8 项目列表 403 不丢 TaskForge 项（旧行为此处早返契约体 = 项丢失）。
- A4 无 controller token → 502（拨号面 = 能力探测一次，beta9.9 D7
  ensure_probe_before_dial 接入后不再「零拨号」——TD-ATTN-1 定案）。
- A5 30s 缓存：第二次 GET 命中（不重新拨号）；refresh=1 绕过。
- B0 task_id/answer 缺失 → 400（零拨号）。
- B1 有 options 时 answer 必须是 option id 之一，否则 400。
- B2 无 options 时自由文本 >500 → 400。
- B3 重复回答 → 409（本地去重拦截，零发送）。
- B4 成功路径：DECISION 行格式（含补充/basis 行）+ 人类 token 发送 +
  本地记录落盘 + 再次 409 + GET 反映 answered_locally/answered_history。
- B5 room 缺失 → 502（校验前置，零拨号）。
- B6 Matrix 发送失败 → 502 + 不写本地记录。
"""
from __future__ import annotations

import json

import pytest

from conftest import patch_shared_name

import agentteams_connector.attention_api as att_api
from agentteams_connector import config as cfgmod
from agentteams_connector import matrix_client as matrix_client_mod
from agentteams_connector.router import build_router


# ── 假 controller（URL 子串匹配，插入序优先——attention URL 含
# /api/v1/projects 前缀，必须排在通用键之前） ─────────────────────────


class _FakeResponse:
    def __init__(self, status_code: int, json_body=None, text: str = ""):
        self.status_code = status_code
        self.headers = {}
        self._json_body = json_body
        self.content = b""
        self.text = text or (json.dumps(json_body) if json_body is not None else "")

    def json(self):
        if self._json_body is None:
            raise AttributeError("no json body")
        return self._json_body


class _FakeClient:
    instances: list = []
    get_spec: dict = {}

    def __init__(self, *a, **k):
        self.calls: list = []
        _FakeClient.instances.append(self)

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a, **k):
        return False

    @classmethod
    def _match(cls, url: str, spec: dict):
        for key, val in spec.items():
            if key in url:
                return _FakeResponse(val[0], val[1])
        return None

    async def get(self, url, headers=None, **k):
        self.calls.append(("GET", url))
        r = self._match(url, _FakeClient.get_spec)
        return r if r is not None else _FakeResponse(404)

    async def post(self, url, json=None, headers=None, **k):
        self.calls.append(("POST", url))
        return _FakeResponse(404)

    async def request(self, method, url, json=None, headers=None, **k):
        # ctl_client.ctl_json 统一走 client.request(method, url, ...)
        # （非 get/post 直调）——假客户端须暴露同款入口。
        if method.upper() == "GET":
            return await self.get(url, headers=headers, **k)
        return await self.post(url, json=json, headers=headers, **k)

    @classmethod
    def get_calls(cls) -> list:
        return [c[1] for inst in cls.instances for c in inst.calls if c[0] == "GET"]


@pytest.fixture
def client(monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    state = {
        "data": {
            "controller_urls": ["http://10.0.0.1:8090"],
            "controller_token": "ctok123",
            "matrix_homeservers": ["http://10.0.0.1:8008"],
            "matrix": {"user_id": "@human:hs", "access_token": "mtok123"},
        }
    }

    def fake_load():
        return json.loads(json.dumps(state["data"]))

    monkeypatch.setattr(cfgmod, "load_config", fake_load)
    monkeypatch.delenv("AGENTTEAMS_CONTROLLER_TOKEN", raising=False)
    _FakeClient.instances = []
    _FakeClient.get_spec = {}
    patch_shared_name(monkeypatch, "GatedAsyncClient",
                      lambda *a, **k: _FakeClient(*a, **k))

    app = FastAPI()
    app.include_router(build_router())
    return TestClient(app), state


@pytest.fixture
def fake_send(monkeypatch):
    """matrix_client.send_message 假注入（捕获 (homeserver, token, room, body)）。"""
    calls = []

    def fake(homeserver, token, room_id, body, msgtype="m.text", content=None):
        calls.append(
            {"homeserver": homeserver, "token": token,
             "room_id": room_id, "body": body}
        )
        return {"event_id": f"$evt-{len(calls)}"}

    monkeypatch.setattr(matrix_client_mod, "send_message", fake)
    return calls


# ── 假数据（契约字段集） ──────────────────────────────────────────────

P1_ATTENTION = {
    "project_id": "p1",
    "count": 2,
    "items": [
        {
            "task_id": "t-older",
            "task_title": "旧任务",
            "task_status": "running",
            "kind": "decision",
            "question": "旧问题？",
            "attempt": 1,
            "requested_at": "2026-10-25T08:00:00Z",
            "resolved": False,
            "event_id": "$att-1",
            "options": [
                {"id": "proceed_once", "label": "继续一次"},
                {"id": "escalate", "label": "升级人工"},
            ],
            "suggested": "proceed_once",
            "expires_at": "2026-10-25T12:00:00Z",
        },
        {
            "task_id": "t-resolved",
            "task_title": "已处理",
            "task_status": "done",
            "kind": "other",
            "question": "旧问题",
            "attempt": 1,
            "requested_at": "2026-10-25T09:00:00Z",
            "resolved": True,
        },
    ],
}

P2_ATTENTION = {
    "project_id": "p2",
    "count": 1,
    "items": [
        {
            "task_id": "t-new",
            "task_title": "新任务",
            "task_status": "blocked",
            "kind": "escalation",
            "question": "要升级吗？",
            "attempt": 2,
            "requested_at": "2026-10-25T10:00:00Z",
            "resolved": False,
            "worker": "w1",
            "room_id": "!r2:hs",
            "expires_at": "2026-10-25T11:00:00Z",
        },
    ],
}

PROJECTS = {
    "projects": [
        {"project_id": "p1", "team_id": "tm1"},
        {"project_id": "p2"},
    ]
}


def _default_spec() -> dict:
    return {
        "/api/v1/projects/p1/attention": (200, P1_ATTENTION),
        "/api/v1/projects/p2/attention": (200, P2_ATTENTION),
        "/api/v1/projects": (200, PROJECTS),
    }


# ── A 读侧 ───────────────────────────────────────────────────────────


def test_aggregate_sort_filter_count(client):
    tc, _ = client
    _FakeClient.get_spec = _default_spec()
    r = tc.get("/attention")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["deployed"] is True
    assert d["count"] == 2
    # requested_at 倒序 + resolved 过滤（t-resolved 不出）
    assert [it["task_id"] for it in d["items"]] == ["t-new", "t-older"]
    # 聚合补全 project_id
    assert d["items"][0]["project_id"] == "p2"
    assert d["items"][1]["project_id"] == "p1"
    assert d["errors"] == []
    assert d["answered_history"] == []
    assert d["cached"] is False


def test_not_deployed_404_degrades(client):
    tc, _ = client
    _FakeClient.get_spec = {
        "/api/v1/projects/p1/attention": (404, None),
        "/api/v1/projects": (200, {"projects": [{"project_id": "p1"}]}),
    }
    r = tc.get("/attention")
    # 诚实降级：HTTP 200 + deployed=false（UI 不显示 badge、不报错）
    assert r.status_code == 200
    d = r.json()
    assert d["deployed"] is False
    assert d["items"] == []
    assert d["count"] == 0


def test_projects_403_permission_contract_contract_body(client):
    """A6（ND-2，beta9.12）：项目列表 403（L2 权限契约）→ HTTP 200 契约体
    + deployed=true + items=[] + errors[] 原因说明（与 L1 200+errors[]
    体对称；不再 502 非契约体）。"""
    tc, _ = client
    _FakeClient.get_spec = {
        "/api/v1/projects": (403, {"error": {"code": "forbidden", "message": "task: forbidden"}}),
    }
    r = tc.get("/attention")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["deployed"] is True
    assert d["items"] == []
    assert d["count"] == 0
    assert len(d["errors"]) == 1
    assert "403" in d["errors"][0]
    assert "权限契约" in d["errors"][0]
    # 项目列表 403 → 逐项目 attention 零拨号（短路）；拨号面 = 能力探测
    #（ensure_probe_before_dial，beta9.9 D7 同款路径）+ Pass1 任务列表
    # + 项目列表本身
    calls = _FakeClient.get_calls()
    assert len(calls) == 4, calls
    assert "http://10.0.0.1:8090/api/v1/projects" in calls
    assert not any("/attention" in c for c in calls)


def test_per_project_failure_tolerated(client):
    tc, _ = client
    _FakeClient.get_spec = {
        "/api/v1/projects/p1/attention": (500, None),
        "/api/v1/projects/p2/attention": (200, P2_ATTENTION),
        "/api/v1/projects": (200, PROJECTS),
    }
    r = tc.get("/attention")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["deployed"] is True
    assert [it["task_id"] for it in d["items"]] == ["t-new"]
    assert any("p1" in e for e in d["errors"]), d["errors"]


def test_no_token_502_probe_only(client):
    """无显式 controller token → 502「未配置 Controller token」。

    拨号面 = 能力探测一次（GET /api/v1/me）——beta9.9 D7 把 attention
    接入 ensure_probe_before_dial（attention_api._fetch_all L138-143
    文档化语义）后，首调不再「零拨号」；原「零拨号」断言 = beta9.9 前
    旧契约，已过期（TD-ATTN-1 定案：行为有意、测试更新）。
    """
    tc, state = client
    state["data"]["controller_token"] = ""
    _FakeClient.get_spec = _default_spec()
    r = tc.get("/attention")
    assert r.status_code == 502
    assert "未配置 Controller token" in r.json()["detail"]
    calls = _FakeClient.get_calls()
    assert len(calls) == 1, calls  # 仅能力探测
    assert calls[0].endswith("/api/v1/me"), calls
    assert not any("/attention" in c for c in calls)


def test_cache_hit_and_refresh_bypass(client):
    tc, _ = client
    _FakeClient.get_spec = _default_spec()
    r1 = tc.get("/attention")
    assert r1.status_code == 200, r1.text
    assert r1.json()["cached"] is False
    n1 = len(_FakeClient.get_calls())
    # beta9.9 D7 探测接入后 = 能力探测 + 1 任务列表（Pass1）+ 1 项目列表
    # + 2 attention（原断言 n1 == 5 = 单域聚合契约，双域聚合更新）
    assert n1 == 6, _FakeClient.get_calls()
    # 第二次 GET 命中 30s 缓存 → 不重新拨号
    r2 = tc.get("/attention")
    assert r2.json()["cached"] is True
    assert len(_FakeClient.get_calls()) == n1
    # 上游变 404（旧 controller）——缓存命中仍见旧值（诚实：缓存窗口内）
    _FakeClient.get_spec = {
        "/api/v1/projects/p1/attention": (404, None),
        "/api/v1/projects/p2/attention": (404, None),
        "/api/v1/projects": (200, PROJECTS),
    }
    r3 = tc.get("/attention")
    assert r3.json()["deployed"] is True
    # refresh=1 绕过缓存 → 命中新 404 → 降级
    r4 = tc.get("/attention", params={"refresh": 1})
    assert r4.json()["cached"] is False
    assert r4.json()["deployed"] is False


# ── A7/A8 双域聚合（TaskForge task-level Pass1）──────────────────────

TASKS_LIST = {
    "tasks": [
        {
            "id": "01M8TASKA",
            "title": "regtest task",
            "status": "running",
            "project_uid": "proj-uid-1",
        },
    ]
}

TF_ATTENTION = {
    "attention": [
        {
            "attention_id": "01M8ATTA",
            "task_id": "01M8TASKA",
            "kind": "decision",
            "question": "pick one",
            "attempt": 1,
            "resolved": False,
            "created_at": "2026-11-30T04:52:20Z",
            "updated_at": "2026-11-30T04:52:20Z",
            "options": [{"id": "x", "label": "Option X"}, {"id": "y", "label": "Option Y"}],
        }
    ]
}


def test_taskforge_task_level_items_mapped(client):
    """A7：Pass1 TaskForge task-level attention 项 → item 契约映射
    （requested_at ← created_at、project_id ← task.project_uid、
    task_title/task_status 补全）。"""
    tc, _ = client
    _FakeClient.get_spec = {
        "/api/v1/tasks/01M8TASKA/attention": (200, TF_ATTENTION),
        "/api/v1/tasks": (200, TASKS_LIST),
        "/api/v1/projects": (200, {"projects": []}),
    }
    r = tc.get("/attention")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["deployed"] is True
    assert d["count"] == 1
    it = d["items"][0]
    assert it["task_id"] == "01M8TASKA"
    assert it["requested_at"] == "2026-11-30T04:52:20Z"
    assert it["project_id"] == "proj-uid-1"
    assert it["task_title"] == "regtest task"
    assert it["task_status"] == "running"
    assert it["options"] == [
        {"id": "x", "label": "Option X"}, {"id": "y", "label": "Option Y"}
    ]
    assert d["errors"] == []


def test_task_level_404_json_skipped_no_error(client):
    """task 不在此域（legacy 形 id 等）→ attention 404 JSON 体 = 正常跳过：
    不记 errors、不影响 deployed。"""
    tc, _ = client
    _FakeClient.get_spec = {
        "/api/v1/tasks/legacy-t-01/attention": (404, {"message": "task not found"}),
        "/api/v1/tasks": (200, {"tasks": [{"id": "legacy-t-01", "title": "x", "status": "done"}]}),
        "/api/v1/projects": (200, {"projects": []}),
    }
    r = tc.get("/attention")
    d = r.json()
    assert d["deployed"] is True
    assert d["items"] == []
    assert d["errors"] == []


def test_task_list_403_falls_back_to_project_tasks(client):
    """L2: unfiltered /tasks is 403; enumerate accessible projects and their
    project-scoped tasks, and reuse the project fetch for the legacy pass."""
    tc, _ = client
    _FakeClient.get_spec = {
        "/api/v1/tasks/01M8TASKA/attention": (200, TF_ATTENTION),
        "/api/v1/tasks?project_uid=p1&limit=200&offset=0": (200, TASKS_LIST),
        "/api/v1/tasks?limit=200&offset=0": (
            403,
            {"error": {"code": "forbidden", "message": "task: forbidden"}},
        ),
        "/api/v1/projects/p1/attention": (404, {"message": "no legacy meta"}),
        "/api/v1/projects": (200, {"projects": [{"project_uid": "p1"}]}),
    }
    r = tc.get("/attention")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["deployed"] is True
    assert d["count"] == 1
    assert d["items"][0]["task_id"] == "01M8TASKA"
    assert d["errors"] == []
    calls = _FakeClient.get_calls()
    assert any("/api/v1/tasks?limit=200&offset=0" in c for c in calls)
    assert any("/api/v1/tasks?project_uid=p1&limit=200&offset=0" in c for c in calls)
    assert len([c for c in calls if c.endswith("/api/v1/projects")]) == 1


def test_projects_403_does_not_drop_taskforge_items(client):
    """A8：项目列表 403（权限契约）→ 仅 legacy 域降级；Pass1 TaskForge 项
    照常返回（旧行为早返契约体 = TaskForge 项丢失）。"""
    tc, _ = client
    _FakeClient.get_spec = {
        "/api/v1/tasks/01M8TASKA/attention": (200, TF_ATTENTION),
        "/api/v1/tasks": (200, TASKS_LIST),
        "/api/v1/projects": (403, {"error": {"code": "forbidden", "message": "task: forbidden"}}),
    }
    r = tc.get("/attention")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["deployed"] is True
    assert d["count"] == 1
    assert d["items"][0]["task_id"] == "01M8TASKA"
    assert any("403" in e and "projects" in e for e in d["errors"]), d["errors"]


def test_dual_domain_dedup_same_key(client):
    """跨域同 task_id:kind:attempt 项 → 去重一条（保首次出现 = TaskForge 域）。"""
    tc, _ = client
    legacy_item = dict(
        TF_ATTENTION["attention"][0], requested_at="2026-11-01T00:00:00Z"
    )
    _FakeClient.get_spec = {
        "/api/v1/tasks/01M8TASKA/attention": (200, TF_ATTENTION),
        "/api/v1/tasks": (200, TASKS_LIST),
        "/api/v1/projects/proj-uid-1/attention": (
            200, {"project_id": "proj-uid-1", "items": [legacy_item]}
        ),
        "/api/v1/projects": (200, {"projects": [{"project_uid": "proj-uid-1", "owner_team_id": "tm"}]}),
    }
    r = tc.get("/attention")
    d = r.json()
    assert d["deployed"] is True
    assert d["count"] == 1, d["items"]
    # 保 TaskForge 域版本（Pass1 先入）
    assert d["items"][0]["requested_at"] == "2026-11-30T04:52:20Z"


# ── B 答侧 ───────────────────────────────────────────────────────────


ANSWER_BODY = {
    "room_id": "!r1:hs",
    "task_id": "t-older",
    "kind": "decision",
    "attempt": 1,
    "answer": "proceed_once",
}


def test_answer_missing_fields_400(client, fake_send):
    tc, _ = client
    r = tc.post("/attention/answer",
                json={"room_id": "!r1:hs", "task_id": "", "answer": "x"})
    assert r.status_code == 400
    r = tc.post("/attention/answer",
                json={"room_id": "!r1:hs", "task_id": "t-older", "answer": ""})
    assert r.status_code == 400
    assert fake_send == []
    assert _FakeClient.get_calls() == []  # 校验前置零拨号


def test_answer_option_validation_400(client, fake_send):
    tc, _ = client
    _FakeClient.get_spec = _default_spec()
    r = tc.post("/attention/answer", json={**ANSWER_BODY, "answer": "bogus"})
    assert r.status_code == 400
    assert "proceed_once" in r.json()["detail"]
    assert fake_send == []


def test_answer_free_text_too_long_400(client, fake_send):
    tc, _ = client
    _FakeClient.get_spec = _default_spec()
    # t-new（P2）无 options → 自由文本 ≤500
    r = tc.post("/attention/answer", json={
        "room_id": "!r2:hs", "task_id": "t-new", "kind": "escalation",
        "attempt": 2, "answer": "x" * 501,
    })
    assert r.status_code == 400
    assert "500" in r.json()["detail"]
    assert fake_send == []


def test_answer_duplicate_409(client, fake_send):
    tc, _ = client
    key = att_api._answer_key("t-older", "decision", 1)
    att_api._save_answered({key: {
        "key": key, "task_id": "t-older", "kind": "decision", "attempt": 1,
        "answer": "proceed_once", "room_id": "!r1:hs",
        "answered_at": "2026-10-25T00:00:00Z", "event_id": "$old",
    }})
    r = tc.post("/attention/answer", json=ANSWER_BODY)
    assert r.status_code == 409
    assert fake_send == []


def test_answer_missing_room_502(client, fake_send):
    tc, _ = client
    r = tc.post("/attention/answer", json={**ANSWER_BODY, "room_id": ""})
    assert r.status_code == 502
    assert fake_send == []
    assert _FakeClient.get_calls() == []  # 校验前置零拨号


def test_answer_success(client, fake_send):
    tc, _ = client
    _FakeClient.get_spec = _default_spec()
    r = tc.post("/attention/answer", json={
        **ANSWER_BODY,
        "text": "风险可控，先按一次继续",
        "basis": "已复现稳定，根因确认",
    })
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["ok"] is True
    assert d["event_id"] == "$evt-1"
    assert d["room_id"] == "!r1:hs"
    # 消息格式：DECISION 行 + 补充行 + basis 行（固定格式，不另造）
    assert fake_send[0]["body"] == (
        "DECISION: t-older → proceed_once\n"
        "风险可控，先按一次继续\n"
        "basis: 已复现稳定，根因确认"
    )
    # 人类身份（Matrix 登录 token，非插件服务账号）
    assert fake_send[0]["token"] == "mtok123"
    assert fake_send[0]["room_id"] == "!r1:hs"
    assert fake_send[0]["homeserver"] == "http://10.0.0.1:8008"
    # 本地记录落盘（key=task_id:kind:attempt）
    key = att_api._answer_key("t-older", "decision", 1)
    entries = att_api._load_answered()
    assert key in entries
    assert entries[key]["answer"] == "proceed_once"
    assert entries[key]["basis"] == "已复现稳定，根因确认"
    # 再次回答 → 409
    r2 = tc.post("/attention/answer", json=ANSWER_BODY)
    assert r2.status_code == 409
    # GET 反映 answered_locally + answered_history（绕过缓存取新值）
    r3 = tc.get("/attention", params={"refresh": 1})
    older = [it for it in r3.json()["items"] if it["task_id"] == "t-older"][0]
    assert older["answered_locally"] is True
    assert len(r3.json()["answered_history"]) == 1


def test_answer_send_failure_502(client, monkeypatch):
    tc, _ = client
    _FakeClient.get_spec = _default_spec()

    def boom(homeserver, token, room_id, body, msgtype="m.text", content=None):
        raise matrix_client_mod.MatrixError("connection reset by peer")

    monkeypatch.setattr(matrix_client_mod, "send_message", boom)
    r = tc.post("/attention/answer", json=ANSWER_BODY)
    assert r.status_code == 502
    assert "发送回答失败" in r.json()["detail"]
    # 发送失败不写本地记录（下次可重答）
    assert att_api._load_answered() == {}
