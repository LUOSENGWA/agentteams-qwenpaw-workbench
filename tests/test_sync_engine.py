# -*- coding: utf-8 -*-
"""文件镜像同步引擎（file_sync_engine）离线单测。

全部用 fake ctl_call（记录调用 + 剧本应答），不碰真实网络/控制器。
覆盖任务书 7 条硬门 + 工作区解析 + 异常吞噬。
"""
from __future__ import annotations

import json
import os
import threading
import time

import pytest

from agentteams_connector import file_sync_engine as fse
from agentteams_connector.file_sync_engine import (
    HttpResult,
    SyncEngine,
    _iso,
    _utc_stamp,
)

HUMAN = "luo"
BASE = f"/api/v1/humans/{HUMAN}"


class Clock:
    """固定时钟（now 注入）。"""

    def __init__(self, t: float = 1_760_000_000.0) -> None:
        self.t = t

    def __call__(self) -> float:
        return self.t

    def advance(self, seconds: float) -> None:
        self.t += seconds


class FakeCtl:
    """记录全部调用；responder(method, path, **kw) -> HttpResult。"""

    def __init__(self, responder) -> None:
        self.responder = responder
        self.calls: list = []

    def __call__(self, method, path, **kw) -> HttpResult:
        self.calls.append((method.upper(), path, kw))
        return self.responder(method.upper(), path, **kw)

    @property
    def call_count(self) -> int:
        return len(self.calls)


def jresult(status: int, obj, headers=None) -> HttpResult:
    return HttpResult(
        status, dict(headers or {}), json.dumps(obj, ensure_ascii=False).encode()
    )


def bresult(status: int, data: bytes, headers=None) -> HttpResult:
    return HttpResult(status, dict(headers or {}), data)


def local_rec(path) -> dict:
    st = path.stat()
    return {"mtime": st.st_mtime, "size": st.st_size}


def make_engine(
    tmp_path,
    fake: FakeCtl,
    clock: Clock,
    *,
    state: dict | None = None,
    files: dict | None = None,
    human: str = HUMAN,
) -> SyncEngine:
    root = tmp_path / "agentteams"
    # SYNC-STORE 布局：镜像在 workspace/<human>/files/（tmp 根不在
    # .qwenpaw/ 下 → 迁移逻辑天然 no-op，测试树隔离安全）
    files_dir = root / "workspace" / human / "files"
    files_dir.mkdir(parents=True, exist_ok=True)
    (root / ".sync").mkdir(parents=True, exist_ok=True)
    for rel, data in (files or {}).items():
        p = files_dir / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)
    if state is not None:
        (root / ".sync" / "state.json").write_text(
            json.dumps(state, ensure_ascii=False), encoding="utf-8"
        )
    return SyncEngine(root, human=human, ctl_call=fake, now=clock)


def state_with(gen, etags, local, cursor=None):
    rec = {
        "generation": gen,
        "etags": etags,
        "local": local,
        "lastRunAt": "2026-11-06T00:00:00.000Z",
    }
    if cursor is not None:
        rec["cursor"] = cursor
    return {"humans": {HUMAN: rec}}


def responder_for(
    *,
    generation,
    manifest=None,
    manifest_etag="M1",
    presign_get=None,   # path -> bytes（200 直读 body）
    put_manifest_status=200,
    presign_post=None,  # path -> {"url":...} | None（None=405 不可用）
):
    def resp(method, path, **kw):
        params = kw.get("params") or {}
        if method == "GET" and path == f"{BASE}/sync/status":
            return jresult(200, {"generation": generation})
        if method == "GET" and path == f"{BASE}/sync/manifest":
            return jresult(200, manifest or {"entries": []}, {"ETag": manifest_etag})
        if method == "PUT" and path == f"{BASE}/sync/manifest":
            return jresult(put_manifest_status, {"ok": True})
        if method == "GET" and path.startswith(f"{BASE}/files/") and params.get("presign") == "1":
            rel = path[len(f"{BASE}/files/"):]
            if rel in (presign_get or {}):
                return bresult(200, presign_get[rel])
            return jresult(404, {"error": "not found"})
        if method == "GET":  # 预签名 url / 无参直读
            return bresult(200, b"remote-bytes")
        if method == "POST" and params.get("presign") == "1":
            rel = path[len(f"{BASE}/files/"):]
            grant = (presign_post or {}).get(rel)
            if grant:
                return jresult(200, grant)
            return jresult(405, {"error": "presign unavailable"})
        if path.endswith("/commit"):
            return jresult(200, {"ok": True})
        if method in ("PUT", "POST"):
            return jresult(200, {"ok": True})
        return jresult(404, {"error": "unhandled"})

    return resp


# ── 1) generation 未变 → skipped，零下载零上传 ───────────────────────


def test_same_generation_skips(tmp_path):
    clock = Clock()
    fake = FakeCtl(
        responder_for(generation=5, manifest={"entries": []})
    )
    eng = make_engine(
        tmp_path, fake, clock, state=state_with(5, {}, {})
    )
    res = eng.run_once()
    assert res["skipped"] == "same-generation"
    # 只调了 status 一次，零下载零上传
    assert fake.call_count == 1
    assert fake.calls[0][0] == "GET"
    assert fake.calls[0][1] == f"{BASE}/sync/status"
    assert not list(eng.files_dir.rglob("*"))


# ── 2) status 404 → enabled=False，且只调用一次（不重试） ────────────


def test_status_404_disabled_no_retry(tmp_path):
    clock = Clock()
    fake = FakeCtl(lambda m, p, **kw: jresult(404, {"error": "no manifest api"}))
    eng = make_engine(tmp_path, fake, clock, state=state_with(1, {}, {}))
    res = eng.run_once()
    assert res["enabled"] is False
    assert res["reason"] == "controller_without_manifest"
    assert fake.call_count == 1
    assert fake.calls[0] == ("GET", f"{BASE}/sync/status", {})


# ── 3) 远端新增文件 → 下载落地，内容正确 ─────────────────────────────


def test_remote_new_file_downloaded(tmp_path):
    clock = Clock()
    fake = FakeCtl(
        responder_for(
            generation=2,
            manifest={
                "entries": [
                    {"path": "notes/a.txt", "etag": "e1", "size": 11}
                ]
            },
            manifest_etag="M1",
            presign_get={"notes/a.txt": b"hello world"},
        )
    )
    eng = make_engine(
        tmp_path, fake, clock, state=state_with(1, {}, {})
    )
    res = eng.run_once()
    assert res["downloaded"] == 1
    assert res["changed"] == 1
    assert res.get("error") is None
    got = (eng.files_dir / "notes" / "a.txt").read_bytes()
    assert got == b"hello world"
    # 清单写回带 If-Match（条件 PUT，#1499）
    put = [c for c in fake.calls if c[0] == "PUT" and c[1] == f"{BASE}/sync/manifest"]
    assert len(put) == 1
    assert put[0][2].get("headers", {}).get("If-Match") == "M1"
    # state 更新：generation=2 + 新 etag
    st = json.loads((eng.root / ".sync" / "state.json").read_text())
    assert st["humans"][HUMAN]["generation"] == 2
    assert st["humans"][HUMAN]["etags"]["notes/a.txt"] == "e1"
    # 二轮：generation 已对齐 → 跳过，零新增 HTTP 文件操作
    res2 = eng.run_once()
    assert res2["skipped"] == "same-generation"


