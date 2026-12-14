"""/teams/sync ETag/304 回归：稳定 ETag（忽略 cached/elapsed）与条件响应。"""
from __future__ import annotations

from starlette.requests import Request

from agentteams_connector.routers import teams_api


def _request(if_none_match: str | None = None) -> Request:
    headers = []
    if if_none_match is not None:
        headers.append((b"if-none-match", if_none_match.encode()))
    return Request({"type": "http", "method": "GET", "path": "/teams/sync", "headers": headers})


def _payload() -> dict:
    return {
        "ok": True,
        "rooms": [{"room_id": "!r:hs", "name": "r", "last_ts": 1}],
        "invites": [],
        "muted_rooms": [],
        "user_id": "@me:hs",
        "worker_tree": [],
        "elapsed": 0.1,
    }


def test_etag_is_stable_across_cached_and_elapsed() -> None:
    first = teams_api._sync_etag(_payload())
    second = teams_api._sync_etag({**_payload(), "cached": True, "elapsed": 0.0})
    assert first == second
    assert first.startswith('"') and first.endswith('"')


def test_matching_if_none_match_returns_304() -> None:
    payload = _payload()
    etag = teams_api._sync_etag(payload)
    resp = teams_api._sync_response(_request(etag), payload)
    assert resp.status_code == 304
    assert resp.headers["etag"] == etag
    assert resp.body == b""


def test_force_ignores_if_none_match() -> None:
    payload = _payload()
    etag = teams_api._sync_etag(payload)
    resp = teams_api._sync_response(_request(etag), payload, conditional=False)
    assert resp.status_code == 200
    assert resp.headers["etag"] == etag


def test_miss_returns_full_json_with_etag() -> None:
    payload = _payload()
    resp = teams_api._sync_response(_request('"different"'), payload)
    assert resp.status_code == 200
    assert resp.headers["etag"] == teams_api._sync_etag(payload)
    assert b"!r:hs" in resp.body
