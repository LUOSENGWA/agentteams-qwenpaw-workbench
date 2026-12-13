"""Project creation with the project-owned Matrix room.

The workbench creates the Matrix room first (Matrix plane, caller identity)
and then calls the controller/service project-create API with
``project_room_id``. The service registers the binding in its create
transaction; the workbench never binds a DM/team/worker room as the project
room. A failed create leaves the room in place (non-destructive) and reports
its id so the operator can retry/bind or archive it.
"""

from __future__ import annotations

import secrets
import time
import asyncio
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .. import config as config_mod, matrix_client
from ..dial_gate import GatedAsyncClient
from ..router import (
    _headers_for,
    _ordered_addresses,
    _pick_address,
    _token_or_none,
    logger,
)


class ProjectCreateRequest(BaseModel):
    name: str
    team: Optional[str] = None
    project_key: Optional[str] = None
    source_room_id: Optional[str] = None
    invite: List[str] = []
    topic: Optional[str] = None


def _project_key(requested: Optional[str]) -> str:
    key = (requested or "").strip()
    if key:
        return key
    return "proj-" + str(int(time.time())) + "-" + secrets.token_hex(3)


def _valid_project_key(key: str) -> bool:
    return bool(key) and len(key) <= 64 and all(c.isalnum() or c in "-_" for c in key)


async def _controller_post(cfg: Dict[str, Any], path: str, body: Dict[str, Any]) -> Any:
    matrix_cfg = cfg.get("matrix") or {}
    token = (_token_or_none(cfg) or matrix_cfg.get("access_token") or "").strip()
    headers: Dict[str, str] = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    bases = _ordered_addresses(cfg, "controller")
    if not bases:
        raise HTTPException(status_code=502, detail="未配置 Controller 地址")
    last_error = ""
    for base in bases:
        url = base.rstrip("/") + path
        try:
            async with GatedAsyncClient(timeout=30.0, verify=False) as client:
                resp = await client.post(url, json=body, headers=_headers_for(cfg, "controller", base, headers))
        except Exception as exc:  # noqa: BLE001 - try the next address
            last_error = str(exc)
            continue
        if resp.status_code < 500:
            try:
                payload = resp.json()
            except Exception:  # noqa: BLE001 - non-JSON upstream error
                payload = {"detail": resp.text[:500]}
            if resp.status_code >= 400:
                raise HTTPException(status_code=resp.status_code, detail=payload)
            return payload
        last_error = f"controller HTTP {resp.status_code}: {resp.text[:300]}"
    raise HTTPException(status_code=502, detail=last_error or "Controller create project failed")


def build_projects_router() -> APIRouter:
    router = APIRouter()

    @router.post("/projects/create")
    async def create_project(body: ProjectCreateRequest) -> Dict[str, Any]:
        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        homeserver = _pick_address(cfg, "matrix") or ""
        if not token:
            raise HTTPException(status_code=401, detail="未登录，请先在配置页登录")
        if not homeserver:
            raise HTTPException(status_code=502, detail="未配置 Matrix 地址")
        name = (body.name or "").strip()
        if not name:
            raise HTTPException(status_code=400, detail="项目名不能为空")
        key = _project_key(body.project_key)
        if not _valid_project_key(key):
            raise HTTPException(status_code=400, detail="project_key 只能是字母/数字/-/_ 且 ≤64")
        team = (body.team or "").strip() or None
        standalone = not team
        room_id = ""
        if not standalone:
            room_meta = {
                "schemaVersion": 1,
                "roomKind": "project_room",
                "lifecycle": "persistent",
                "createdBy": "qwenpaw-workbench",
                "projectId": key,
            }
            try:
                created = await asyncio.to_thread(
                    matrix_client.create_room,
                    homeserver,
                    token,
                    name="PROJECT: " + name[:80],
                    topic=(body.topic or "Project room for " + name)[:400],
                    invite=[mxid for mxid in body.invite if mxid],
                    initial_state=[{"type": "room.meta", "state_key": "", "content": room_meta}],
                )
            except Exception as exc:  # noqa: BLE001 - Matrix failure is retryable
                logger.exception("project room create failed")
                raise HTTPException(status_code=502, detail={"message": str(exc), "room_id": "", "retryable": True}) from exc
            room_id = str(created.get("room_id") or "")
            if not room_id.startswith("!"):
                raise HTTPException(status_code=502, detail="Matrix createRoom 未返回 room_id")
        create_body: Dict[str, Any] = {
            "project_key": key,
            "name": name,
            "owner_scope": "team" if team else "global",
            "owner_team_id": team or "",
            "project_room_id": room_id,
            "project_room_kind": "project_room",
            "standalone": standalone,
        }
        if body.source_room_id:
            create_body["source_room_id"] = body.source_room_id
        if len(key) <= 26 and key[0].isalnum():
            create_body["project_uid"] = key
        try:
            project = await _controller_post(cfg, "/api/v1/projects", create_body)
        except HTTPException as exc:
            logger.warning("project create failed; room kept for retry", extra={"room_id": room_id, "status": exc.status_code})
            detail = exc.detail if isinstance(exc.detail, str) else str(exc.detail)
            raise HTTPException(status_code=exc.status_code, detail={
                "message": detail,
                "room_id": room_id,
                "retryable": True,
            }) from exc
        except Exception as exc:  # noqa: BLE001 - surface the upstream detail
            logger.exception("project create failed")
            raise HTTPException(status_code=500, detail={
                "message": str(exc),
                "room_id": room_id,
                "retryable": True,
            }) from exc
        return {"project": project, "room_id": room_id, "project_key": key}

    return router