# ── 3b) 生产形态回归：presign 501 → 直连 200 + 带引号 ETag 头 ─────
# live 复现（2026-12-23 QP002/r185-d）：controller 文件下载 ETag 头
# 带引号（httputil.EtagQuoted），manifest/state 存裸 etag → 旧实现
# TOCTOU 守卫字符串直比永远 mismatch → 已下载字节被丢弃 → 永久
# remaining:3 + 每轮 presign 501 重试噪音。两条断言分别钉住：
# ① 引号/裸 etag 规范化后比较 → 下载成功；② presign 探测单次直拨
# （稳定哨兵语义，不再烧 4 次退避重试）。


def test_direct_download_quoted_etag_header_not_mismatch(tmp_path):
    etag_bare = "dab1d5731f5e95c37774f5df876c4305"
    rel = "preview-live-20261218.pdf"

    def resp(method, path, **kw):
        params = kw.get("params") or {}
        if method == "GET" and path == f"{BASE}/sync/status":
            return jresult(200, {"generation": 7})
        if method == "GET" and path == f"{BASE}/sync/manifest":
            return jresult(
                200,
                {"entries": [{"path": rel, "etag": etag_bare, "size": 17}]},
                {"ETag": "M7"},
            )
        if method == "PUT" and path == f"{BASE}/sync/manifest":
            return jresult(200, {"ok": True})
        if method == "GET" and path.startswith(f"{BASE}/files/"):
            if params.get("presign") == "1":
                # controller 文档化降级哨兵（r185-d 未配
                # AGENTTEAMS_FS_PUBLIC_ENDPOINT）
                return jresult(
                    501,
                    {"error": "presign_unsupported",
                     "reason": "storage endpoint is not caller-reachable"},
                )
            if path == f"{BASE}/files/{rel}":
                # 生产形态：ETag 响应头带引号（RFC 9110 entity-tag）
                return bresult(
                    200, b"%PDF-1.5 fake-bytes", {"ETag": f'"{etag_bare}"'}
                )
            return bresult(200, b"remote-bytes")
        if method in ("PUT", "POST"):
            return jresult(200, {"ok": True})
        return jresult(404, {"error": "unhandled"})

    clock = Clock()
    fake = FakeCtl(resp)
    eng = make_engine(tmp_path, fake, clock, state=state_with(1, {}, {}))
    res = eng.run_once()
    assert res["downloaded"] == 1
    assert (eng.files_dir / rel).read_bytes() == b"%PDF-1.5 fake-bytes"
    # ② presign 探测 = 恰好一次拨号（稳定哨兵，无 5xx 重试风暴）
    presign_calls = [
        c for c in fake.calls
        if c[0] == "GET" and (c[2].get("params") or {}).get("presign") == "1"
    ]
    assert len(presign_calls) == 1
    # state 记录 manifest 裸 etag（与远端清单一致，证据自洽）
    st = json.loads((eng.root / ".sync" / "state.json").read_text())
    assert st["humans"][HUMAN]["etags"][rel] == etag_bare


# ── 4) 本地修改 → 触发上传（fake 记录 presign PUT + commit） ─────────


def test_local_change_uploaded(tmp_path):
    clock = Clock()
    root = tmp_path / "agentteams"
    files_dir = root / "workspace" / HUMAN / "files"
    files_dir.mkdir(parents=True)
    p = files_dir / "a.txt"
    p.write_bytes(b"old")
    fake = FakeCtl(
        responder_for(
            generation=2,
            manifest={"entries": [{"path": "a.txt", "etag": "e1", "size": 3}]},
            presign_post={"a.txt": {"url": "https://oss.example/upload-1"}},
        )
    )
    eng = make_engine(
        tmp_path, fake, clock, state=state_with(1, {"a.txt": "e1"}, {"a.txt": local_rec(p)})
    )
    # 本地改动：内容 + mtime 双变
    p.write_bytes(b"old-changed!")
    os.utime(p, (p.stat().st_mtime + 100, p.stat().st_mtime + 100))

    res = eng.run_once()
    assert res["uploaded"] == 1
    assert res["downloaded"] == 0
    assert res.get("error") is None
    # presign 直传（PUT 到预签名 url）+ /commit 两步都被记录
    assert any(
        c[0] == "PUT" and c[1] == "https://oss.example/upload-1" for c in fake.calls
    )
    assert any(c[1] == f"{BASE}/files/a.txt/commit" for c in fake.calls)
    # state 记录本地 etag（local:<sha16>）
    st = json.loads((root / ".sync" / "state.json").read_text())
    assert st["humans"][HUMAN]["etags"]["a.txt"].startswith("local:")


# ── 5) 两侧都改 → 冲突副本 + 主文件为远端版本 + conflicts.log ────────


def test_both_changed_conflict(tmp_path):
    clock = Clock()
    root = tmp_path / "agentteams"
    files_dir = root / "workspace" / HUMAN / "files"
    files_dir.mkdir(parents=True)
    p = files_dir / "b.txt"
    p.write_bytes(b"local-v1")
    fake = FakeCtl(
        responder_for(
            generation=2,
            manifest={"entries": [{"path": "b.txt", "etag": "e2", "size": 9}]},
            manifest_etag="M5",
            presign_get={"b.txt": b"remote-v2"},
            presign_post=None,  # presign 上传不可用 → 走直接 PUT
        )
    )
    eng = make_engine(
        tmp_path, fake, clock, state=state_with(1, {"b.txt": "e1"}, {"b.txt": local_rec(p)})
    )
    p.write_bytes(b"local-v2")
    os.utime(p, (p.stat().st_mtime + 100, p.stat().st_mtime + 100))

    res = eng.run_once()
    assert res["conflicts"] == 1
    assert res.get("error") is None
    # 主文件 = 远端版本
    assert p.read_bytes() == b"remote-v2"
    # 冲突副本：本地版本另存 <name>.conflict-<UTCts> 且已上传
    copies = list(files_dir.glob("b.txt.conflict-*"))
    assert len(copies) == 1
    assert copies[0].name == f"b.txt.conflict-{_utc_stamp(clock())}"
    assert copies[0].read_bytes() == b"local-v2"
    assert any(
        c[0] == "PUT" and f"/files/{copies[0].name}" in c[1] for c in fake.calls
    )
    # conflicts.log 有记录（path + 两侧 etag）
    log = (root / ".sync" / "conflicts.log").read_text(encoding="utf-8")
    line = json.loads(log.strip().splitlines()[-1])
    assert line["path"] == "b.txt"
    assert line["localEtag"] == "e1"
    assert line["remoteEtag"] == "e2"
    assert line["conflictCopy"] == copies[0].name


# ── 6) 锁被占用 → locked=True，不发起任何 HTTP ──────────────────────


