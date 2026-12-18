"""In-memory TTL cache for gateway schema responses (BFF).

Provider-type/schema metadata changes rarely and is not available from
Higress yet. Once the API exists, the BFF should cache positive results for
10-30 minutes and unavailable/404 results only briefly so a Higress upgrade
is picked up. Only small schema envelopes belong here — never provider lists
or credentials (the Console fallback path is not guaranteed redacted).
"""
from __future__ import annotations

import asyncio
import time
from typing import Any, Dict, Optional, Tuple

POSITIVE_TTL_SECONDS = 15 * 60
NEGATIVE_TTL_SECONDS = 60


class SchemaTTLCache:
    """Small monotonic-clock cache with per-key async locks (single-flight)."""

    def __init__(
        self,
        positive_ttl: float = POSITIVE_TTL_SECONDS,
        negative_ttl: float = NEGATIVE_TTL_SECONDS,
    ) -> None:
        self._positive_ttl = positive_ttl
        self._negative_ttl = negative_ttl
        self._entries: Dict[str, Tuple[float, Any]] = {}
        self._locks: Dict[str, asyncio.Lock] = {}

    def get(self, key: str) -> Optional[Any]:
        entry = self._entries.get(key)
        if entry is None:
            return None
        expiry, value = entry
        if expiry <= time.monotonic():
            self._entries.pop(key, None)
            return None
        return value

    def set(self, key: str, value: Any, *, available: bool) -> None:
        ttl = self._positive_ttl if available else self._negative_ttl
        self._entries[key] = (time.monotonic() + ttl, value)

    def lock(self, key: str) -> asyncio.Lock:
        lock = self._locks.get(key)
        if lock is None:
            lock = asyncio.Lock()
            self._locks[key] = lock
        return lock

    def clear(self) -> None:
        self._entries.clear()
