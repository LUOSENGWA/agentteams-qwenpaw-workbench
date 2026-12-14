# -*- coding: utf-8 -*-
"""Worker DSH 插件域（/workers/{worker}/dsh-plugins*）单测——Controller
只读代理 + 异步操作透传（deepseek-harness 运行时 profile 插件通道，
双模型 UI 的后端面）。

护栏（口径同包域：读诚实降级、写不可静默降级、契约码原样透传）：

读路径（GET /workers/{worker}/dsh-plugins）：
- R1 无本地 controller token → 200 {available:false, reason:no_token}
  且不拨号。
- R2 Controller 404（旧版本未注册该端点）→ 200
  {available:false, reason:controller_too_old}。
- R3 Controller 200 库存对象 {worker, initialized, plugins:[...],
  bundles:[...], patchLayer:[...], patchLayerRaw} → 字段直传 +
  available=true。
- R4 Controller 200 非 dict 形态 → available=true 无库存字段（不伪造）。
- R5 401 / 403 → 状态码透传（带简短原因）。
- R6 Controller 500 → 502；R7 传输全败（st=0）→ 502。
- R8 非法 worker 名 → 400 且不拨号。

写路径（POST /workers/{worker}/dsh-plugins/operations）：
- W1 install 转发 body {action:"install", spec:...} 原样（白名单裁决在
  Controller 端，workbench 不重复判定）→ 202 + {worker, task_id,...}。
- W2 remove 转发 {action:"remove", package:...} → 202。
- W3 无 token → 502（凭据不可用，动作不能静默降级）。
- W4 Controller 404 → 502 + 版本提示。
- W5 Controller 400 {error:"invalid package spec"} → 400 + detail
  透传（白名单拒绝 = 有意义的业务错误）。
- W6 Controller 409（忙）→ 409 + detail 透传。
- W7 Controller 503（非 embedded 等）→ 原样透传。
- W8 传输全败（st=0）→ 502。
- W9 非法 worker 名 → 400 且不拨号。

任务状态路径（GET .../operations/{task_id}）：
- T1 无 token → 200 {available:false, reason:no_token} 不拨号。
- T2 Controller 200 任务视图 {task_id, state, ...} → 字段直传。
- T3 Controller 404（任务过期/不存在/跨 worker/旧版本）→ 404 透传 +
  说明 detail（任务语义下 404 主含义 = unknown task，与库存读的
  controller_too_old 惯例区分）。
- T4 非法 task_id（大写/路径穿越/长度不符）→ 400 且不拨号。
- T5 合法 task_id 两形态（13 位 [a-v2-7] / t<unix-nano>）放行拨号。
"""
from __future__ import annotations

import json

import pytest

from agentteams_connector import config as cfgmod
from agentteams_connector.router import build_router


