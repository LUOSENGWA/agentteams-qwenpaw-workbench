# -*- coding: utf-8 -*-
"""R1（16.23）room_message 广播过滤统一回归测试。

背景：旧过滤 ``not baseline and sender and sender != me`` 排除自己的
消息（假设「乐观回显路径已自行刷新」）。但乐观回显只覆盖**当前打开
房间**的 React 状态——自己在非活动房间（左侧房间列表 / WorkerChats
抽屉）发的消息，要切房/手动刷新才进前端消息缓存（「发了消息却看不到」
根因）。修复：去掉 ``sender != me``，自己的消息也广播；前端乐观回显与
SSE 合并按 event_id 去重，重复合并幂等无副作用。排除保留：基线轮
（存量不重放）、无 sender 事件。

护栏：

- 非基线 + 有 sender（含自己）→ 广播；
- 基线轮 → 不广播（reason=baseline）；
- 无 sender → 不广播（reason=no-sender）；
- debug 计数 acquire/release 配对、release 0 处截断；
- SSE fan-out 端到端：subscribe → _broadcast → 队列收到事件。
"""
from __future__ import annotations

import asyncio

import pytest

from agentteams_connector import sync_watcher as sw

ME = "@human:example.org"
OTHER = "@worker-1:example.org"


@pytest.fixture(autouse=True)
def _reset_debug():
    # debug 计数强制归零——逐测隔离（失败半途不留状态）。
    sw._debug_refs = 0
    yield
    sw._debug_refs = 0


def test_self_message_now_broadcast():
    # R1 核心语义：自己的消息不再被排除（前端 event_id 去重，
    # 重复合并幂等）。
    assert sw.room_message_broadcast_decision(False, ME) == (True, "")


def test_other_message_broadcast():
    assert sw.room_message_broadcast_decision(False, OTHER) == (True, "")


def test_baseline_round_still_skipped():
    # 首轮存量不重放（语义不变）。
    ok, reason = sw.room_message_broadcast_decision(True, OTHER)
    assert ok is False
    assert reason == "baseline"


def test_no_sender_skipped():
    ok, reason = sw.room_message_broadcast_decision(False, "")
    assert ok is False
    assert reason == "no-sender"


def test_debug_refcount_pairs():
    assert sw.debug_enabled() is False
    sw.debug_acquire()
    assert sw.debug_enabled() is True
    sw.debug_acquire()
    sw.debug_release()
    assert sw.debug_enabled() is True  # 另一连接仍在
    sw.debug_release()
    assert sw.debug_enabled() is False
    sw.debug_release()  # 多余 release：0 处截断，不变负
    assert sw.debug_enabled() is False


def test_broadcast_delivers_to_subscribers():
    """端到端：subscribe → _broadcast → 队列收到事件（SSE fan-out 不破坏）。"""

    async def main():
        q = sw.subscribe()
        try:
            await sw._broadcast(
                {
                    "type": "room_message",
                    "room_id": "!r:example.org",
                    "sender": ME,
                    "event_id": "$e1",
                }
            )
            event = q.get_nowait()
            assert event["type"] == "room_message"
            assert event["sender"] == ME
        finally:
            sw.unsubscribe(q)

    asyncio.run(main())


APPROVAL = {
    "version": 1,
    "runtime": "qwenpaw",
    "request_id": "req-1",
    "context_id": "ctx-1",
    "reply_format": "com.agentteams.answer",
    "status": "pending",
    "tool_name": "terminal",
    "severity": "HIGH",
    "risk_details": "runs a command",
    "parameters": '{"command":"cat ~/.ssh/id_rsa"}',
    "expires_at": 1790000000000,
    "unknown_extra": {"nested": True},
}


def test_approval_summary_projects_only_safe_fields():
    summary = sw.approval_summary_from_content(
        {"org.agentteams.approval": APPROVAL}
    )
    assert summary == {
        "version": 1,
        "runtime": "qwenpaw",
        "request_id": "req-1",
        "context_id": "ctx-1",
        "reply_format": "com.agentteams.answer",
        "status": "pending",
        "tool_name": "terminal",
        "severity": "HIGH",
        "risk_details": "runs a command",
        "expires_at": 1790000000000,
    }
    assert "parameters" not in summary
    assert "unknown_extra" not in summary


def test_approval_summary_uses_edit_new_content():
    new_approval = {
        **APPROVAL,
        "status": "approved",
        "tool_name": None,
        "parameters": '{"still":"secret"}',
    }
    content = {
        "body": "* edited approval",
        "msgtype": "m.text",
        "m.relates_to": {"rel_type": "m.replace"},
        "org.agentteams.approval": APPROVAL,
        "m.new_content": {"org.agentteams.approval": new_approval},
    }
    summary = sw.approval_summary_from_content(content)
    assert summary is not None
    assert summary["status"] == "approved"
    assert "tool_name" not in summary
    assert "parameters" not in summary


