# -*- coding: utf-8 -*-
"""Address-entry parsing, credential helpers, defaults, redaction.

Pure helpers extracted from config.py - no module state of their own.
config.py keeps the on-disk state and the load/save/update core, and
re-exports everything defined here so existing import paths are
unchanged.
"""
from __future__ import annotations

import base64
import hashlib
import json
import re
from typing import Any, Dict, List, Optional, Union

# 地址条目 = 字符串（服务原生认证，
# 内网默认形态）或 {url, auth?}（显式覆盖凭据）。auth 类型：
# {"type": "basic", "username": ..., "password": ...} —— 网关 Basic 门
# {"type": "bearer", "token": ...} —— API key / 专用
# 无 auth = 用服务自身认证（controller token / matrix token / SGLang 无）。
# 单一出处：所有拨号点经 address_url()/auth_for_url()/headers_with_auth()
# 解析，不各写各的（逐个修补防护——新增拨号点只调 helper）。
AddressEntry = Union[str, Dict[str, Any]]


# ── 地址条目（str | {url, auth?}）解析与凭据 helper ──

_AUTH_TYPES = ("basic", "bearer")


def address_url(entry: Any) -> str:
    """地址条目 → URL 字符串（str 原样；dict 取 .url；其他 → ""）。

 不做 scheme 补全（X1c）——补全发生在拨号点的候选组层
 （address_candidates），这里保持原样避免二次归一化。
 """
    if isinstance(entry, str):
        return entry.strip()
    if isinstance(entry, dict):
        return str(entry.get("url") or "").strip()
    return ""


# ── D41 单一入口（AgentTeams entry）helper ──────────────────────────
# 设计：AgentTeams 已收敛为「一个入口地址」（Higress 单一入口）——
# /api/* → Controller，/_matrix/* → Matrix homeserver，/v1/* → 模型网关，
# Console 不对外。插件只需 entry_url + 一个 L1 管理员账密；controller /
# matrix 的 canonical 地址列表都由入口派生（同一 origin）。旧多地址配置
# 保留读取（config_schema=legacy），迁移后旧字段不硬删（回退/老版本可读）。


def is_single_entry(cfg: Any) -> bool:
    """统一入口形态判定：entry_url 或 entry_url_wan 任一非空。

 统一入口与旧多地址是二选一的两套登录形态：单入口激活时，旧多地址/
 每槽之外的 controller_token、Higress Console 等旧凭据一律忽略（不删除，
 清空入口地址后可回退旧模式）。
 """
    if not isinstance(cfg, dict):
        return False
    return bool(
        str(cfg.get("entry_url") or "").strip()
        or str(cfg.get("entry_url_wan") or "").strip()
    )


def normalize_entry_url(raw: Any) -> str:
    """入口地址归一：去首尾空白 + 去尾斜杠（无协议原样保留——保存时统一
 解析协议，与其它地址条目同路径）。"""
    return str(raw or "").strip().rstrip("/")


def derive_entry_addresses(entry: Any) -> Dict[str, List[str]]:
    """单一入口 → controller / matrix canonical 地址列表。

 同一 origin 上 controller 在 /api/v1、matrix 在 /_matrix（由入口路由），
 故列表元素就是入口 origin 本身；拨号点各自拼服务路径。
 """
    e = normalize_entry_url(entry)
    if not e:
        return {"controller_urls": [], "matrix_homeservers": []}
    return {"controller_urls": [e], "matrix_homeservers": [e]}


def normalize_entry_auth(raw: Any) -> Optional[Dict[str, str]]:
    """统一入口槽级鉴权归一（None = 服务自身认证/未配置）。

 对齐鸿蒙 App A8b：类型 none（缺省，等同 None）/ basic（username+password）/
 bearer（token）；basic/bearer 缺凭据或秘密为 "***" → None（视为未填）。
 """
    if not isinstance(raw, dict):
        return None
    if str(raw.get("type") or "").strip().lower() in ("", "none"):
        return None
    return _normalize_auth(raw)


