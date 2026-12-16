# -*- coding: utf-8 -*-
"""Knowledge navigation hierarchy BFF passthrough.

Controller #1910 (draft, not deployed live yet) owns
``GET /api/v1/knowledge/hierarchy``.  This BFF route caches the read-only tree
for 90s and reports an explicit ``available:false`` envelope for an older or
undeployed controller; the frontend then keeps using the existing flat
``/knowledge/scopes`` selector.

The hierarchy does not replace ``/knowledge/scopes``: the UI must intersect
tree nodes with that catalog for read ACL and indexed state.  The Controller
remains the authority for both endpoints.

Manual refresh: ``GET /knowledge/hierarchy?force=1`` bypasses the cache.  There
is no hierarchy write event in the workbench today, so TTL + manual refresh is
the invalidation contract.
"""
from __future__ import annotations

import hashlib
from typing import Any, Dict, Optional

from fastapi import APIRouter

from .. import config as config_mod
from ..knowledge_hierarchy_cache import HierarchyTTLCache
from ..router import TokenValidationError, _address_list, _ctl_json, _resolve_controller_token

HIERARCHY_PATH = "/api/v1/knowledge/hierarchy"


def _controller_token(cfg: Dict[str, Any]) -> str:
    """Use the same caller-credential resolution as the controller proxy."""
    try:
        token, _source = _resolve_controller_token(cfg)
    except TokenValidationError:
        token = str((cfg.get("matrix") or {}).get("access_token") or "")
    return str(token or "").strip()


def _cache_key(cfg: Dict[str, Any], token: str) -> str:
    addresses = ",".join(_address_list(cfg, "controller"))
    digest = hashlib.sha256(token.encode("utf-8")).hexdigest()[:16] if token else "-"
    return f"{addresses}|{digest}"


async def _fetch_hierarchy(token: str) -> Dict[str, Any]:
    if not token:
        return {"available": False, "reason": "no_token"}
    status, data, text = await _ctl_json("GET", HIERARCHY_PATH, token)
    if status == 200 and isinstance(data, dict):
        out = dict(data)
        out["available"] = True
        out.setdefault("humans", [])
        out.setdefault("teams", [])
        out.setdefault("projects", [])
        out.setdefault("projectNodesAvailable", False)
        return out
    if status in (404, 405, 501):
        return {"available": False, "reason": "controller_too_old"}
    if status == 0:
        return {
            "available": False,
            "reason": "unreachable",
            "detail": str(text or "")[:200],
        }
    return {
        "available": False,
        "reason": f"http_{status}",
        "detail": str(text or "")[:200],
    }


def build_knowledge_hierarchy_router(
    cache: Optional[HierarchyTTLCache] = None,
) -> APIRouter:
    router = APIRouter()
    ttl_cache = cache or HierarchyTTLCache()

    @router.get("/knowledge/hierarchy")
    @router.get("/api/knowledge/hierarchy")
    async def knowledge_hierarchy(force: bool = False) -> Dict[str, Any]:
        cfg = config_mod.load_config()
        token = _controller_token(cfg)
        if not token:
            return {"available": False, "reason": "no_token"}
        key = _cache_key(cfg, token)
        if not force:
            cached = ttl_cache.get(key)
            if cached is not None:
                return dict(cached)
        async with ttl_cache.lock(key):
            if not force:
                cached = ttl_cache.get(key)
                if cached is not None:
                    return dict(cached)
            out = await _fetch_hierarchy(token)
            ttl_cache.set(key, out, available=bool(out.get("available")))
            return dict(out)

    return router
