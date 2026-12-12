# -*- coding: utf-8 -*-
"""Worker 包域（Pi 运行时声明式扩展包模型）：Controller 代理。

背景：Pi 运行时的「扩展」= pi CLI 声明式包（baked-in 镜像内置层 +
``$PI_CODING_AGENT_DIR/settings.json`` 的 ``.packages[]`` 声明层）。worker
容器内的 bridge 管理面（``/v1/packages`` GET 读栈 + install/remove/update
写）已就绪；Controller 的 ``WorkerPackages`` handler（读面原样透传 /
写面状态码+body 原样透传 / pi-only 运行时门控 / 凭证不可用统一 503）
代理该管理面。本域 = Controller REST 之上的 workbench 薄代理：

- GET  ``/workers/{worker}/packages``        → 读栈（字段直传）
- POST ``/workers/{worker}/packages/install`` → ``{source}``（必填非空）
- POST ``/workers/{worker}/packages/remove``  → ``{source}``（栈中声明形）
- POST ``/workers/{worker}/packages/update``  → 无参（worker 全量更新）

诚实降级（任务书口径，读路径）：
- Controller 404（旧版本未注册该端点）→ HTTP 200
  available=false reason=controller_too_old。
- 无本地 controller token → HTTP 200
  available=false reason=no_token（不拨号）。
- 其他错误：401/403 等 4xx → 状态码透传 + 简短原因；5xx → 502
  映射（同插件面模板，Controller 内部错误对 workbench = 不可用）。

写路径：无 token / Controller 404 → HTTP 502 + 简短原因（动作不能静默
降级成「读不到」）；Controller 透传的 worker 契约状态码（400/403/502/
503/504）原样透传 + 从 body 的 error/message 字段取 detail（worker 侧
契约状态码是有意义的，非故障）。

安全：worker 名正则门控后才进 controller 路径（零注入面）；source 值
原样透传（白名单单一裁决点在 worker 侧 bridge packagePolicy，workbench
不重复判定）；走 router 共享 _ctl_json（ordered 地址 failover）。
"""
from __future__ import annotations

import re
from typing import Any, Dict

from fastapi import APIRouter, Body, HTTPException

from .. import config as config_mod
from ..router import _ctl_json, _token_or_none

_NAME_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,62}$")


def _packages_list(data: Any) -> list:
    """读响应拆壳：worker 契约对象带 packages 列表 → 取该列表；
    其他形态 → 空列表（不伪造条目）。非 dict 条目跳过。"""
    if isinstance(data, dict):
        v = data.get("packages")
        if isinstance(v, list):
            data = v
    if not isinstance(data, list):
        return []
    return [e for e in data if isinstance(e, dict)]


def _detail_of(st: int, data: Any) -> str:
    """非 2xx body 的简短原因：优先 body 的 error/message 字段（worker
    契约对象形如 {"ok": false, "error": "source_not_allowed"}），
    否则回退到 HTTP 状态描述。"""
    if isinstance(data, dict):
        for k in ("error", "message"):
            v = data.get(k)
            if isinstance(v, str) and v.strip():
                return v.strip()[:200]
    return f"Controller 返回 HTTP {st}"


def _check_name(worker: str) -> str:
    worker = (worker or "").strip()
    if not _NAME_RE.match(worker):
        raise HTTPException(status_code=400, detail="worker 名称非法")
    return worker


def _require_token() -> str:
    token = _token_or_none(config_mod.load_config())
    if not token:
        raise HTTPException(
            status_code=502,
            detail="未配置 controller 凭据，无法执行包操作")
    return token


async def _write_pass_through(
        worker: str, action: str, body: Dict[str, Any], token: str):
    """写操作共用：透传 Controller/worker 的状态码 + body。

    Controller 侧 404（旧版本未注册该端点）对动作语义 = 不可用 → 502 +
    版本提示；worker 契约状态码（400/403/502/503/504）原样透传。
    """
    st, data, _text = await _ctl_json(
        "POST", f"/api/v1/workers/{worker}/packages/{action}", token,
        json_body=body)
    if st == 0:
        raise HTTPException(
            status_code=502, detail="Controller 不可达（无可用地址或拨号失败）")
    if st == 404:
        raise HTTPException(
            status_code=502,
            detail="当前 controller 版本不支持 worker 包管理")
    if st != 200:
        raise HTTPException(status_code=st, detail=_detail_of(st, data))
    return {"worker": worker, **(data if isinstance(data, dict) else {})}


def build_worker_packages_router() -> APIRouter:
    router = APIRouter()

    @router.get("/workers/{worker}/packages")
    async def worker_packages(worker: str) -> Dict[str, Any]:
        """Pi worker 已声明/内置的扩展包栈（Controller 只读代理，
        字段直传无脱敏——包条目无凭据）。"""
        worker = _check_name(worker)
        token = _token_or_none(config_mod.load_config())
        if not token:
            return {"available": False, "worker": worker,
                    "reason": "no_token"}
        st, data, _text = await _ctl_json(
            "GET", f"/api/v1/workers/{worker}/packages", token)
        if st == 404:
            return {"available": False, "worker": worker,
                    "reason": "controller_too_old"}
        if st == 200:
            return {"available": True, "worker": worker,
                    "packages": _packages_list(data)}
        if st == 0:
            raise HTTPException(
                status_code=502, detail="Controller 不可达（无可用地址或拨号失败）")
        if st >= 500:
            raise HTTPException(
                status_code=502, detail=f"Controller 内部错误（HTTP {st}）")
        # 401/403 及其他 4xx：透传状态码 + 简短原因。
        raise HTTPException(status_code=st, detail=_detail_of(st, data))

    @router.post("/workers/{worker}/packages/install")
    async def worker_packages_install(
            worker: str,
            payload: Dict[str, Any] = Body(default={})):
        """安装声明式扩展包（body {"source": ...}）。"""
        worker = _check_name(worker)
        token = _require_token()
        return await _write_pass_through(worker, "install", payload, token)

    @router.post("/workers/{worker}/packages/remove")
    async def worker_packages_remove(
            worker: str,
            payload: Dict[str, Any] = Body(default={})):
        """移除已声明的扩展包（source = 栈中显示的声明形）。"""
        worker = _check_name(worker)
        token = _require_token()
        return await _write_pass_through(worker, "remove", payload, token)

    @router.post("/workers/{worker}/packages/update")
    async def worker_packages_update(worker: str) -> Dict[str, Any]:
        """全量更新已声明的扩展包（无参）。"""
        worker = _check_name(worker)
        token = _require_token()
        return await _write_pass_through(worker, "update", {}, token)

    @router.post("/workers/{worker}/packages/enable")
    async def worker_packages_enable(
            worker: str,
            payload: Dict[str, Any] = Body(default={})):
        """启用已声明扩展包（body {"source": ...}；重写 settings.json 声明）。"""
        worker = _check_name(worker)
        token = _require_token()
        return await _write_pass_through(worker, "enable", payload, token)

    @router.post("/workers/{worker}/packages/disable")
    async def worker_packages_disable(
            worker: str,
            payload: Dict[str, Any] = Body(default={})):
        """停用已声明扩展包（移除声明、文件保留不加载）。"""
        worker = _check_name(worker)
        token = _require_token()
        return await _write_pass_through(worker, "disable", payload, token)

    return router
