# -*- coding: utf-8 -*-
"""Server-side host inbox batch cleanup (fixed route before catch-all)."""
from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Body, HTTPException


def _host_inbox():
    from qwenpaw.app import inbox_store  # type: ignore[import-not-found]

    return inbox_store


def build_inbox_cleanup_router() -> APIRouter:
    router = APIRouter()

    @router.post("/inbox/cleanup")
    async def cleanup_inbox(
        payload: Dict[str, Any] = Body(default_factory=dict),
    ) -> Dict[str, Any]:
        try:
            before = float(payload.get("before") or 0)
        except (TypeError, ValueError) as exc:
            raise HTTPException(status_code=400, detail="invalid before") from exc
        if before <= 0:
            raise HTTPException(status_code=400, detail="before is required")
        source_id = str(payload.get("source_id") or "").strip()
        limit = int(payload.get("limit") or 5000)
        limit = max(1, min(limit, 5000))
        try:
            store = _host_inbox()
        except Exception:  # noqa: BLE001 - non-QwenPaw host has no inbox store
            return {"ok": True, "available": False, "deleted": 0, "failed": 0}
        events, _total, _unread = await store.query_events(limit=5000)
        selected = [
            event
            for event in events
            if float(event.get("created_at") or 0) < before
            and (not source_id or event.get("source_id") == source_id)
        ][:limit]
        deleted = 0
        failed = 0
        for event in selected:
            try:
                result = await store.delete_event(str(event.get("id") or ""))
                if result and result[0]:
                    deleted += 1
                else:
                    failed += 1
            except Exception:  # noqa: BLE001 - one bad row must not abort the batch
                failed += 1
        return {
            "ok": True,
            "available": True,
            "deleted": deleted,
            "failed": failed,
        }

    return router