@pytest.fixture
def client(monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    state = {
        "controller_urls": ["http://10.0.0.1:8090"],
        "controller_token": "ctok123",
        "matrix_homeservers": [],
        "matrix": {"user_id": "", "access_token": ""},
    }

    def fake_load():
        return json.loads(json.dumps(state))

    monkeypatch.setattr(cfgmod, "load_config", fake_load)
    monkeypatch.delenv("AGENTTEAMS_CONTROLLER_TOKEN", raising=False)

    app = FastAPI()
    app.include_router(build_router())
    return TestClient(app), state, monkeypatch


def _patch_ctl(monkeypatch, st: int, data):
    """替换 worker_dsh_plugins_api 模块命名空间的 _ctl_json（调用时解析）。"""
    from agentteams_connector.routers import worker_dsh_plugins_api

    calls: list = []

    async def fake_ctl(method, url, token, json_body=None):
        calls.append((method, url, token, json_body))
        return st, data, (json.dumps(data) if data is not None else "")

    monkeypatch.setattr(worker_dsh_plugins_api, "_ctl_json", fake_ctl)
    return calls


# ── R1 无 token → 诚实降级且不拨号 ────────────────────────────────────
def test_read_no_token_honest_degrade(client):
    tc, state, monkeypatch = client
    state["controller_token"] = ""
    calls = _patch_ctl(monkeypatch, 200, {})
    r = tc.get("/workers/dshworker/dsh-plugins")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is False
    assert b["reason"] == "no_token"
    assert calls == []


# ── R2 Controller 404（旧版本）→ controller_too_old ───────────────────
def test_read_controller_404_too_old(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 404, None)
    r = tc.get("/workers/dshworker/dsh-plugins")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is False
    assert b["reason"] == "controller_too_old"


# ── R3 200 库存对象 → 字段直传 ────────────────────────────────────────
def test_read_200_inventory_passthrough(client):
    tc, _, monkeypatch = client
    data = {
        "worker": "dshworker",
        "profile": "headless",
        "initialized": True,
        "plugins": [
            {"name": "@acme/plugin-a", "source": "1.2.3", "active": True},
            {"name": "plugin-b", "source": "latest", "active": False},
        ],
        "bundles": ["@acme/plugin-a"],
        "patchLayer": [{"loader": {"disabled": ["x"]}}],
        "patchLayerRaw": "loader:\n  disabled: [x]\n",
    }
    calls = _patch_ctl(monkeypatch, 200, data)
    r = tc.get("/workers/dshworker/dsh-plugins")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is True
    assert b["worker"] == "dshworker"
    assert b["initialized"] is True
    assert len(b["plugins"]) == 2
    assert b["plugins"][0]["name"] == "@acme/plugin-a"
    assert b["plugins"][0]["active"] is True
    assert b["bundles"] == ["@acme/plugin-a"]
    assert b["patchLayerRaw"].startswith("loader:")
    assert calls == [("GET", "/api/v1/workers/dshworker/dsh-plugins",
                      "ctok123", None)]


# ── R4 200 非 dict 形态 → available=true 无库存字段（不伪造）──────────
def test_read_200_non_dict_shape(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 200, "unexpected-string")
    r = tc.get("/workers/dshworker/dsh-plugins")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is True
    assert b["worker"] == "dshworker"
    assert "plugins" not in b


# ── R5 401/403 → 状态码透传 ───────────────────────────────────────────
def test_read_401_passthrough(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 401, {"detail": "unauthorized"})
    r = tc.get("/workers/dshworker/dsh-plugins")
    assert r.status_code == 401, r.text


def test_read_403_passthrough(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 403, {"detail": "forbidden"})
    r = tc.get("/workers/dshworker/dsh-plugins")
    assert r.status_code == 403, r.text


# ── R6 500 → 502；R7 st=0 → 502 ──────────────────────────────────────
def test_read_500_maps_502(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 500, {"error": "boom"})
    r = tc.get("/workers/dshworker/dsh-plugins")
    assert r.status_code == 502, r.text


def test_read_st0_maps_502(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 0, None)
    r = tc.get("/workers/dshworker/dsh-plugins")
    assert r.status_code == 502, r.text


# ── R8 非法 worker 名 → 400 且不拨号 ──────────────────────────────────
def test_read_invalid_worker_name_no_dial(client):
    tc, _, monkeypatch = client
    calls = _patch_ctl(monkeypatch, 200, {})
    r = tc.get("/workers/UPPER/dsh-plugins")
    assert r.status_code == 400, r.text
    assert calls == []



# ── W1 install 转发 body 原样 → 202 + {worker, task_id,...} ────────────
def test_install_forwards_body_202(client):
    tc, _, monkeypatch = client
    up = {"task_id": "abcdefghij234", "worker": "dshworker",
          "action": "install", "spec": "@acme/plugin-a@1.2.3",
          "package": "", "state": "running"}
    calls = _patch_ctl(monkeypatch, 202, up)
    r = tc.post("/workers/dshworker/dsh-plugins/operations",
                json={"action": "install",
                      "spec": "@acme/plugin-a@1.2.3"})
    assert r.status_code == 202, r.text
    b = r.json()
    assert b["worker"] == "dshworker"
    assert b["task_id"] == "abcdefghij234"
    assert b["state"] == "running"
    assert calls == [("POST",
                      "/api/v1/workers/dshworker/dsh-plugins/operations",
                      "ctok123",
                      {"action": "install", "spec": "@acme/plugin-a@1.2.3"})]


# ── W2 remove 转发 {action, package} → 202 ────────────────────────────
def test_remove_forwards_body_202(client):
    tc, _, monkeypatch = client
    up = {"task_id": "abcdefghij235", "worker": "dshworker",
          "action": "remove", "spec": "", "package": "plugin-b",
          "state": "running"}
    calls = _patch_ctl(monkeypatch, 202, up)
    r = tc.post("/workers/dshworker/dsh-plugins/operations",
                json={"action": "remove", "package": "plugin-b"})
    assert r.status_code == 202, r.text
    assert calls == [("POST",
                      "/api/v1/workers/dshworker/dsh-plugins/operations",
                      "ctok123",
                      {"action": "remove", "package": "plugin-b"})]


# ── W3 无 token → 502 且不拨号 ─────────────────────────────────────────
def test_install_no_token_502_no_dial(client):
    tc, state, monkeypatch = client
    state["controller_token"] = ""
    calls = _patch_ctl(monkeypatch, 202, {"task_id": "x"})
    r = tc.post("/workers/dshworker/dsh-plugins/operations",
                json={"action": "install", "spec": "npm:x"})
    assert r.status_code == 502, r.text
    assert calls == []


# ── W4 Controller 404（旧版本）→ 502 + 版本提示 ───────────────────────
def test_install_controller_404_502(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 404, None)
    r = tc.post("/workers/dshworker/dsh-plugins/operations",
                json={"action": "install", "spec": "npm:x"})
    assert r.status_code == 502, r.text
    assert "controller" in r.json()["detail"]


# ── W5 Controller 400（spec 白名单拒绝）→ 400 + detail 透传 ───────────
def test_install_contract_400_detail(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 400, {"detail": "invalid package spec"})
    r = tc.post("/workers/dshworker/dsh-plugins/operations",
                json={"action": "install", "spec": "npm: bad; rm -rf"})
    assert r.status_code == 400, r.text
    assert r.json()["detail"] == "invalid package spec"


# ── W6 Controller 409（忙）→ 409 + detail 透传 ────────────────────────
def test_install_contract_409_busy(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 409,
               {"detail": "a DSH plugin operation is already running "
                          "for this worker"})
    r = tc.post("/workers/dshworker/dsh-plugins/operations",
                json={"action": "install", "spec": "npm:x"})
    assert r.status_code == 409, r.text
    assert "already running" in r.json()["detail"]


# ── W7 Controller 503（非 embedded）→ 原样透传 ────────────────────────
def test_install_contract_503_passthrough(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 503, {"detail": "DSH plugin management is "
                                          "embedded-only"})
    r = tc.post("/workers/dshworker/dsh-plugins/operations",
                json={"action": "remove", "package": "x"})
    assert r.status_code == 503, r.text
    assert r.json()["detail"].startswith("DSH plugin management")


# ── W8 传输全败 → 502 ─────────────────────────────────────────────────
def test_install_transport_failure_502(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 0, None)
    r = tc.post("/workers/dshworker/dsh-plugins/operations",
                json={"action": "install", "spec": "npm:x"})
    assert r.status_code == 502, r.text


# ── W9 非法 worker 名 → 400 且不拨号（写）─────────────────────────────
def test_write_bad_name_400_no_dial(client):
    tc, _, monkeypatch = client
    calls = _patch_ctl(monkeypatch, 202, {"task_id": "x"})
    r = tc.post("/workers/UPPER/dsh-plugins/operations",
                json={"action": "install", "spec": "npm:x"})
    assert r.status_code == 400, r.text
    assert calls == []


# ── T1 无 token → 诚实降级不拨号 ──────────────────────────────────────
def test_task_no_token_honest_degrade(client):
    tc, state, monkeypatch = client
    state["controller_token"] = ""
    calls = _patch_ctl(monkeypatch, 200, {})
    r = tc.get("/workers/dshworker/dsh-plugins/operations/abcdefghij234")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is False
    assert b["reason"] == "no_token"
    assert calls == []


# ── T2 Controller 200 任务视图 → 字段直传 ─────────────────────────────
def test_task_200_view_passthrough(client):
    tc, _, monkeypatch = client
    data = {"task_id": "abcdefghij234", "worker": "dshworker",
            "action": "install", "arg": "@acme/plugin-a@1.2.3",
            "state": "done", "exitCode": 0, "output": "added ok",
            "restarted": True, "finishedAt": "2026-12-03T09:00:00Z"}
    calls = _patch_ctl(monkeypatch, 200, data)
    r = tc.get("/workers/dshworker/dsh-plugins/operations/abcdefghij234")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["worker"] == "dshworker"
    assert b["state"] == "done"
    assert b["restarted"] is True
    assert b["finishedAt"] == "2026-12-03T09:00:00Z"
    assert calls == [("GET",
                      "/api/v1/workers/dshworker/dsh-plugins/operations/"
                      "abcdefghij234", "ctok123", None)]


# ── T3 Controller 404（任务过期/不存在/跨 worker/旧版本）→ 404 透传 ────
def test_task_404_passthrough_with_detail(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 404, {"detail": "operation task not found"})
    r = tc.get("/workers/dshworker/dsh-plugins/operations/abcdefghij234")
    assert r.status_code == 404, r.text
    assert "任务不存在" in r.json()["detail"]


# ── T4 非法 task_id → 400 且不拨号 ────────────────────────────────────
@pytest.mark.parametrize("bad", [
    "UPPERcase23456",      # 大写不在 [a-v2-7]
    "abc!def234567",       # 非法字符（单段，不走路由分片）
    "short",               # 长度不符
    "t",                   # 裸 t 无数字
])
def test_task_bad_id_400_no_dial(client, bad):
    tc, _, monkeypatch = client
    calls = _patch_ctl(monkeypatch, 200, {})
    r = tc.get("/workers/dshworker/dsh-plugins/operations/" + bad)
    assert r.status_code == 400, (bad, r.text)
    assert calls == []


# ── T5 合法 task_id 两形态放行拨号 ────────────────────────────────────
def test_task_valid_id_forms_dial(client):
    tc, _, monkeypatch = client
    data = {"task_id": "t1733330000000000000", "worker": "dshworker",
            "action": "remove", "arg": "plugin-b", "state": "running",
            "exitCode": None, "output": "", "restarted": False}
    calls = _patch_ctl(monkeypatch, 200, data)
    r = tc.get("/workers/dshworker/dsh-plugins/operations/"
               "t1733330000000000000")
    assert r.status_code == 200, r.text
    assert calls == [("GET",
                      "/api/v1/workers/dshworker/dsh-plugins/operations/"
                      "t1733330000000000000", "ctok123", None)]


# ── DSH schema 只读代理（B 阶段）─────────────────────────────────────
def test_schema_no_token_honest_degrade(client):
    tc, state, monkeypatch = client
    state["controller_token"] = ""
    calls = _patch_ctl(monkeypatch, 200, {})
    r = tc.get("/workers/dshworker/dsh-schema")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is False and b["reason"] == "no_token"
    assert calls == []


def test_schema_controller_404_degrades(client):
    tc, _state, monkeypatch = client
    calls = _patch_ctl(monkeypatch, 404, {})
    r = tc.get("/workers/dshworker/dsh-schema")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is False and b["reason"] == "controller_too_old"
    assert calls and calls[0][1] == "/api/v1/workers/dshworker/dsh-schema"


def test_schema_200_passthrough(client):
    tc, _state, monkeypatch = client
    payload = {"worker": "dshworker", "read_only": True,
               "schema_sha256": "abc", "schema": {"type": "array"}}
    _patch_ctl(monkeypatch, 200, payload)
    r = tc.get("/workers/dshworker/dsh-schema")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is True and b["read_only"] is True
    assert b["schema_sha256"] == "abc"
    assert b["schema"] == {"type": "array"}


def test_schema_invalid_worker_not_dialed(client):
    tc, _state, monkeypatch = client
    calls = _patch_ctl(monkeypatch, 200, {})
    r = tc.get("/workers/bad.name!/dsh-schema")
    assert r.status_code == 400, r.text
    assert calls == []
