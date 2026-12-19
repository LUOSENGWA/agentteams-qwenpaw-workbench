# -*- coding: utf-8 -*-
"""Local, per-account HITL audit trail for the workbench plugin.

This is an observational JSONL store owned by the connector. It is not the
Controller governance audit (that remains read-only); events are scoped to the
current Matrix account and never accept actor/team from the request body.
"""
from __future__ import annotations

import hashlib
import json
import os
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from . import config as config_mod

_LOCK = threading.Lock()
_FILENAME = "hitl-audit.jsonl"
_ACTIONS = {"request", "answer", "expire"}
_ANSWERS = {
    "approve", "deny", "approved", "rejected", "cancelled", "expired", "answered",
}


def _path() -> Path:
    return config_mod._CONFIG_DIR / _FILENAME


def current_actor() -> str:
    cfg = config_mod.load_config()
    matrix = cfg.get("matrix") if isinstance(cfg, dict) else None
    if not isinstance(matrix, dict):
        return ""
    return str(matrix.get("user_id") or "").strip()


def _clean(value: Any, limit: int) -> str:
    if value is None:
        return ""
    text = str(value).replace("\x00", "").strip()
    return text[:limit]


def _parse_ts(value: Any) -> Optional[datetime]:
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        return datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None


def _event_id(actor: str, action: str, request_key: str) -> str:
    raw = f"{actor}|{action}|{request_key}".encode("utf-8")
    return "hitl-" + hashlib.sha256(raw).hexdigest()[:32]


def _detail(event: Dict[str, Any]) -> str:
    parts = [
        f"key={event.get('request_key', '')}",
        f"room={event.get('room_id', '')}",
        f"agent={event.get('agent_id', '')}",
        f"runtime={event.get('runtime', '')}",
    ]
    if event.get("tool_name"):
        parts.append(f"tool={event['tool_name']}")
    if event.get("answer"):
        parts.append(f"answer={event['answer']}")
    if event.get("elapsed_ms") is not None:
        parts.append(f"elapsed_ms={event['elapsed_ms']}")
    return " ".join(parts)


def _project(payload: Dict[str, Any], actor: str) -> Dict[str, Any]:
    action = _clean(payload.get("action"), 16).lower()
    if action not in _ACTIONS:
        raise ValueError("invalid audit action")
    request_key = _clean(payload.get("request_key"), 240)
    if not request_key:
        raise ValueError("request_key is required")
    confirmation_id = _clean(payload.get("confirmation_id"), 240) or request_key
    answer = _clean(payload.get("answer"), 32).lower()
    if answer and answer not in _ANSWERS:
        raise ValueError("invalid answer")
    elapsed = payload.get("elapsed_ms")
    if isinstance(elapsed, bool):
        elapsed = None
    elif isinstance(elapsed, (int, float)) and elapsed >= 0:
        elapsed = int(elapsed)
    else:
        elapsed = None
    now = datetime.now(timezone.utc)
    event = {
        "id": _event_id(actor, action, request_key),
        "ts": now.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "actor": actor,
        "kind": "hitl",
        "action": f"hitl.{action}",
        "target": confirmation_id,
        "source": "workbench-local",
        "request_key": request_key,
        "confirmation_id": confirmation_id,
        "room_id": _clean(payload.get("room_id"), 240),
        "agent_id": _clean(payload.get("agent_id"), 240),
        "runtime": _clean(payload.get("runtime"), 32),
        "tool_name": _clean(payload.get("tool_name"), 120),
        "answer": answer,
        "elapsed_ms": elapsed,
    }
    event["detail"] = _detail(event)
    return event


def _read_events() -> List[Dict[str, Any]]:
    path = _path()
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return []
    out: List[Dict[str, Any]] = []
    for line in lines:
        try:
            event = json.loads(line)
        except ValueError:
            continue
        if isinstance(event, dict) and event.get("id") and event.get("actor"):
            out.append(event)
    return out


def record(actor: str, payload: Dict[str, Any]) -> Tuple[Dict[str, Any], bool]:
    actor = _clean(actor, 240)
    if not actor:
        raise ValueError("matrix account is not configured")
    event = _project(payload, actor)
    with _LOCK:
        existing = _read_events()
        for old in existing:
            if old.get("id") == event["id"]:
                return old, True
        path = _path()
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            os.chmod(path.parent, 0o700)
        except OSError:
            pass
        with path.open("a", encoding="utf-8") as fp:
            fp.write(json.dumps(event, ensure_ascii=False) + "\n")
        try:
            os.chmod(path, 0o600)
        except OSError:
            pass
    return event, False


def list_events(
    actor: str,
    *,
    from_ts: Optional[str] = None,
    to_ts: Optional[str] = None,
    kind: str = "",
    limit: int = 200,
) -> List[Dict[str, Any]]:
    actor = _clean(actor, 240)
    if not actor:
        return []
    if kind and kind != "hitl":
        return []
    start = _parse_ts(from_ts)
    end = _parse_ts(to_ts)
    with _LOCK:
        rows = _read_events()
    out: List[Dict[str, Any]] = []
    for event in rows:
        if event.get("actor") != actor:
            continue
        ts = _parse_ts(event.get("ts"))
        if ts is None:
            continue
        if start and ts < start:
            continue
        if end and ts > end:
            continue
        out.append(event)
    out.sort(key=lambda e: str(e.get("ts") or ""), reverse=True)
    return out[: max(1, min(int(limit or 200), 500))]
