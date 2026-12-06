# -*- coding: utf-8 -*-
"""Worker 包域（/workers/{worker}/packages*）单测——Controller 只读代理
+ 写透传（Pi 运行时声明式扩展包模型，双模型 UI 的后端面）。

护栏（任务书口径：读诚实降级、写不可静默降级、契约码原样透传）：

读路径（GET /workers/{worker}/packages）：
- R1 无本地 controller token → 200 {available:false, reason:no_token}
  且不拨号。
- R2 Controller 404（旧版本未注册该端点）→ 200
  {available:false, reason:controller_too_old}。
- R3 Controller 200 worker 契约对象 {ok, runtime, packages:[...]} →
  拆壳取列表，条目字段直传。
- R4 Controller 200 裸列表形态 → 直传。
- R5 Controller 200 非列表形态 → 空列表（不伪造）。
- R6 401 / 403 → 状态码透传（带简短原因）。
- R7 Controller 500 → 502；R8 传输全败（st=0）→ 502。
- R9 非法 worker 名 → 400 且不拨号。

写路径（POST /workers/{worker}/packages/{install,remove,update}）：
- W1 install 转发 body {source} 原样（单一裁决点在 worker 侧，
  workbench 不重复判白名单）。
- W2 无 token → 502（凭据不可用，动作不能静默降级成「读不到」）。
- W3 Controller 404 → 502 + 版本提示。
- W4 worker 契约 400 {ok:false, error:"source_required"} → 400 +
  detail="source_required"（契约码透传 = 有意义的业务错误）。
- W5 403 source_not_allowed → 403 + detail 透传。
- W6 502/503/504 → 原样透传。
- W7 传输全败（st=0）→ 502。
- W8 update 无参（空 body → 后端以 {} 转发）。
- W9 remove 转发 {source}（栈中声明形）。
- W10 非法 worker 名 → 400 且不拨号。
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
    """替换 worker_packages_api 模块命名空间的 _ctl_json（调用时解析）。"""
    from agentteams_connector.routers import worker_packages_api

    calls: list = []

    async def fake_ctl(method, url, token, json_body=None):
        calls.append((method, url, token, json_body))
        return st, data, (json.dumps(data) if data is not None else "")

    monkeypatch.setattr(worker_packages_api, "_ctl_json", fake_ctl)
    return calls


# ── R1 无 token → 诚实降级且不拨号 ────────────────────────────────────
def test_read_no_token_honest_degrade(client):
    tc, state, monkeypatch = client
    state["controller_token"] = ""
    calls = _patch_ctl(monkeypatch, 200, [])
    r = tc.get("/workers/piworker/packages")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is False
    assert b["reason"] == "no_token"
    assert calls == []


# ── R2 Controller 404（旧版本）→ controller_too_old ───────────────────
def test_read_controller_404_too_old(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 404, None)
    r = tc.get("/workers/piworker/packages")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is False
    assert b["reason"] == "controller_too_old"


# ── R3 200 worker 契约对象 → 拆壳 + 字段直传 ───────────────────────────
def test_read_200_contract_wrapper(client):
    tc, _, monkeypatch = client
    data = {
        "ok": True,
        "runtime": "pi",
        "packages": [
            {"id": "teamharness-pi", "name": "teamharness-pi",
             "origin": "baked-in", "source": "image-baked"},
            {"id": "probe-pkg", "name": "probe-pkg",
             "origin": "runtime-installed",
             "source": "../../../../../tmp/probe-pkg-w8",
             "version": "0.1.0"},
        ],
    }
    calls = _patch_ctl(monkeypatch, 200, data)
    r = tc.get("/workers/piworker/packages")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is True
    assert b["worker"] == "piworker"
    assert len(b["packages"]) == 2
    assert b["packages"][0]["origin"] == "baked-in"
    assert b["packages"][1]["source"] == "../../../../../tmp/probe-pkg-w8"
    assert calls == [("GET", "/api/v1/workers/piworker/packages",
                      "ctok123", None)]


# ── R4 200 裸列表形态 → 直传 ──────────────────────────────────────────
def test_read_200_bare_list(client):
    tc, _, monkeypatch = client
    data = [{"id": "a", "name": "A", "origin": "runtime-installed"}]
    _patch_ctl(monkeypatch, 200, data)
    r = tc.get("/workers/piworker/packages")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is True
    assert b["packages"] == data


# ── R5 200 非列表形态 → 空列表（不伪造）───────────────────────────────
def test_read_200_unrecognized_shape_empty(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 200, {"message": "hello"})
    r = tc.get("/workers/piworker/packages")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["available"] is True
    assert b["packages"] == []


# ── R6 401/403 → 状态码透传 ───────────────────────────────────────────
def test_read_401_passthrough(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 401, {"detail": "unauthorized"})
    r = tc.get("/workers/piworker/packages")
    assert r.status_code == 401, r.text


def test_read_403_passthrough(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 403, {"detail": "forbidden"})
    r = tc.get("/workers/piworker/packages")
    assert r.status_code == 403, r.text


# ── R7/R8 500 → 502；传输全败 → 502 ───────────────────────────────────
def test_read_500_maps_to_502(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 500, {"detail": "boom"})
    r = tc.get("/workers/piworker/packages")
    assert r.status_code == 502, r.text


def test_read_transport_failure_maps_to_502(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 0, None)
    r = tc.get("/workers/piworker/packages")
    assert r.status_code == 502, r.text


# ── R9 非法 worker 名 → 400 且不拨号（读）──────────────────────────────
def test_read_bad_name_400_no_dial(client):
    tc, _, monkeypatch = client
    calls = _patch_ctl(monkeypatch, 200, [])
    r = tc.get("/workers/UPPER/packages")
    assert r.status_code == 400, r.text
    assert calls == []


# ── W1 install 转发 body 原样 + 200 合并回包 ───────────────────────────
def test_install_forwards_body(client):
    tc, _, monkeypatch = client
    up = {"ok": True, "action": "install",
          "source": "npm:@scope/pkg", "restarted": 1,
          "output": "added package"}
    calls = _patch_ctl(monkeypatch, 200, up)
    r = tc.post("/workers/piworker/packages/install",
                json={"source": "npm:@scope/pkg"})
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["worker"] == "piworker"
    assert b["ok"] is True
    assert b["action"] == "install"
    assert calls == [("POST", "/api/v1/workers/piworker/packages/install",
                      "ctok123", {"source": "npm:@scope/pkg"})]


# ── W2 install 无 token → 502 且不拨号 ────────────────────────────────
def test_install_no_token_502_no_dial(client):
    tc, state, monkeypatch = client
    state["controller_token"] = ""
    calls = _patch_ctl(monkeypatch, 200, {"ok": True})
    r = tc.post("/workers/piworker/packages/install", json={"source": "x"})
    assert r.status_code == 502, r.text
    assert calls == []


# ── W3 Controller 404（旧版本）→ 502 + 版本提示 ───────────────────────
def test_install_controller_404_502(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 404, None)
    r = tc.post("/workers/piworker/packages/install", json={"source": "x"})
    assert r.status_code == 502, r.text
    assert "controller" in r.json()["detail"]


# ── W4 worker 契约 400 source_required → 400 + detail 透传 ────────────
def test_install_contract_400_detail(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 400, {"ok": False, "error": "source_required"})
    r = tc.post("/workers/piworker/packages/install", json={})
    assert r.status_code == 400, r.text
    assert r.json()["detail"] == "source_required"


# ── W5 403 source_not_allowed → 403 + detail 透传 ─────────────────────
def test_install_contract_403_detail(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 403, {"ok": False, "error": "source_not_allowed"})
    r = tc.post("/workers/piworker/packages/install",
                json={"source": "file:///etc/passwd"})
    assert r.status_code == 403, r.text
    assert r.json()["detail"] == "source_not_allowed"


# ── W6 worker 契约 502/503/504 → 原样透传 ─────────────────────────────
def test_install_contract_502_passthrough(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 502, {"ok": False, "error": "command_failed"})
    r = tc.post("/workers/piworker/packages/install",
                json={"source": "npm:x"})
    assert r.status_code == 502, r.text
    assert r.json()["detail"] == "command_failed"


def test_install_contract_503_passthrough(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 503, {"ok": False,
                                  "error": "management_auth_not_configured"})
    r = tc.post("/workers/piworker/packages/install",
                json={"source": "npm:x"})
    assert r.status_code == 503, r.text


def test_install_contract_504_passthrough(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 504, {"ok": False, "error": "timeout"})
    r = tc.post("/workers/piworker/packages/install",
                json={"source": "npm:x"})
    assert r.status_code == 504, r.text


# ── W7 传输全败 → 502 ─────────────────────────────────────────────────
def test_install_transport_failure_502(client):
    tc, _, monkeypatch = client
    _patch_ctl(monkeypatch, 0, None)
    r = tc.post("/workers/piworker/packages/install",
                json={"source": "npm:x"})
    assert r.status_code == 502, r.text


# ── W8 update 无参（空 body → 后端以 {} 转发）──────────────────────────
def test_update_empty_body_forwards(client):
    tc, _, monkeypatch = client
    up = {"ok": True, "action": "update",
          "output": "Skipped package updates (offline mode)"}
    calls = _patch_ctl(monkeypatch, 200, up)
    r = tc.post("/workers/piworker/packages/update")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["action"] == "update"
    assert calls == [("POST", "/api/v1/workers/piworker/packages/update",
                      "ctok123", {})]


# ── W9 remove 转发 {source}（栈中声明形）──────────────────────────────
def test_remove_forwards_source(client):
    tc, _, monkeypatch = client
    up = {"ok": True, "action": "remove", "restarted": 0}
    calls = _patch_ctl(monkeypatch, 200, up)
    r = tc.post("/workers/piworker/packages/remove",
                json={"source": "../../../../../tmp/probe-pkg-w8"})
    assert r.status_code == 200, r.text
    assert calls == [("POST", "/api/v1/workers/piworker/packages/remove",
                      "ctok123",
                      {"source": "../../../../../tmp/probe-pkg-w8"})]


# ── W10 非法 worker 名 → 400 且不拨号（写）────────────────────────────
def test_write_bad_name_400_no_dial(client):
    tc, _, monkeypatch = client
    calls = _patch_ctl(monkeypatch, 200, {"ok": True})
    r = tc.post("/workers/UPPER/packages/install", json={"source": "x"})
    assert r.status_code == 400, r.text
    assert calls == []