def test_lock_held_blocks_run(tmp_path):
    clock = Clock()
    fake = FakeCtl(responder_for(generation=2))
    eng = make_engine(tmp_path, fake, clock, state=state_with(1, {}, {}))
    # 新鲜锁（他人 pid，at=当前时钟）→ 不可夺
    (eng.root / ".sync" / "lock").write_text(
        json.dumps({"pid": 99999, "at": _iso(clock())}), encoding="utf-8"
    )
    res = eng.run_once()
    assert res["locked"] is True
    assert fake.call_count == 0
    # 锁未被我们动过
    assert json.loads((eng.root / ".sync" / "lock").read_text())["pid"] == 99999


def test_stale_lock_seized(tmp_path):
    clock = Clock()
    fake = FakeCtl(responder_for(generation=1, manifest={"entries": []}))
    eng = make_engine(
        tmp_path, fake, clock, state=state_with(1, {}, {})
    )
    # 过期锁（at 早于 10min 阈值，SYNC-STORE 口径）→ 可夺，正常开跑
    (eng.root / ".sync" / "lock").write_text(
        json.dumps({"pid": 99999, "at": _iso(clock() - 11 * 60)}), encoding="utf-8"
    )
    res = eng.run_once()
    assert res.get("locked") is not True
    assert fake.call_count >= 1
    # 跑完锁已释放
    assert not (eng.root / ".sync" / "lock").exists()


# ── 7) 清单写回 412 → retry=True，不抛异常，state 不更新 ─────────────


def test_manifest_412_retry_no_persist(tmp_path):
    clock = Clock()
    fake = FakeCtl(
        responder_for(
            generation=2,
            manifest={"entries": [{"path": "c.txt", "etag": "e9", "size": 2}]},
            manifest_etag="M9",
            presign_get={"c.txt": b"cc"},
            put_manifest_status=412,
        )
    )
    eng = make_engine(
        tmp_path, fake, clock, state=state_with(1, {}, {})
    )
    res = eng.run_once()  # 不得抛异常
    assert res["retry"] is True
    assert res["downloaded"] == 1  # 下载已发生，本轮就此结束
    # state 未持久化新 generation（下一轮重来）
    st = json.loads((eng.root / ".sync" / "state.json").read_text())
    assert st["humans"][HUMAN]["generation"] == 1
    # 锁已释放（下轮可跑）
    assert not (eng.root / ".sync" / "lock").exists()


# ── 8) 工作区解析（任务书顺序，不硬编码 WORKING_DIR） ────────────────


def test_resolve_workspace_root(tmp_path, monkeypatch):
    working = tmp_path / "working"
    ws_a = working / "workspaces" / "AgentA"
    ws_b = working / "workspaces" / "AgentB"
    ws_a.mkdir(parents=True)
    ws_b.mkdir(parents=True)
    monkeypatch.delenv("AGENTTEAMS_SYNC_AGENT", raising=False)
    fse.set_current_agent(None)
    try:
        # 无 agent → fallback 到 <WORKING_DIR>/.qwenpaw/agentteams
        assert (
            fse.resolve_workspace_root(working=working)
            == working / ".qwenpaw" / "agentteams"
        )
        # 显式 agent → <WORKING_DIR>/workspaces/<agent>/.qwenpaw/agentteams
        assert (
            fse.resolve_workspace_root("AgentA", working=working)
            == ws_a / ".qwenpaw" / "agentteams"
        )
        # 不存在的工作区 → 回退
        assert (
            fse.resolve_workspace_root("Ghost", working=working)
            == working / ".qwenpaw" / "agentteams"
        )
        # env 覆盖（agent 默认取插件当前 agent 的替代通道）
        monkeypatch.setenv("AGENTTEAMS_SYNC_AGENT", "AgentB")
        assert (
            fse.resolve_workspace_root(working=working)
            == ws_b / ".qwenpaw" / "agentteams"
        )
        # 显式参数优先于 env
        assert (
            fse.resolve_workspace_root("AgentA", working=working)
            == ws_a / ".qwenpaw" / "agentteams"
        )
        # 插件当前 agent 注入点（宿主装配侧 set_current_agent）
        monkeypatch.delenv("AGENTTEAMS_SYNC_AGENT", raising=False)
        fse.set_current_agent("AgentB")
        assert (
            fse.resolve_workspace_root(working=working)
            == ws_b / ".qwenpaw" / "agentteams"
        )
    finally:
        fse.set_current_agent(None)


# ── 9) 异常吞噬：ctl_call 抛错 → {"error": ...}，不逃逸、锁释放 ─────


def test_ctl_exception_swallowed(tmp_path):
    clock = Clock()

    def boom(method, path, **kw):
        raise ConnectionError("controller down")

    fake = FakeCtl(boom)
    eng = make_engine(tmp_path, fake, clock, state=state_with(1, {}, {}))
    res = eng.run_once()
    assert "error" in res
    assert "controller down" in res["error"]
    assert not (eng.root / ".sync" / "lock").exists()
    # lastError 记入 state 面（可观测）
    assert eng.state()["lastError"] == res["error"]


# ── S1) should_sync：范围纯函数（glob：* 单层、** 多层） ─────────────


def test_should_sync_default_include():
    # 无配置/空配置 → 默认 files/**
    assert fse.should_sync("files/a.txt", None) is True
    assert fse.should_sync("files/a.txt", {}) is True
    # ** 多层：任意深度命中
    assert fse.should_sync("files/a/b/c.txt", {"include": ["files/**"]}) is True
    # files/ 之外永不命中
    assert fse.should_sync("memory/x", None) is False
    assert fse.should_sync("digest/x", {}) is False
    assert fse.should_sync("memory/x", {"include": ["files/**"], "exclude": []}) is False


def test_should_sync_exclude_wins_and_star_single_level():
    cfg = {"include": ["files/**"], "exclude": ["files/tmp/**"]}
    # exclude 优先（include 命中也拦）
    assert fse.should_sync("files/tmp/x.md", cfg) is False
    assert fse.should_sync("files/tmp/deep/x.md", cfg) is False
    assert fse.should_sync("files/keep/x.md", cfg) is True
    # * 单层：不跨 /
    star = {"include": ["files/*.md"]}
    assert fse.should_sync("files/a.md", star) is True
    assert fse.should_sync("files/sub/a.md", star) is False
    # include 不中 → 即使 exclude 命中也 False
    assert (
        fse.should_sync(
            "files/a.md",
            {"include": ["files/*.txt"], "exclude": ["files/a.md"]},
        )
        is False
    )
    # 非法路径 → False
    assert fse.should_sync("../x", None) is False
    assert fse.should_sync("/abs/x", None) is False


# ── sync 域 API 夹具：独立 app + fake 引擎（ensure_engine 取 _engine） ─


@pytest.fixture
def sync_client(tmp_path):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    fake = FakeCtl(responder_for(generation=1))
    eng = make_engine(tmp_path, fake, Clock())
    fse._engine = eng  # ensure_engine() 直接取到 fake 引擎，不碰真实网络
    try:
        from agentteams_connector.routers import sync_api

        app = FastAPI()
        app.include_router(sync_api.build_sync_router())
        yield TestClient(app), eng, fake
    finally:
        fse._engine = None


