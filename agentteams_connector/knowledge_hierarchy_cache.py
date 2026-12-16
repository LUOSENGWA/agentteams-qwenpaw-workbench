"""TTL cache for the read-only knowledge hierarchy BFF response.

The hierarchy endpoint is controller-owned and read-only; its relationship
tree changes only when teams/projects/workers change. A short positive cache
(90s) avoids re-running the controller's CRD/project/service scans on every
Knowledge tab open. Missing/degraded endpoints use a short negative TTL so a
controller upgrade is picked up without hammering it.
"""
from __future__ import annotations

import asyncio
import time
from typing import Any, Callable, Dict, Optional, Tuple

POSITIVE_TTL_SECONDS = 90
NEGATIVE_TTL_SECONDS = 15


class HierarchyTTLCache:
    """Small monotonic-clock cache with per-key async locks (single-flight)."""

    def __init__(
        self,
        positive_ttl: float = POSITIVE_TTL_SECONDS,
        negative_ttl: float = NEGATIVE_TTL_SECONDS,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._positive_ttl = positive_ttl
        self._negative_ttl = negative_ttl
        self._clock = clock
        self._entries: Dict[str, Tuple[float, Any]] = {}
        self._locks: Dict[str, asyncio.Lock] = {}

    def get(self, key: str) -> Optional[Any]:
        entry = self._entries.get(key)
        if entry is None:
            return None
        expiry, value = entry
        if expiry <= self._clock():
            self._entries.pop(key, None)
            return None
        return value

    def set(self, key: str, value: Any, *, available: bool) -> None:
        ttl = self._positive_ttl if available else self._negative_ttl
        self._entries[key] = (self._clock() + ttl, value)

    def lock(self, key: str) -> asyncio.Lock:
        lock = self._locks.get(key)
        if lock is None:
            lock = asyncio.Lock()
            self._locks[key] = lock
        return lock

    def clear(self) -> None:
        self._entries.clear()