def merge_entry_auth(old: Any, incoming: Any) -> Optional[Dict[str, str]]:
    """PUT /config 入口槽鉴权合并（缺键由调用方保持旧值，不调本函数）。

 语义对齐鸿蒙 A8b：None/""/{type:none} = 清除；basic/bearer 的 secret 为
 "***" 或空且同槽同类型（Basic 还需同用户名）→ 继承旧秘密；类型切换不继承。
 """
    if incoming is None or incoming == "":
        return None
    if not isinstance(incoming, dict):
        return None
    kind = str(incoming.get("type") or "").strip().lower()
    if kind in ("", "none"):
        return None
    prev = normalize_entry_auth(old) or {}
    if str(prev.get("type") or "").lower() != kind:
        prev = {}
    if kind == "basic":
        username = str(incoming.get("username") or "").strip()
        password = str(incoming.get("password") or "").strip()
        if (
            not password or password == "***"
        ) and str(prev.get("username") or "") == username:
            password = str(prev.get("password") or "")
        if username and password and password != "***":
            return {"type": "basic", "username": username, "password": password}
        return None
    if kind == "bearer":
        token = str(incoming.get("token") or "").strip()
        if (not token or token == "***") and str(prev.get("type") or "") == "bearer":
            token = str(prev.get("token") or "")
        if token and token != "***":
            return {"type": "bearer", "token": token}
        return None
    return None


def entry_auth_state(auth: Any) -> str:
    """入口槽鉴权存在态：none / username-only / saved（redact 前计算）。"""
    a = normalize_entry_auth(auth)
    if not a:
        return "none"
    if a.get("type") == "basic":
        if not str(a.get("username") or "").strip():
            return "none"
        return "saved" if str(a.get("password") or "").strip() else "username-only"
    return "saved" if str(a.get("token") or "").strip() else "none"


def derive_entry_addresses_dual(
    entry_lan: Any,
    entry_wan: Any,
    auth_lan: Any = None,
    auth_wan: Any = None,
) -> Dict[str, List[Any]]:
    """统一入口双槽（内网/外网）→ controller / matrix canonical 地址列表。

 对齐鸿蒙 App A8：`[内网, 外网]` 非空保序去重；槽带 basic/bearer 鉴权时
 输出 `{url, auth}` 条目（复用既有地址条目/鉴权/脱敏/合并语义）；无鉴权槽
 输出裸 URL 字符串（旧单入口形态逐字节不变）。
 """
    entries: List[Any] = []
    for raw, auth in ((entry_lan, auth_lan), (entry_wan, auth_wan)):
        url = normalize_entry_url(raw)
        if not url:
            continue
        if any(address_url(e) == url for e in entries):
            continue
        normalized = normalize_entry_auth(auth)
        entries.append({"url": url, "auth": normalized} if normalized else url)
    return {"controller_urls": list(entries), "matrix_homeservers": list(entries)}


def entry_from_legacy(config: Dict[str, Any]) -> str:
    """旧多地址配置 → 推导的入口候选（只读展示/迁移提示，绝不自动落盘）。

 顺序：controller（管理面主入口）> matrix > gateway。空/全空 → ""。
 旧部署的内外网两条路径可能并非同一 origin 的单一入口（例如 matrix 与
 controller 端口不同）——所以这里只做「建议」，是否迁移由用户显式保存。
 """
    if not isinstance(config, dict):
        return ""
    for key in ("controller_urls", "matrix_homeservers", "gateway_admin_urls"):
        for entry in config.get(key) or []:
            url = address_url(entry)
            if url:
                return url.rstrip("/")
    return ""


_SCHEME_HEAD_RE = re.compile(r"[a-zA-Z][a-zA-Z0-9+.\-]*")


