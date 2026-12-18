# -*- coding: utf-8 -*-
"""固定路径的安全输入（secure-input）代理。

Controller 的 secure-input 要求 ``RoleAdmin`` 且 ``MatrixUserID == recipient``。
本 BFF 始终用用户自己的 Matrix access token 拨号（不允许显式 controller
token / 保存的入口凭据替代身份），仅暴露 GET 读取与 POST submit/cancel：

- ``GET  /secure-inputs/{id}``
- ``POST /secure-inputs/{id}/submit``
- ``POST /secure-inputs/{id}/cancel``

护栏（对齐 Dashboard BFF）：
- 只接受 32 位小写十六进制 ID；不接受 query string；
- 不代理创建（create 只由 Manager/平台助手发起）；
- 不跟随 3xx；响应统一 ``Cache-Control: no-store``；
- submit/cancel JSON 体上限 12KiB，不记录内容；
- 65s 超时（Controller submit 在 detached context 里最长 60s）；
- 上游 400/401/403/409/410/413/429 原状态透传。
"""
from __future__ import annotations

import json
import re
from typing import Optional, Tuple

from fastapi import APIRouter, HTTPException, Request, Response

_ID_RE = re.compile(r"^[a-f0-9]{32}$")
_MAX_BODY_BYTES = 12 * 1024
_FORWARD_TIMEOUT_SECONDS = 65.0


def _validate_id(secure_input_id: str) -> str:
    if not _ID_RE.fullmatch(secure_input_id or ""):
        raise HTTPException(status_code=400, detail="invalid secure-input id")
    return secure_input_id


def _magic_check(secure_input_id: str, request: Request) -> None:
    # 路径校验与 query 拒绝放在同一处：代理不改变 Controller 的绑定对象。
    _validate_id(secure_input_id)
    if request.url.query:
        raise HTTPException(status_code=400, detail="query string not allowed")


def _json_body(raw: bytes) -> bytes:
    if len(raw) > _MAX_BODY_BYTES:
        raise HTTPException(status_code=413, detail="request body too large")
    try:
        parsed = json.loads(raw.decode("utf-8")) if raw else {}
    except (UnicodeDecodeError, ValueError):
        raise HTTPException(status_code=400, detail="request body must be JSON")
    if not isinstance(parsed, dict):
        raise HTTPException(status_code=400, detail="request body must be a JSON object")
    return json.dumps(parsed, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def _response_from_upstream(
    status_code: int, content: bytes, content_type: Optional[str]
) -> Response:
    if 300 <= status_code < 400:
        # 安全输入端点不允许把请求带到另一个源；Controller 也不应重定向。
        raise HTTPException(status_code=502, detail="upstream redirect blocked")
    media_type = "application/json" if "json" in (content_type or "").lower() else "text/plain"
    return Response(
        content=content,
        status_code=status_code,
        media_type=media_type,
        headers={"Cache-Control": "no-store"},
    )


async def _controller_request(
    method: str,
    path: str,
    raw_body: Optional[bytes],
) -> Response:
    """用当前 Matrix 用户的 token 直拨 Controller；不读取其它代理凭据。"""
    from .. import config as config_mod
    from .. import router as router_mod

    cfg = config_mod.load_config()
    matrix = cfg.get("matrix") or {}
    token = str(matrix.get("access_token") or "").strip()
    if not token:
        raise HTTPException(status_code=401, detail="Matrix credential required")

    base_urls = router_mod._ordered_addresses(cfg, "controller")
    if not base_urls:
        raise HTTPException(status_code=502, detail="Controller address not configured")

    headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
    if raw_body is not None:
        headers["Content-Type"] = "application/json"

    last: Optional[Tuple[int, bytes, Optional[str]]] = None
    for base in base_urls:
        url = f"{base.rstrip('/')}{path}"
        try:
            async with router_mod.GatedAsyncClient(
                timeout=_FORWARD_TIMEOUT_SECONDS, verify=False
            ) as client:
                response = await client.request(
                    method,
                    url,
                    content=raw_body,
                    headers=headers,
                )
        except Exception:  # noqa: BLE001 - 地址失败后尝试下一个控制器地址
            last = (0, b"", None)
            continue

        if response.status_code == 200:
            return _response_from_upstream(
                response.status_code,
                response.content,
                response.headers.get("content-type"),
            )
        if not router_mod.should_failover_status(response.status_code):
            return _response_from_upstream(
                response.status_code,
                response.content,
                response.headers.get("content-type"),
            )
        last = (response.status_code, response.content, response.headers.get("content-type"))

    if last and last[0]:
        return _response_from_upstream(last[0], last[1], last[2])
    raise HTTPException(status_code=502, detail="Controller unreachable")


def build_secure_input_router() -> APIRouter:
    router = APIRouter(tags=["secure-input"])

    @router.get("/secure-inputs/{secure_input_id}")
    async def get_secure_input(secure_input_id: str, request: Request) -> Response:
        _magic_check(secure_input_id, request)
        return await _controller_request(
            "GET", f"/api/v1/secure-inputs/{secure_input_id}", None
        )

    @router.post("/secure-inputs/{secure_input_id}/{action}")
    async def act_on_secure_input(
        secure_input_id: str, action: str, request: Request
    ) -> Response:
        if action not in ("submit", "cancel"):
            raise HTTPException(status_code=400, detail="unsupported secure-input action")
        _magic_check(secure_input_id, request)
        raw = _json_body(await request.body())
        return await _controller_request(
            "POST",
            f"/api/v1/secure-inputs/{secure_input_id}/{action}",
            raw,
        )

    return router
