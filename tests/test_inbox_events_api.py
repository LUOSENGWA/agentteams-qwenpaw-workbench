# -*- coding: utf-8 -*-
"""Incremental host inbox endpoint returns only events at/after the cursor."""
from fastapi import FastAPI
from fastapi.testclient import TestClient

from agentteams_connector.routers import inbox_events_api as api


class _Store:
    def __init__(self, events, total, unread):
        self.events = events
        self.total = total
        self.unread = unread
        self.calls = []

    async def query_events(self, **kwargs):
        self.calls.append(kwargs)
        return self.events, self.total, self.unread


def _client(monkeypatch, store):
    monkeypatch.setattr(api, "_host_inbox", lambda: store)
    app = FastAPI()
    app.include_router(api.build_inbox_events_router())
    return TestClient(app)


def test_returns_events_at_or_after_cursor(monkeypatch):
    store = _Store(
        [
            {"id": "new", "created_at": 100},
            {"id": "edge", "created_at": 50},
            {"id": "old", "created_at": 49},
        ],
        total=3,
        unread=2,
    )
    client = _client(monkeypatch, store)
    res = client.get("/inbox/events?since=50&unread_only=true")
    assert res.status_code == 200
    body = res.json()
    assert body["available"] is True
    assert [e["id"] for e in body["events"]] == ["new", "edge"]
    assert body["total"] == 3 and body["unread_count"] == 2
    assert store.calls[0]["unread_only"] is True


def test_invalid_since_is_400(monkeypatch):
    client = _client(monkeypatch, _Store([], 0, 0))
    assert client.get("/inbox/events?since=-1").status_code == 400