def address_candidates(raw: str) -> List[str]:
    """地址（可省略 http(s)://）→ 可拨号候选 URL 列表（按条目分组的基础）。

 - 空/纯空白 → []。
 - 显式 scheme（http:// / https:// 大小写不敏感，及其他 scheme）→
   [原样] 单候选——旧配置（显式写法）零行为变化。判协议**显式查
   ``://``**，禁止用 urlsplit 推断（实测陷阱：urlsplit 把
   "ctlr.example.com:7113" 的 host 误读成 scheme、port 误读成 path）。
 - 无 ``://`` → 先显式规则拆 host/port（不用 urlsplit），候选顺序
   （端口优先于主机类型）：
     端口 443 → https 在前；端口 80 → http 在前；
     其他端口/无端口 → IPv4/IPv6 字面量 / localhost / 单标签（无点）
     主机 http 在前（curl 裸主机默认 http/80 同口径），含点域名
     https 在前（浏览器 HTTPS-First 公开行为）。
 - port 与 path/query 原样保留（h:6866/api → http://h:6866/api）。
 """
    s = (raw or "").strip()
    if not s:
        return []
    scheme, sep, _rest = s.partition("://")
    if sep and _SCHEME_HEAD_RE.fullmatch(scheme):
        # 显式 scheme（http/https 大小写不敏感 + 其他 scheme 原样透传）
        return [s]
    host, port, tail = _split_hostport_tail(s)
    if not host:
        return []
    port_no = int(port) if port and port.isdigit() else None
    if port_no == 443:
        order = ("https", "http")
    elif port_no == 80:
        order = ("http", "https")
    else:
        order = ("http", "https") if _host_prefers_http(host) else ("https", "http")
    hostport = host + (f":{port}" if port else "")
    return [f"{sch}://{hostport}{tail}" for sch in order]


def _split_hostport_tail(s: str) -> tuple:
    """无 scheme 地址 → (host, port|None, tail)。显式字符扫描拆分——
 禁用 urlsplit（会把 host:port 误读为 scheme/path）。tail 含前导
 "/" 或 "?"（path/query 原样保留）。"""
    idx = -1
    for i, ch in enumerate(s):
        if ch in "/?":
            idx = i
            break
    hostport, tail = (s[:idx], s[idx:]) if idx >= 0 else (s, "")
    if hostport.startswith("["):
        close = hostport.find("]")
        if close != -1:
            rest = hostport[close + 1 :]
            if not rest or rest.startswith(":"):
                port = rest[1:] if rest.startswith(":") else None
                return hostport[: close + 1], (port or None), tail
        return hostport, None, tail  # 畸形（括号未闭合等）→ 整体当 host 字面量
    if hostport.count(":") > 1:
        # 未加方括号的多冒号 = IPv6 字面量（带端口须方括号）→ 整体 host
        return hostport, None, tail
    if hostport.count(":") == 1:
        host, _, port = hostport.partition(":")
        return host, (port or None), tail
    return hostport, None, tail


def _host_prefers_http(host: str) -> bool:
    """无端口线索时主机类型 → http 是否在前。
 方括号 IPv6 / IPv4 字面量 / localhost / 单标签（无点）主机 → http 在
 前（内网默认形态，curl 裸主机默认 http/80 同口径）；含点域名 →
 https 在前（浏览器 HTTPS-First 公开行为）。"""
    if host.startswith("[") or host.lower() == "localhost" or "." not in host:
        return True
    if re.fullmatch(r"\d{1,3}(?:\.\d{1,3}){3}", host):
        return True
    return False


def _normalize_auth(raw: Any) -> Optional[Dict[str, str]]:
    """校验并归一化 auth 块；无效/缺凭据 → None（= 用服务原生认证）。

 basic 需 username+password；bearer 需 token。空串凭据视为未填。
 """
    if not isinstance(raw, dict):
        return None
    atype = str(raw.get("type") or "").strip().lower()
    if atype == "basic":
        u = str(raw.get("username") or "").strip()
        p = str(raw.get("password") or "").strip()
        if not (u and p and p != "***"):
            return None
        return {"type": "basic", "username": u, "password": p}
    if atype == "bearer":
        t = str(raw.get("token") or "").strip()
        if not t or t == "***":
            return None
        return {"type": "bearer", "token": t}
    return None