def test_sync_config_put_invalid_path_400(sync_client):
    tc, eng, _ = sync_client
    r = tc.put("/sync/config", json={"human": HUMAN, "include": ["memory/x"]})
    assert r.status_code == 400
    assert r.json()["detail"]["error"] == "invalid_path"
    r = tc.put("/sync/config", json={"human": HUMAN, "exclude": ["../x"]})
    assert r.status_code == 400
    r = tc.put("/sync/config", json={"human": HUMAN, "include": ["files//x"]})
    assert r.status_code == 400  # 空段
    # 非法不落盘
    assert not (eng.root / ".sync" / "config.json").exists()


def test_sync_config_put_get_roundtrip(sync_client):
    tc, eng, _ = sync_client
    body = {"human": HUMAN, "include": ["files/**"], "exclude": ["files/tmp/**"]}
    r = tc.put("/sync/config", json=body)
    assert r.status_code == 200, r.text
    # 落盘 <root>/.sync/config.json（任务书形状）
    on_disk = json.loads((eng.root / ".sync" / "config.json").read_text())
    assert on_disk["humans"][HUMAN]["include"] == ["files/**"]
    assert on_disk["humans"][HUMAN]["exclude"] == ["files/tmp/**"]
    r = tc.get("/sync/config")
    assert r.status_code == 200
    data = r.json()
    assert data["human"] == HUMAN
    assert data["humans"][HUMAN]["exclude"] == ["files/tmp/**"]
    assert data["effective"]["include"] == ["files/**"]
    assert data["effective"]["exclude"] == ["files/tmp/**"]
    # 范围对引擎即时生效
    assert eng.should_sync("files/tmp/x.md") is False
    assert eng.should_sync("files/keep/x.md") is True


def _listing_responder(entries, status=200):
    """GET /humans/{h}/files?recursive=1 专用应答（记录在 FakeCtl.calls）。"""

    def resp(method, path, **kw):
        if (
            method == "GET"
            and path == f"{BASE}/files"
            and (kw.get("params") or {}).get("recursive") == "1"
        ):
            return jresult(status, {"entries": entries, "nextKey": None})
        return jresult(404, {"error": "unhandled"})

    return resp


# ── S2) unsync：只删本地、远端零调用零 DELETE ────────────────────────


