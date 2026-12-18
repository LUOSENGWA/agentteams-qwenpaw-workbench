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
