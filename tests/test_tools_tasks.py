"""Regression tests for the external-agent task workbench tool."""

from __future__ import annotations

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
