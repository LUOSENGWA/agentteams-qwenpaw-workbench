# -*- coding: utf-8 -*-
"""Room approval SSE event identity regression.

The frontend pending store dedupes/resolves approval cards by event id, so
legacy room approval SSE frames must carry the same identity as the buffer:

- ``approval_request`` always includes ``event_id`` (string, even if empty);
- ``approval_resolved`` carries the removed buffer item's ``event_id``, or an
  empty string when no item was removed.
"""
from __future__ import annotations

import asyncio

import pytest

import agentteams_connector.host_bridge as host_bridge
import agentteams_connector.sync_watcher as sw

ROOM = "!roomA:example.org"
EID = "$approval-eid-a"


@pytest.fixture(autouse=True)
def _isolate_approval_buffer():
    sw._approval_buffer.clear()
    sw._approval_eids.clear()
    yield
    sw._approval_buffer.clear()
    sw._approval_eids.clear()


@pytest.fixture()
def captured(monkeypatch):
    events = []

    monkeypatch.setattr(sw, "_is_muted", lambda room_id: False)

    async def _fake_append(*args, **kwargs):
        return None

    monkeypatch.setattr(sw, "_append_inbox", _fake_append)

    async def _fake_broadcast(payload):
        events.append(payload)

    monkeypatch.setattr(sw, "_broadcast", _fake_broadcast)

    async def _fake_inject(item):
        return None

    monkeypatch.setattr(host_bridge.bridge, "inject", _fake_inject)
    return events


def _seed(event_id: str) -> None:
    sw._approval_buffer.append(
        {
            "room_id": ROOM,
            "event_id": event_id,
            "sender": "@worker:example.org",
            "body": "approval body",
            "ts": 1,
            "kind": "approval",
            "approve_cmd": "/approval approve",
            "deny_cmd": "/approval deny",
        }
    )
    sw._approval_eids[event_id] = None


def test_approval_request_sse_includes_event_id(captured):
    async def main():
        await sw._notify_approval(
            "approval",
            "/approval approve",
            "/approval deny",
            "@worker:example.org",
            "approval body",
            ROOM,
            event_id=EID,
            ts=1,
        )
        await asyncio.sleep(0)  # let the host-bridge task settle

    asyncio.run(main())
    request = next(e for e in captured if e["type"] == "approval_request")
    assert request["room_id"] == ROOM
    assert request["event_id"] == EID
    assert [i["event_id"] for i in sw._approval_buffer] == [EID]


def test_approval_request_sse_keeps_empty_event_id(captured):
    async def main():
        await sw._notify_approval(
            "approval",
            "/approval approve",
            "/approval deny",
            "@worker:example.org",
            "approval body",
            ROOM,
            event_id="",
            ts=1,
        )
        await asyncio.sleep(0)  # let the host-bridge task settle

    asyncio.run(main())
    request = next(e for e in captured if e["type"] == "approval_request")
    assert "event_id" in request
    assert request["event_id"] == ""
    assert list(sw._approval_buffer) == []


def test_approval_resolved_sse_includes_removed_event_id(captured):
    _seed(EID)

    async def main():
        await sw._resolve_approval(ROOM, reply_to=EID)

    asyncio.run(main())
    resolved = next(e for e in captured if e["type"] == "approval_resolved")
    assert resolved["room_id"] == ROOM
    assert resolved["event_id"] == EID
    assert list(sw._approval_buffer) == []


def test_approval_resolved_sse_event_id_empty_when_nothing_removed(captured):
    async def main():
        await sw._resolve_approval(ROOM, reply_to=EID)

    asyncio.run(main())
    resolved = next(e for e in captured if e["type"] == "approval_resolved")
    assert resolved["room_id"] == ROOM
    assert "event_id" in resolved
    assert resolved["event_id"] == ""
