# -*- coding: utf-8 -*-
"""Local HITL audit: validation, idempotency, actor scope and endpoints."""
import json

import pytest

from agentteams_connector import hitl_audit


@pytest.fixture
def api(monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from agentteams_connector import config as config_mod
    from agentteams_connector.routers.hitl_audit_api import (
        build_hitl_audit_router,
    )

    state = {"actor": "@alice:test"}
    monkeypatch.setattr(
        config_mod, "load_config",
        lambda: {"matrix": {"user_id": state["actor"]}},
    )
    app = FastAPI()
    app.include_router(build_hitl_audit_router())
    return TestClient(app), state


def _payload(**overrides):
    payload = {
        "action": "request",
        "request_key": "runtime:!r:@w:test:req-1:ctx",
        "confirmation_id": "req-1",
        "room_id": "!r:test",
        "agent_id": "@w:test",
        "runtime": "qwenpaw",
        "tool_name": "Bash",
    }
    payload.update(overrides)
    return payload


def test_post_projects_actor_and_never_trusts_body(api):
    client, _ = api
    res = client.post(
        "/hitl/audit",
        json=_payload(actor="@evil:test", team="evil", detail="raw secret"),
    )
    assert res.status_code == 200
    event = res.json()["event"]
    assert event["actor"] == "@alice:test"
    assert event["source"] == "workbench-local"
    assert event["action"] == "hitl.request"
    assert event["target"] == "req-1"
    assert "secret" not in json.dumps(event)


def test_post_is_idempotent_by_actor_action_and_key(api):
    client, _ = api
    first = client.post("/hitl/audit", json=_payload())
    second = client.post("/hitl/audit", json=_payload(tool_name="Other"))
    assert first.status_code == second.status_code == 200
    assert first.json()["duplicate"] is False
    assert second.json()["duplicate"] is True
    answer = client.post(
        "/hitl/audit",
        json=_payload(action="answer", answer="approved", elapsed_ms=1200),
    )
    assert answer.status_code == 200
    events = client.get("/hitl/audit").json()["events"]
    assert sorted(e["action"] for e in events) == [
        "hitl.answer", "hitl.request",
    ]


def test_validation_errors(api):
    client, _ = api
    assert client.post("/hitl/audit", json=_payload(action="nope")).status_code == 400
    assert client.post("/hitl/audit", json=_payload(request_key="")).status_code == 400
    assert client.post(
        "/hitl/audit", json=_payload(action="answer", answer="maybe"),
    ).status_code == 400


def test_events_are_scoped_to_current_actor(api):
    client, state = api
    client.post("/hitl/audit", json=_payload())
    assert len(client.get("/hitl/audit").json()["events"]) == 1
    state["actor"] = "@bob:test"
    assert client.get("/hitl/audit").json()["events"] == []
    state["actor"] = "@alice:test"
    assert len(client.get("/hitl/audit").json()["events"]) == 1


def test_missing_login_is_401(api):
    client, state = api
    state["actor"] = ""
    assert client.post("/hitl/audit", json=_payload()).status_code == 401
    assert client.get("/hitl/audit").status_code == 401


def test_filters_and_kind(api):
    client, _ = api
    client.post("/hitl/audit", json=_payload())
    assert client.get("/hitl/audit?kind=capability").json()["events"] == []
    assert len(client.get("/hitl/audit?kind=hitl&limit=1").json()["events"]) == 1
    assert client.get("/hitl/audit?from=2099-01-01T00:00:00Z").json()["events"] == []


def test_bad_lines_are_skipped(tmp_path):
    path = hitl_audit._path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("not-json\n" + json.dumps({
        "id": "hitl-1", "ts": "2026-12-19T00:00:00Z", "actor": "@a:test",
        "action": "hitl.request", "kind": "hitl",
    }) + "\n", encoding="utf-8")
    assert len(hitl_audit.list_events("@a:test")) == 1
