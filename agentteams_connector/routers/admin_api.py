# -*- coding: utf-8 -*-
"""入口管理域（Controller 1.3.0+ 管理端点）：管理员密码轮换 + 入口 LAN HTTPS。

- GET/POST /admin/password     → Controller `/api/v1/admin/password`
- GET/POST /admin/entry-tls    → Controller `/api/v1/admin/entry-tls`

只做两件事：把 Controller 的响应原样回给设置页；密码轮换成功且本地入口
账号就是被轮换的管理员账号时，同步更新本地保存的 `admin_password` 并重登
（旧 token 可能随轮换失效）。入口 LAN HTTPS 仅在 Controller 开启
`AGENTTEAMS_PORT_HTTPS` 时注册（404 → available=false，前端显形「未启用」）。
"""
from __future__ import annotations

import asyncio
from typing import Any, Dict, Optional

from fastapi import APIRouter, HTTPException, Request

from .. import config as config_mod
from .. import controller_auth
from ..dial_gate import GatedAsyncClient


def _error_text(res: Dict[str, Any]) -> str:
    data = res.get("data")
    if isinstance(data, dict):
        for key in ("message", "error", "detail"):
            val = data.get(key)
            if val:
                return str(val)
    return str(res.get("error") or f"HTTP {res.get('status')}")


