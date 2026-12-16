# -*- coding: utf-8 -*-
"""Workspace-files KB write allowlist (BFF pre-flight mirror).

The Controller's ``validateKbPath(path, true)`` is the source of truth; the
workbench catch-all proxy pre-flights the same rule so non-KB paths never
round-trip to the Controller only to receive ``400 path is not in the
knowledge base allowlist``.
"""
from __future__ import annotations

import json

import pytest

from conftest import patch_shared_name

from agentteams_connector import config as cfgmod
from agentteams_connector import router as router_mod
from agentteams_connector import workspace_files_policy as policy

LAN = "http://10.0.0.1:8090"


@pytest.mark.parametrize(
    "path",
    [
        "MEMORY.md",
        "memory",
        "memory/2026-09-15.md",
        "memory/2026-09-15/topic.md",
        "digest",
        "digest/wiki/index.md",
        "digest/wiki/sub/page.md",
        "memory/a..b.md",
    ],
)
def test_valid_kb_write_paths(path):
    assert policy.validate_kb_write_path(path) is None


@pytest.mark.parametrize(
    ("path", "error"),
    [
        ("", "path is required (memory/ or digest/)"),
        ("/MEMORY.md", "path must be a relative POSIX path"),
        ("memory\\notes.md", "path must be a relative POSIX path"),
        ("memory/a\0b.md", "path must be a relative POSIX path"),
        ("MEMORY.md\\", "path must be a relative POSIX path"),
        ("memory/a/b/c/d.md", "path is too deep"),
        ("memory/a/b/c/d", "path is too deep"),
        ("memory//notes.md", "path contains an invalid segment"),
        ("memory/./notes.md", "path contains an invalid segment"),
        ("memory/../SOUL.md", "path contains an invalid segment"),
        ("../MEMORY.md", "path contains an invalid segment"),
        ("memory/../../SOUL.md", "path contains an invalid segment"),
        (".qwenpaw/agent.json", "hidden paths are not accessible"),
        (".copaw/agent.json", "hidden paths are not accessible"),
        (".git/config", "hidden paths are not accessible"),
        (".reme_store_v1/index.json", "hidden paths are not accessible"),
        (".skill.json.lock", "hidden paths are not accessible"),
        ("memory/.hidden", "hidden paths are not accessible"),
        ("memory/x/.hidden", "hidden paths are not accessible"),
        ("digest/.keep", "hidden paths are not accessible"),
        (
            "MEMORY.md/notes.md",
            "file roots are single top-level files (e.g. MEMORY.md); "
            "use memory/ or digest/ for nested paths",
        ),
        ("SOUL.md", "path is not in the knowledge base allowlist"),
        ("PROFILE.md", "path is not in the knowledge base allowlist"),
        ("AGENTS.md", "path is not in the knowledge base allowlist"),
        ("TODO.md", "path is not in the knowledge base allowlist"),
        ("MEMORY.MD", "path is not in the knowledge base allowlist"),
        ("memoryX/notes.md", "path is not in the knowledge base allowlist"),
        ("digestx", "path is not in the knowledge base allowlist"),
        ("memories/x.md", "path is not in the knowledge base allowlist"),
        ("checkpoints/shadow.git", "path is not in the knowledge base allowlist"),
        ("skills/some-skill.md", "path is not in the knowledge base allowlist"),
    ],
)
def test_rejected_kb_write_paths(path, error):
    assert policy.validate_kb_write_path(path) == error


def test_segment_limit_is_utf8_bytes():
    assert policy.validate_kb_write_path(f"memory/{'é' * 126}.md") is None
    assert (
        policy.validate_kb_write_path(f"memory/{'é' * 127}.md")
        == "path segment is too long"
    )
    assert (
        policy.validate_kb_write_path(f"memory/{'a' * 256}")
        == "path segment is too long"
    )


@pytest.mark.parametrize(
    ("method", "path", "query", "expected"),
    [
        (
            "PUT",
            "api/v1/workers/w1/workspace-files/file-content",
            "path=SOUL.md",
            "path is not in the knowledge base allowlist",
        ),
        (
            "put",
            "/api/v1/workers/w1/workspace-files/file-content",
            "path=AGENTS.md",
            "path is not in the knowledge base allowlist",
        ),
        (
            "PUT",
            "api/v1/workers/w1/workspace-files/file-content",
            "path=memory%2F2026-09-15.md",
            None,
        ),
        (
            "PUT",
            "api/v1/workers/w1/workspace-files/file-content",
            "path=MEMORY.md",
            None,
        ),
        (
            "GET",
            "api/v1/workers/w1/workspace-files/file-content",
            "path=SOUL.md",
            None,
        ),
        (
            "PUT",
            "api/v1/workers/w1/workspace-files/tree",
            "path=SOUL.md",
            None,
        ),
    ],
)
def test_gate_only_intercepts_workspace_file_content_puts(
    method, path, query, expected
):
    assert (
        policy.workspace_files_write_path_error(method, path, query) == expected
    )


# ── BFF wiring: catch-all proxy rejects before contacting Controller ──


class _Resp:
    def __init__(self, status_code: int = 200):
        self.status_code = status_code
        self.content = b'{"ok":true}'
        self.headers = {"content-type": "application/json"}

    def json(self):
        return json.loads(self.content.decode("utf-8"))


@pytest.fixture
def proxy_upstream(monkeypatch):
    state = {
        "controller_urls": [LAN],
        "controller_token": "ctok",
        "matrix_homeservers": [LAN],
        "matrix": {},
    }

    def fake_load():
        return json.loads(json.dumps(state))

    monkeypatch.setattr(cfgmod, "load_config", fake_load)
    calls: list[tuple[str, str]] = []

    class _Client:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *a, **k):
            return False

        async def request(self, method, url, **k):
            calls.append((method, url))
            return _Resp(200)

    patch_shared_name(monkeypatch, "GatedAsyncClient", lambda *a, **k: _Client())
    monkeypatch.setattr(router_mod, "_working_cache", {})
    return calls


def _app():
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    app = FastAPI()
    app.include_router(router_mod.build_router())
    return TestClient(app)


def test_proxy_rejects_non_kb_write_before_upstream(proxy_upstream):
    with _app() as tc:
        response = tc.put(
            "/controller/api/v1/workers/w1/workspace-files/file-content"
            "?path=SOUL.md",
            json={"content": "x"},
        )
    assert response.status_code == 400
    assert "knowledge base allowlist" in response.json()["detail"]
    assert proxy_upstream == []


def test_proxy_forwards_allowlisted_workspace_write(proxy_upstream):
    with _app() as tc:
        response = tc.put(
            "/controller/api/v1/workers/w1/workspace-files/file-content"
            "?path=memory%2F2026-09-15.md",
            json={"content": "x"},
        )
    assert response.status_code == 200
    assert len(proxy_upstream) == 1
