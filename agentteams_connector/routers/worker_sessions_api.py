# -*- coding: utf-8 -*-
"""Worker headless runtime sessions (DSH / Pi): Controller proxy.

DSH and Pi persist one session per Matrix room inside the worker storage tree;
the Controller /chats endpoint rejects both runtimes. The Controller now
serves GET /api/v1/workers/{name}/sessions (read-only inventory with room
roles, session headers, model and subagent depth); this module forwards it.
"""
from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, HTTPException

from .. import config as config_mod
from ..router import _ctl_json, _token_or_none
from .worker_dsh_plugins_api import _check_name, _detail_of, _require_token


def build_worker_sessions_router() -> APIRouter:
    router = APIRouter()

    @router.get("/workers/{worker}/sessions")
    async def worker_sessions(worker: str) -> Dict[str, Any]:
        """Headless runtime session inventory (read-only Controller proxy)."""
        worker = _check_name(worker)
        token = _token_or_none(config_mod.load_config())
        if not token:
            return {"available": False, "worker": worker, "reason": "no_token"}
        st, data, _text = await _ctl_json(
            "GET", f"/api/v1/workers/{worker}/sessions", token)
        if st == 404:
            # Old controller without the route, or unknown worker: the
            # caller cannot distinguish; surface the version hint.
            return {"available": False, "worker": worker,
                    "reason": "controller_too_old"}
        if st == 0:
            raise HTTPException(
                status_code=502,
                detail="Controller 不可达（无可用地址或拨号失败）")
        if st == 200 and isinstance(data, dict):
            return {"available": True, "worker": worker, **data}
        if st >= 500:
            raise HTTPException(
                status_code=502,
                detail=f"Controller 内部错误（HTTP {st}）")
        raise HTTPException(status_code=st, detail=_detail_of(st, data))

    return router
