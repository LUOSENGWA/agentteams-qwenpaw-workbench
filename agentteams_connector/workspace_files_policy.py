"""BFF-side mirror of the Controller's knowledge-base workspace-file allowlist.

Source of truth: AgentTeams ``agentteams-controller/internal/server/
worker_workspace_files.go`` — ``kbFileRoots = ["MEMORY.md"]``,
``kbDirRoots = ["memory", "digest"]``, ``kbPathMaxSegments = 4`` and
``validateKbPath(path, true)``.

The workbench write path uses the generic Controller catch-all proxy; it has
no dedicated workspace-files write route. This pre-flight gate mirrors the
Dashboard BFF's defense-in-depth check so a read-only workspace file (e.g.
AGENTS.md / SOUL.md) never reaches the Controller only to fail there with
``400 path is not in the knowledge base allowlist``. The Controller remains
the source of truth.
"""
from __future__ import annotations

import re
import urllib.parse
from typing import Optional

KB_FILE_ROOTS = ("MEMORY.md",)
KB_DIR_ROOTS = ("memory", "digest")
KB_PATH_MAX_SEGMENTS = 4
KB_SEGMENT_MAX_BYTES = 255

_WORKSPACE_FILE_WRITE_RE = re.compile(
    r"^/api/v1/workers/[^/]+/workspace-files/file-content$"
)


def validate_kb_write_path(path: str) -> Optional[str]:
    """Mirror ``validateKbPath(path, true)``; return an error or ``None``."""
    if not path:
        return "path is required (memory/ or digest/)"
    if "\\" in path or "\0" in path or path.startswith("/"):
        return "path must be a relative POSIX path"
    segments = path.split("/")
    if len(segments) > KB_PATH_MAX_SEGMENTS:
        return "path is too deep"
    for segment in segments:
        if segment in ("", ".", ".."):
            return "path contains an invalid segment"
        if segment.startswith("."):
            return "hidden paths are not accessible"
        if len(segment.encode("utf-8")) > KB_SEGMENT_MAX_BYTES:
            return "path segment is too long"
    first = segments[0]
    if first in KB_FILE_ROOTS:
        if len(segments) != 1:
            return (
                "file roots are single top-level files (e.g. MEMORY.md); "
                "use memory/ or digest/ for nested paths"
            )
        return None
    if first in KB_DIR_ROOTS:
        return None
    return "path is not in the knowledge base allowlist"


def workspace_files_write_path_error(
    method: str, path: str, query: str
) -> Optional[str]:
    """Return a pre-flight error for workspace-files/file-content PUTs.

    ``path`` is the catch-all path (with or without a leading slash). Other
    methods/routes return ``None`` so the generic proxy stays unchanged.
    """
    if (method or "").upper() != "PUT":
        return None
    normalized = "/" + (path or "").lstrip("/")
    if not _WORKSPACE_FILE_WRITE_RE.match(normalized):
        return None
    values = urllib.parse.parse_qs(query or "", keep_blank_values=True).get("path")
    return validate_kb_write_path(values[0] if values else "")
