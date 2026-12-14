# -*- coding: utf-8 -*-
"""Worker DSH 插件域（deepseek-harness 运行时 profile 插件通道）：Controller 代理。

背景：DSH（DeepSeek Harness）运行时的「扩展」= headless profile 里安装的
插件（DSH_HOME/profiles/headless 下 pnpm add/remove）。worker 侧没有管理
面（headless profile startup-only，无 worker 侧 bridge 管理端口）；Controller
通过容器内执行 ``dsh plugin`` CLI（embedded-only）+ Stop/Start 应用重启来
管理，异步执行（POST → 202 + task_id → 轮询状态）。本域 = Controller REST
之上的 workbench 薄代理，诚实降级纪律同包域（worker_packages_api）：

- GET  ``/workers/{worker}/dsh-plugins``
       → profile 库存（initialized/plugins/bundles/patchLayer 字段直传）
- POST ``/workers/{worker}/dsh-plugins/operations``
       → ``{action: "install"|"remove", spec?|package?}`` → 202 + {task_id,...}
- GET  ``/workers/{worker}/dsh-plugins/{plugin}``
       → 单插件详情（当前 loader patch 条目 + configSchema + manifest/interfaces）
- PUT  ``/workers/{worker}/dsh-plugins/config``
       → ``{plugin, config}`` 写 loader patch 配置（headless 下次启动生效）
- GET  ``/workers/{worker}/dsh-plugins/operations/{task_id}``
       → 任务状态（running/restarting/done/failed + exitCode + output 尾）

诚实降级（库存读路径，同包域口径）：
- Controller 404（旧版本未注册该端点）→ 200 available=false
  reason=controller_too_old。
- 无本地 controller token → 200 available=false reason=no_token（不拨号）。
- 401/403 等 4xx → 状态码透传 + 简短原因；5xx → 502 映射；
  传输全败（st=0）→ 502。

写路径：无 token / Controller 404 → 502 + 版本提示（动作不能静默降级）；
Controller 返回的 400/403/404/409/5xx 状态码原样透传 + detail。

任务状态读路径：Controller 404 在此有两义（任务不存在/跨 worker 探测 =
反探测语义；旧版本无该端点），workbench 无法区分 → 原样透传 404 + 说明
detail（前端轮询按「任务已过期或版本不支持」展示）。

安全：worker 名正则门控后才进 controller 路径（零注入面）；task_id 路径段
按 Controller 生成格式严格校验（base32 HexEncoding 无填充 = 13 位
[a-v2-7]；rand 失败兜底形 t<unix-nano>）防路径注入；body 字段
（action/spec/package）由 Controller 端白名单裁决（spec 字符 allow-list +
install→pnpm add 动词映射），workbench 不重复判定。走 router 共享
_ctl_json（ordered 地址 failover）。
"""
from __future__ import annotations

import re
from typing import Any, Dict

from fastapi import APIRouter, Body, HTTPException

from .. import config as config_mod
from ..router import _ctl_json, _token_or_none

_NAME_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,62}$")
# Controller newDshPluginTaskID：base32.HexEncoding（字母 a-v + 数字
# 2-7，RFC 4648 hex base32）编码 8 随机字节、无填充 = 恒 13 位；
# crypto/rand 失败的兜底形 = "t" + unix 纳秒。
_TASK_ID_RE = re.compile(r"^[a-v2-7]{13}$|^t\d{1,30}$")


def _detail_of(st: int, data: Any) -> str:
    """非 2xx body 的简短原因：优先 body 的 detail/error/message 字段，
    否则回退到 HTTP 状态描述。"""
    if isinstance(data, dict):
        for k in ("detail", "error", "message"):
            v = data.get(k)
            if isinstance(v, str) and v.strip():
                return v.strip()[:200]
    return f"Controller 返回 HTTP {st}"


def _check_name(worker: str) -> str:
    worker = (worker or "").strip()
    if not _NAME_RE.match(worker):
        raise HTTPException(status_code=400, detail="worker 名称非法")
    return worker


def _check_task_id(task_id: str) -> str:
    task_id = (task_id or "").strip()
    if not _TASK_ID_RE.match(task_id):
        raise HTTPException(status_code=400, detail="task_id 格式非法")
    return task_id


# 插件 = npm 包名（scoped 或 unscoped，小写）；与 Controller dshPluginNamePattern 同源。
_PLUGIN_RE = re.compile(r"^(?:@[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*/)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*$")


def _check_plugin(plugin: str) -> str:
    plugin = (plugin or "").strip()
    if not _PLUGIN_RE.match(plugin):
        raise HTTPException(status_code=400, detail="插件名称非法")
    return plugin

def _require_token() -> str:
    token = _token_or_none(config_mod.load_config())
    if not token:
        raise HTTPException(
            status_code=502,
            detail="未配置 controller 凭据，无法执行 DSH 插件操作")
    return token


