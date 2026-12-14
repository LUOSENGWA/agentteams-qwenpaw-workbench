# -*- coding: utf-8 -*-
"""#1681 local plugin tests: join exchange, binding, channel wiring, secrets.

Run under tests/ with the repository pytest environment.  The QwenPaw host
config API is replaced by a small in-memory fake so no host configuration is
read or written; the binding file is isolated by the conftest config
redirect because join_api derives its path from config._CONFIG_DIR.
"""
from __future__ import annotations

import asyncio
import copy
import importlib.util
import json
import logging
import stat
import sys
import types
from pathlib import Path

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from agentteams_connector import join_channel
from agentteams_connector.routers import join_api

MATRIX_PASSWORD = "MATRIX-PASSWORD-SECRET-1681"
MATRIX_TOKEN = "MATRIX-ACCESS-TOKEN-SECRET-1681"
BINDING_TOKEN = "bt-BINDING-TOKEN-SECRET-1681"


class _FakeMatrixConfig:
    def __init__(self) -> None:
        self.homeserver = ""
        self.user_id = ""
        self.access_token = ""
        self.password = ""
        self.enabled = False
        self.groups = {}
        self.encryption = False
        self.device_name = "qwenpaw-worker"


class _FakeChannelConfig:
    def __init__(self) -> None:
        self.matrix = _FakeMatrixConfig()
        self.telegram = {"enabled": False, "bot_token": "keep-me"}


class _FakeAgentConfig:
    def __init__(self, channels=None) -> None:
        self.channels = channels if channels is not None else _FakeChannelConfig()


class _FakeHost:
    def __init__(self) -> None:
        self.agents = {"default": _FakeAgentConfig()}
        self.saved = []
        self.active_agent = "default"

    def api(self):
        return {
            "ChannelConfig": _FakeChannelConfig,
            "MatrixConfig": _FakeMatrixConfig,
            "load_agent_config": self.load_agent_config,
            "save_agent_config": self.save_agent_config,
            "load_config": self.load_config,
        }

    def load_agent_config(self, agent_id):
        return copy.deepcopy(self.agents[agent_id])

    def save_agent_config(self, agent_id, agent_config):
        self.agents[agent_id] = copy.deepcopy(agent_config)
        self.saved.append(agent_id)

    def load_config(self):
        return types.SimpleNamespace(
            agents=types.SimpleNamespace(active_agent=self.active_agent)
        )


@pytest.fixture(autouse=True)
def _fake_host(monkeypatch):
    host = _FakeHost()
    monkeypatch.setattr(join_channel, "_load_host_api", host.api)
    yield host


def _exchange_data(**overrides):
    data = {
        "bindingToken": BINDING_TOKEN,
        "agent": {
            "id": "ext-alpha",
            "name": "ext-alpha",
            "team": "team-alpha",
            "role": "worker",
        },
        "matrix": {
            "userId": "@ext-alpha:matrix.local",
            "accessToken": MATRIX_TOKEN,
            "password": MATRIX_PASSWORD,
            "homeserverUrl": "https://matrix.local/",
        },
        "rooms": ["!team-alpha:matrix.local"],
        "expiresAt": "2027-01-01T00:00:00Z",
    }
    data.update(overrides)
    return data


def _response(status, data=None, text=""):
    return (status, data if data is not None else {}, text)


def _install_ctl(monkeypatch, *responses):
    pending = list(responses)
    calls = []

    async def fake_ctl(method, path, token, json_body=None):
        calls.append((method, path, token, json_body))
        if not pending:
            raise AssertionError("unexpected controller call")
        return pending.pop(0)

    monkeypatch.setattr(join_api, "_ctl_json", fake_ctl)
    return calls