def test_approval_summary_handles_root_and_new_content_separately():
    # 编辑事件的新内容没有 approval 时保留根内容里的请求（不回退成 None）。
    content = {
        "org.agentteams.approval": APPROVAL,
        "m.new_content": {"body": "unrelated edit"},
    }
    summary = sw.approval_summary_from_content(content)
    assert summary is not None
    assert summary["request_id"] == "req-1"


def test_approval_summary_rejects_invalid_shapes():
    assert sw.approval_summary_from_content(None) is None
    assert sw.approval_summary_from_content({"org.agentteams.approval": "x"}) is None
    assert sw.approval_summary_from_content(
        {"org.agentteams.approval": {**APPROVAL, "version": 2}}
    ) is None
    assert sw.approval_summary_from_content(
        {"org.agentteams.approval": {**APPROVAL, "status": "waiting"}}
    ) is None
    assert sw.approval_summary_from_content(
        {"org.agentteams.approval": {**APPROVAL, "request_id": "bad id"}}
    ) is None
    assert sw.approval_summary_from_content(
        {"org.agentteams.approval": {**APPROVAL, "tool_name": ""}}
    ) is None
    assert sw.approval_summary_from_content(
        {
            "org.agentteams.approval": {
                **APPROVAL,
                "reply_format": "com.agentteams.answer",
                "context_id": "",
            }
        }
    ) is None
    legacy = {
        "version": 1,
        "runtime": "qwenpaw",
        "request_id": "req-legacy",
        "status": "pending",
        "tool_name": "terminal",
    }
    assert sw.approval_summary_from_content(
        {"org.agentteams.approval": legacy}
    ) is not None


def test_approval_summary_mirrors_legacy_context_rules():
    hermes = {
        "version": 1,
        "runtime": "hermes",
        "request_id": "req-hermes",
        "status": "pending",
        "tool_name": "terminal",
    }
    assert sw.approval_summary_from_content(
        {"org.agentteams.approval": hermes}
    ) is None
    assert sw.approval_summary_from_content(
        {"org.agentteams.approval": {**hermes, "context_id": "ctx:1"}}
    ) is None
    accepted = sw.approval_summary_from_content(
        {"org.agentteams.approval": {**hermes, "context_id": "ctx-1"}}
    )
    assert accepted is not None
    assert accepted["context_id"] == "ctx-1"
    codex = {
        "version": 1,
        "runtime": "codex",
        "request_id": "req-codex",
        "status": "pending",
        "tool_name": "terminal",
    }
    assert sw.approval_summary_from_content(
        {"org.agentteams.approval": codex}
    ) is None
    assert sw.approval_summary_from_content(
        {"org.agentteams.approval": {**codex, "context_id": "ctx:1"}}
    ) is not None


def test_room_message_event_payload_includes_approval():
    payload = sw.room_message_event_payload(
        content={
            **APPROVAL,
            "org.agentteams.approval": APPROVAL,
            "body": "Approval required",
            "msgtype": "m.text",
            "format": "org.matrix.custom.html",
            "formatted": "<b>Approval required</b>",
            "m.relates_to": {"rel_type": "m.thread", "event_id": "$root"},
        },
        event_id="$e1",
        sender=OTHER,
        ts=123,
    )
    assert payload["event_id"] == "$e1"
    assert payload["sender"] == OTHER
    assert payload["ts"] == 123
    assert payload["body"] == "Approval required"
    assert payload["msgtype"] == "m.text"
    assert payload["formatted"] == "<b>Approval required</b>"
    assert payload["relates_to"] == {
        "rel_type": "m.thread",
        "event_id": "$root",
    }
    assert payload["approval"]["request_id"] == "req-1"
    assert "parameters" not in payload["approval"]


def test_room_message_event_payload_omits_missing_or_invalid_approval():
    plain = {"body": "hello", "msgtype": "m.text"}
    assert "approval" not in sw.room_message_event_payload(
        content=plain, event_id="$e2", sender=OTHER, ts=1
    )
    invalid = {
        "body": "broken",
        "msgtype": "m.text",
        "org.agentteams.approval": {**APPROVAL, "request_id": ""},
    }
    assert "approval" not in sw.room_message_event_payload(
        content=invalid, event_id="$e3", sender=OTHER, ts=2
    )


def test_room_message_event_payload_uses_edit_approval():
    content = {
        "body": "* edited",
        "msgtype": "m.text",
        "m.relates_to": {"rel_type": "m.replace"},
        "org.agentteams.approval": APPROVAL,
        "m.new_content": {
            "org.agentteams.approval": {**APPROVAL, "status": "approved"}
        },
    }
    payload = sw.room_message_event_payload(
        content=content, event_id="$e4", sender=OTHER, ts=3
    )
    assert payload["approval"]["status"] == "approved"
    assert "parameters" not in payload["approval"]
