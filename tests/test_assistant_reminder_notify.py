# -*- coding: utf-8 -*-
"""Assistant reminder ingestion: marker projection, inbox payload, dedupe."""
import asyncio

import pytest

from agentteams_connector import sync_watcher as sw


class TestReminderProjection:
    def test_valid_marker(self):
        got = sw.assistant_reminder_from_content({
            "org.agentteams.assistant_reminder": {
                "kind": "daily_digest",
                "recipient": "@admin:hs",
                "requestId": "req-1",
                "title": "DSH Lab",
            },
        })
        assert got == {
            "recipient": "@admin:hs",
            "title": "DSH Lab",
            "kind": "daily_digest",
            "request_id": "req-1",
        }

    def test_invalid_markers(self):
        assert sw.assistant_reminder_from_content(None) is None
        assert sw.assistant_reminder_from_content([]) is None
        assert sw.assistant_reminder_from_content({}) is None
        assert sw.assistant_reminder_from_content(
            {"org.agentteams.assistant_reminder": "not-an-object"},
        ) is None
        assert sw.assistant_reminder_from_content(
            {"org.agentteams.assistant_reminder": {"title": "x"}},
        ) is None

    def test_summary_uses_first_paragraph_and_strips_formatting(self):
        body = "**本期分析：** 第一段 [链接](https://x) 内容。\n\n第二段"
        assert sw._reminder_summary(body) == "本期分析： 第一段 链接 内容。"


class TestReminderNotification:
    @pytest.fixture()
    def capture(self, monkeypatch):
        calls = {"inbox": [], "broadcast": []}
        monkeypatch.setattr(sw, "_is_muted", lambda room_id: False)
        sw._reminder_eids.clear()

        async def _fake_append(title, body, severity, source_id="", payload=None):
            calls["inbox"].append(
                {"title": title, "body": body, "severity": severity,
                 "source_id": source_id, "payload": payload},
            )

        async def _fake_broadcast(payload):
            calls["broadcast"].append(payload)

        monkeypatch.setattr(sw, "_append_inbox", _fake_append)
        monkeypatch.setattr(sw, "_broadcast", _fake_broadcast)
        yield calls
        sw._reminder_eids.clear()

    def _run(self, **overrides):
        args = {
            "title": "DSH Lab",
            "recipient": "@admin:hs",
            "body": "第一段分析。\n\n选项 1",
            "room_id": "!room:hs",
            "event_id": "eid-rem-1",
            "sender": "@bot:hs",
            "kind": "daily_digest",
            "request_id": "req-1",
        }
        args.update(overrides)
        asyncio.run(sw._notify_reminder(**args))

    def test_writes_inbox_and_sse_payload(self, capture):
        self._run()
        assert len(capture["inbox"]) == 1
        item = capture["inbox"][0]
        assert item["title"] == "DSH Lab 发来一条提醒"
        assert item["severity"] == "info"
        assert "第一段分析。" in item["body"]
        assert "选项 1" not in item["body"]
        payload = item["payload"]
        assert payload["type"] == "assistant_reminder"
        assert payload["room_id"] == "!room:hs"
        assert payload["event_id"] == "eid-rem-1"
        assert payload["recipient"] == "@admin:hs"
        assert payload["request_id"] == "req-1"
        assert capture["broadcast"] == [payload]

    def test_dedupes_same_event(self, capture):
        self._run()
        self._run()
        assert len(capture["inbox"]) == 1

    def test_muted_room_suppresses(self, capture, monkeypatch):
        monkeypatch.setattr(sw, "_is_muted", lambda room_id: True)
        self._run(event_id="eid-rem-2")
        assert capture["inbox"] == []