def build_worker_dsh_plugins_router() -> APIRouter:
    router = APIRouter()

    @router.get("/workers/{worker}/dsh-schema")
    async def worker_dsh_schema(worker: str) -> Dict[str, Any]:
        """DSH profile 配置 schema（Controller 只读代理；raw JSON Schema
        + sha256，不返回 composed config 值）。"""
        worker = _check_name(worker)
        token = _token_or_none(config_mod.load_config())
        if not token:
            return {"available": False, "worker": worker, "reason": "no_token"}
        st, data, _text = await _ctl_json(
            "GET", f"/api/v1/workers/{worker}/dsh-schema", token)
        if st == 404:
            return {"available": False, "worker": worker,
                    "reason": "controller_too_old"}
        if st == 200:
            return {"available": True, "worker": worker,
                    **(data if isinstance(data, dict) else {})}
        if st == 0:
            raise HTTPException(
                status_code=502,
                detail="Controller 不可达（无可用地址或拨号失败）")
        if st >= 500:
            raise HTTPException(
                status_code=502, detail=f"Controller 内部错误（HTTP {st}）")
        raise HTTPException(status_code=st, detail=_detail_of(st, data))

    @router.get("/workers/{worker}/dsh-plugins")
    async def worker_dsh_plugins(worker: str) -> Dict[str, Any]:
        """DSH worker profile 插件库存（Controller 只读代理，字段直传
        无脱敏——库存条目无凭据）。"""
        worker = _check_name(worker)
        token = _token_or_none(config_mod.load_config())
        if not token:
            return {"available": False, "worker": worker,
                    "reason": "no_token"}
        st, data, _text = await _ctl_json(
            "GET", f"/api/v1/workers/{worker}/dsh-plugins", token)
        if st == 404:
            return {"available": False, "worker": worker,
                    "reason": "controller_too_old"}
        if st == 200:
            return {"available": True, "worker": worker,
                    **(data if isinstance(data, dict) else {})}
        if st == 0:
            raise HTTPException(
                status_code=502,
                detail="Controller 不可达（无可用地址或拨号失败）")
        if st >= 500:
            raise HTTPException(
                status_code=502, detail=f"Controller 内部错误（HTTP {st}）")
        # 401/403 及其他 4xx：透传状态码 + 简短原因。
        raise HTTPException(status_code=st, detail=_detail_of(st, data))

    # 成功契约 = Controller 202（异步任务已受理）；FastAPI 默认回 200，
    # 故路由声明显式 status_code=202（HTTPException 路径不受影响）。
    @router.post("/workers/{worker}/dsh-plugins/operations", status_code=202)
    async def worker_dsh_plugins_operation(
            worker: str,
            payload: Dict[str, Any] = Body(default={})):
        """提交异步操作（body {action, spec|package}）→ Controller 202 +
        {task_id, ...}。操作在 worker 容器内执行 dsh plugin CLI +
        成功后 Stop/Start 应用重启。"""
        worker = _check_name(worker)
        token = _require_token()
        st, data, _text = await _ctl_json(
            "POST", f"/api/v1/workers/{worker}/dsh-plugins/operations",
            token, json_body=payload)
        if st == 0:
            raise HTTPException(
                status_code=502,
                detail="Controller 不可达（无可用地址或拨号失败）")
        if st == 404:
            raise HTTPException(
                status_code=502,
                detail="当前 controller 版本不支持 DSH 插件管理")
        if st != 202:
            raise HTTPException(status_code=st, detail=_detail_of(st, data))
        return {"worker": worker,
                **(data if isinstance(data, dict) else {})}

    @router.get("/workers/{worker}/dsh-plugins/operations/{task_id}")
    async def worker_dsh_plugins_task(
            worker: str, task_id: str) -> Dict[str, Any]:
        """查询异步操作状态（轮询面；任务 2h TTL 过期后 Controller
        返回 404 = 任务不存在）。"""
        worker = _check_name(worker)
        task_id = _check_task_id(task_id)
        token = _token_or_none(config_mod.load_config())
        if not token:
            return {"available": False, "worker": worker,
                    "reason": "no_token"}
        st, data, _text = await _ctl_json(
            "GET",
            f"/api/v1/workers/{worker}/dsh-plugins/operations/{task_id}",
            token)
        if st == 0:
            raise HTTPException(
                status_code=502,
                detail="Controller 不可达（无可用地址或拨号失败）")
        if st == 404:
            # 两义透传：任务不存在（含跨 worker 反探测 / TTL 过期）或
            # 旧版本 controller 无该端点。
            raise HTTPException(
                status_code=404,
                detail="任务不存在（已过期或 controller 版本不支持）")
        if st != 200:
            raise HTTPException(status_code=st, detail=_detail_of(st, data))
        return {"worker": worker,
                **(data if isinstance(data, dict) else {})}

    @router.get("/workers/{worker}/dsh-plugins/{plugin}")
    async def worker_dsh_plugin_detail(
            worker: str, plugin: str) -> Dict[str, Any]:
        """单插件详情（当前 loader patch 条目 + configSchema + manifest/interfaces）。
        Controller 只读代理；插件名按 npm 包名门控。"""
        worker = _check_name(worker)
        plugin = _check_plugin(plugin)
        token = _token_or_none(config_mod.load_config())
        if not token:
            raise HTTPException(status_code=502, detail="未配置 controller 凭据")
        st, data, _text = await _ctl_json(
            "GET", f"/api/v1/workers/{worker}/dsh-plugins/{plugin}", token)
        if st == 0:
            raise HTTPException(
                status_code=502,
                detail="Controller 不可达（无可用地址或拨号失败）")
        if st != 200:
            raise HTTPException(status_code=st, detail=_detail_of(st, data))
        return data if isinstance(data, dict) else {"plugin": plugin}

    @router.put("/workers/{worker}/dsh-plugins/config")
    async def worker_dsh_plugin_config(
            worker: str,
            payload: Dict[str, Any] = Body(default={})) -> Dict[str, Any]:
        """写插件 loader patch 配置（body {plugin, config}）。headless profile
        在下次 DSH 进程启动时加载，Controller 响应含 restartRequired。"""
        worker = _check_name(worker)
        plugin = _check_plugin(str(payload.get("plugin") or ""))
        config = payload.get("config")
        if not isinstance(config, dict):
            raise HTTPException(status_code=400, detail="config 必须是 JSON 对象")
        token = _require_token()
        st, data, _text = await _ctl_json(
            "PUT", f"/api/v1/workers/{worker}/dsh-plugins/config",
            token, json_body={"plugin": plugin, "config": config})
        if st == 0:
            raise HTTPException(
                status_code=502,
                detail="Controller 不可达（无可用地址或拨号失败）")
        if st == 404:
            raise HTTPException(
                status_code=502,
                detail="当前 controller 版本不支持 DSH 插件配置写入")
        if st != 200:
            raise HTTPException(
                status_code=st if st < 500 else 502,
                detail=_detail_of(st, data))
        return {"worker": worker,
                **(data if isinstance(data, dict) else {})}

    @router.get("/workers/{worker}/dsh-config-surface")
    async def worker_dsh_config_surface(worker: str) -> Dict[str, Any]:
        """DSH 动态 entry-config surface（Controller 只读代理）：loader entry
        库存 + 白名单可写 entry 的字段/默认值/类型 + inventory_hash。"""
        worker = _check_name(worker)
        token = _token_or_none(config_mod.load_config())
        if not token:
            return {"available": False, "worker": worker, "reason": "no_token"}
        st, data, _text = await _ctl_json(
            "GET", f"/api/v1/workers/{worker}/dsh-config-surface", token)
        if st == 404:
            return {"available": False, "worker": worker,
                    "reason": "controller_too_old"}
        if st == 200:
            return {"available": True, "worker": worker,
                    **(data if isinstance(data, dict) else {})}
        if st == 0:
            raise HTTPException(
                status_code=502,
                detail="Controller 不可达（无可用地址或拨号失败）")
        if st >= 500:
            raise HTTPException(
                status_code=502, detail=f"Controller 内部错误（HTTP {st}）")
        raise HTTPException(status_code=st, detail=_detail_of(st, data))

    @router.put("/workers/{worker}/dsh-config-surface")
    async def worker_dsh_entry_config(
            worker: str,
            payload: Dict[str, Any] = Body(default={})) -> Dict[str, Any]:
        """写 DSH entry loader patch 配置（body {id, config}；headless 下次启动生效）。"""
        worker = _check_name(worker)
        entry_id = _check_plugin(str(payload.get("id") or ""))
        config = payload.get("config")
        if not isinstance(config, dict):
            raise HTTPException(status_code=400, detail="config 必须是 JSON 对象")
        token = _require_token()
        st, data, _text = await _ctl_json(
            "PUT", f"/api/v1/workers/{worker}/dsh-config-surface",
            token, json_body={"id": entry_id, "config": config})
        if st == 0:
            raise HTTPException(
                status_code=502,
                detail="Controller 不可达（无可用地址或拨号失败）")
        if st == 404:
            raise HTTPException(
                status_code=502,
                detail="当前 controller 版本不支持 DSH entry 配置写入")
        if st != 200:
            raise HTTPException(
                status_code=st if st < 500 else 502,
                detail=_detail_of(st, data))
        return {"worker": worker,
                **(data if isinstance(data, dict) else {})}
    return router
