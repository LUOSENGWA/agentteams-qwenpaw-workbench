# -*- coding: utf-8 -*-
"""Local HITL audit read/write endpoints (fixed paths before catch-all)."""
from __future__ import annotations

from typing import Any, Dict, Optional

from fastapi import APIRouter, Body, HTTPException, Query

from .. import hitl_audit


def build_hitl_audit_router() -> APIRouter:
    router = APIRouter()

    @router.post("/hitl/audit")
    async def write_hitl_audit(
        payload: Dict[str, Any] = Body(...),
    ) -> Dict[str, Any]:
        actor = hitl_audit.current_actor()
        if not actor:
            raise HTTPException(status_code=401, detail="未登录")
        try:
            event, duplicate = hitl_audit.record(actor, payload)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        return {"ok": True, "duplicate": duplicate, "event": event}

    @router.get("/hitl/audit")
    async def read_hitl_audit(
        from_: Optional[str] = Query(None, alias="from"),
        to: Optional[str] = Query(None),
        kind: str = "",
        limit: int = 200,
    ) -> Dict[str, Any]:
        actor = hitl_audit.current_actor()
        if not actor:
            raise HTTPException(status_code=401, detail="未登录")
        events = hitl_audit.list_events(
            actor, from_ts=from_, to_ts=to, kind=kind, limit=limit,
        )
        return {"source": "local", "events": events}

    return router