def _auth_norm(x: str) -> str:
    """凭据反查归一：去 http(s):// 前缀 + 去尾斜杠（两侧同口径）。
 scheme 无关 → 裸地址条目对该条目的任一候选（http/https）都命中
 同一份 auth（X1c 候选组共享凭据）。"""
    return re.sub(r"^https?://", "", x).rstrip("/")


def auth_for_url(entries: Any, url: str) -> Optional[Dict[str, str]]:
    """该 URL 对应的覆盖凭据（无/无效 → None）。

 url 匹配口径 = 两侧 _auth_norm（去 scheme 前缀 + rstrip("/")）后
 精确相等（配置里的 url 可能带尾斜杠/不带 scheme，拨号点拿任一
 候选 URL 反查结果一致——X1c）。
 """
    target = _auth_norm(url)
    for entry in entries or []:
        if address_url(entry) and _auth_norm(address_url(entry)) == target:
            return _normalize_auth((entry or {}).get("auth") if isinstance(entry, dict) else None)
    return None


def build_auth_map(entries: Any) -> Dict[str, Dict[str, str]]:
    """地址条目列表 → {url(rstrip 归一): 有效 auth}（无效/无凭据的条目不进表）。"""
    out: Dict[str, Dict[str, str]] = {}
    for entry in entries or []:
        u = address_url(entry)
        if not u or not isinstance(entry, dict):
            continue
        auth = _normalize_auth(entry.get("auth"))
        if auth:
            out[u.rstrip("/")] = auth
    return out


def headers_with_auth(auth: Optional[Dict[str, str]], headers: Dict[str, str]) -> Dict[str, str]:
    """应用覆盖凭据（无 auth/无效 → 原样返回 base headers）。

 只动 Authorization 一个头：basic → `Basic base64(u:p)` 整体替换；
 bearer → `Bearer <token>` 整体替换。不改写其他头。
 """
    if not auth:
        return headers
    out = dict(headers)
    if auth.get("type") == "basic":
        raw = f"{auth.get('username', '')}:{auth.get('password', '')}".encode("utf-8")
        out["Authorization"] = "Basic " + base64.b64encode(raw).decode("ascii")
    elif auth.get("type") == "bearer":
        out["Authorization"] = f"Bearer {auth.get('token', '')}"
    return out


def merge_address_entries(
    old_entries: Any, new_entries: Any
) -> List[AddressEntry]:
    """PUT /config 的地址列表合并（按位置配对，保留旧秘密）。

 规则（与 controller_token 的 "***" 占位符语义同源）：
 - 新条目=字符串 → 原样（显式降级：旧凭据丢弃）。
 - 新条目=dict：
 - auth 缺省/type=none → 字符串条目（显式清除凭据）。
 - 凭据字段空串或 "***" → 继承旧条目同名字段（脱敏回传=保持不变）。
 - url 为空 → **保留空槽占位 ""**（槽位≠内容：前端按 [0]=内网 /
   [1]=外网 回填，丢弃空槽会把外网条目挤到内网位）。
 - 循环结束后去尾部空槽（尾空无槽位语义）。
 - 旧列表更长的尾部条目 → 丢弃（前端始终提交完整两行）。
 """
    merged: List[AddressEntry] = []
    old_list = list(old_entries or [])
    for i, entry in enumerate(new_entries or []):
        if isinstance(entry, str):
            merged.append(entry.strip())
            continue
        if not isinstance(entry, dict):
            continue
        u = str(entry.get("url") or "").strip()
        if not u:
            merged.append("")
            continue
        old_entry = old_list[i] if i < len(old_list) else None
        old_auth = (
            _normalize_auth((old_entry or {}).get("auth"))
            if isinstance(old_entry, dict)
            else None
        ) or {}
        auth_in = entry.get("auth")
        if not isinstance(auth_in, dict) or str(auth_in.get("type") or "").strip().lower() in ("", "none"):
            merged.append(u)
            continue
        atype = str(auth_in.get("type") or "").strip().lower()
        if atype == "basic":
            username = str(auth_in.get("username") or "").strip() or str(old_auth.get("username") or "")
            password = str(auth_in.get("password") or "").strip()
            if not password or password == "***":
                password = str(old_auth.get("password") or "")
            if username and password and password != "***":
                merged.append({"url": u, "auth": {"type": "basic", "username": username, "password": password}})
            else:
                merged.append(u)
        elif atype == "bearer":
            token = str(auth_in.get("token") or "").strip()
            if not token or token == "***":
                token = str(old_auth.get("token") or "")
            if token and token != "***":
                merged.append({"url": u, "auth": {"type": "bearer", "token": token}})
            else:
                merged.append(u)
        else:
            merged.append(u)
    # 去尾部空槽：只有中间的「未填」占位有意义（保住后续条目的槽位）。
    while merged and merged[-1] == "":
        merged.pop()
    return merged

