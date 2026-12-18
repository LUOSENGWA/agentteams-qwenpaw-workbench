from __future__ import annotations

import asyncio
import json
import os

from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException, Request

from .. import config as config_mod, export_envelope, router as router_mod, selfcheck
from .. import controller_auth
from ..dial_gate import GatedAsyncClient
from ..router import (
    ConfigPatch,
    ConfigTestRequest,
    TokenValidationError,
    VerifyAdminRequest,
    VerifyEntryRequest,
    _address_list,
    _count_gateway_aliases,
    _headers_for,
    _ordered_ctl_urls,
    _pick_address,
    _pinned_map,
    _safe_refresh_effective,
    _sanitize_token,
    _validate_config_shape,
    invalidate_data_caches,
)


def _scheme_warnings(infos: List[Any]) -> List[str]:
    """解析结果 → 去重后的 warning 码（如 scheme_unresolved）。"""
    return sorted({str(i.get("warning")) for i in infos if i and i.get("warning")})


def _annotate_resolved(rows: Any, infos: List[Any]) -> None:
    """探测行 ← 协议解析结果：解析后 URL 与原输入不同时补 resolved_from。

 rows 与「非空地址条目」同序（空条目没有探测行，对应 info=None 跳过）。
 """
    live = [i for i in infos if i]
    for row, info in zip(rows or [], live):
        raw = str((info or {}).get("input") or "")
        url = str((info or {}).get("url") or "")
        if isinstance(row, dict) and raw and url and raw != url:
            row["resolved_from"] = raw


async def _resolve_address_entries(
    entries: Any, timeout: float = 3.0
) -> tuple:
    """地址条目列表 → (解析后条目, 逐条 resolve_scheme 结果)。

 无协议条目先按 https 优先探测（显式协议不覆盖、不探测），结果按
 host:port 缓存 10 分钟。条目形态（str | {url, auth?}）与凭据原样保留
 ——解析只换 url 字段，auth 不受影响。结果与 entries 下标一一对应
 （空条目→None）。
 """
    if not isinstance(entries, list):
        return entries, []

    async def _one(entry: Any) -> tuple:
        raw = config_mod.address_url(entry)
        if not raw:
            return entry, None
        info = await selfcheck.resolve_scheme(raw, timeout)
        url = str(info.get("url") or raw)
        if url == raw:
            return entry, info
        if isinstance(entry, dict):
            return {**entry, "url": url}, info
        return url, info

    results = await asyncio.gather(*[_one(e) for e in entries]) if entries else []
    return [r[0] for r in results], [r[1] for r in results]


async def _resolve_config_addresses(data: Any) -> List[str]:
    """配置 dict 内四族地址（matrix/controller/sglang/gateway）原地解析协议。

 保存/导入前统一走这里：无协议 → https 优先探测，两者都不通按 https
 落盘并回 warning（scheme_unresolved）。四族并行，互不阻塞。
 """
    if not isinstance(data, dict):
        return []
    warnings: List[str] = []
    # D41 单入口：entry_url 是单值地址，与四族列表同路径解析协议
    # （无协议 → https 优先探测；入口派生列表随后由 update_config 生成）。
    for _entry_key in ("entry_url", "entry_url_wan"):
        _entry_raw = data.get(_entry_key)
        if isinstance(_entry_raw, str) and _entry_raw.strip():
            _entry_entries, _entry_infos = await _resolve_address_entries(
                [_entry_raw.strip()]
            )
            if _entry_entries:
                data[_entry_key] = config_mod.address_url(_entry_entries[0])
            warnings.extend(_scheme_warnings(_entry_infos))
    jobs = []
    for key in ("matrix_homeservers", "controller_urls", "gateway_admin_urls"):
        if key in data:
            jobs.append((data, key))
    sglang = data.get("sglang")
    if isinstance(sglang, dict) and "urls" in sglang:
        jobs.append((sglang, "urls"))
    if not jobs:
        return sorted(set(warnings))
    results = await asyncio.gather(
        *[_resolve_address_entries(container[key]) for container, key in jobs]
    )
    for (container, key), (resolved, infos) in zip(jobs, results):
        container[key] = resolved
        warnings.extend(_scheme_warnings(infos))
    return sorted(set(warnings))


