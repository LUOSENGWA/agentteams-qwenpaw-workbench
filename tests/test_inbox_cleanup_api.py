# -*- coding: utf-8 -*-
"""Host inbox cleanup endpoint scans by cutoff and source_id."""
from fastapi import FastAPI
from fastapi.testclient import TestClient

from agentteams_connector.routers import inbox_cleanup_api as api


class _Store:
    events = []

    async def query_events(self, **_kwargs):
        return self.events, len(self.events), 0

    async def delete_event(self, event_id):
        before = len(self.events)
        self.events = [e for e in self.events if e["id"] != event_id]
        return len(self.events) != before, None, False


def _client(monkeypatch, store):
    monkeypatch.setattr(api, "_host_inbox", lambda: store)
    app = FastAPI()
    app.include_router(api.build_inbox_cleanup_router())
    return TestClient(app)


def test_deletes_only_cutoff_and_source_matches(monkeypatch):
    store = _Store()
    store.events = [
        {"id": "old-a", "created_at": 10, "source_id": "a"},
        {"id": "old-b", "created_at": 10, "source_id": "b"},
        {"id": "new-a", "created_at": 99, "source_id": "a"},
    ]
    client = _client(monkeypatch, store)
    res = client.post("/inbox/cleanup", json={"before": 50, "source_id": "a"})
    assert res.status_code == 200
    assert res.json()["deleted"] == 1
    assert [e["id"] for e in store.events] == ["old-b", "new-a"]


def test_invalid_before_is_400(monkeypatch):
    client = _client(monkeypatch, _Store())
    assert client.post("/inbox/cleanup", json={"before": 0}).status_code == 400