def test_exchange_success_applies_channel_and_saves_binding(
    _fake_host, monkeypatch, caplog
):
    calls = _install_ctl(monkeypatch, _response(200, _exchange_data()))
    caplog.set_level(logging.INFO)

    result = asyncio.run(
        join_api.exchange_core("JN-good", agent_id="default")
    )

    assert calls == [("POST", "/api/v1/join", "", {"code": "JN-good"})]
    assert result["team"] == "team-alpha"
    assert result["role"] == "worker"
    assert result["localChannel"] == {
        "applied": True,
        "agentId": "default",
    }
    assert result["matrix"]["password"] == MATRIX_PASSWORD

    matrix = _fake_host.agents["default"].channels.matrix
    assert matrix.homeserver == "https://matrix.local"
    assert matrix.user_id == "@ext-alpha:matrix.local"
    assert matrix.access_token == MATRIX_TOKEN
    assert matrix.password == MATRIX_PASSWORD
    assert matrix.enabled is True
    assert matrix.groups == {}
    assert matrix.encryption is False
    assert (
        _fake_host.agents["default"].channels.telegram["bot_token"]
        == "keep-me"
    )
    assert _fake_host.saved == ["default"]

    binding_path = join_api._binding_path()
    binding = json.loads(binding_path.read_text(encoding="utf-8"))
    assert binding["bindingToken"] == BINDING_TOKEN
    assert binding["team"] == "team-alpha"
    assert binding["role"] == "worker"
    assert binding["agent"]["team"] == "team-alpha"
    assert binding["matrix"]["password"] == MATRIX_PASSWORD
    assert binding["rooms"] == ["!team-alpha:matrix.local"]
    assert binding["channelAgentId"] == "default"
    assert stat.S_IMODE(binding_path.stat().st_mode) == 0o600

    assert "join exchange ok" in caplog.text
    for secret in (MATRIX_PASSWORD, MATRIX_TOKEN, BINDING_TOKEN):
        assert secret not in caplog.text


@pytest.mark.parametrize("status", [404, 409, 410, 423])
def test_exchange_rejected_code_does_not_bind(
    _fake_host, monkeypatch, status
):
    _install_ctl(monkeypatch, _response(status))

    with pytest.raises(HTTPException) as exc:
        asyncio.run(join_api.exchange_core("JN-used", agent_id="default"))

    assert exc.value.status_code == status
    assert join_api.load_local_binding() == {}
    assert not join_api._binding_path().exists()
    assert _fake_host.saved == []


def test_exchange_without_binding_token_is_502(_fake_host, monkeypatch):
    data = _exchange_data()
    data.pop("bindingToken")
    _install_ctl(monkeypatch, _response(200, data))

    with pytest.raises(HTTPException) as exc:
        asyncio.run(join_api.exchange_core("JN-good", agent_id="default"))

    assert exc.value.status_code == 502
    assert not join_api._binding_path().exists()
    assert _fake_host.saved == []


def test_exchange_keeps_binding_when_channel_api_unavailable(
    _fake_host, monkeypatch
):
    def no_host_api():
        raise ImportError("qwenpaw is not available")

    monkeypatch.setattr(join_channel, "_load_host_api", no_host_api)
    _install_ctl(monkeypatch, _response(200, _exchange_data()))

    result = asyncio.run(
        join_api.exchange_core("JN-good", agent_id="default")
    )

    assert result["team"] == "team-alpha"
    assert result["localChannel"]["applied"] is False
    assert result["localChannel"]["reason"] == "host_unavailable"
    assert join_api.load_local_binding()["bindingToken"] == BINDING_TOKEN
    assert _fake_host.saved == []


def test_exchange_applies_to_active_agent_when_unscoped(
    _fake_host, monkeypatch
):
    _fake_host.agents["agent-b"] = _FakeAgentConfig()
    _fake_host.active_agent = "agent-b"
    _install_ctl(monkeypatch, _response(200, _exchange_data()))

    result = asyncio.run(join_api.exchange_core("JN-good"))

    assert result["localChannel"] == {
        "applied": True,
        "agentId": "agent-b",
    }
    assert _fake_host.saved == ["agent-b"]
    assert _fake_host.agents["agent-b"].channels.matrix.access_token == MATRIX_TOKEN
    assert _fake_host.agents["default"].channels.matrix.access_token == ""


def test_channel_apply_initializes_missing_channel_config(_fake_host):
    _fake_host.agents["fresh"] = _FakeAgentConfig(channels=None)

    result = join_channel.apply_matrix_credentials(
        _exchange_data()["matrix"], agent_id="fresh"
    )

    assert result == {"applied": True, "agentId": "fresh"}
    matrix = _fake_host.agents["fresh"].channels.matrix
    assert matrix.homeserver == "https://matrix.local"
    assert matrix.user_id == "@ext-alpha:matrix.local"
    assert matrix.access_token == MATRIX_TOKEN
    assert matrix.enabled is True