def credential_gaps(
    old_entries: Any, new_entries: Any
) -> List[Dict[str, Any]]:
    """保存前凭据意图检查（）。

 找出「用户明确选择覆盖凭据（basic/bearer）但凭据字段为空、且旧条目
 在同位置没有可继承的凭据」的条目——按 merge_address_entries 的继承
 规则，这种条目会**静默降级为无凭据字符串条目**（网关门 → 401），
 而保存响应仍报成功。现由调用方在保存前拦截/保存后显形，杜绝
 「显示已保存、实际没凭据」的糊涂态。

 返回缺失清单：[{"index": i, "type": "basic"|"bearer", "username": ...}]
 （username 仅 basic 且已填时给出，供错误文案定位）。
 与 merge_address_entries 的配对口径完全一致（按位置配对；旧列表更短
 的尾部位置=无旧凭据）。
 """
    gaps: List[Dict[str, Any]] = []
    old_list = list(old_entries or [])
    for i, entry in enumerate(new_entries or []):
        if not isinstance(entry, dict):
            continue
        auth_in = entry.get("auth")
        if not isinstance(auth_in, dict):
            continue
        atype = str(auth_in.get("type") or "").strip().lower()
        if atype not in ("basic", "bearer"):
            continue  # none/缺省=显式清除，无继承语义
        old_entry = old_list[i] if i < len(old_list) else None
        old_auth = (
            _normalize_auth((old_entry or {}).get("auth"))
            if isinstance(old_entry, dict)
            else None
        )
        # 继承只认**同类型**旧凭据（merge_address_entries 的字段口径：
        # basic 继承 username/password，bearer 继承 token；类型不同=
        # 无字段可继承 → 静默降级 str 条目，同缺口）。
        if old_auth and old_auth.get("type") != atype:
            old_auth = None
        if atype == "basic":
            username = str(auth_in.get("username") or "").strip()
            password = str(auth_in.get("password") or "").strip()
            # 空/"***" = 走继承；旧凭据也在 = 继承成功（无缺口）。
            if (not password or password == "***") and not old_auth:
                gaps.append({"index": i, "type": "basic",
                             "username": username})
        else:
            token = str(auth_in.get("token") or "").strip()
            if (not token or token == "***") and not old_auth:
                gaps.append({"index": i, "type": "bearer"})
    return gaps


def persisted_credential_kinds(entries: Any) -> List[str]:
    """地址列表 → 逐位置凭据形态（回读校验用）：
 "str"=无凭据 / "basic" / "bearer"。口径=redact 后前端可见的结构
 （凭据值已脱敏，但条目形态与 auth 类型保留）。"""
    out: List[str] = []
    for entry in entries or []:
        if isinstance(entry, dict):
            auth = _normalize_auth(entry.get("auth"))
            out.append(auth.get("type") if auth else "str")
        else:
            out.append("str")
    return out


