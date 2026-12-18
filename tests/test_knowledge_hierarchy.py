# -*- coding: utf-8 -*-
"""BFF knowledge hierarchy passthrough: cache, available:false, force refresh."""
from __future__ import annotations

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from agentteams_connector.knowledge_hierarchy_cache import HierarchyTTLCache
from agentteams_connector.routers import knowledge_hierarchy_api as kh


class _Clock:
    def __init__(self, now: float = 100.0) -> None:
        self.now = now

    def __call__(self) -> float:
        return self.now


def test_cache_positive_and_negative_ttls():
    clock = _Clock()
    cache = HierarchyTTLCache(positive_ttl=90, negative_ttl=15, clock=clock)
    cache.set("k", {"available": True}, available=True)
    assert cache.get("k") == {"available": True}
    clock.now += 89
    assert cache.get("k") is not None
    clock.now += 2
    assert cache.get("k") is None

    cache.set("n", {"available": False}, available=False)
    clock.now += 14
    assert cache.get("n") == {"available": False}
    clock.now += 2
    assert cache.get("n") is None


def test_route_caches_positive_and_force_bypasses(monkeypatch):
    calls: list[tuple] = []
    payload = {
        "humans": [],
        "teams": [{"id": "alpha", "kind": "team", "label": "Alpha",
                   "scopeId": "team:alpha", "dataPlane": "pc",
                   "aggregatable": True, "children": []}],
        "projects": [],
        "projectNodesAvailable": True,
    }

    async def fake_ctl(method, url, token):
        calls.append((method, url, token))
        return 200, payload, ""

    clock = _Clock()
    cache = HierarchyTTLCache(positive_ttl=90, negative_ttl=15, clock=clock)
    monkeypatch.setattr(
        kh.config_mod,
        "load_config",
        lambda: {"controller_urls": ["http://ctl:8090"], "controller_token": "tok"},
    )
    monkeypatch.setattr(kh, "_controller_token", lambda cfg: "tok")
    monkeypatch.setattr(kh, "_ctl_json", fake_ctl)

    app = FastAPI()
    app.include_router(kh.build_knowledge_hierarchy_router(cache))
    with TestClient(app) as tc:
        first = tc.get("/knowledge/hierarchy")
        assert first.status_code == 200
        assert first.json()["available"] is True
        assert first.json()["teams"][0]["id"] == "alpha"
        assert first.json()["projectNodesAvailable"] is True
        assert len(calls) == 1

        alias = tc.get("/api/knowledge/hierarchy")
        assert alias.status_code == 200
        assert alias.json()["available"] is True
        assert len(calls) == 1

        cached = tc.get("/knowledge/hierarchy")
        assert cached.json()["teams"][0]["id"] == "alpha"
        assert len(calls) == 1

        forced = tc.get("/knowledge/hierarchy?force=1")
        assert forced.json()["available"] is True
        assert len(calls) == 2

        clock.now += 91
        refreshed = tc.get("/knowledge/hierarchy")
        assert refreshed.json()["available"] is True
        assert len(calls) == 3


def test_route_reports_controller_too_old_with_short_negative_cache(monkeypatch):
    calls: list[tuple] = []

    async def fake_ctl(method, url, token):
        calls.append((method, url, token))
        return 404, {}, "not found"

    clock = _Clock()
    cache = HierarchyTTLCache(positive_ttl=90, negative_ttl=15, clock=clock)
    monkeypatch.setattr(
        kh.config_mod,
        "load_config",
        lambda: {"controller_urls": ["http://ctl:8090"], "controller_token": "tok"},
    )
    monkeypatch.setattr(kh, "_controller_token", lambda cfg: "tok")
    monkeypatch.setattr(kh, "_ctl_json", fake_ctl)

    app = FastAPI()
    app.include_router(kh.build_knowledge_hierarchy_router(cache))
    with TestClient(app) as tc:
        first = tc.get("/knowledge/hierarchy")
        assert first.status_code == 200
        assert first.json()["available"] is False
        assert first.json()["reason"] == "controller_too_old"
        assert len(calls) == 1

        cached = tc.get("/knowledge/hierarchy")
        assert cached.json()["available"] is False
        assert len(calls) == 1

        clock.now += 16
        retried = tc.get("/knowledge/hierarchy")
        assert retried.json()["available"] is False
        assert len(calls) == 2


def test_route_no_token_is_available_false_without_controller_call(monkeypatch):
    async def fake_ctl(*a, **k):
        raise AssertionError("must not dial without a token")

    monkeypatch.setattr(
        kh.config_mod,
        "load_config",
        lambda: {"controller_urls": ["http://ctl:8090"]},
    )
    monkeypatch.setattr(kh, "_controller_token", lambda cfg: "")
    monkeypatch.setattr(kh, "_ctl_json", fake_ctl)

    app = FastAPI()
    app.include_router(kh.build_knowledge_hierarchy_router())
    with TestClient(app) as tc:
        res = tc.get("/knowledge/hierarchy")
    assert res.status_code == 200
    assert res.json() == {"available": False, "reason": "no_token"}