def test_status_resolves_team_from_agent_summary(_fake_host, monkeypatch):
    status_data = {
        "agent": {
            "id": "ext-alpha",
            "name": "ext-alpha",
            "team": "team-alpha",
            "role": "worker",
        },
        "expiresAt": "2027-01-01T00:00:00Z",
    }
    _install_ctl(
        monkeypatch,
        _response(200, _exchange_data()),
        _response(200, status_data),
    )
    asyncio.run(join_api.exchange_core("JN-good", agent_id="default"))

    out = asyncio.run(join_api.status_http())

    assert out["bound"] is True
    assert out["team"] == "team-alpha"
    assert out["role"] == "worker"
    assert out["agent"]["name"] == "ext-alpha"


def test_status_bound_exposes_safe_local_identity_only(_fake_host, monkeypatch):
    status_data = {
        "agent": {
            "id": "ext-alpha",
            "name": "ext-alpha",
            "team": "team-alpha",
            "role": "worker",
        },
        "expiresAt": "2027-01-01T00:00:00Z",
    }
    _install_ctl(
        monkeypatch,
        _response(200, _exchange_data()),
        _response(200, status_data),
    )
    asyncio.run(join_api.exchange_core("JN-good", agent_id="default"))

    out = asyncio.run(join_api.status_http())

    assert out["bound"] is True
    assert out["state"] == "bound"
    assert out["matrix"] == {
        "userId": "@ext-alpha:matrix.local",
        "homeserverUrl": "https://matrix.local/",
    }
    assert out["rooms"] == ["!team-alpha:matrix.local"]
    assert out["channelAgentId"] == "default"
    serialized = json.dumps(out)
    for secret in (MATRIX_PASSWORD, MATRIX_TOKEN, BINDING_TOKEN):
        assert secret not in serialized
    assert "accessToken" not in serialized
    assert "password" not in serialized


def test_status_without_binding_reports_unbound_then_revoked(_fake_host, monkeypatch):
    out = asyncio.run(join_api.status_http())
    assert out == {
        "bound": False,
        "reason": "no_local_binding",
        "state": "unbound",
    }

    join_api._write_binding_state("revoked")
    out = asyncio.run(join_api.status_http())

    assert out["bound"] is False
    assert out["reason"] == "no_local_binding"
    assert out["state"] == "revoked"
    assert out["revokedAt"]


def test_status_invalid_token_clears_binding_and_channel(
    _fake_host, monkeypatch
):
    _install_ctl(
        monkeypatch,
        _response(200, _exchange_data()),
        _response(401, {}, "unauthorized"),
    )
    asyncio.run(join_api.exchange_core("JN-good", agent_id="default"))

    out = asyncio.run(join_api.status_http())

    assert out == {
        "bound": False,
        "reason": "binding_token_invalid",
        "httpStatus": 401,
        "state": "revoked",
    }
    assert not join_api._binding_path().exists()
    assert join_api._read_binding_state()["state"] == "revoked"
    matrix = _fake_host.agents["default"].channels.matrix
    assert matrix.homeserver == ""
    assert matrix.user_id == ""
    assert matrix.access_token == ""
    assert matrix.password == ""
    assert matrix.enabled is False


def test_revoke_clears_local_binding_and_channel(_fake_host, monkeypatch):
    calls = _install_ctl(
        monkeypatch,
        _response(200, _exchange_data()),
        _response(200, {"state": "REVOKED", "revokedAt": "2026-12-14T00:00:00Z"}),
    )
    asyncio.run(join_api.exchange_core("JN-good", agent_id="default"))

    out = asyncio.run(join_api.revoke_http("user requested"))

    assert out["state"] == "REVOKED"
    assert out["local_cleared"] is True
    assert calls[1] == (
        "POST",
        "/api/v1/join/revoke",
        BINDING_TOKEN,
        {"reason": "user requested"},
    )
    assert not join_api._binding_path().exists()
    assert join_api._read_binding_state()["state"] == "revoked"
    matrix = _fake_host.agents["default"].channels.matrix
    assert matrix.homeserver == ""
    assert matrix.user_id == ""
    assert matrix.access_token == ""
    assert matrix.password == ""
    assert matrix.enabled is False