_DEFAULTS: Dict[str, Any] = {
    # Ordered address lists — first reachable wins (auto-failover).
    "matrix_homeservers": [],  # e.g. ["http://10.0.0.10:6867", "https://agentteams.example.com:6867"]
    "controller_urls": [],  # e.g. ["http://10.0.0.10:8090"]
    # Optional admin token for L1 full view (same token on both paths).
    "controller_token": "",
    # L1 管理员验证二选一（同 dashboard 语义，仅 L1）——
    # ① admin 账号+密码：POST {gateway_admin_url}/session/login 验证，
    # 成功后持有 Console 管理员会话（console_session），供网关面
    # （AI routes/providers = 模型选择 alias 层数据源）消费。
    # ② controller_token（上）：Controller 管理 API 全量（现状）。
    "admin_username": "",
    "admin_password": "",
    # Higress Console（管理面）地址。**必填**（设计）：
    # 留空 = 验证时报可操作错误——不从 Controller 地址推导、不盲探端口
    # （宿主端口是安装时自选的，AGENTTEAMS_PORT_CONSOLE 默认 18001）。
    # Higress Console 双地址（canonical；legacy 单值键保留为
    # urls[0] 镜像，老读者兼容）。条目不限 2 个，按序降级。
    "gateway_admin_urls": [],
    "gateway_admin_url": "",
    # 控制台特效安抚——停用上游 RunningGlow
    # 旋转光环/呼吸层的动画（保留光效视觉）。默认开（省 GPU）；可关。
    # 保留为兼容键（新键 console_effects
    # 三档取代其功能；load 迁移时以其值推导 console_effects 初值，
    # 之后不再读写，老配置/老读者兼容）。
    "console_calm": True,
    # 控制台特效三档——
    # "light"（默认：动画保留、模糊半径封顶 6px）/ "off"（动画与模糊全停，
    # 等价旧 console_calm 开启）/ "full"（上游原样，零覆盖）。
    "console_effects": "light",
    # Console 管理员会话 cookie（session/login 成功后的 Set-Cookie 值，
    # 服务端自持，redact 脱敏，永不进前端可见明文）。
    "console_session": "",
    # Dashboard（工作台）地址——仅用于「打开 Tracing」跳转（调用链页面
    # 是 Dashboard 能力，插件不复制页面）。空=未配置 → 入口隐藏。
    "dashboard_url": "",
    # 可选模块：集群负载监控（L1 专属——不是每个部署都有本地 SGLang）。
    # enabled=false 时前端不渲染卡片、后端不注册语义（404），零痕迹。
    # 双地址（内网/外网）——有序数组，首个可达 + failover，
    # 与 matrix_homeservers/controller_urls 同构；旧版单地址 "url" 自动迁移。
    "sglang": {
        "enabled": False,
        "urls": [],  # e.g. ["http://192.168.x.x:30000", "https://你的域名:30000"]
    },
    # 地址手动固定档（"auto"=自动切换[默认] /
    # "lan"=固定内网[列表索引 0] / "wan"=固定外网[索引 1]）——固定档失败
    # 诚实报错不 failover，探测循环照跑只供显示。
    "address_mode": "auto",
    # ── D41 单一入口（AgentTeams entry）────────────────────────
    # 新版默认形态：只有一个入口地址 + 一个 L1 管理员账号；controller /
    # matrix / 模型都由入口派生。config_schema 标记当前配置形态
    # （single=单入口 / legacy=旧多地址），旧字段全部保留读取。
    "entry_url": "",
    # 外网入口（对齐鸿蒙 App A8）：entry_url = 内网槽；空 = 未配置外网。
    "entry_url_wan": "",
    # 入口每槽鉴权（对齐鸿蒙 A8b）：None = 服务自身认证；否则
    # {type: basic, username, password} / {type: bearer, token}。
    "entry_auth_lan": None,
    "entry_auth_wan": None,
    "config_schema": "legacy",
    "legacy_migrated": False,
    "matrix": {
        "user_id": "",
        "access_token": "",
        "device_id": "",
    },
}