async def _controller_call(
    cfg: Dict[str, Any], method: str, path: str, json_body: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """带 Matrix/Controller 凭据调用 Controller 管理端点（逐地址降级）。"""
    from ..router import _headers_for, _ordered_addresses  # noqa: PLC0415

    try:
        token, _source = controller_auth.preferred_controller_token(cfg)
    except Exception as exc:  # noqa: BLE001 - 凭据错误如实返回
        return {"ok": False, "status": 0, "error": str(exc)}
    if not token:
        return {"ok": False, "status": 0, "error": "未登录（缺少 Controller 凭据）"}
    urls = _ordered_addresses(cfg, "controller")
    if not urls:
        return {"ok": False, "status": 0, "error": "未配置 Controller 地址"}
    last = ""
    last_status = 0
    for base in urls:
        headers = _headers_for(
            cfg,
            "controller",
            base,
            {"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        )
        try:
            async with GatedAsyncClient(timeout=15.0, verify=False) as client:
                if method == "POST":
                    resp = await client.post(
                        f"{base}{path}", headers=headers, json=json_body or {}
                    )
                else:
                    resp = await client.get(f"{base}{path}", headers=headers)
        except Exception as exc:  # noqa: BLE001 - 逐地址降级
            last = type(exc).__name__
            continue
        data: Any = None
        try:
            data = resp.json()
        except Exception:  # noqa: BLE001 - 204/非 JSON
            data = None
        if resp.status_code in (404, 405, 501):
            # 旧 Controller 无该端点：继续试下一个地址（同一版本通常一致）。
            last = f"HTTP {resp.status_code}"
            last_status = resp.status_code
            continue
        return {
            "ok": resp.status_code in (200, 201, 204),
            "status": resp.status_code,
            "data": data,
        }
    return {
        "ok": False,
        "status": last_status,
        "error": last or "Controller 不可达",
    }


async def _login_legacy_matrix(
    cfg: Dict[str, Any], username: str, password: str
) -> Dict[str, Any]:
    """Log in with the saved account after a password change when the
    deployment uses legacy multi-address mode (entry_auth only handles the
    single-entry slot). Updates matrix.* on success."""
    from .. import matrix_client  # noqa: PLC0415

    homes = [
        str(url).strip().rstrip("/")
        for url in (cfg.get("matrix_homeservers") or [])
        if str(url).strip()
    ]
    last_error = "未配置 Matrix 地址"
    for hs in homes:
        try:
            data = await asyncio.to_thread(matrix_client.login, hs, username, password)
        except matrix_client.MatrixError as exc:
            last_error = str(exc)
            break
        except Exception as exc:  # noqa: BLE001 - try the next homeserver
            last_error = type(exc).__name__
            continue
        merged = config_mod.update_config(
            {
                "matrix": {
                    "user_id": data.get("user_id", ""),
                    "access_token": data.get("access_token", ""),
                    "device_id": data.get("device_id", ""),
                }
            },
            source="self password relogin",
        )
        from .. import router as router_mod  # noqa: PLC0415

        router_mod.invalidate_data_caches("self.password")
        controller_auth.invalidate_controller_auth_cache()
        try:
            from .. import sync_watcher  # noqa: PLC0415

            await sync_watcher.restart("self.password")
        except Exception:  # noqa: BLE001 - token is already persisted
            pass
        return {"ok": True, "logged_in": True, "user_id": data.get("user_id", "")}
    return {"ok": False, "error": last_error}

def build_admin_router() -> APIRouter:
    router = APIRouter()

    @router.get("/admin/password")
    async def get_admin_password() -> Dict[str, Any]:
        """Controller 管理员密码轮换能力（GET）。"""
        cfg = await asyncio.to_thread(config_mod.load_config)
        res = await _controller_call(cfg, "GET", "/api/v1/admin/password")
        if res.get("status") == 404:
            return {"available": False, "reason": "endpoint_not_found"}
        if not res.get("ok"):
            return {
                "available": False,
                "reason": f"http_{res.get('status')}",
                "error": _error_text(res),
            }
        data = res.get("data")
        out: Dict[str, Any] = data if isinstance(data, dict) else {}
        out.setdefault("available", True)
        return out

    @router.post("/admin/password")
    async def change_admin_password(request: Request) -> Dict[str, Any]:
        """轮换 Controller 管理员密码；成功且本地入口账号同一账号则同步本地凭据。"""
        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="请求体不是合法 JSON")
        if not isinstance(body, dict):
            raise HTTPException(status_code=400, detail="请求体必须是 JSON 对象")
        current = str(body.get("currentPassword") or "")
        new_password = str(body.get("newPassword") or "")
        if not current or not new_password:
            raise HTTPException(status_code=400, detail="请填写当前密码和新密码")
        if current == new_password:
            raise HTTPException(status_code=400, detail="新密码不能与当前密码相同")
        if len(new_password) < 8 or len(new_password) > 128:
            raise HTTPException(status_code=400, detail="新密码需为 8–128 个字符")
        cfg = await asyncio.to_thread(config_mod.load_config)
        info = await _controller_call(cfg, "GET", "/api/v1/admin/password")
        ctl_user = ""
        if info.get("ok") and isinstance(info.get("data"), dict):
            ctl_user = str(info["data"].get("username") or "").strip()
        res = await _controller_call(
            cfg,
            "POST",
            "/api/v1/admin/password",
            {"currentPassword": current, "newPassword": new_password},
        )
        if not res.get("ok"):
            status = int(res.get("status") or 0)
            http_status = status if 400 <= status < 600 else 502
            raise HTTPException(status_code=http_status, detail=_error_text(res))

        local_updated = False
        if ctl_user and ctl_user == str(cfg.get("admin_username") or "").strip():
            # 入口登录账号就是被轮换的管理员：同步本地密码并重登拿新 token
            # （轮换后旧会话可能失效）。
            try:
                merged = config_mod.update_config(
                    {"admin_password": new_password}, source="admin password rotation"
                )
                from .. import accounts_store  # noqa: PLC0415

                accounts_store.upsert_current(merged)
                from .. import entry_auth  # noqa: PLC0415

                await entry_auth.ensure_admin_session(merged, force=True)
                from .. import router as router_mod  # noqa: PLC0415

                router_mod.invalidate_data_caches("admin.password")
                controller_auth.invalidate_controller_auth_cache()
                local_updated = True
            except Exception as exc:  # noqa: BLE001 - 本地同步失败不掩盖 Controller 已改密
                return {
                    "ok": True,
                    "changed": True,
                    "username": ctl_user,
                    "localCredentialUpdated": False,
                    "warning": f"Controller 密码已修改，但本地凭据同步失败：{type(exc).__name__}: {exc}",
                }
        return {
            "ok": True,
            "changed": True,
            "username": ctl_user,
            "localCredentialUpdated": local_updated,
        }

    @router.post("/me/password")
    async def change_my_password(request: Request) -> Dict[str, Any]:
        """当前登录账号自助改密；成功后同步本地密码并按需重登。"""
        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="请求体不是合法 JSON")
        if not isinstance(body, dict):
            raise HTTPException(status_code=400, detail="请求体必须是 JSON 对象")
        current = str(body.get("currentPassword") or "")
        new_password = str(body.get("newPassword") or "")
        if not current or not new_password:
            raise HTTPException(status_code=400, detail="请填写当前密码和新密码")
        if current == new_password:
            raise HTTPException(status_code=400, detail="新密码不能与当前密码相同")
        if len(new_password) < 8 or len(new_password) > 128:
            raise HTTPException(status_code=400, detail="新密码需为 8–128 个字符")
        cfg = await asyncio.to_thread(config_mod.load_config)
        before = await controller_auth.probe_controller_auth(cfg)
        current_name = str(before.get("name") or "").strip()
        res = await _controller_call(
            cfg,
            "POST",
            "/api/v1/me/password",
            {"currentPassword": current, "newPassword": new_password},
        )
        if not res.get("ok"):
            status = int(res.get("status") or 0)
            http_status = status if 400 <= status < 600 else 502
            raise HTTPException(status_code=http_status, detail=_error_text(res))

        local_updated = False
        warning = ""
        if current_name and current_name == str(cfg.get("admin_username") or "").strip():
            try:
                merged = config_mod.update_config(
                    {"admin_password": new_password}, source="self password change"
                )
                from .. import accounts_store  # noqa: PLC0415

                accounts_store.upsert_current(merged)
                from .. import entry_auth  # noqa: PLC0415

                login = await entry_auth.ensure_admin_session(merged, force=True)
                if not login.get("ok") and login.get("skipped"):
                    login = await _login_legacy_matrix(merged, current_name, new_password)
                local_updated = True
                if not login.get("ok"):
                    warning = "密码已修改，但本地入口自动重新登录失败：请用新密码重新登录。"
                from .. import router as router_mod  # noqa: PLC0415

                router_mod.invalidate_data_caches("self.password")
                controller_auth.invalidate_controller_auth_cache()
            except Exception as exc:  # noqa: BLE001
                warning = f"密码已修改，但本地密码同步/重登失败：{type(exc).__name__}: {exc}"
        return {
            "ok": True,
            "changed": True,
            "username": current_name,
            "localCredentialUpdated": local_updated,
            "warning": warning,
        }

    @router.get("/admin/entry-tls")
    async def get_entry_tls() -> Dict[str, Any]:
        """入口 LAN HTTPS 证书状态（未启用 LAN HTTPS 的部署 404 → available=false）。"""
        cfg = await asyncio.to_thread(config_mod.load_config)
        res = await _controller_call(cfg, "GET", "/api/v1/admin/entry-tls")
        if res.get("status") == 404:
            return {"available": False, "reason": "not_enabled"}
        if not res.get("ok"):
            return {
                "available": False,
                "reason": f"http_{res.get('status')}",
                "error": _error_text(res),
            }
        data = res.get("data")
        out: Dict[str, Any] = data if isinstance(data, dict) else {}
        out["available"] = True
        return out

    @router.post("/admin/entry-tls")
    async def set_entry_tls(request: Request) -> Dict[str, Any]:
        """生成/上传入口 LAN HTTPS 证书（POST 透传 Controller）。"""
        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="请求体不是合法 JSON")
        if not isinstance(body, dict):
            raise HTTPException(status_code=400, detail="请求体必须是 JSON 对象")
        ip = str(body.get("ip") or "").strip()
        if not ip:
            raise HTTPException(status_code=400, detail="请填写入口 IP")
        generate = bool(body.get("generate"))
        payload: Dict[str, Any] = {"ip": ip, "generate": generate}
        if not generate:
            cert = str(body.get("certificate") or "")
            key = str(body.get("privateKey") or "")
            if not cert or not key:
                raise HTTPException(status_code=400, detail="上传证书需同时填写证书和私钥")
            payload["certificate"] = cert
            payload["privateKey"] = key
        cfg = await asyncio.to_thread(config_mod.load_config)
        res = await _controller_call(cfg, "POST", "/api/v1/admin/entry-tls", payload)
        if not res.get("ok"):
            status = int(res.get("status") or 0)
            http_status = status if 400 <= status < 600 else 502
            raise HTTPException(status_code=http_status, detail=_error_text(res))
        data = res.get("data")
        out: Dict[str, Any] = data if isinstance(data, dict) else {}
        out["available"] = True
        return out

    return router
