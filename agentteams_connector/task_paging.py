# -*- coding: utf-8 -*-
"""Paged task-list reader for the workbench connector.

The service task list is bounded (default 50, max 200).  A single
``/api/v1/tasks?limit=200`` call is therefore only a prefix.  The service
contract is additive: clients that send ``offset`` receive
``limit`` / ``offset`` / ``has_more`` alongside ``tasks``.  Worker and ACL
filtering happens after the SQL page, so ``has_more`` is a conservative
"underlying rows remain" flag; callers advance by the effective limit and
tolerate empty visible pages.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote as _quote

from . import worker_status

logger = logging.getLogger(
    "qwenpaw.plugins.agentteams_qwenpaw_workbench.task_paging"
)

_MAX_PAGES = 500


def _page_rows(data: Any) -> Tuple[List[Any], Dict[str, Any]]:
    if isinstance(data, list):
        return data, {}
    if isinstance(data, dict):
        rows = data.get("tasks")
        return (rows if isinstance(rows, list) else []), data
    return [], {}


async def fetch_all_tasks(
    base: str,
    token: Optional[str],
    *,
    project_uid: Optional[str] = None,
    limit: int = 200,
) -> Tuple[int, Any, str]:
    """Read all visible task rows, following ``has_more`` when available.

    Returns ``(status, data, text)`` like ``worker_status._ctl_get``.  The data
    shape stays ``{"tasks": [...]}`` (callers may also accept a bare list).
    A later-page failure returns that failure status with no partial rows so
    callers keep their existing degraded branches instead of silently using a
    truncated list.  Older backends that ignore ``offset`` and omit ``has_more``
    stop after one page exactly as before.
    """
    rows_out: List[Any] = []
    seen: set[str] = set()
    offset = 0
    last_status = 200
    last_text = ""
    for _page in range(_MAX_PAGES):
        params = []
        if project_uid:
            params.append(f"project_uid={_quote(project_uid, safe='')}")
        params.extend([f"limit={max(1, int(limit))}", f"offset={offset}"])
        st, data, text = await worker_status._ctl_get(
            f"{base}/api/v1/tasks?{'&'.join(params)}", token
        )
        last_status, last_text = st, text
        if st != 200:
            if rows_out:
                logger.warning(
                    "task paging failed after %d rows at offset=%d status=%s",
                    len(rows_out),
                    offset,
                    st,
                )
            return st, {}, text
        page_rows, meta = _page_rows(data)
        for row in page_rows:
            if isinstance(row, dict):
                rid = str(row.get("id") or "")
                if rid:
                    if rid in seen:
                        continue
                    seen.add(rid)
            rows_out.append(row)
        if meta.get("has_more") is not True:
            return 200, {"tasks": rows_out}, text
        raw_limit = meta.get("limit")
        if isinstance(raw_limit, int) and raw_limit > 0:
            effective_limit = raw_limit
        elif page_rows:
            effective_limit = len(page_rows)
        else:
            effective_limit = max(1, int(limit))
        offset += effective_limit
    logger.warning(
        "task paging stopped at %d pages (%d rows), has_more still true",
        _MAX_PAGES,
        len(rows_out),
    )
    return 200, {"tasks": rows_out, "has_more": True}, last_text