def test_unsync_remote_exists_deletes_local_no_delete_call(sync_client):
    tc, eng, fake = sync_client
    # 单文件 + 目录（两个子文件）本地镜像
    p = eng.files_dir / "docs" / "old.md"
    p.parent.mkdir(parents=True)
    p.write_bytes(b"hello")
    d = eng.files_dir / "tmp"
    (d / "sub").mkdir(parents=True)
    (d / "sub" / "x.md").write_bytes(b"x")
    (d / "y.md").write_bytes(b"yy")
    # state 记录 etag 与远端条目一致（证据自洽）
    (eng.root / ".sync" / "state.json").write_text(
        json.dumps(
            {"humans": {HUMAN: {"generation": 1, "etags": {"docs/old.md": "e1"}, "local": {}}}}
        )
    )
    fake.responder = _listing_responder(
        [
            {"path": "files/docs/old.md", "size": 5, "etag": "e1"},
            {"path": "files/tmp/sub/x.md", "size": 1, "etag": "e3"},
            {"path": "files/tmp/y.md", "size": 2, "etag": "e4"},
        ]
    )
    r = tc.post(
        "/sync/unsync", json={"human": HUMAN, "paths": ["files/docs/old.md", "files/tmp"]}
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["removed"] == ["files/docs/old.md", "files/tmp"]
    assert data["refused"] == []
    # 本地镜像已删（文件 + 目录递归）
    assert not p.exists()
    assert not d.exists()
    # 远端零写调用：只有 GET 列表，绝无 DELETE
    assert all(m == "GET" for m, _, _ in fake.calls)
    assert not any(m == "DELETE" for m, _, _ in fake.calls)
    assert any(path == f"{BASE}/files" for _, path, _ in fake.calls)


def test_unsync_remote_missing_refused_local_kept(sync_client):
    tc, eng, fake = sync_client
    p = eng.files_dir / "docs" / "ghost.md"
    p.parent.mkdir(parents=True)
    p.write_bytes(b"ghost")
    fake.responder = _listing_responder([])  # 远端无此条目
    r = tc.post("/sync/unsync", json={"paths": ["files/docs/ghost.md"]})
    assert r.status_code == 200
    data = r.json()
    assert data["removed"] == []
    assert data["refused"] == [
        {"path": "files/docs/ghost.md", "refused": "remote_missing"}
    ]
    assert p.read_bytes() == b"ghost"  # 本地未删


def test_unsync_etag_mismatch_refused_default_force_bypass(sync_client):
    tc, eng, fake = sync_client
    p = eng.files_dir / "a.md"
    p.write_bytes(b"abc")
    # state 记录 etag=e1，远端已是 e2 → 不一致
    (eng.root / ".sync" / "state.json").write_text(
        json.dumps({"humans": {HUMAN: {"generation": 1, "etags": {"a.md": "e1"}, "local": {}}}})
    )
    fake.responder = _listing_responder(
        [{"path": "files/a.md", "size": 3, "etag": "e2"}]
    )
    r = tc.post("/sync/unsync", json={"paths": ["files/a.md"]})
    data = r.json()
    assert data["refused"] == [{"path": "files/a.md", "refused": "etag_mismatch"}]
    assert data["removed"] == []
    assert p.exists()
    # force 绕过 etag_mismatch（remote_missing 永不放行）
    r = tc.post("/sync/unsync", json={"paths": ["files/a.md"], "force": True})
    data = r.json()
    assert data["removed"] == ["files/a.md"]
    assert not p.exists()


def test_unsync_legacy_plain_listing_top_level_only(sync_client):
    """旧控制器忽略 recursive=1 → 普通列表（name/type/size，无 path/
    etag）：顶层目录可证（删）、深层路径不可证（remote_missing）。"""
    tc, eng, fake = sync_client
    d = eng.files_dir / "tmp"
    (d / "sub").mkdir(parents=True)
    (d / "sub" / "x.md").write_bytes(b"x")
    (d / "top.md").write_bytes(b"t")
    fake.responder = _listing_responder(
        [
            {"name": "tmp", "type": "dir", "size": 0},
            {"name": "keep.md", "type": "file", "size": 1},
        ]
    )
    r = tc.post("/sync/unsync", json={"paths": ["files/tmp", "files/tmp/sub/x.md"]})
    assert r.status_code == 200
    data = r.json()
    assert data["removed"] == ["files/tmp"]
    assert data["refused"] == [
        {"path": "files/tmp/sub/x.md", "refused": "remote_missing"}
    ]
    assert not d.exists()
    assert not any(m != "GET" for m, _, _ in fake.calls)


# ── S6) 进度：fake 同步 2 文件 + 端点形状 + 并发读 ───────────────────


def test_progress_after_fake_sync_two_files(tmp_path):
    clock = Clock()
    fake = FakeCtl(
        responder_for(
            generation=2,
            manifest={
                "entries": [
                    {"path": "a.txt", "etag": "e1", "size": 5},
                    {"path": "b.txt", "etag": "e2", "size": 5},
                ]
            },
            presign_get={"a.txt": b"12345", "b.txt": b"67890"},
        )
    )
    eng = make_engine(tmp_path, fake, clock, state=state_with(1, {}, {}))
    # 未跑过 → idle 零值形
    assert eng.progress()["state"] == "idle"
    res = eng.run_once()
    assert res.get("error") is None
    assert res["downloaded"] == 2
    pg = eng.progress()
    assert pg["state"] == "idle"  # 跑完回到 idle
    assert pg["files_total"] == 2
    assert pg["files_done"] == 2
    assert pg["bytes_done"] == 10  # >0
    assert pg["failed"] == 0
    assert pg["deferred"] == 0
    assert pg["queued"] == 0
    assert pg["current_path"] is None


def test_sync_progress_endpoint_shape(sync_client):
    tc, _, _ = sync_client
    r = tc.get("/sync/progress")
    assert r.status_code == 200
    pg = r.json()
    for k in (
        "state", "files_total", "files_done", "bytes_total", "bytes_done",
        "speed_bps", "eta_sec", "current_path", "queued", "failed",
        "paused", "deferred",
        # 弱网/背压（任务书 20261107 §5）
        "partial", "processed", "retries",
    ):
        assert k in pg, f"缺字段 {k}"
    assert pg["state"] == "idle"  # 无统计时


def test_progress_concurrent_reads_no_crash(tmp_path):
    """两读线程与一次真实时钟同步并发：progress() 不抛异常、终态 idle。"""
    n = 20
    fake = FakeCtl(
        responder_for(
            generation=2,
            manifest={
                "entries": [
                    {"path": f"x{i}.txt", "etag": f"e{i}", "size": 4}
                    for i in range(n)
                ]
            },
            presign_get={f"x{i}.txt": b"abcd" for i in range(n)},
        )
    )
    eng = make_engine(tmp_path, fake, time.time, state=state_with(1, {}, {}))
    errs: list = []

    def reader():
        try:
            for _ in range(300):
                pg = eng.progress()
                assert pg["state"] in ("idle", "scanning", "syncing", "paused", "error")
                assert pg["files_done"] <= pg["files_total"]
        except Exception as exc:  # noqa: BLE001 - 捕获到测试断言
            errs.append(repr(exc))

    t1 = threading.Thread(target=reader)
    t2 = threading.Thread(target=reader)
    t1.start()
    t2.start()
    res = eng.run_once()  # 主线程跑同步
    t1.join()
    t2.join()
    assert not errs
    assert res["downloaded"] == n
    pg = eng.progress()
    assert pg["state"] == "idle"
    assert pg["files_done"] == n


# ── 目录选择（recursive / selection）────────────────────────────────


def test_human_cfg_carries_recursive_and_selection():
    import agentteams_connector.file_sync_engine as fse

    cfg = {
        "humans": {
            "luo": {
                "include": ["files/文档/**"],
                "recursive": False,
                "selection": {"文档": True, "照片": False},
            }
        }
    }
    got = fse.human_cfg(cfg, "luo")
    assert got["include"] == ["files/文档/**"]
    assert got["recursive"] is False
    assert got["selection"] == {"文档": True, "照片": False}
    # 缺省：递归 True、selection 空（旧配置零变化）
    d = fse.human_cfg({}, "luo")
    assert d["recursive"] is True and d["selection"] == {}


def test_validate_scope_dir():
    import agentteams_connector.file_sync_engine as fse

    assert fse.validate_scope_dir("") == ""
    assert fse.validate_scope_dir("文档") == "文档"
    assert fse.validate_scope_dir("文档/2026") == "文档/2026"
    assert fse.validate_scope_dir("/abs") is None
    assert fse.validate_scope_dir("../x") is None
    assert fse.validate_scope_dir("a//b") is None
    assert fse.validate_scope_dir(123) is None


def test_non_recursive_glob_does_not_cross_dirs():
    import agentteams_connector.file_sync_engine as fse

    cfg = {"include": ["files/文档/*"]}
    assert fse.should_sync("files/文档/a.md", cfg)
    assert not fse.should_sync("files/文档/2026/b.md", cfg)
    cfg2 = {"include": ["files/文档/**"]}
    assert fse.should_sync("files/文档/2026/b.md", cfg2)


# ── 首次同步：manifest 404 = 尚无清单（不是「接口不存在」）──────────


def test_manifest_404_first_run_creates_with_if_none_match(tmp_path):
    """Controller 语义：manifest 不存在 → 404；应走空清单 + If-None-Match:* 创建。"""

    def resp(method, path, **kw):
        if method == "GET" and path == f"{BASE}/sync/status":
            return jresult(200, {"generation": 0})
        if method == "GET" and path == f"{BASE}/sync/manifest":
            return jresult(404, {"message": "file not found"})
        if method == "PUT" and path == f"{BASE}/sync/manifest":
            return jresult(201, {"ok": True})
        return jresult(404, {"error": "unhandled"})

    clock = Clock()
    fake = FakeCtl(resp)
    eng = make_engine(tmp_path, fake, clock, state=state_with(1, {}, {}))
    res = eng.run_once()
    assert res.get("enabled") is not False, res
    assert res.get("error") is None, res
    puts = [c for c in fake.calls if c[0] == "PUT" and c[1] == f"{BASE}/sync/manifest"]
    assert len(puts) == 1
    assert (puts[0][2].get("headers") or {}).get("If-None-Match") == "*"
    assert "If-Match" not in (puts[0][2].get("headers") or {})


def test_manifest_409_retry(tmp_path):
    """首次创建期间别人先建 → 409 manifest_exists → retry（不落 state）。"""

    def resp(method, path, **kw):
        if method == "GET" and path == f"{BASE}/sync/status":
            return jresult(200, {"generation": 0})
        if method == "GET" and path == f"{BASE}/sync/manifest":
            return jresult(404, {"message": "file not found"})
        if method == "PUT" and path == f"{BASE}/sync/manifest":
            return jresult(409, {"error": "manifest_exists"})
        return jresult(404, {"error": "unhandled"})

    clock = Clock()
    fake = FakeCtl(resp)
    eng = make_engine(tmp_path, fake, clock, state=state_with(1, {}, {}))
    res = eng.run_once()
    assert res.get("retry") is True, res


# ── 远端文件发现：manifest 空也能从 files?recursive=1 下载 ─────────


def test_remote_listing_drives_download_when_manifest_empty(tmp_path):
    """首次同步：manifest 的 entries 为空（客户端记账未写），远端实际有
    files/lsw/unit.txt —— 必须以递归列表为准发现并下载。"""

    def resp(method, path, **kw):
        if method == "GET" and path == f"{BASE}/sync/status":
            return jresult(200, {"generation": 0})
        if method == "GET" and path == f"{BASE}/sync/manifest":
            return jresult(200, {"version": 1, "entries": {}, "tombstones": []}, {"ETag": "M1"})
        if method == "GET" and path == f"{BASE}/files":
            return jresult(
                200,
                {
                    "entries": [
                        {
                            "path": "files/lsw/unit.txt",
                            "size": 5,
                            "etag": "e-lsw",
                        }
                    ]
                },
            )
        if method == "GET" and path.startswith(f"{BASE}/files/"):
            return bresult(200, b"hello")
        if method == "PUT" and path == f"{BASE}/sync/manifest":
            return jresult(200, {"ok": True})
        return jresult(404, {"error": "unhandled"})

    clock = Clock()
    fake = FakeCtl(resp)
    eng = make_engine(tmp_path, fake, clock, state=state_with(1, {}, {}))
    res = eng.run_once()
    assert res.get("error") is None, res
    assert res.get("downloaded") == 1, res
    assert (eng.files_dir / "lsw" / "unit.txt").read_bytes() == b"hello"
    # 写回 manifest 的键必须带 files/ 前缀（Controller validSyncPath）
    put = [c for c in fake.calls if c[0] == "PUT"][0]
    entries = (put[2].get("json_body") or {}).get("entries") or {}
    assert "files/lsw/unit.txt" in entries


def test_parse_entries_strips_scope_prefix():
    from agentteams_connector.file_sync_engine import SyncEngine

    got = SyncEngine._parse_entries(
        {"entries": {"files/a/b.txt": {"etag": "e1", "size": 3}}}
    )
    assert got == [{"path": "a/b.txt", "etag": "e1", "size": 3}]


# ── 增量探测（files/changes?since=<cursor>）─────────────────────────


def _full_path_responder(
    *,
    generation,
    listing=None,
    presign_get=None,
    put_manifest_status=200,
    manifest_etag="M1",
):
    """全量对账路径应答器（status/manifest/recursive listing/presign/写回）。"""

    def resp(method, path, **kw):
        params = kw.get("params") or {}
        if method == "GET" and path == f"{BASE}/sync/status":
            return jresult(200, {"generation": generation})
        if method == "GET" and path == f"{BASE}/sync/manifest":
            return jresult(200, {"entries": []}, {"ETag": manifest_etag})
        if method == "PUT" and path == f"{BASE}/sync/manifest":
            return jresult(put_manifest_status, {"ok": True})
        if (
            method == "GET"
            and path == f"{BASE}/files"
            and params.get("recursive") == "1"
        ):
            return jresult(200, {"entries": listing or []})
        if method == "GET" and path.startswith(f"{BASE}/files/"):
            rel = path[len(f"{BASE}/files/"):]
            if (presign_get or {}).get(rel) is not None:
                return bresult(200, presign_get[rel])
            return jresult(404, {"error": "not found"})
        return jresult(404, {"error": "unhandled"})

    return resp


def _changes_calls(fake) -> int:
    return sum(1 for _, p, _ in fake.calls if p.endswith("/files/changes"))


def test_changes_no_changes_early_exit(tmp_path):
    """① cursor 存在 + 无变更 → 不拉 manifest、不扫目录，返回
    skipped=no-changes，state.cursor 更新（原样回传）。"""
    clock = Clock()
    full = _full_path_responder(generation=7)

    def resp(method, path, **kw):
        params = kw.get("params") or {}
        if method == "GET" and path == f"{BASE}/files/changes":
            assert params == {"since": "v1:100", "limit": 1000}
            return jresult(200, {"items": [], "deleted": [], "cursor": "v1:100"})
        return full(method, path, **kw)

    fake = FakeCtl(resp)
    eng = make_engine(
        tmp_path, fake, clock,
        state=state_with(6, {"a.txt": "e1"}, {}, cursor="v1:100"),
    )
    res = eng.run_once()
    assert res["skipped"] == "no-changes"
    # 不拉 manifest、不拉 recursive listing、零下载零上传
    assert not any(p == f"{BASE}/sync/manifest" for _, p, _ in fake.calls)
    assert not any(p == f"{BASE}/files" for _, p, _ in fake.calls)
    # state：cursor 更新 + lastRunAt + generation 盖戳，etags 原样携带
    st = json.loads((eng.root / ".sync" / "state.json").read_text(encoding="utf-8"))
    rec = st["humans"][HUMAN]
    assert rec["cursor"] == "v1:100"
    assert rec["lastRunAt"] == _iso(clock())
    assert rec["generation"] == 7
    assert rec["etags"] == {"a.txt": "e1"}
    # 二轮：generation 已对齐 → same-generation（不再请求 changes）
    res2 = eng.run_once()
    assert res2["skipped"] == "same-generation"
    assert _changes_calls(fake) == 1


def test_changes_410_full_sync_then_latest_cursor(tmp_path):
    """② 410 CursorExpired → 清 cursor 走一次全量对账，成功后写入
    响应的 latest 作为新 cursor。"""
    clock = Clock()
    full = _full_path_responder(
        generation=9,
        listing=[{"path": "files/n.txt", "size": 3, "etag": "e-new"}],
        presign_get={"n.txt": b"abc"},
    )

    def resp(method, path, **kw):
        if method == "GET" and path == f"{BASE}/files/changes":
            return jresult(410, {"code": "CursorExpired", "latest": "v1:900"})
        return full(method, path, **kw)

    fake = FakeCtl(resp)
    eng = make_engine(
        tmp_path, fake, clock,
        state=state_with(8, {}, {}, cursor="v1:1"),
    )
    res = eng.run_once()
    assert res.get("error") is None
    assert res["downloaded"] == 1  # 全量对账确实执行
    assert (eng.files_dir / "n.txt").read_bytes() == b"abc"
    st = json.loads((eng.root / ".sync" / "state.json").read_text(encoding="utf-8"))
    rec = st["humans"][HUMAN]
    assert rec["cursor"] == "v1:900"  # 旧游标被清，latest 接管
    assert rec["generation"] == 9


def test_changes_404_fallback_full_and_no_repeat_probe(tmp_path):
    """③ 404 → 老控制器无端点：本轮回落全量（不抛错），本进程后续
    不再请求 changes。"""
    clock = Clock()
    gen = {"n": 3}

    def resp(method, path, **kw):
        params = kw.get("params") or {}
        if method == "GET" and path == f"{BASE}/files/changes":
            return jresult(404, {"error": "not found"})
        if method == "GET" and path == f"{BASE}/sync/status":
            return jresult(200, {"generation": gen["n"]})
        if method == "GET" and path == f"{BASE}/sync/manifest":
            return jresult(200, {"entries": []}, {"ETag": "M1"})
        if method == "PUT" and path == f"{BASE}/sync/manifest":
            return jresult(200, {"ok": True})
        if (
            method == "GET"
            and path == f"{BASE}/files"
            and params.get("recursive") == "1"
        ):
            return jresult(200, {"entries": []})
        return jresult(404, {"error": "unhandled"})

    fake = FakeCtl(resp)
    eng = make_engine(
        tmp_path, fake, clock,
        state=state_with(2, {}, {}, cursor="v1:50"),
    )
    res = eng.run_once()
    assert res.get("error") is None
    assert _changes_calls(fake) == 1  # 第 1 轮探测一次（404）
    # 第 2 轮：generation 再涨 → 再次走全量，但不再请求 changes
    gen["n"] += 1
    res2 = eng.run_once()
    assert res2.get("error") is None
    assert _changes_calls(fake) == 1
    # cursor 保留在 state（端点缺失不销毁，供后续控制器升级后使用）
    st = json.loads((eng.root / ".sync" / "state.json").read_text(encoding="utf-8"))
    assert st["humans"][HUMAN]["cursor"] == "v1:50"


def test_changes_network_error_falls_back_full(tmp_path):
    """④ changes 网络异常 → 不降级失败，回落全量路径；保留 cursor
    （下轮再探测），且不重试。"""
    clock = Clock()
    full = _full_path_responder(
        generation=4,
        listing=[{"path": "files/m.txt", "size": 2, "etag": "e-m"}],
        presign_get={"m.txt": b"ok"},
    )

    def resp(method, path, **kw):
        if method == "GET" and path == f"{BASE}/files/changes":
            raise ConnectionError("connection reset by peer")
        return full(method, path, **kw)

    fake = FakeCtl(resp)
    eng = make_engine(
        tmp_path, fake, clock,
        state=state_with(3, {}, {}, cursor="v1:77"),
    )
    res = eng.run_once()
    assert res.get("error") is None
    assert res["downloaded"] == 1
    assert _changes_calls(fake) == 1  # 异常后不重试
    st = json.loads((eng.root / ".sync" / "state.json").read_text(encoding="utf-8"))
    assert st["humans"][HUMAN]["cursor"] == "v1:77"  # 保留，下轮再探测


def test_changes_delta_counts_and_full_reconcile(tmp_path):
    """⑤ 有增量（items/deleted 非空）→ 返回 delta 计数，仍完成全量
    对账，成功后写入增量响应的 cursor。"""
    clock = Clock()
    full = _full_path_responder(
        generation=5,
        listing=[
            {"path": "files/u.txt", "size": 5, "etag": "e-u"},
            {"path": "files/v.txt", "size": 4, "etag": "e-v"},
        ],
        presign_get={"u.txt": b"12345", "v.txt": b"6789"},
    )

    def resp(method, path, **kw):
        if method == "GET" and path == f"{BASE}/files/changes":
            return jresult(
                200,
                {
                    "items": [
                        {"path": "files/u.txt", "size": 5, "etag": "e-u", "op": "put"},
                        {"path": "files/v.txt", "size": 4, "etag": "e-v", "op": "put"},
                    ],
                    "deleted": ["files/x.md"],
                    "cursor": "v1:200",
                },
            )
        return full(method, path, **kw)

    fake = FakeCtl(resp)
    eng = make_engine(
        tmp_path, fake, clock,
        state=state_with(4, {}, {}, cursor="v1:150"),
    )
    res = eng.run_once()
    assert res.get("error") is None
    assert res["delta"] == {"items": 2, "deleted": 1}
    # 全量对账仍完成：2 文件下载 + manifest 条件写回
    assert res["downloaded"] == 2
    puts = [c for c in fake.calls if c[0] == "PUT" and c[1] == f"{BASE}/sync/manifest"]
    assert len(puts) == 1
    st = json.loads((eng.root / ".sync" / "state.json").read_text(encoding="utf-8"))
    assert st["humans"][HUMAN]["cursor"] == "v1:200"


def test_changes_400_clears_cursor_full_sync(tmp_path):
    """400 InvalidCursor → 按游标损坏处理：清 cursor、走全量；无新游标
    来源，state.cursor 写回 null，后续不再探测。"""
    clock = Clock()
    full = _full_path_responder(generation=6)

    def resp(method, path, **kw):
        if method == "GET" and path == f"{BASE}/files/changes":
            return jresult(400, {"code": "InvalidCursor"})
        return full(method, path, **kw)

    fake = FakeCtl(resp)
    eng = make_engine(
        tmp_path, fake, clock,
        state=state_with(5, {"a.txt": "e1"}, {}, cursor="v1:broken"),
    )
    res = eng.run_once()
    assert res.get("error") is None
    st = json.loads((eng.root / ".sync" / "state.json").read_text(encoding="utf-8"))
    assert st["humans"][HUMAN]["cursor"] is None  # 已清
    # 二轮：无 cursor → 不再请求 changes
    res2 = eng.run_once()
    assert res2["skipped"] == "same-generation"
    assert _changes_calls(fake) == 1


# ── 9) #1544 条件请求（manifest 304 / 文件 304 / Range 续传 / 416 / etag）──


def _conditional_responder(
    *,
    generation,
    manifest_entries,
    manifest_etag="M1",
    direct=None,
):
    """status + manifest(200) + 写回 + presign 不可用 + 直连 GET 剧本。"""

    def resp(method, path, **kw):
        params = kw.get("params") or {}
        if method == "GET" and path == f"{BASE}/sync/status":
            return jresult(200, {"generation": generation})
        if method == "GET" and path == f"{BASE}/sync/manifest":
            return jresult(
                200, {"entries": manifest_entries}, {"ETag": manifest_etag}
            )
        if method == "PUT" and path == f"{BASE}/sync/manifest":
            return jresult(200, {"ok": True})
        if method == "GET" and params.get("presign") == "1":
            return jresult(405, {"error": "presign unavailable"})
        if method == "GET" and path.startswith(f"{BASE}/files/"):
            return direct(path, dict(kw.get("headers") or {}))
        return jresult(404, {"error": "unhandled"})

    return resp


def _manifest_gets(fake) -> list:
    return [
        dict(c[2].get("headers") or {})
        for c in fake.calls
        if c[0] == "GET" and c[1] == f"{BASE}/sync/manifest"
    ]


def test_manifest_conditional_get_reuses_cache_on_304(tmp_path):
    """① 200 时缓存 manifest 原文 + ETag；下轮带 If-None-Match → 304 →
    直接用缓存原文（entries 照常参与对账），ETag 仍作 If-Match 写回。"""
    clock = Clock()
    gen = {"n": 2}

    def resp(method, path, **kw):
        params = kw.get("params") or {}
        if method == "GET" and path == f"{BASE}/sync/status":
            return jresult(200, {"generation": gen["n"]})
        if method == "GET" and path == f"{BASE}/sync/manifest":
            if (kw.get("headers") or {}).get("If-None-Match") == "M1":
                return HttpResult(304, {"ETag": "M1"})
            return jresult(
                200,
                {"entries": [{"path": "a.txt", "etag": "e1", "size": 1}]},
                {"ETag": "M1"},
            )
        if method == "PUT" and path == f"{BASE}/sync/manifest":
            return jresult(200, {"ok": True})
        if method == "GET" and params.get("presign") == "1":
            return jresult(405, {"error": "presign unavailable"})
        return bresult(200, b"x")

    fake = FakeCtl(resp)
    eng = make_engine(tmp_path, fake, clock, state=state_with(1, {}, {}))

    # 第 1 轮：无条件 GET → 下载 + 落缓存
    res = eng.run_once()
    assert res.get("error") is None
    assert res["downloaded"] == 1
    cache_file = eng.root / ".sync" / "manifest.cache.json"
    cached = json.loads(cache_file.read_text(encoding="utf-8"))
    assert cached["etag"] == "M1"
    assert cached["human"] == HUMAN
    # body 存原文文本（可原样 json.loads）
    assert json.loads(cached["body"])["entries"][0]["path"] == "a.txt"
    assert _manifest_gets(fake)[0] == {}

    # 第 2 轮：generation 变化 → manifest 条件 GET → 304 → 缓存原文
    gen["n"] = 3
    res2 = eng.run_once()
    assert res2.get("error") is None
    assert res2["skipped"] == 1  # 缓存 entries 与 state 一致 → 未变更
    assert _manifest_gets(fake)[1] == {"If-None-Match": "M1"}
    puts = [c for c in fake.calls if c[0] == "PUT"]
    assert puts[-1][2].get("headers", {}).get("If-Match") == "M1"


def test_manifest_cache_corrupt_falls_back_to_plain_get(tmp_path):
    """② 缓存损坏 → 不带条件头无条件 GET（不报错），并重新落缓存。"""
    clock = Clock()
    fake = FakeCtl(
        _conditional_responder(
            generation=2,
            manifest_entries=[],
            manifest_etag="M7",
            direct=lambda path, headers: bresult(200, b"x"),
        )
    )
    eng = make_engine(tmp_path, fake, clock, state=state_with(1, {}, {}))
    eng.manifest_cache_file.write_text("{not-json", encoding="utf-8")
    res = eng.run_once()
    assert res.get("error") is None
    assert _manifest_gets(fake) == [{}]
    cached = json.loads(eng.manifest_cache_file.read_text(encoding="utf-8"))
    assert cached["etag"] == "M7"


def test_download_304_skips_and_keeps_local(tmp_path):
    """③ 远端 etag 未变 → If-None-Match → 304：跳过下载并保留本地文件。"""
    clock = Clock()
    seen = []

    def direct(path, headers):
        seen.append(headers)
        return HttpResult(304, {"ETag": "e2"})

    fake = FakeCtl(
        _conditional_responder(
            generation=2,
            manifest_entries=[{"path": "a.txt", "etag": "e2", "size": 4}],
            direct=direct,
        )
    )
    eng = make_engine(tmp_path, fake, clock, files={"a.txt": b"keep"})
    p = eng.files_dir / "a.txt"
    eng._save_state(state_with(1, {"a.txt": "e1"}, {"a.txt": local_rec(p)}))

    res = eng.run_once()
    assert res.get("error") is None
    assert seen == [{"If-None-Match": "e2"}]
    assert p.read_bytes() == b"keep"
    assert res["downloaded"] == 1
    st = json.loads((eng.root / ".sync" / "state.json").read_text(encoding="utf-8"))
    assert st["humans"][HUMAN]["etags"]["a.txt"] == "e2"


def test_download_304_without_local_refetches_full(tmp_path):
    """③b state 有 etag 但本地文件缺失：不得只发 INM（304 会被误判已下载），
    必须无条件全量 GET 并落盘。"""
    clock = Clock()
    seen = []

    def direct(path, headers):
        seen.append(headers)
        return bresult(200, b"fresh", {"ETag": "e2"})

    fake = FakeCtl(
        _conditional_responder(
            generation=2,
            manifest_entries=[{"path": "a.txt", "etag": "e2", "size": 5}],
            direct=direct,
        )
    )
    eng = make_engine(tmp_path, fake, clock, files={"a.txt": b"gone-soon"})
    p = eng.files_dir / "a.txt"
    eng._save_state(state_with(1, {"a.txt": "e2"}, {"a.txt": local_rec(p)}))
    p.unlink()

    res = eng.run_once()
    assert res.get("error") is None
    assert seen == [{}]
    assert p.read_bytes() == b"fresh"
    assert res["downloaded"] == 1


def test_download_206_resumes_from_part(tmp_path):
    """④ 本地有 .part → Range + If-Range → 206 追加后原子改名。"""
    clock = Clock()
    seen = []

    def direct(path, headers):
        seen.append(headers)
        return bresult(206, b"world", {"ETag": "e2"})

    fake = FakeCtl(
        _conditional_responder(
            generation=2,
            manifest_entries=[{"path": "a.txt", "etag": "e2", "size": 11}],
            direct=direct,
        )
    )
    eng = make_engine(tmp_path, fake, clock, files={"a.txt": b"old"})
    p = eng.files_dir / "a.txt"
    part = p.with_name("a.txt.part")
    part.write_bytes(b"hello ")
    eng._save_state(state_with(1, {"a.txt": "e1"}, {"a.txt": local_rec(p)}))

    res = eng.run_once()
    assert res.get("error") is None
    assert seen == [{"Range": "bytes=6-", "If-Range": "e2"}]
    assert p.read_bytes() == b"hello world"
    assert not part.exists()
    assert res["downloaded"] == 1


def test_download_416_discards_part_and_refetches(tmp_path):
    """⑤ Range 起点越界 416 → 丢 part 后全量重下（第二次不带 Range）。"""
    clock = Clock()
    seen = []

    def direct(path, headers):
        seen.append(headers)
        if "Range" in headers:
            return HttpResult(416, {})
        return bresult(200, b"fresh", {"ETag": "e2"})

    fake = FakeCtl(
        _conditional_responder(
            generation=2,
            manifest_entries=[{"path": "a.txt", "etag": "e2", "size": 5}],
            direct=direct,
        )
    )
    eng = make_engine(tmp_path, fake, clock, files={"a.txt": b"old"})
    p = eng.files_dir / "a.txt"
    part = p.with_name("a.txt.part")
    part.write_bytes(b"too-long-part")
    eng._save_state(state_with(1, {"a.txt": "e1"}, {"a.txt": local_rec(p)}))

    res = eng.run_once()
    assert res.get("error") is None
    assert seen[0].get("Range") == "bytes=13-"
    assert "Range" not in seen[1]
    assert p.read_bytes() == b"fresh"
    assert not part.exists()
    assert res["downloaded"] == 1


def test_download_etag_mismatch_discards_bytes(tmp_path):
    """⑥ 响应 ETag 与 listing etag 不一致（TOCTOU）→ 丢弃本次字节。"""
    clock = Clock()
    fake = FakeCtl(
        _conditional_responder(
            generation=2,
            manifest_entries=[{"path": "a.txt", "etag": "e2", "size": 5}],
            direct=lambda path, headers: bresult(200, b"stale", {"ETag": "e9"}),
        )
    )
    eng = make_engine(tmp_path, fake, clock, files={"a.txt": b"keep"})
    p = eng.files_dir / "a.txt"
    part = p.with_name("a.txt.part")
    eng._save_state(state_with(1, {"a.txt": "e1"}, {"a.txt": local_rec(p)}))

    res = eng.run_once()
    assert res.get("error") is None
    assert res["downloaded"] == 0
    assert p.read_bytes() == b"keep"
    assert not part.exists()


def test_download_without_etag_is_unconditional(tmp_path):
    """⑦ 无远端 etag（旧控制器 / 未知记账）→ 无条件全量下载。"""
    clock = Clock()
    seen = []

    def direct(path, headers):
        seen.append(headers)
        return bresult(200, b"body")

    fake = FakeCtl(
        _conditional_responder(
            generation=2,
            manifest_entries=[{"path": "a.txt", "size": 4}],
            direct=direct,
        )
    )
    eng = make_engine(tmp_path, fake, clock, files={"a.txt": b"old"})
    p = eng.files_dir / "a.txt"
    eng._save_state(state_with(1, {"a.txt": "e1"}, {"a.txt": local_rec(p)}))

    res = eng.run_once()
    assert res.get("error") is None
    assert seen == [{}]
    assert p.read_bytes() == b"body"
    assert res["downloaded"] == 1
