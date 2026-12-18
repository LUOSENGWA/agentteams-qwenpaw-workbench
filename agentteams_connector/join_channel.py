# -*- coding: utf-8 -*-
"""Apply external-agent join credentials to the host agent's Matrix channel.

The host QwenPaw agent owns its Matrix channel configuration
(``agent.json`` -> ``channels.matrix``).  An external-agent join exchange
returns a Matrix account for that agent; this module is the single bridge
from the local binding to the host configuration API, so the local agent
reconnects with the bound identity instead of keeping the credentials only
in the binding file.

The host API is loaded lazily: importing this package outside QwenPaw (for
example in unit tests) must remain safe.
"""
from __future__ import annotations

import logging
from typing import Any, Dict, Optional

logger = logging.getLogger("agentteams_connector.join_channel")

_CHANNEL_IDENTITY_FIELDS = (
    "homeserver",
    "user_id",
    "access_token",
    "password",
)


def _load_host_api() -> Dict[str, Any]:
    """Return the QwenPaw config API used to edit an agent channel."""
    from qwenpaw.config.config import (  # type: ignore[import-not-found]
        ChannelConfig,
        MatrixConfig,
        load_agent_config,
        save_agent_config,
    )
    from qwenpaw.config.utils import load_config  # type: ignore[import-not-found]

    return {
        "ChannelConfig": ChannelConfig,
        "MatrixConfig": MatrixConfig,
        "load_agent_config": load_agent_config,
        "save_agent_config": save_agent_config,
        "load_config": load_config,
    }


def _resolve_agent_id(api: Dict[str, Any], agent_id: Optional[str]) -> str:
    """Resolve the target agent: explicit id, then the host's active agent."""
    explicit = str(agent_id or "").strip()
    if explicit:
        return explicit
    try:
        config = api["load_config"]()
        agents = getattr(config, "agents", None)
        active = str(getattr(agents, "active_agent", "") or "").strip()
    except Exception:  # noqa: BLE001 - degraded to "unknown target"
        return ""
    return active or "default"


def resolve_agent_id(agent_id: Optional[str] = None) -> str:
    """Public helper used to persist which agent the binding was applied to."""
    explicit = str(agent_id or "").strip()
    if explicit:
        return explicit
    try:
        api = _load_host_api()
    except Exception:  # noqa: BLE001 - host API is optional in isolation
        return ""
    return _resolve_agent_id(api, None)


def _credential_values(matrix: Any) -> Dict[str, str]:
    if not isinstance(matrix, dict):
        return {}
    return {
        "homeserver": str(
            matrix.get("homeserverUrl") or matrix.get("homeserver") or ""
        ).strip(),
        "user_id": str(
            matrix.get("userId") or matrix.get("user_id") or ""
        ).strip(),
        "access_token": str(
            matrix.get("accessToken") or matrix.get("access_token") or ""
        ).strip(),
        "password": str(matrix.get("password") or ""),
    }


def _set_fields(target: Any, fields: Dict[str, Any]) -> None:
    if isinstance(target, dict):
        target.update(fields)
        return
    for key, value in fields.items():
        setattr(target, key, value)


def _matrix_channel(api: Dict[str, Any], agent_config: Any) -> Any:
    channels = getattr(agent_config, "channels", None)
    if channels is None:
        channels = api["ChannelConfig"]()
        setattr(agent_config, "channels", channels)
    matrix_config = getattr(channels, "matrix", None)
    if matrix_config is None:
        matrix_config = api["MatrixConfig"]()
        setattr(channels, "matrix", matrix_config)
    return matrix_config


def apply_matrix_credentials(
    matrix: Any,
    *,
    agent_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Write exchanged Matrix credentials into the local agent's channel.

    Returns a small, secret-free result dictionary for API/slash summaries.
    The binding itself is intentionally left to ``join_api``; this module
    only owns the host channel side.
    """
    creds = _credential_values(matrix)
    if not creds.get("homeserver") or not creds.get("user_id") or not (
        creds.get("access_token") or creds.get("password")
    ):
        logger.warning("join channel apply skipped: incomplete Matrix credentials")
        return {"applied": False, "reason": "incomplete_credentials"}

    try:
        api = _load_host_api()
    except Exception as exc:  # noqa: BLE001 - host API is optional in isolation
        logger.warning(
            "join channel apply skipped: qwenpaw config API unavailable (%s)",
            type(exc).__name__,
        )
        return {"applied": False, "reason": "host_unavailable"}

    target = _resolve_agent_id(api, agent_id)
    if not target:
        logger.warning("join channel apply skipped: no local agent id")
        return {"applied": False, "reason": "agent_unavailable"}

    try:
        agent_config = api["load_agent_config"](target)
        matrix_config = _matrix_channel(api, agent_config)
        _set_fields(
            matrix_config,
            {
                "homeserver": creds["homeserver"].rstrip("/"),
                "user_id": creds["user_id"],
                "access_token": creds["access_token"],
                "password": creds["password"],
                "enabled": True,
            },
        )
        api["save_agent_config"](target, agent_config)
    except Exception as exc:  # noqa: BLE001 - do not leak config/validation values
        logger.warning(
            "join channel apply failed: agent=%s error=%s",
            target,
            type(exc).__name__,
        )
        return {
            "applied": False,
            "agentId": target,
            "reason": "config_write_failed",
        }

    logger.info(
        "join channel applied: agent=%s user=%s", target, creds["user_id"]
    )
    return {"applied": True, "agentId": target}


def clear_matrix_channel(
    *,
    agent_id: Optional[str] = None,
    expected_user_id: str = "",
) -> Dict[str, Any]:
    """Remove a previously applied binding identity from the host channel.

    ``expected_user_id`` guards against clearing a channel that was later
    configured for a different Matrix account.
    """
    if not expected_user_id:
        return {"cleared": False, "reason": "missing_bound_identity"}

    try:
        api = _load_host_api()
    except Exception as exc:  # noqa: BLE001 - host API is optional in isolation
        logger.warning(
            "join channel clear skipped: qwenpaw config API unavailable (%s)",
            type(exc).__name__,
        )
        return {"cleared": False, "reason": "host_unavailable"}

    target = _resolve_agent_id(api, agent_id)
    if not target:
        return {"cleared": False, "reason": "agent_unavailable"}

    try:
        agent_config = api["load_agent_config"](target)
        channels = getattr(agent_config, "channels", None)
        matrix_config = getattr(channels, "matrix", None) if channels else None
        if matrix_config is None:
            return {
                "cleared": True,
                "agentId": target,
                "reason": "channel_missing",
            }
        current_user_id = str(getattr(matrix_config, "user_id", "") or "")
        if current_user_id and current_user_id != expected_user_id:
            logger.info(
                "join channel clear skipped: agent=%s channel belongs to another user",
                target,
            )
            return {
                "cleared": False,
                "agentId": target,
                "reason": "channel_changed",
            }
        _set_fields(
            matrix_config,
            {field: "" for field in _CHANNEL_IDENTITY_FIELDS},
        )
        _set_fields(matrix_config, {"enabled": False})
        api["save_agent_config"](target, agent_config)
    except Exception as exc:  # noqa: BLE001 - do not leak config/validation values
        logger.warning(
            "join channel clear failed: agent=%s error=%s",
            target,
            type(exc).__name__,
        )
        return {
            "cleared": False,
            "agentId": target,
            "reason": "config_write_failed",
        }

    logger.info("join channel cleared: agent=%s", target)
    return {"cleared": True, "agentId": target}
