# -*- coding: utf-8 -*-
"""Official AgentTeams squad catalog proxy (server-side; fixed route before catch-all)."""
from __future__ import annotations

import re
from typing import Any

import httpx
from fastapi import APIRouter

SQUAD_ROOT = "https://agentteams.cloud/skills/"
_SQUAD_ID_RE = re.compile(r"^[a-z][a-z0-9-]{0,47}$")
_TIMEOUT_SECONDS = 8.0


async def _read_json(client: httpx.AsyncClient, url: str) -> Any:
    response = await client.get(url)
    if response.status_code != 200:
        return None
    return response.json()


def build_development_squad_router() -> APIRouter:
    router = APIRouter()

    @router.get("/development-squad")
    async def list_development_squads() -> dict[str, Any]:
        try:
            async with httpx.AsyncClient(
                timeout=_TIMEOUT_SECONDS, follow_redirects=False,
            ) as client:
                catalog = await _read_json(client, SQUAD_ROOT + "squads.json")
                ids: list[str] = []
                if (
                    isinstance(catalog, dict)
                    and catalog.get("version") == 1
                    and isinstance(catalog.get("squads"), list)
                ):
                    for value in catalog["squads"][:16]:
                        if isinstance(value, str) and _SQUAD_ID_RE.match(value):
                            if value not in ids:
                                ids.append(value)
                manifests: list[dict[str, Any]] = []
                for squad_id in ids:
                    raw = await _read_json(
                        client, f"{SQUAD_ROOT}{squad_id}/manifest.json",
                    )
                    if isinstance(raw, dict) and raw:
                        manifests.append({"id": squad_id, "manifest": raw})
            return {"ok": True, "available": True, "manifests": manifests}
        except Exception:  # noqa: BLE001 - official catalog unavailable = UI hides launcher
            return {"ok": True, "available": False, "manifests": []}

    return router