def build_config_router() -> APIRouter:
    """config 域子路由（build_router 原段逐字搬移）。"""
    router = APIRouter()
    @router.get("/config")
    async def get_config() -> Dict[str, Any]:
        """Config with secrets redacted + current effective addresses."""
        cfg = config_mod.load_config()
        # read-error（文件存在但瞬时读失败）→ 503，绝不 200 默认值：
        # 200 假成功=前端 config 非空→保存按钮解锁→用户把默认态当
        # 「已保存配置」保存=10/8 wipe 链。503=前端进重试链（1.5/4/10s
        # 退避+后台自恢复），重试全败显「加载失败」横幅，表单保持不可
        # 保存态——默认值永远进不了用户的决策面。
        if config_mod.config_load_state() == "read-error":
            raise HTTPException(
                status_code=503,
                detail=(
                    "配置文件暂不可读（挂载层繁忙或文件瞬时异常）——"
                    "请重试。为避免你把默认值误当已保存配置，暂不返回配置。"
                ),
            )
        # 凭据存在态自证（redact 之前对原始态计算）：UI 逐条显示
        # 「已存/只存了用户名/无」——「basic 密码要不要重新填」不再
        # 靠猜（username-only=密码真缺，要填；saved=留空即保持）。
        out = config_mod.redact(cfg)
        out["credential_state"] = config_mod.credential_state(cfg)
        # token 可来自粘贴或 env 时 config.controller_token
        # 为空——前端门控（hasToken/l1TokenMode）需要知道 L1 管理 API 可用。
        # 只暴露来源标记，token 值永不离开连接器进程。
        # 取值："config"|"env"=可用；"invalid"=配置了但坏了。（
        # token 文件路径删除——file/file_unreadable 取值不复存在。）
        try:
            _t, _src = controller_auth.explicit_controller_token(cfg)
            if _t:
                out["controllerTokenSource"] = _src
            else:
                out["controllerTokenSource"] = ""
        except TokenValidationError:
            out["controllerTokenSource"] = "invalid"
        # effective 走 _pick_address（固定档=固定值；auto
        # = cache 优先、miss 回退首个——比原来「cache 空=空串」更诚实）。
        out["effective"] = {
            "matrix": _pick_address(cfg, "matrix"),
            "controller": _pick_address(cfg, "controller"),
            # effective 补 gateway（固定档同源）。
            "gateway": _pick_address(cfg, "gateway"),
        }
        # 统一入口模式：旧多地址/凭据（Controller token、Higress Console
        # 会话/地址）一律忽略——不回给前端、不参与判定（文件里的旧值保留，
        # 清空入口地址后可回退旧模式）。
        if config_mod.is_single_entry(cfg):
            out["controller_token"] = ""
            out["console_session"] = ""
            out["gateway_admin_url"] = ""
            out["gateway_admin_urls"] = []
            out["controllerTokenSource"] = ""
            out["effective"]["gateway"] = ""
            if isinstance(out.get("credential_state"), dict):
                out["credential_state"]["gateway_admin_urls"] = []
        # 持久化诊断——路径/挂载可见性/
        # 上次写盘时间（帮助定位"设置不落盘"的环境问题）。
        out["configPath"] = str(config_mod._CONFIG_PATH)
        try:
            _st = config_mod._CONFIG_PATH.stat()
            out["configSavedAt"] = int(_st.st_mtime)
            out["configWritable"] = os.access(str(config_mod._CONFIG_DIR), os.W_OK)
        except Exception:  # noqa: BLE001
            out["configSavedAt"] = 0
            out["configWritable"] = False
        # 配置修订号（PUT 乐观锁用）+
        # 加载态健康（defaults-fallback=当前在跑默认值，UI 必须显形）
        # + 写盘审计环（最近 20 条——「谁改了配置」当场可查，
        # 再犯一次无需翻日志）。
        out["config_rev"] = config_mod.config_rev()
        out["config_health"] = config_mod.config_health()
        # D41 迁移提示：旧多地址配置 → 建议的单一入口（只读、不落盘；
        # 前端据此提示「检测到旧配置，可填写入口地址迁移」）。
        out["entry_suggested"] = (
            ""
            if (
                str(cfg.get("entry_url") or "").strip()
                or str(cfg.get("entry_url_wan") or "").strip()
            )
            else config_mod.entry_from_legacy(cfg)
        )
        out["write_audit"] = list(config_mod._CONFIG_WRITE_AUDIT)
        return out

    @router.get("/auth-status")
    async def get_auth_status() -> Dict[str, Any]:
        """登录态/凭据健康（纯进程内状态，零外发请求）。

 前端 30s 低频轮询驱动「登录已失效」横幅——此前 token 失效后
 @通知静默全断且无人知晓（改密/踢设备/重置 token 是高频运维动作）。
 - matrix_token: none=未登录 / invalid=/sync 401+auth errcode 判死
 - console_session: none=未验证 / expired=网关面 401 被动判死
 - controller_token: config|env|invalid|none（与 /config 同源逻辑）
 """
        from .. import sync_watcher as _sw  # noqa: PLC0415

        cfg = config_mod.load_config()
        matrix = cfg.get("matrix") or {}
        has_matrix = bool(str(matrix.get("access_token") or "").strip())
        _single = config_mod.is_single_entry(cfg)
        out: Dict[str, Any] = {
            "matrix_token": ("none" if not has_matrix else _sw.auth_status()),
            "console_session": (
                "none"
                if _single or not str(cfg.get("console_session") or "").strip()
                # 跨域共享状态，经 router 模块属性访问（勿改回局部绑定）
                else ("expired" if router_mod._console_session_expired else "active")
            ),
            "controller_token": "none",
        }
        try:
            _t, _src = controller_auth.explicit_controller_token(cfg)
            if _t:
                out["controller_token"] = _src
        except TokenValidationError:
            out["controller_token"] = "invalid"
        return out

    @router.get("/controller-auth")
    async def get_controller_auth() -> Dict[str, Any]:
        """Controller 双认证能力（Matrix L1 / 旧版管理员 token）。

 可能执行一次出站 ``GET /api/v1/me`` 探测（30s 缓存）——与零外发的
 /auth-status 分开：前者给认证门/登录态决策用，后者只读进程内状态。
 返回 tokenRequired/admin 等派生字段（token 值永不出现）。
 """
        cfg = config_mod.load_config()
        # D41 单入口：若还没有 Matrix token 但有管理员账密 → 自动登录
        # （保存后/重装后首次进入认证页也能直接拿到 L1 能力，用户零手工）。
        if (
            str(cfg.get("entry_url") or "").strip()
            or str(cfg.get("entry_url_wan") or "").strip()
        ):
            try:
                from .. import entry_auth  # noqa: PLC0415 - 避免循环导入

                _session = await entry_auth.ensure_admin_session(cfg)
                if _session.get("logged_in"):
                    cfg = config_mod.load_config()
                    controller_auth.invalidate_controller_auth_cache()
            except Exception:  # noqa: BLE001 - 自动登录失败按原探测口径报
                pass
        return await controller_auth.probe_controller_auth(cfg)

    @router.put("/config")
    async def put_config(patch: ConfigPatch) -> Dict[str, Any]:
        """Persist config fields. Never accept a redacted token back."""
        incoming = patch.config or {}
        matrix_in = incoming.get("matrix") or {}
        if matrix_in.get("access_token") == "***":
            matrix_in.pop("access_token", None)
        if incoming.get("controller_token") == "***":
            incoming.pop("controller_token", None)
        prev = config_mod.load_config()
        # 凭据意图检查——用户选了覆盖凭据（basic/
        # bearer）但凭据为空且旧条目无可继承同类型凭据时，merge 会静默
        # 降级为无凭据条目（网关恒 401）而保存仍报成功（「已保存但
        # 没记住」的根因）。保存前拦截 400，错误文案点名地址位置。
        _fam_names = {
            "matrix": ("matrix_homeservers", "Matrix"),
            "controller": ("controller_urls", "Controller"),
            "sglang": (None, "SGLang"),
            "gateway": ("gateway_admin_urls", "Higress"),
        }
        _gap_msgs: List[str] = []
        for _fam, (_key, _label) in _fam_names.items():
            if _key is not None:
                _new_entries = incoming.get(_key)
                if _new_entries is None:
                    continue
                _old_entries = prev.get(_key)
            else:
                _sg_in = incoming.get("sglang")
                if not isinstance(_sg_in, dict) or "urls" not in _sg_in:
                    continue
                _new_entries = _sg_in.get("urls")
                _old_entries = (prev.get("sglang") or {}).get("urls")
            _gaps = config_mod.credential_gaps(_old_entries, _new_entries)
            for _g in _gaps:
                _pos = _g["index"] + 1
                _who = _g.get("username") or ""
                _gap_msgs.append(
                    f"{_label} 第 {_pos} 个地址选了"
                    f"{'Basic 认证' if _g['type'] == 'basic' else 'API Key'}"
                    + (f"（用户名 {_who}）" if _who else "")
                    + "但凭据为空，也没有已存凭据可沿用——请填完整凭据再保存"
                )
        if _gap_msgs:
            raise HTTPException(status_code=400, detail="；".join(_gap_msgs))
        # ── D41 单入口校验（URL/必填/账号密码）────────────────────
        # 旧多地址形态（entry_url 为空且未配置）不受影响：老前端/老配置
        # 走原校验路径。单入口 = 一个入口地址 + 一个 L1 管理员账号，缺一
        # 不可保存（避免「保存成功但连不上」）。
        _entry_patch = incoming.get("entry_url")
        _entry_patch_wan = incoming.get("entry_url_wan")
        _entry_effective = config_mod.normalize_entry_url(
            _entry_patch
            if isinstance(_entry_patch, str)
            else prev.get("entry_url")
        )
        _entry_wan_effective = config_mod.normalize_entry_url(
            _entry_patch_wan
            if isinstance(_entry_patch_wan, str)
            else prev.get("entry_url_wan")
        )
        for _slot_label, _slot_url in (
            ("入口地址", _entry_effective),
            ("外网入口地址", _entry_wan_effective),
        ):
            if not _slot_url:
                continue
            if any(ch.isspace() for ch in _slot_url):
                raise HTTPException(
                    status_code=400,
                    detail=f"{_slot_label}格式无效：不能包含空格（示例 http://agentteams.example.com）",
                )
            if "://" in _slot_url and _slot_url.split("://", 1)[0].lower() not in (
                "http",
                "https",
            ):
                raise HTTPException(
                    status_code=400,
                    detail=f"{_slot_label}仅支持 http/https 协议",
                )
        # 入口每槽鉴权（对齐鸿蒙 A8b）：选了 basic/bearer 但凭据缺失且
        # 无可继承旧值时 400（避免「保存成功但鉴权恒失败」）。
        for _slot_name, _slot_label in (("lan", "内网入口"), ("wan", "外网入口")):
            _auth_key = "entry_auth_" + _slot_name
            if _auth_key not in incoming:
                continue
            _want_auth = incoming.get(_auth_key)
            _merged_auth = config_mod.merge_entry_auth(
                prev.get(_auth_key), _want_auth
            )
            if (
                isinstance(_want_auth, dict)
                and str(_want_auth.get("type") or "").strip().lower()
                in ("basic", "bearer")
                and _merged_auth is None
            ):
                _kind = (
                    "Basic 认证"
                    if str(_want_auth.get("type")).strip().lower() == "basic"
                    else "API Key"
                )
                raise HTTPException(
                    status_code=400,
                    detail=f"{_slot_label}认证方式选了{_kind}但凭据未填完整（也没有已存凭据可沿用）——请填完整凭据再保存",
                )
        if _entry_effective or _entry_wan_effective:
            _entry_user = str(
                incoming.get("admin_username")
                or prev.get("admin_username")
                or ""
            ).strip()
            if not _entry_user:
                raise HTTPException(
                    status_code=400,
                    detail="单入口模式必须填写管理员账号（L1 管理员）",
                )
            _pw_patch = str(incoming.get("admin_password") or "").strip()
            _has_saved_pw = bool(str(prev.get("admin_password") or "").strip())
            _prev_user = str(prev.get("admin_username") or "").strip()
            if (
                _prev_user
                and _entry_user != _prev_user
                and not (_pw_patch and _pw_patch != "***")
            ):
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"管理员账号已变更（{_prev_user} → {_entry_user}）："
                        "已保存的密码属于旧账号，请填写新账号的密码"
                    ),
                )
            if not ((_pw_patch and _pw_patch != "***") or _has_saved_pw):
                raise HTTPException(
                    status_code=400,
                    detail="单入口模式必须填写管理员密码（L1 管理员）",
                )
        # 无协议地址 → merge 前解析协议（https 优先；显式协议不覆盖）——
        # 落盘即解析后的 URL，后续拨号不再被强制 http。放在修订号校验之前：
        # 探测耗时（最长 2×timeout）不得扩大「校验通过→写入」的竞态窗口。
        _scheme_warns = await _resolve_config_addresses(incoming)
        # read-error（文件存在但瞬时读失败）→ 无条件拒保存：内存基线
        # 是默认值假状态，任何保存（含带 rev 的全表单、含 force_persist
        # 显式恢复）= 拿默认值盖掉很可能正常的磁盘数据（10/8 wipe 链）。
        # 409=冲突：磁盘现状未知，保存前提不成立。
        if config_mod.config_load_state() == "read-error":
            raise HTTPException(
                status_code=409,
                detail=(
                    "配置文件暂不可读（挂载层繁忙）——为防止默认值覆盖"
                    "你的已保存配置，拒绝保存。请刷新设置页稍后重试。"
                ),
            )
        # 并发写保护——页面加载后的配置修订号
        # 与磁盘对不上（外部改动过）→ 409，前端提示刷新后重存。
        if patch.config_rev is not None:
            _cur_rev = config_mod.config_rev()
            if _cur_rev != patch.config_rev:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        "配置已被外部修改（页面打开后磁盘配置变化）——"
                        "请刷新设置页核对后再保存，避免覆盖新值"
                    ),
                )
        elif config_mod.disk_has_config():
            # 无修订号 = 页面从未成功加载过配置（首载失败窗口/旧标签页/
            # 脚本直调 API）。磁盘有文件 = 历史上有过用户配置 → 拒保存。
            # 此前「不传 rev=跳过校验（向后兼容）」是 10/8 wipe 的放行
            # 后门：默认表单保存（无 rev）直接盖盘。首启（磁盘无文件）
            # 不受影响——正常保存都带 rev，唯一合法无 rev 场景=首启首写。
            raise HTTPException(
                status_code=409,
                detail=(
                    "配置未加载（页面首载未完成或为陈旧标签页）——为防止"
                    "默认值覆盖已保存配置，拒绝保存。请刷新设置页后重试。"
                ),
            )
        # 保存失败显性化——落盘失败（磁盘
        # 满/权限）此前裸抛 = 500 无详情；现明确报原因（前端可显示）。
        # config 写盘校验失败（写+回读
        # 不一致/磁盘异常）统一为 IOError——分类报「配置保存失败（磁盘写入
        # 问题）」；其余异常仍走 通用兜底。
        try:
            merged = config_mod.update_config(
                incoming,
                source="PUT /config",
                force_persist=patch.force_persist,
            )
        except IOError as exc:
            raise HTTPException(
                status_code=500,
                detail=f"配置保存失败（磁盘写入问题）：{exc}",
            ) from exc
        except Exception as exc:  # noqa: BLE001 - 落盘失败显性化（兜底）
            raise HTTPException(
                status_code=500, detail=f"配置写入失败：{exc}"
            )
        # ── D41 单入口：保存后自动用管理员账密登录（token 落盘）──
        # 一个账号即可：Matrix 登录 → /api/v1/me 确认 L1 → Controller 管理面
        # 直用；失败不 500（保存本身成功，状态回给前端显形）。
        _entry_auth: Dict[str, Any] | None = None
        if (
            str(merged.get("entry_url") or "").strip()
            or str(merged.get("entry_url_wan") or "").strip()
        ):
            from .. import entry_auth  # noqa: PLC0415 - 避免循环导入

            try:
                _entry_auth = await entry_auth.ensure_admin_session(merged)
            except Exception as exc:  # noqa: BLE001 - 登录失败不拖累保存
                _entry_auth = {
                    "ok": False,
                    "error": f"{type(exc).__name__}: {exc}",
                }
            if _entry_auth.get("logged_in"):
                merged = config_mod.load_config()
        # 登录身份变更（同 /login 语义）→ 清聚合缓存 + 重启 sync 游标。
        # 只按 user_id 判定——普通保存配置（未换账号）不触发重启。
        _identity_changed = (prev.get("matrix") or {}).get("user_id") != (
            merged.get("matrix") or {}
        ).get("user_id")
        if _identity_changed:
            invalidate_data_caches("config.matrix")
            from .. import sync_watcher as _sw  # noqa: PLC0415

            await _sw.restart("config.matrix")
        # 换人/降级卫生（对齐鸿蒙 App）：单入口模式下换 Matrix 用户或 /me 判定
        # 非 L1（L2/L3 只读）→ 清掉旧共享 controller_token / console_session，
        # 防止旧 L1 管理凭据被新账号继承。旧多地址形态不受影响。
        _single_entry_now = bool(
            str(merged.get("entry_url") or "").strip()
            or str(merged.get("entry_url_wan") or "").strip()
        )
        _perm_level = 0
        try:
            _perm_level = int((_entry_auth or {}).get("permissionLevel") or 0)
        except (TypeError, ValueError):
            _perm_level = 0
        if _single_entry_now and (_identity_changed or _perm_level > 1):
            try:
                if config_mod.clear_legacy_credentials(
                    "config.matrix.identity-or-l2"
                ):
                    merged = config_mod.load_config()
            except Exception as exc:  # noqa: BLE001 - 清理失败不拖累保存/登录
                import logging as _logging

                _logging.getLogger(
                    "qwenpaw.plugins.agentteams_qwenpaw_workbench"
                ).warning("stale legacy credential cleanup failed: %s", exc)
        # 地址/token/身份变更 → 能力探测缓存作废（下次请求重新探测 /me）。
        controller_auth.invalidate_controller_auth_cache()
        # 多账号（对齐鸿蒙 A2）：当前配置同步进账号档案（失败不拖累保存）。
        try:
            from .. import accounts_store  # noqa: PLC0415 - 避免循环导入

            accounts_store.upsert_current(merged)
        except Exception as exc:  # noqa: BLE001
            import logging as _logging

            _logging.getLogger("qwenpaw.plugins.agentteams_qwenpaw_workbench").warning(
                "accounts sync failed: %s", exc
            )
        # 地址探测转后台——保存即时返回
        # （<1s），effective 状态随后自动刷新（前端下次 GET /config 可见）。
        # 旧行为=同步 await 全地址探测（本机实测 ~4.8s，WAN 高延迟下保存
        # 几乎保存不了）；后台任务经 _safe_refresh_effective 错误自保。
        asyncio.create_task(_safe_refresh_effective(merged))
        _resp = config_mod.redact(merged)
        # 凭据回读校验——四类地址逐位置落盘形态
        # （str=无凭据/basic/bearer），前端与表单意图对表；不一致=显形。
        _resp["credential_check"] = {
            "matrix": config_mod.persisted_credential_kinds(
                merged.get("matrix_homeservers")),
            "controller": config_mod.persisted_credential_kinds(
                merged.get("controller_urls")),
            "sglang": config_mod.persisted_credential_kinds(
                (merged.get("sglang") or {}).get("urls")),
            "gateway": config_mod.persisted_credential_kinds(
                merged.get("gateway_admin_urls")),
        }
        if _scheme_warns:
            # scheme_unresolved = 探测不到服务，已按 https 保存（安全默认）；
            # 前端据此提示用户「服务只支持 http 时请显式写 http://」。
            _resp["warnings"] = _scheme_warns
        # D41 单入口登录结果（token 值永不出现；状态给前端显形）。
        if _entry_auth is not None:
            _resp["entry_auth"] = _entry_auth
        return _resp

    # ── 完整配置备份/恢复 ─────────────────
    # 安全边界：同源本地、面向用户自己的备份用途（换环境/装包后一键还原）。
    # GET /config 保持脱敏不动（前端展示面）；export/import 是独立通道——
    # 导出返回含明文凭据的完整配置，导入校验 → 备份当前态 → 覆盖。

    @router.get("/config/export")
    async def config_export(request: Request) -> Dict[str, Any]:
        """完整配置导出（v4 自包含密文信封；每次导出单独设密码）。

 需 X-AT-Export-Password 头（≥8 位；仅本次导出使用、不落盘）。返回
 {v:4, alg:"AES-256-GCM", salt, iter, wrappedKey, iv, ct} 密文信封；
 明文凭据不出现在响应里。导入须输入同一密码（与鸿蒙 App 导出口径一致）。
 """
        password = request.headers.get("X-AT-Export-Password", "")
        if len(password) < export_envelope.EXPORT_PW_MIN_LEN:
            raise HTTPException(
                status_code=400,
                detail=f"请输入本次导出密码（至少 {export_envelope.EXPORT_PW_MIN_LEN} 位）",
            )
        try:
            return export_envelope.build_envelope(
                password,
                json.dumps(config_mod.load_config(), ensure_ascii=False),
            )
        except export_envelope.ExportEnvelopeError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    @router.post("/config/import")
    async def config_import(request: Request) -> Dict[str, Any]:
        """完整配置导入（覆盖式恢复）。

 需 X-Export-Password 门密码（_export_gate）。覆盖式恢复=高敏操作，
 同 export 一并门控。面向用户自己的备份用途（与 GET /config/export
 一对）。流程：① schema 级校验（顶层 dict + 关键键类型 + 无脱敏占位符，
 失败 400 可读错误、零落盘）→ ② 先自动备份当前配置（config.bak.json，
 备份失败即中止不覆盖）→ ③ 原子覆盖（save_config 内置写后回读验证，
 备份保持为覆盖前恢复点）→ ④ 身份变更自动重启同步（同 PUT /config）。

 返回 restart: "none"=已 live 生效（同步自动重启）/ "page"=建议刷新
 workbench 页面确认生效。
 """
        password = request.headers.get("X-AT-Export-Password", "")
        if len(password) < export_envelope.EXPORT_PW_MIN_LEN:
            raise HTTPException(
                status_code=400,
                detail=f"请输入导出时设置的密码（至少 {export_envelope.EXPORT_PW_MIN_LEN} 位）",
            )
        try:
            raw = await request.json()
        except Exception:  # noqa: BLE001
            raise HTTPException(status_code=400, detail="导入失败：请求体不是合法 JSON")
        # 容错：接受 {"envelope": {...}} 包裹（前后端传输形态）。
        if (
            isinstance(raw, dict)
            and set(raw.keys()) == {"envelope"}
            and isinstance(raw.get("envelope"), (dict, str))
        ):
            raw = raw["envelope"]
        try:
            plain = export_envelope.decrypt_envelope(password, raw)
        except export_envelope.ExportEnvelopeError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        try:
            data = json.loads(plain)
        except Exception:  # noqa: BLE001
            raise HTTPException(status_code=400, detail="导入失败：解密后的配置不是合法 JSON")
        # 容错：接受 {"config": {...}} 包裹（与 PUT /config 同形；正常配置无
        # 顶层 "config" 键，仅在包裹结构独占 body 时拆包，不误伤裸配置）。
        if (
            isinstance(data, dict)
            and set(data.keys()) == {"config"}
            and isinstance(data.get("config"), dict)
        ):
            data = data["config"]
        if not isinstance(data, dict):
            raise HTTPException(status_code=400, detail="导入失败：配置顶层必须是 JSON 对象")
        errors = _validate_config_shape(data)
        if errors:
            raise HTTPException(
                status_code=400,
                detail="导入失败：" + "；".join(errors),
            )
        # 无协议地址 → 覆盖前解析协议（与 PUT /config 同路径：https 优先，
        # 显式协议不覆盖；备份文件里也可能存着省略协议的老地址）。
        _scheme_warns = await _resolve_config_addresses(data)
        prev = config_mod.load_config()
        try:
            config_mod.write_backup(prev)
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(
                status_code=500,
                detail=f"导入中止：当前配置备份失败（未覆盖任何内容）：{exc}",
            ) from exc
        try:
            # refresh_backup=False：备份保持覆盖前状态（用户回滚点）。
            config_mod.save_config(
                data, refresh_backup=False, source="POST /config/import"
            )
        except IOError as exc:
            raise HTTPException(
                status_code=500,
                detail=f"配置导入失败（磁盘写入问题）：{exc}",
            ) from exc
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(status_code=500, detail=f"配置导入失败：{exc}") from exc
        # 身份变更 → 同 PUT /config 语义（清缓存 + 自动重启同步游标）。
        restart = "page"
        if (prev.get("matrix") or {}).get("user_id") != (
            (data.get("matrix") or {}).get("user_id")
        ):
            invalidate_data_caches("config.import")
            from .. import sync_watcher as _sw  # noqa: PLC0415

            await _sw.restart("config.import")
            restart = "none"
        # 覆盖式导入 = 全量凭据/地址变更 → 能力探测缓存整体作废。
        controller_auth.invalidate_controller_auth_cache()
        # 生效地址探测转后台（同 PUT /config——effective 随后自动刷新）。
        asyncio.create_task(_safe_refresh_effective(config_mod.load_config()))
        _out = {
            "ok": True,
            "restart": restart,
            "config": config_mod.redact(config_mod.load_config()),
        }
        if _scheme_warns:
            _out["warnings"] = _scheme_warns
        return _out

    @router.post("/config/test")
    async def config_test(patch: ConfigTestRequest) -> Dict[str, Any]:
        """连通性测试——逐地址测延迟，返回 {url, ok, ms, detail}。

 可传未保存的表单值（测试草稿地址）；不传则测已配置列表。
 仅当传入列表与已配置一致时才更新 working cache（applied=true）——
 草稿测试不动生效地址。
 """
        cfg = config_mod.load_config()
        # 条目 str | {url, auth?}——统一取 url 再测。
        def _urls(entries: Any) -> List[str]:
            return [config_mod.address_url(u) for u in (entries or []) if config_mod.address_url(u)]

        cfg_matrix = _urls(cfg.get("matrix_homeservers"))
        cfg_ctl = _urls(cfg.get("controller_urls"))
        # 无协议地址 → 先解析协议再探测（https 优先；显式协议不覆盖）：
        # 草稿与已配置同路径——老配置里可能还存着省略协议的地址。
        matrix_entries, matrix_infos = await _resolve_address_entries(
            patch.matrix if patch.matrix else cfg.get("matrix_homeservers")
        )
        ctl_entries, ctl_infos = await _resolve_address_entries(
            patch.controller if patch.controller else cfg.get("controller_urls")
        )
        matrix_list = _urls(matrix_entries)
        ctl_list = _urls(ctl_entries)
        # SGLang 双地址（传草稿列表则测草稿，否则测已配置；兼容旧 "url"）。
        cfg_sg = cfg.get("sglang") or {}
        sg_entries, sglang_infos = await _resolve_address_entries(
            patch.sglang
            if patch.sglang
            else (
                cfg_sg.get("urls")
                or ([cfg_sg.get("url")] if cfg_sg.get("url") else [])
            )
        )
        sglang_list = _urls(sg_entries)
        # Higress 双地址（传草稿列表则测草稿，否则测已配置）。
        # 统一入口模式：旧 Higress 地址/凭据被忽略（不探测）。
        if config_mod.is_single_entry(cfg):
            gw_entries, gateway_infos = [], {}
            gateway_list = []
        else:
            gw_entries, gateway_infos = await _resolve_address_entries(
                patch.gateway if patch.gateway else cfg.get("gateway_admin_urls")
            )
            gateway_list = _urls(gw_entries)
        # 草稿凭据随测——条目级 auth 图（未保存也能验）。
        # 键用**解析后**的 URL（探测句柄同源），否则无协议条目的凭据查不到。
        auth_maps = {
            "matrix": config_mod.build_auth_map(matrix_entries),
            "controller": config_mod.build_auth_map(ctl_entries),
            "sglang": config_mod.build_auth_map(sg_entries),
            # Higress 覆盖凭据（同口径）。
            "gateway": config_mod.build_auth_map(gw_entries),
        }
        # 统一入口模式：Controller 探测用 Matrix token（旧 token 已忽略）。
        if config_mod.is_single_entry(cfg):
            token = str((cfg.get("matrix") or {}).get("access_token") or "").strip()
        else:
            token = (cfg.get("controller_token") or "").strip()

        prev = {
            "matrix": _pick_address(cfg, "matrix"),
            "controller": _pick_address(cfg, "controller"),
        }
        results = await selfcheck.test_addresses(
            matrix_list, ctl_list, sglang_list, token, with_diag=True,
            auth_maps=auth_maps,
            gateway_urls=gateway_list,
            # 会话三态——已配置且持有会话才探会话有效性。
            gateway_session_cookie=str(
                cfg.get("console_session") or ""
            ).strip(),
        )
        # 14.34 同组交叉核对——同族另一地址 200 可达（同凭据）时，
        # 401 行的「凭据被拒」改为「更可能是隧道/网关瞬时故障」：
        # 外网隧道瞬断时边缘网关可能直接 401，旧文案一律怪密码，
        # 用户反复重填（反馈：显示「已保存」但 401 逼重填，而
        # controller 明明能连上）。
        for _kind in ("matrix", "controller", "sglang", "gateway"):
            _rows = [r for r in (results.get(_kind) or []) if isinstance(r, dict)]
            if not any(r.get("http_ok") for r in _rows):
                continue
            for r in _rows:
                if (
                    r.get("http_ok") is False
                    and r.get("challenge") in ("basic", "key")
                    and "401" in str(r.get("detail") or "")
                ):
                    r["detail"] += (
                        "；同组另一地址 200 可达（同凭据）——"
                        "更可能是隧道/网关瞬时故障，不一定是密码错"
                    )
        applied = False
        same_lists = (matrix_list == cfg_matrix) and (ctl_list == cfg_ctl)
        if same_lists and (matrix_list or ctl_list):
            await selfcheck.refresh_effective(cfg)
            applied = True
        # 无协议地址的识别结果可见：rows 的 url=解析后，resolved_from=原输入
        # （仅当不同）——前端据此回显地址框。
        _annotate_resolved(results.get("matrix"), matrix_infos)
        _annotate_resolved(results.get("controller"), ctl_infos)
        _annotate_resolved(results.get("sglang"), sglang_infos)
        _annotate_resolved(results.get("gateway"), gateway_infos)
        _scheme_warns = sorted(
            set(
                _scheme_warnings(matrix_infos)
                + _scheme_warnings(ctl_infos)
                + _scheme_warnings(sglang_infos)
                + _scheme_warnings(gateway_infos)
            )
        )
        effective = {
            "matrix": _pick_address(cfg, "matrix"),
            "controller": _pick_address(cfg, "controller"),
        }
        # 测完自动切换要可见——switched 标记哪些类型换了生效地址。
        switched = {
            kind: bool(effective.get(kind) and effective[kind] != prev[kind])
            for kind in ("matrix", "controller")
        }
        return {
            "ok": True,
            "matrix": results["matrix"],
            "controller": results["controller"],
            "sglang": results["sglang"],
            # Higress 探测行（诊断面；未配置=空列表）。
            "gateway": results.get("gateway", []),
            "effective": effective,
            # 固定档回报——三类地址各自的固定值（None=未固定）。
            "pinned": _pinned_map(cfg),
            "applied": applied,
            "switched": switched,
            # scheme_unresolved = 无协议且 https/http 都探测不通
            # （行 url 仍按 https 显示，前端提示显式写 http://）。
            "warnings": _scheme_warns,
        }

    @router.post("/config/verify-entry")
    async def verify_entry(body: VerifyEntryRequest) -> Dict[str, Any]:
        """D41 单一入口验证（草稿入口 + 管理员账密，不落盘）。

  流程：POST {entry}/_matrix/client/v3/login 换 token →
  GET {entry}/api/v1/me 读 permissionLevel。成功返回身份/L1 等级；
  密码可传 "***" 或省略 = 用已保存值（脱敏占位符语义，与 verify-admin
  一致）。旧多地址形态也可用（显式传 entry_url），不影响现有字段。
  """
        cfg = await asyncio.to_thread(config_mod.load_config)
        entry = str(
            body.entry_url
            if body.entry_url is not None
            else cfg.get("entry_url") or ""
        ).strip()
        entry_wan = str(
            body.entry_url_wan
            if body.entry_url_wan is not None
            else cfg.get("entry_url_wan") or ""
        ).strip()
        username = str(
            body.admin_username or cfg.get("admin_username") or ""
        ).strip()
        password = str(body.admin_password or "")
        if not password or password == "***":
            password = str(cfg.get("admin_password") or "")
        if not entry and not entry_wan:
            return {"ok": False, "error": "请填写 AgentTeams 入口地址"}
        if not username:
            return {"ok": False, "error": "请填写管理员账号（L1 管理员）"}
        if not password:
            return {"ok": False, "error": "请填写管理员密码（L1 管理员）"}
        auth_lan = (
            body.entry_auth_lan
            if body.entry_auth_lan is not None
            else cfg.get("entry_auth_lan")
        )
        auth_wan = (
            body.entry_auth_wan
            if body.entry_auth_wan is not None
            else cfg.get("entry_auth_wan")
        )
        address_mode = str(
            body.address_mode or cfg.get("address_mode") or "auto"
        )
        from .. import entry_auth  # noqa: PLC0415 - 避免循环导入

        # 与已存配置完全一致（同入口双槽/地址模式/每槽鉴权/账号/密码）且
        # 现有 Matrix token 仍在 → 让 verify_entry 先用 token 调 /me，免去
        # 一次密码登录（连续点「测试连接」不会触发 Matrix 429 限流）。
        _matrix = cfg.get("matrix") or {}
        _existing_token = ""
        _existing_user = ""
        if (
            str(_matrix.get("access_token") or "").strip()
            and str(cfg.get("admin_username") or "").strip() == username
            and password == str(cfg.get("admin_password") or "")
            and entry == config_mod.normalize_entry_url(cfg.get("entry_url"))
            and entry_wan
            == config_mod.normalize_entry_url(cfg.get("entry_url_wan"))
            and address_mode == str(cfg.get("address_mode") or "auto")
            and config_mod.normalize_entry_auth(auth_lan)
            == config_mod.normalize_entry_auth(cfg.get("entry_auth_lan"))
            and config_mod.normalize_entry_auth(auth_wan)
            == config_mod.normalize_entry_auth(cfg.get("entry_auth_wan"))
        ):
            _existing_token = str(_matrix.get("access_token") or "").strip()
            _existing_user = str(_matrix.get("user_id") or "").strip()

        result = await entry_auth.verify_entry(
            entry,
            username,
            password,
            entry_url_wan=entry_wan,
            auth_lan=auth_lan,
            auth_wan=auth_wan,
            address_mode=address_mode,
            existing_token=_existing_token,
            existing_user_id=_existing_user,
        )
        result.setdefault("mode", "entry")
        return result

    @router.post("/config/verify-admin")
    async def verify_admin(body: VerifyAdminRequest) -> Dict[str, Any]:
        """L1 管理员验证（admin 账号密码 或 Controller token 二选一）。

 密码路径换不来 Controller 管理 API 凭据（controller 无 token 签发端点，
 不收 level-1 matrix token）——成功只授予 Console 会话（网关面）；
 Controller 管理 API 仍需 controller_token（UI 明示，与 dashboard
 「密码→env SA」的差异源于插件零凭据终端无服务端 SA）。
 """
        from .. import config as cfgmod

        cfg = await asyncio.to_thread(cfgmod.load_config)
        # 统一入口（D41）模式：登录 = 入口地址 + 一个 Matrix 账号/密码。
        # 网关/模型管理（alias/提供商/路由）现代 Controller 已提供
        # /api/v1/gateway（Bearer=Matrix L1 token）；Higress Console 地址/账号
        # 密码与 Controller token 都是旧多地址形态的遗留凭据。两种登录方式是
        # 二选一：单入口模式下这一验证端点整体关闭（不再回退旧凭据），避免
        # 旧路径把 admin_username/admin_password（= 入口 Matrix 登录账号）
        # 覆写成 Console 账号。
        _entry_single = bool(
            str(cfg.get("entry_url") or "").strip()
            or str(cfg.get("entry_url_wan") or "").strip()
        )
        if _entry_single:
            return {
                "ok": False,
                "mode": "entry",
                "error": (
                    "统一入口模式：旧多地址登录方式（Higress Console 账号 / Controller "
                    "token）已忽略。请直接在「AgentTeams 单一入口」用 Matrix 账号+密码登录"
                    "（Controller 管理面与网关/模型管理都用该 Matrix 账号凭据）。"
                ),
            }

        username = (body.admin_username or "").strip()
        password = (body.admin_password or "").strip()
        if password == "***":
            password = str(cfg.get("admin_password") or "")
        # Controller token 解析**只在
        # 路径 B 内**做——Higress 账密验证（路径 A）不触碰 token：旧版在
        # 分支前无条件 _resolve_controller_token，config 里 token 含非法
        # 字符时点「Higress 验证」会报 token 错（两套凭证互相牵连）。
        # 两验证器现在各自独立：A 只验 Console 账密，B 只验 Controller token。
        # 双地址——body 列表/单值优先，配置次之；按序尝试，
        # 传输错误换下一地址，凭据错误立即报（地址无关）。
        console_urls: List[str] = []
        for u in list(body.gateway_admin_urls or []):
            su = str(u or "").strip().rstrip("/")
            if su and su not in console_urls:
                console_urls.append(su)
        if body.gateway_admin_url and str(body.gateway_admin_url).strip():
            su = str(body.gateway_admin_url).strip().rstrip("/")
            if su and su not in console_urls:
                console_urls.insert(0, su)
        if not console_urls:
            console_urls = [u.rstrip("/") for u in _address_list(cfg, "gateway") if u]
        console_url = console_urls[0] if console_urls else ""

        # --- 路径 A：admin 账号密码 → Console /session/login ---
        if username and password:
            if _entry_single:
                return {
                    "ok": False,
                    "mode": "entry",
                    "error": (
                        "统一入口模式不需要单独填 Higress Console 地址/账号密码："
                        "请在「AgentTeams 单一入口」用 Matrix 账号+密码登录（入口登录后，"
                        "Controller 管理面与网关/模型管理（/api/v1/gateway）都用同一个 Matrix "
                        "账号凭据：L1 可管理，L2/L3 只读）。Higress Console 会话仅旧版 "
                        "Controller（无 /api/v1/gateway 端点）回退时使用。"
                    ),
                }
            # Higress 地址（设计，「同主机 8001/6868
            # 顺序探测行不通，每个人映射的端口都不一样」）：Higress Console 与
            # Controller 同容器不同端口（源码实锤：install 脚本
            # `docker exec agentteams-controller curl 127.0.0.1:8001`），但宿主
            # 端口是安装时用户自选（AGENTTEAMS_PORT_CONSOLE，默认 18001，
            # 某部署=6868）→ 固定端口探测必然漏，**改为必填**：留空=可操作错误
            # （不再盲探）。
            if not console_url:
                return {
                    "ok": False,
                    "error": (
                        "Higress 地址未配置：Higress Console 与 Controller "
                        "同机（同容器）不同端口，但宿主端口是部署时自选的（安装"
                        "脚本 AGENTTEAMS_PORT_CONSOLE，默认 18001）——请在设置里"
                        "填写「Higress 地址」后重试"
                    ),
                }
            # 逐地址尝试（传输错误换下一地址；凭据错误=地址
            # 无关，立即报；会话 cookie 由 Console 后端校验、跨入口通用）。
            rr = None
            last_exc: Optional[Exception] = None
            for cu in console_urls:
                try:
                    async with GatedAsyncClient(timeout=8.0, verify=False) as client:
                        rr = await client.post(
                            f"{cu}/session/login",
                            json={"username": username, "password": password},
                        )
                    console_url = cu
                    break
                except Exception as exc:  # noqa: BLE001 - 逐地址降级
                    last_exc = exc
                    continue
            if rr is None:
                return {
                    "ok": False,
                    "error": (
                        f"Higress 地址不可达（已试 {len(console_urls)} 个："
                        f"{last_exc.__class__.__name__ if last_exc else '未知'}）。"
                        "请检查端口——Console 宿主端口是部署时自选的（默认 "
                        "18001），与 Controller 端口不同"
                    ),
                }
            if rr.status_code in (400, 401, 403):
                # 地址通但凭据错 = 直接报（不再换端口试）。
                return {"ok": False, "error": "管理员账号验证失败（账号或密码不正确）"}
            if rr.status_code not in (200, 201, 204):
                return {
                    "ok": False,
                    "error": f"Higress 地址异常：HTTP {rr.status_code}（{console_url}）",
                }
            r = rr
            # 会话 cookie：整个 Set-Cookie 首段（cookie 名随 Higress 版本不定，
            # 存整值、回放时原样带 Cookie 头，最稳）。
            set_cookie = r.headers.get("set-cookie", "")
            session_cookie = set_cookie.split(";")[0].strip() if set_cookie else ""
            await asyncio.to_thread(
                cfgmod.update_config,
                {
                    "admin_username": username,
                    "admin_password": password,
                    "gateway_admin_url": console_url,
                    "gateway_admin_urls": console_urls,
                    "console_session": session_cookie,
                },
            )
            # 新会话到手 → 过期标记清零。
            # 跨域共享状态，经 router 模块属性写入（勿改回 global）。
            router_mod._console_session_expired = False
            # 会话到手立即自检 alias 层（有会话≠有 alias——
            # 解包/形状断点要在验证时就暴露，而不是等模型下拉静默平铺）。
            gw_routes, gw_aliases = 0, []
            if session_cookie:
                try:
                    async with GatedAsyncClient(timeout=8.0, verify=False) as client:
                        gr = await client.get(
                            f"{console_url}/v1/ai/routes",
                            headers={"Cookie": session_cookie},
                        )
                        gp = await client.get(
                            f"{console_url}/v1/ai/providers",
                            headers={"Cookie": session_cookie},
                        )
                    if gr.status_code == 200 and gp.status_code == 200:
                        gw_routes, gw_aliases = _count_gateway_aliases(
                            gr.json(), gp.json()
                        )
                except Exception:  # noqa: BLE001 — 自检失败不挡验证主流程
                    pass
            return {
                "ok": True,
                "mode": "password",
                "console": console_url,
                "has_console_session": bool(session_cookie),
                "gateway_routes": gw_routes,
                "gateway_aliases": gw_aliases,
                "note": "管理员身份验证通过，Higress Console 会话已持有（Higress 面可用）；Controller 管理 API（CRD）仍需配置 Controller 管理员 token。",
            }

        # --- 路径 B：Controller 管理员 token ---
        # token 解析在此处（路径 A 早退后）——见函数头
        # N1 注释；token_source ∈ {"input", "config", "env"}。
        # 只取**显式** token：Matrix L1 的 token 是能力凭据，不是管理员
        # token——绝不能在此路径被验证后写进 config.controller_token。
        token = (body.controller_token or "").strip()
        token_source = ""
        if token == "***" or not token:
            try:
                token, token_source = controller_auth.explicit_controller_token(cfg)
            except TokenValidationError as e:
                return {"ok": False, "error": str(e), "tokenPath": False}
        else:
            try:
                token = _sanitize_token(token)
            except TokenValidationError as e:
                return {"ok": False, "error": str(e), "tokenPath": False}
            token_source = "input"
        if token:
            cfg_ctl = _ordered_ctl_urls(cfg)
            if not cfg_ctl:
                return {"ok": False, "error": "请先配置 Controller 地址"}
            # 韧性 + 诊断增强（外网验证 500 根因治理）。
            # 实测：LAN 活地址 /api/v1/audit Bearer JWT = 200 <1s；外网路径
            # （Higress 网关→Controller）偶发 500 = 网关/上游瞬时错（非 token 错）。
            # 端点必须管理员专属：``/api/v1/teams`` 对 L2 也回 200（authorizer
            # 允许 ActionList，handler 只过滤可见团队）→ 会把 Matrix L2 token
            # 当管理员 token 验过；``/api/v1/audit``（无 team 作用域）L1=200、
            # L2/L3=400（handler 拒无作用域读），才是管理员判别口径。
            # 旧版把任何非 200 一律报「token 无效」且 3s 超时（5M WAN 偏紧）
            # → 真 500 被误诊为凭据错、慢验证「一直转圈」。现：
            # ① 5xx = 网关/上游瞬时 → 退避 1s 重试一次（同一活地址再探）；
            # ② 4xx = 凭据/权限（地址无关）→ 立即报、不重试不换址；
            # ③ 超时/连接错 = 地址级 → 换下一地址（不重试）；
            # ④ 透出 5xx body 供 UI 显示真实原因（不再被通用文案掩盖）。
            headers_ctl = lambda b: _headers_for(  # noqa: E731
                cfg, "controller", b, {"Authorization": f"Bearer {token}"}
            )
            ok = False
            last_err = ""
            last_status = 0
            last_body = ""
            for base in cfg_ctl:
                for attempt in (1, 2):
                    try:
                        # 5s：5M WAN 活地址 <1s，给瞬时抖动留余量；死地址
                        # 因超时/连接错直接换址（不重试），最坏成本受控。
                        async with GatedAsyncClient(timeout=5.0, verify=False) as client:
                            rr = await client.get(
                                f"{base}/api/v1/audit",
                                headers=headers_ctl(base),
                            )
                    except Exception as exc:  # noqa: BLE001 - 地址级，换下一地址
                        last_err = exc.__class__.__name__
                        last_status = 0
                        break  # 本地址不可达 → 不重试，换下一地址
                    if rr.status_code == 200:
                        ok = True
                        break
                    last_status = rr.status_code
                    last_err = f"HTTP {rr.status_code}"
                    last_body = (rr.text or "")[:300]
                    if rr.status_code < 500:
                        break  # 4xx 凭据错：地址无关，立即报
                    # 5xx 瞬时：退避后重试一次（同地址）。
                    if attempt == 1:
                        await asyncio.sleep(1.0)
                        continue
                    break  # 重试仍 5xx → 换下一地址
                if ok:
                    break
            if not ok:
                if 400 <= last_status < 500:
                    return {
                        "ok": False,
                        "error": f"Controller 管理员 token 无效或凭据错误（HTTP {last_status}）",
                    }
                if last_status >= 500:
                    return {
                        "ok": False,
                        "error": (
                            f"外网/网关异常（HTTP {last_status}）：{last_body}——"
                            "瞬时的网关或上游错误，非 token 问题，请稍后重试或检查外网路径"
                        ),
                    }
                return {
                    "ok": False,
                    "error": f"无法连接 Controller（{last_err}）——请检查 Controller 地址与网络",
                }
            # env 来源不落盘：保持 config 为空让 env 保持唯一事实源
            # （token 轮换=更新 QwenPaw env，不会被旧 config 值遮蔽）。
            if token_source in ("input", "config"):
                await asyncio.to_thread(
                    cfgmod.update_config, {"controller_token": token}
                )
            # 新管理员 token 到手 → 能力探测缓存作废（下次 /controller-auth
            # 重新探测，admin/tokenRequired 立即翻转）。
            controller_auth.invalidate_controller_auth_cache()
            return {
                "ok": True,
                "mode": "token",
                "tokenSource": token_source,
                "message": (
                    "Controller 管理员 token 验证通过（来源=环境变量 AGENTTEAMS_CONTROLLER_TOKEN，未写入本地配置——token 轮换时更新 QwenPaw 宿主 env 即可）。"
                    if token_source == "env"
                    else "Controller 管理员 token 验证通过：已保存。"
                ),
            }

        return {
            "ok": False,
            "error": "请填写管理员账号与密码，或 Controller 管理员 token（二选一；token 获取命令见设置页提示，或部署期注入 env AGENTTEAMS_CONTROLLER_TOKEN）",
        }
    # ── 多账号（对齐鸿蒙 App A2）：列表 / 添加 / 切换 / 移除 ─────
    @router.get("/accounts")
    async def list_accounts() -> Dict[str, Any]:
        """账号档案列表（秘密脱敏）+ 当前账号。"""
        from .. import accounts_store  # noqa: PLC0415

        return accounts_store.listed()

    @router.post("/accounts")
    async def add_account(request: Request) -> Dict[str, Any]:
        """添加账号：先用账密做一次入口登录校验，再写入账号档案。

 body: {label?, entry_url, entry_url_wan?, entry_auth_lan?, entry_auth_wan?,
 address_mode?, admin_username, admin_password, activate?}
 """
        from .. import accounts_store, entry_auth  # noqa: PLC0415

        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="请求体不是合法 JSON")
        if not isinstance(body, dict):
            raise HTTPException(status_code=400, detail="请求体必须是 JSON 对象")
        cfg_now = await asyncio.to_thread(config_mod.load_config)

        def _pick(name: str) -> Any:
            # 缺键=用当前配置的服务器槽（在「当前服务器」上加账号只需账密）；
            # 显式给出（含空串/None）=新服务器草稿值，不回落。
            if name in body:
                return body.get(name)
            return cfg_now.get(name)

        lan = config_mod.normalize_entry_url(_pick("entry_url"))
        wan = config_mod.normalize_entry_url(_pick("entry_url_wan"))
        username = str(body.get("admin_username") or "").strip()
        password = str(body.get("admin_password") or "")
        if not (lan or wan):
            raise HTTPException(status_code=400, detail="账号必须填写内网或外网入口地址")
        if not username or not password:
            raise HTTPException(status_code=400, detail="账号必须填写管理员账号和密码")
        mode = str(_pick("address_mode") or "auto")
        if mode not in ("auto", "lan", "wan"):
            mode = "auto"
        auth_lan = config_mod.normalize_entry_auth(_pick("entry_auth_lan"))
        auth_wan = config_mod.normalize_entry_auth(_pick("entry_auth_wan"))
        result = await entry_auth.verify_entry(
            lan,
            username,
            password,
            entry_url_wan=wan,
            auth_lan=auth_lan,
            auth_wan=auth_wan,
            address_mode=mode,
            timeout=8.0,
        )
        if not result.get("ok"):
            raise HTTPException(
                status_code=400,
                detail=f"登录校验失败：{result.get('error') or 'unknown'}",
            )
        prev_current = accounts_store.listed().get("current") or ""
        rec_id = accounts_store.upsert_current(
            {
                "entry_url": lan,
                "entry_url_wan": wan,
                "entry_auth_lan": auth_lan,
                "entry_auth_wan": auth_wan,
                "address_mode": mode,
                "admin_username": username,
                "admin_password": password,
            },
            label=str(body.get("label") or "").strip(),
        )
        if body.get("activate") and rec_id:
            await accounts_store.activate(rec_id)
        elif prev_current and prev_current != (rec_id or ""):
            # activate=false：添加/更新档案不应悄悄改当前账号（upsert_current
            # 会置 current）——恢复到原当前账号（若仍存在）。
            accounts_store.set_current(prev_current)
        out = accounts_store.listed()
        out["added"] = rec_id
        return out

    @router.post("/accounts/{account_id}/activate")
    async def activate_account(account_id: str) -> Dict[str, Any]:
        """切到指定账号（写 config + 自动登录 + 清缓存/重启同步游标）。"""
        from .. import accounts_store  # noqa: PLC0415

        try:
            res = await accounts_store.activate(account_id)
        except KeyError:
            raise HTTPException(status_code=404, detail="账号不存在")
        res["accounts"] = accounts_store.listed()
        return res

    @router.patch("/accounts/{account_id}")
    async def update_account(account_id: str, request: Request) -> Dict[str, Any]:
        """改账号档案（label / 密码）。改密码前先验证新密码可登录。"""
        from .. import accounts_store  # noqa: PLC0415

        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="请求体不是合法 JSON")
        if not isinstance(body, dict):
            raise HTTPException(status_code=400, detail="请求体必须是 JSON 对象")
        res = await accounts_store.update_account(account_id, body)
        res["accounts"] = accounts_store.listed()
        return res

    @router.delete("/accounts/{account_id}")
    async def delete_account(account_id: str) -> Dict[str, Any]:
        from .. import accounts_store  # noqa: PLC0415

        res = accounts_store.remove(account_id)
        res["accounts"] = accounts_store.listed()
        return res

    return router