def test_revoke_without_local_binding_is_409(_fake_host, monkeypatch):
    calls = _install_ctl(monkeypatch)

    with pytest.raises(HTTPException) as exc:
        asyncio.run(join_api.revoke_http())

    assert exc.value.status_code == 409
    assert calls == []


def test_exchange_clears_previous_revoked_marker(_fake_host, monkeypatch):
    join_api._write_binding_state("revoked")
    _install_ctl(monkeypatch, _response(200, _exchange_data()))

    asyncio.run(join_api.exchange_core("JN-good", agent_id="default"))

    assert not join_api._state_path().exists()
    assert join_api._read_binding_state() == {}


def test_join_exchange_router_returns_normalized_reply_data(
    _fake_host, monkeypatch
):
    _install_ctl(monkeypatch, _response(200, _exchange_data()))
    app = FastAPI()
    app.include_router(join_api.build_join_router())

    response = TestClient(app).post(
        "/join/exchange",
        json={"code": "JN-good", "agentId": "default"},
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["team"] == "team-alpha"
    assert body["role"] == "worker"
    assert body["localChannel"] == {
        "applied": True,
        "agentId": "default",
    }
    assert body["matrix"]["password"] == MATRIX_PASSWORD


def test_join_reply_helper_hides_secrets_and_shows_team():
    result = _exchange_data()
    result["localChannel"] = {"applied": True, "agentId": "default"}

    reply = join_api.format_join_reply(result)

    assert "团队：team-alpha" in reply
    assert "角色：worker" in reply
    assert "本机 Matrix 频道：已配置（Agent：default）" in reply
    assert "团队：None" not in reply
    for secret in (MATRIX_PASSWORD, MATRIX_TOKEN, BINDING_TOKEN):
        assert secret not in reply


def _load_plugin_module(monkeypatch):
    qwenpaw = types.ModuleType("qwenpaw")
    qwenpaw.__path__ = []
    plugins = types.ModuleType("qwenpaw.plugins")
    plugins.__path__ = []
    api_module = types.ModuleType("qwenpaw.plugins.api")

    class _PluginApi:
        pass

    api_module.PluginApi = _PluginApi
    agentscope = types.ModuleType("agentscope")
    agentscope.__path__ = []
    message = types.ModuleType("agentscope.message")

    class _TextBlock:
        def __init__(self, **kwargs):
            self.type = kwargs.get("type")
            self.text = kwargs.get("text")

    class _Msg:
        def __init__(self, **kwargs):
            self.name = kwargs.get("name")
            self.role = kwargs.get("role")
            self.content = kwargs.get("content")

    message.Msg = _Msg
    message.TextBlock = _TextBlock
    monkeypatch.setitem(sys.modules, "qwenpaw", qwenpaw)
    monkeypatch.setitem(sys.modules, "qwenpaw.plugins", plugins)
    monkeypatch.setitem(sys.modules, "qwenpaw.plugins.api", api_module)
    monkeypatch.setitem(sys.modules, "agentscope", agentscope)
    monkeypatch.setitem(sys.modules, "agentscope.message", message)

    plugin_path = Path(__file__).resolve().parents[1] / "plugin.py"
    spec = importlib.util.spec_from_file_location(
        "plugin_under_test_1681", plugin_path
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_join_slash_reply_passes_agent_id_and_hides_secrets(monkeypatch):
    plugin_module = _load_plugin_module(monkeypatch)
    seen = {}

    async def fake_exchange(code, agent_id=None):
        seen["code"] = code
        seen["agent_id"] = agent_id
        result = _exchange_data()
        result["localChannel"] = {
            "applied": True,
            "agentId": "agent-x",
        }
        return result

    monkeypatch.setattr(join_api, "exchange_core", fake_exchange)

    msg = asyncio.run(
        plugin_module._join_handler(
            types.SimpleNamespace(agent_id="agent-x"),
            " JN-good ",
        )
    )

    reply = msg.content[0].text
    assert seen == {"code": "JN-good", "agent_id": "agent-x"}
    assert "团队：team-alpha" in reply
    assert "角色：worker" in reply
    assert "本机 Matrix 频道：已配置（Agent：agent-x）" in reply
    for secret in (MATRIX_PASSWORD, MATRIX_TOKEN, BINDING_TOKEN):
        assert secret not in reply