def _hash_export_password(password: str, salt: str) -> str:
    """salted SHA-256（salt:password）——本地门控强度足够（单用户、非
 高并发撞库场景），不落明文。"""
    return hashlib.sha256(
        (salt + ":" + password).encode("utf-8"),
    ).hexdigest()


def _redact_entry_list(entries: Any) -> None:
    """地址条目内的 auth 秘密脱敏（username 保留——非机密，前端回显）。"""
    for entry in entries or []:
        if not isinstance(entry, dict):
            continue
        auth = entry.get("auth")
        if not isinstance(auth, dict):
            continue
        if auth.get("password"):
            auth["password"] = "***"
        if auth.get("token"):
            auth["token"] = "***"


def credential_state(cfg: Dict[str, Any]) -> Dict[str, Any]:
    """逐条凭据存在态（UI 自证显形用，取值只看有无不看值）。

    saved=完整凭据在 / username-only=只存了用户名（密码缺失——
    显示必须与 saved 区分开，「看起来有其实没存」是 basic 密码
    「要重新填」类投诉的观感根源）/ none=裸 URL 或无 auth。
    在 redact 之前对原始内存态计算（脱敏副本上算不出有无）。
    """
    def _entry_state(e: Any) -> str:
        if not isinstance(e, dict):
            return "none"
        a = e.get("auth")
        if not isinstance(a, dict):
            return "none"
        t = str(a.get("type") or "").strip().lower()
        if t == "basic":
            user = str(a.get("username") or "").strip()
            pw = str(a.get("password") or "").strip()
            if user and pw:
                return "saved"
            return "username-only" if user else "none"
        if t == "bearer":
            return "saved" if str(a.get("token") or "").strip() else "none"
        return "none"

    out: Dict[str, Any] = {
        key: [_entry_state(e) for e in cfg.get(key) or []]
        for key in ("matrix_homeservers", "controller_urls",
                    "gateway_admin_urls")
    }
    sg = cfg.get("sglang")
    out["sglang_urls"] = [
        _entry_state(e) for e in ((sg or {}).get("urls") or [])
    ]
    out["admin_password"] = (
        "saved" if str(cfg.get("admin_password") or "").strip() else "none"
    )
    out["entry_auth_lan"] = entry_auth_state(cfg.get("entry_auth_lan"))
    out["entry_auth_wan"] = entry_auth_state(cfg.get("entry_auth_wan"))
    return out


def redact(config: Dict[str, Any]) -> Dict[str, Any]:
    """Config safe to send back to the frontend (no secrets)."""
    out = json.loads(json.dumps(config))
    if out.get("controller_token"):
        out["controller_token"] = "***"
    # 地址条目内凭据（basic password / bearer token）。
    # gateway 双地址条目同语义（防 GET /config 泄露）。
    for key in ("matrix_homeservers", "controller_urls", "gateway_admin_urls"):
        _redact_entry_list(out.get(key))
    sg = out.get("sglang")
    if isinstance(sg, dict):
        _redact_entry_list(sg.get("urls"))
    # L1 管理员凭据：密码与 Console 会话脱敏；用户名保留（非机密，前端回显）。
    if out.get("admin_password"):
        out["admin_password"] = "***"
    if out.get("console_session"):
        out["console_session"] = "***"
    matrix = out.get("matrix") or {}
    if matrix.get("access_token"):
        matrix["access_token"] = "***"
    # 入口每槽鉴权（A8b）：password/token 脱敏，username/type 保留回显。
    for key in ("entry_auth_lan", "entry_auth_wan"):
        auth = out.get(key)
        if isinstance(auth, dict):
            if auth.get("password"):
                auth["password"] = "***"
            if auth.get("token"):
                auth["token"] = "***"
            if str(auth.get("type") or "").strip().lower() in ("", "none"):
                out[key] = None
    return out
