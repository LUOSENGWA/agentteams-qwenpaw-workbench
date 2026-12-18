"""Regression tests for the assistant memory/knowledge workbench tools."""

from __future__ import annotations

import asyncio

from agentteams_connector import tools


CTX = {"agent": "e2e-secretary", "owner": "admin", "role": "assistant", "token": "hidden"}


def test_format_memory_anchors():
    text = tools._format_memory_anchors(
        {"anchors": ["human:admin", "team:deepteam"]}, CTX
    )
    assert "2 个" in text
    assert "human:admin" in text
    assert "team:deepteam" in text


def test_format_memory_entries_and_limit():
    data = {"entries": [{"text": "a", "content_type": "fact"}, {"text": "b"}]}
    text = tools._format_memory_entries(data, "team:deepteam", CTX, limit=1)
    assert "2 条" in text
    assert "[fact] a" in text
    assert "另有 1 条" in text
    assert "b" not in text


def test_format_knowledge_scopes():
    data = {"scopes": [{"id": "team:deepteam", "kind": "team", "capabilities": ["tree"]}]}
    text = tools._format_knowledge_scopes(data, CTX)
    assert "team:deepteam" in text
    assert "capabilities" not in text
    assert "tree" in text


def test_format_knowledge_tree_and_limit():
    data = {"nodes": [{"label": "one", "kind": "memory"}, {"label": "two", "kind": "doc"}]}
    text = tools._format_knowledge_tree(data, "team:deepteam", CTX, limit=1)
    assert "one" in text
    assert "two" not in text
    assert "另有 1 个节点" in text


def test_bounded_limit():
    assert tools._bounded_limit(0) == 1
    assert tools._bounded_limit("bad") == 8
    assert tools._bounded_limit(100) == 20


def test_worker_binding_rejected(monkeypatch):
    from agentteams_connector.routers import join_api

    monkeypatch.setattr(
        join_api,
        "load_local_binding",
        lambda: {
            "bindingToken": "hidden",
            "role": "worker",
            "agent": {"name": "e2e-worker", "role": "worker"},
        },
    )
    out = asyncio.run(tools.agentteams_qwenpaw_workbench_memory("anchors"))
    assert "assistant" in out


def test_binding_token_never_appears_in_output(monkeypatch):
    async def fake_get(path, token):
        assert "SECRET-TOKEN" not in path
        return 200, {"anchors": ["human:admin"]}, ""

    monkeypatch.setattr(
        tools,
        "_binding_context",
        lambda: (
            {"agent": "e2e-secretary", "owner": "admin", "role": "assistant", "token": "SECRET-TOKEN"},
            "",
        ),
    )
    monkeypatch.setattr(tools, "_controller_get", fake_get)
    out = asyncio.run(tools.agentteams_qwenpaw_workbench_memory("anchors"))
    assert "SECRET-TOKEN" not in out
    assert "human:admin" in out


def test_expired_binding_is_rejected(monkeypatch):
    from agentteams_connector.routers import join_api

    monkeypatch.setattr(
        join_api,
        "load_local_binding",
        lambda: {
            "bindingToken": "hidden",
            "role": "assistant",
            "agent": {"name": "e2e-secretary", "role": "assistant"},
            "expiresAt": "2000-01-01T00:00:00Z",
        },
    )
    out = asyncio.run(tools.agentteams_qwenpaw_workbench_memory("anchors"))
    assert "过期" in out


def test_unknown_memory_action_is_rejected(monkeypatch):
    monkeypatch.setattr(
        tools,
        "_binding_context",
        lambda: ({"agent": "e2e-secretary", "owner": "admin", "role": "assistant", "token": "hidden"}, ""),
    )
    out = asyncio.run(tools.agentteams_qwenpaw_workbench_memory("write"))
    assert "用法" in out


def test_format_knowledge_search():
    data = {
        "mode": "keyword",
        "total": 1,
        "degraded": True,
        "hits": [{"node": {"path": "memory/a.md"}, "score": 0.5, "snippet": "line1\nline2"}],
    }
    text = tools._format_knowledge_search(data, "team:deepteam", "W4", CTX)
    assert "memory/a.md" in text
    assert "degraded=keyword-only" in text
    assert "score=0.5" in text
    assert "line1 line2" in text


def test_format_knowledge_content_truncates():
    data = {"content": "z" * 30, "content_type": "text/markdown"}
    text = tools._format_knowledge_content(data, "team:deepteam", "memory/a.md", CTX, limit=10)
    assert "text/markdown" in text
    assert "已截断，原长 30 字符" in text
    assert text.count("z") == 10
