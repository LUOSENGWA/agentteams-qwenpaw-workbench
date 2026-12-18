# -*- coding: utf-8 -*-
"""D8（beta9.13）@mention 收件箱写入侧修复回归。

根因（L1 inbox_events.json 实证，2026-11-21 nav-e2e 残留 21 条）：
agent 工具调用转录消息（「🔧 **tool** + 三反引号 JSON 围栏」形态）
内嵌 "@admin" 字面量 → 正文兜底提及判据（f"@{localpart}" in body）
触发 → 原始转录体写宿主收件箱 = 「协议 payload 直接当文本显示」
的写入侧根因（其中 3 条裸显工具转录 JSON）。

修复 = sync_watcher._is_agent_mechanism（标记判据）+
_notify_mention 早退。护栏：

- M1 机制消息判据命中（工具转录块，含截断残段）。
- M2 普通消息 / 提及回声不误判。
- M3 _notify_mention 对机制消息零写入（不写收件箱、不进缓冲）。
- M4 普通提及仍写收件箱 + 进缓冲（行为保持，防过度修复）。
"""
from __future__ import annotations

import asyncio

import pytest

import agentteams_connector.sync_watcher as sw

# 代码围栏（三反引号）——本文件源码内不直写反引号字符
F = chr(96) * 3


# ── M1/M2：_is_agent_mechanism 判据 ─────────────────────────────


class TestIsAgentMechanism:
    def test_tool_transcript_hit(self):
        body = "🔧 **teamharness__message** " + F + ' {"action": "send"} ' + F
        assert sw._is_agent_mechanism(body) is True

    def test_tool_transcript_truncated(self):
        # 截断残段（开围栏无闭合）同样命中
        assert sw._is_agent_mechanism("🔧 **execute_shell_command** " + F + " {") is True

    def test_normal_message_miss(self):
        assert sw._is_agent_mechanism("主任务 X 已完成") is False

    def test_mention_echo_miss(self):
        body = "@admin:matrix-local.agentteams.io:18080 主任务 X 已完成"
        assert sw._is_agent_mechanism(body) is False

    def test_empty(self):
        assert sw._is_agent_mechanism("") is False
        assert sw._is_agent_mechanism(None) is False  # type: ignore[arg-type]


# ── M3/M4：_notify_mention 行为 ──────────────────────────────────


def _run_notify(body: str) -> None:
    async def _go() -> None:
        await sw._notify_mention(
            "@manager:hs", body, "!room:hs", event_id="eid-d8-test", ts=1,
        )

    asyncio.run(_go())


class TestNotifyMention:
    @pytest.fixture()
    def capture(self, monkeypatch):
        calls = {"inbox": []}

        monkeypatch.setattr(sw, "_is_muted", lambda room_id: False)

        async def _fake_append(title, body, severity, source_id=""):
            calls["inbox"].append((title, body, severity))

        monkeypatch.setattr(sw, "_append_inbox", _fake_append)

        async def _fake_broadcast(payload):
            pass

        monkeypatch.setattr(sw, "_broadcast", _fake_broadcast)
        return calls

    def test_mechanism_skipped(self, capture):
        body = ("🔧 **teamharness__message** " + F +
                ' {"action": "send", "message": "@admin hi"} ' + F)
        buf_before = len(sw._mention_buffer)
        _run_notify(body)
        assert capture["inbox"] == [], "机制消息不得写收件箱（D8 根因修复）"
        assert len(sw._mention_buffer) == buf_before, "机制消息不得进 mention 缓冲"

    def test_normal_mention_still_writes(self, capture):
        body = "@admin:hs:18080 主任务 X 已完成"
        buf_before = len(sw._mention_buffer)
        _run_notify(body)
        assert len(capture["inbox"]) == 1, "普通提及仍须写收件箱（行为保持）"
        title, body_out, sev = capture["inbox"][0]
        assert title == "@ 提到你"
        assert "主任务 X 已完成" in body_out
        assert sev == "warning"
        assert len(sw._mention_buffer) == buf_before + 1
