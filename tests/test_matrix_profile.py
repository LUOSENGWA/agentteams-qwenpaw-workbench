# -*- coding: utf-8 -*-
"""当前 Matrix 账号资料 / 头像接口与头像上传校验回归。"""
from __future__ import annotations

import json

import pytest

from agentteams_connector import config as config_mod
from agentteams_connector import router as router_mod
from agentteams_connector.routers import matrix_api

ENTRY = "http://127.0.0.1:18080"
TOKEN = "mx-token-1"
USER_ID = "@u:hs"


class _Resp:
    def __init__(self, status_code, json_body=None):
        self.status_code = status_code
        self._json = json_body
        self.text = json.dumps(json_body or {})

    def json(self):
        return self._json


class _FakeClient:
    records: list = []

    def __init__(self, spec):
        self.spec = spec

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a, **k):
        return False

    def _match(self, method, url, **kwargs):
        _FakeClient.records.append((method, url, kwargs))
        for (m, frag), resp in self.spec:
            if (m is None or m == method) and frag in url:
                return resp
        return _Resp(404)

    async def get(self, url, **k):
        return self._match("GET", url, **k)

    async def put(self, url, **k):
        return self._match("PUT", url, **k)

    async def post(self, url, **k):
        return self._match("POST", url, **k)


def _install(monkeypatch, spec):
    _FakeClient.records = []
    monkeypatch.setattr(
        matrix_api, "GatedAsyncClient", lambda *a, **k: _FakeClient(spec)
    )


BASE_CFG = {
    "entry_url": ENTRY,
    "admin_username": "u",
    "admin_password": "p",
    "matrix": {"user_id": USER_ID, "access_token": TOKEN, "device_id": "D1"},
}


@pytest.fixture()
def client(monkeypatch, tmp_path):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    cfg_dir = tmp_path / "agentteams-qwenpaw-workbench"
    cfg_dir.mkdir(parents=True, exist_ok=True)
    path = cfg_dir / "config.json"
    path.write_text(json.dumps(BASE_CFG, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(config_mod, "_SECRET_DIR", tmp_path)
    monkeypatch.setattr(config_mod, "_CONFIG_DIR", cfg_dir)
    monkeypatch.setattr(config_mod, "_CONFIG_PATH", path)
    config_mod._config_read_cache.update({"mtime_ns": None, "size": None, "data": None})

    app = FastAPI()
    app.include_router(router_mod.build_router())
    return TestClient(app)


def _ok_spec():
    return [
        (("GET", "/_matrix/client/v3/account/whoami"), _Resp(200, {"user_id": USER_ID})),
        (
            ("GET", "/_matrix/client/v3/profile/"),
            _Resp(200, {"display_name": "U", "avatar_url": "mxc://hs/old"}),
        ),
    ]


def test_profile_me_reads_whoami_and_profile(client, monkeypatch):
    _install(monkeypatch, _ok_spec())
    r = client.get("/matrix/profile/me")
    assert r.status_code == 200, r.text
    assert r.json() == {
        "user_id": USER_ID,
        "display_name": "U",
        "avatar_url": "mxc://hs/old",
    }
    urls = [(m, u) for m, u, _ in _FakeClient.records]
    assert any(m == "GET" and u.endswith("/account/whoami") for m, u in urls)
    assert any(m == "GET" and "/profile/" in u for m, u in urls)
    auth = _FakeClient.records[0][2]["headers"]["Authorization"]
    assert auth == f"Bearer {TOKEN}"


def test_profile_me_401_from_whoami(client, monkeypatch):
    _install(monkeypatch, [(("GET", "/account/whoami"), _Resp(401))])
    r = client.get("/matrix/profile/me")
    assert r.status_code == 401


def test_profile_me_404_profile_returns_empty(client, monkeypatch):
    _install(
        monkeypatch,
        [
            (("GET", "/account/whoami"), _Resp(200, {"user_id": USER_ID})),
            (("GET", "/profile/"), _Resp(404)),
        ],
    )
    r = client.get("/matrix/profile/me")
    assert r.status_code == 200
    assert r.json()["avatar_url"] == ""
    assert r.json()["display_name"] == ""


def test_profile_avatar_requires_mxc(client, monkeypatch):
    _install(monkeypatch, [])
    r = client.put("/matrix/profile/avatar", json={"content_uri": "https://x/y"})
    assert r.status_code == 400
    assert _FakeClient.records == []


def test_profile_avatar_success_sets_own_profile(client, monkeypatch):
    _install(
        monkeypatch,
        [
            (("GET", "/account/whoami"), _Resp(200, {"user_id": USER_ID})),
            (("PUT", "/profile/"), _Resp(200, {})),
        ],
    )
    r = client.put("/matrix/profile/avatar", json={"content_uri": "mxc://hs/new"})
    assert r.status_code == 200, r.text
    assert r.json() == {"ok": True, "avatar_url": "mxc://hs/new"}
    put = [x for x in _FakeClient.records if x[0] == "PUT"]
    assert len(put) == 1
    assert put[0][2]["json"] == {"avatar_url": "mxc://hs/new"}
    # URL 编码后的本人 userId；只能改自己
    assert "profile/%40u%3Ahs/avatar_url" in put[0][1]
    assert put[0][1].startswith(ENTRY + "/_matrix/client/v3/")


def test_profile_avatar_put_failure_is_502(client, monkeypatch):
    _install(
        monkeypatch,
        [
            (("GET", "/account/whoami"), _Resp(200, {"user_id": USER_ID})),
            (("PUT", "/profile/"), _Resp(500)),
        ],
    )
    r = client.put("/matrix/profile/avatar", json={"content_uri": "mxc://hs/new"})
    assert r.status_code == 502


def test_avatar_validation_helper_type_size_magic():
    from fastapi import HTTPException

    from agentteams_connector.routers.matrix_api import _validate_avatar_upload

    with pytest.raises(HTTPException) as e1:
        _validate_avatar_upload("text/plain", b"hello")
    assert e1.value.status_code == 400

    with pytest.raises(HTTPException) as e2:
        _validate_avatar_upload("image/png", b"x" * (2 * 1024 * 1024 + 1))
    assert e2.value.status_code == 413

    with pytest.raises(HTTPException) as e3:
        _validate_avatar_upload("image/png", b"not-a-png")
    assert e3.value.status_code == 400
    assert "内容与文件类型不符" in str(e3.value.detail)

    png = b"\x89PNG\r\n\x1a\n" + b"payload"
    _validate_avatar_upload("image/png; charset=binary", png)  # 通过，不抛
    gif = b"GIF89a" + b"payload"
    _validate_avatar_upload("image/gif", gif)
    webp = b"RIFF\x00\x00\x00\x00WEBP" + b"payload"
    _validate_avatar_upload("image/webp", webp)
