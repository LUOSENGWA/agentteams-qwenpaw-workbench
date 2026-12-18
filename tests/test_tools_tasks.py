"""Regression tests for the external-agent task workbench tool."""

from __future__ import annotations

import asyncio

from agentteams_connector import tools


CTX = {"agent": "e2e-secretary", "owner": "admin", "role": "assistant", "token": "hidden"}


def test_task_list_format_and_limit():
    data = {
        "tasks": [
            {"id": "exec-1", "title": "one", "task_kind": "execution", "status": "assigned", "assignee_id": "e2e-secretary"},
            {"id": "exec-2", "title": "two", "task_kind": "execution", "status": "completed"},
        ]
    }
    text = tools._format_task_list(data, CTX, limit=1)
    assert "exec-1" in text
    assert "exec-2" not in text
    assert "另有 1 条" in text


def test_task_detail_format():
    data = {
        "id": "exec-1",
        "title": "one",
        "task_kind": "execution",
        "status": "submitted",
        "result_status": "SUCCESS",
        "assignee_id": "e2e-secretary",
        "result": {"summary": "ok"},
    }
    text = tools._format_task_detail(tools._task_payload(data), CTX)
    assert "exec-1" in text
    assert "submitted" in text
    assert '{"summary": "ok"}' in text


def test_task_payload_accepts_response_wrapper():
    task = {"id": "exec-1"}
    assert tools._task_payload({"task": task}) == task
    assert tools._task_payload({"tasks": []}) == {"tasks": []}


def test_task_detail_falls_back_to_task_id():
    text = tools._format_task_detail({"task_id": "exec-1", "status": "submitted"}, CTX)
    assert "exec-1" in text


def test_task_action_allowlist_rejects_create(monkeypatch):
    monkeypatch.setattr(
        tools,
        "_binding_context",
        lambda allow_worker=False: (
            {"agent": "e2e-secretary", "owner": "admin", "role": "assistant", "token": "hidden"},
            "",
        ),
    )
    out = asyncio.run(tools.agentteams_qwenpaw_workbench_tasks("create"))
    assert "用法" in out


def test_task_artifacts_format():
    data = {
        "artifacts": [
            {
                "ArtifactID": "a1",
                "Name": "result.txt",
                "ObjectKey": "e2e/result.txt",
                "Sha256": "a" * 64,
                "Size": 32,
            }
        ]
    }
    text = tools._format_task_artifacts(data, "exec-1", CTX)
    assert "result.txt" in text
    assert "size=32" in text
    assert "sha256=" + "a" * 64 in text
    assert "key=e2e/result.txt" in text


def test_task_timeline_format():
    data = {
        "events": [
            {
                "Seq": 10,
                "Kind": "task.accept",
                "FromStatus": "submitted",
                "ToStatus": "completed",
                "ActorType": "leader",
                "ActorID": "deepworker",
                "Action": "accept",
                "CreatedAt": "2026-12-17T21:10:11.854434Z",
            }
        ]
    }
    text = tools._format_task_timeline(data, "exec-1", CTX)
    assert "#10" in text
    assert "task.accept accept" in text
    assert "submitted->completed" in text
    assert "leader:deepworker" in text


def test_artifact_register_requires_name():
    out = asyncio.run(tools._register_task_artifact("/api/v1/tasks/exec-1", "exec-1", CTX, "", "art/x.txt", "a" * 64, 1))
    assert "artifact_name" in out


def test_artifact_register_rejects_absolute_key():
    out = asyncio.run(tools._register_task_artifact("/api/v1/tasks/exec-1", "exec-1", CTX, "x.txt", "/abs/x.txt", "a" * 64, 1))
    assert "相对存储键" in out


def test_artifact_register_rejects_bad_sha256():
    out = asyncio.run(tools._register_task_artifact("/api/v1/tasks/exec-1", "exec-1", CTX, "x.txt", "art/x.txt", "zzz", 1))
    assert "64 位十六进制" in out


def test_write_error_shapes():
    assert "403" in tools._write_error(403, {"error": {"message": "task: forbidden"}}, "", "exec-1")
    assert "422" in tools._write_error(422, {"error": {"code": "artifact_invalid", "message": "task: invalid artifact: name is required"}}, "", "exec-1")
    assert "401" in tools._write_error(401, {"message": "unauthorized"}, "", "exec-1")


def test_task_list_status_filter(monkeypatch):
    async def fake_get(path, token):
        return 200, {
            "tasks": [
                {"id": "exec-1", "title": "one", "task_kind": "execution", "status": "assigned"},
                {"id": "exec-2", "title": "two", "task_kind": "execution", "status": "in_progress"},
            ]
        }, ""

    monkeypatch.setattr(tools, "_controller_get", fake_get)
    monkeypatch.setattr(
        tools,
        "_binding_context",
        lambda allow_worker=False: (
            {"agent": "e2e-secretary", "owner": "admin", "role": "assistant", "token": "hidden"},
            "",
        ),
    )
    out = asyncio.run(tools.agentteams_qwenpaw_workbench_tasks("list", status="in_progress"))
    assert "exec-2" in out
    assert "exec-1" not in out
    empty = asyncio.run(tools.agentteams_qwenpaw_workbench_tasks("list", status="completed"))
    assert "无匹配" in empty


def test_task_reviews_format():
    data = {
        "review": {
            "review_id": "rev-1",
            "verdict": "pass",
            "reviewer": "leader:deepworker",
            "note": "artifact verified",
            "created_at": "2026-12-18T04:06:50.12213Z",
        }
    }
    text = tools._format_task_reviews(data, "exec-1", CTX)
    assert "rev-1" in text
    assert "pass" in text
    assert "leader:deepworker" in text
    assert "artifact verified" in text
    assert "暂无评审记录" not in text


def test_task_reviews_empty():
    text = tools._format_task_reviews({}, "exec-1", CTX)
    assert "暂无评审记录" in text


def test_task_attention_format():
    data = {
        "attention": [
            {
                "attention_id": "att-1",
                "kind": "decision",
                "question": "用哪个方案？",
                "attempt": 1,
                "resolved": False,
                "options": [{"id": "a", "label": "方案A"}],
                "suggested": "a",
                "timeout_at": "2026-12-18T12:00:00Z",
            }
        ]
    }
    text = tools._format_task_attention(data, "exec-1", CTX)
    assert "att-1" in text
    assert "decision" in text
    assert "待处理" in text
    assert "options: a=方案A" in text
    assert "suggested: a" in text
    assert "timeout: 2026-12-18T12:00:00" in text


def test_task_attention_empty():
    text = tools._format_task_attention({"attention": []}, "exec-1", CTX)
    assert "暂无关注请求" in text
