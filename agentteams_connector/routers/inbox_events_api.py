# -*- coding: utf-8 -*-
"""Incremental host inbox reads (fixed route before catch-all)."""
from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, HTTPException, Query


def _host_inbox():
    from qwenpaw.app import inbox_store  # type: ignore[import-not-found]

    return inbox_store


def build_inbox_events_router() -> APIRouter:
    router = APIRouter()

    @router.get("/inbox/events")
    async def inbox_events(
        since: float = Query(...),
        unread_only: bool = Query(False),
        limit: int = Query(200, ge=1, le=200),
    ) -> Dict[str, Any]:
        if since < 0:
            raise HTTPException(status_code=400, detail="invalid since")
        try:
            store = _host_inbox()
        except Exception:  # noqa: BLE001 - non-QwenPaw host has no inbox store
            return {
                "available": False,
                "events": [],
                "total": 0,
                "unread_count": 0,
            }
        events, total, unread = await store.query_events(
            limit=5000,
            unread_only=unread_only,
        )
        fresh = [
            event
            for event in events
            if float(event.get("created_at") or 0) >= since
        ][:limit]
        return {
            "available": True,
            "events": fresh,
            "total": total,
            "unread_count": unread,
        }

    return router
