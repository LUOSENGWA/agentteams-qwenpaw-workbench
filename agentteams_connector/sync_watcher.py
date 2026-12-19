# -*- coding: utf-8 -*-
"""Matrix /sync 长轮询事件监听（IM 式触发，替代前端 30s 轮询）。

「30s 轮询是不是太笨了，不能像 IM 那样通过什么触发」——
Matrix /sync 本身就是 IM 事件流（Element 同款长轮询）。本模块在插件后端
起一个常驻 /sync 循环：长连接挂 30s 等事件，事件到达立即解析（延迟≈0）。

检测两类事件：
① @提到我 → 写宿主收件箱（os_notify → 白名单 source_type → 桌面 toast +
铃铛，与 useOsNotifyPoller 同一事件源）+ SSE 广播前端即时刷新。
② agentteams.workflow 任务状态变化（进行中→完成 等）→ 通知 + SSE，
前端刷新工作流三视图。多 homeserver 自动 failover（working 优先）。
SSE 不可用时前端回退轮询。
"""

from __future__ import annotations

import asyncio
import json as _json
import logging
import re
import time as _time
import urllib.parse as _urlparse
from collections import deque
from typing import Any, Dict, List, Optional, Tuple

import httpx

from .dial_gate import GatedAsyncClient

logger = logging.getLogger("qwenpaw.plugins.agentteams_qwenpaw_workbench.sync_watcher")

# 精简 sync filter：只收 timeline 最新事件 + m.muted_room account data
# （房间静音——Element 同款状态源，此处是通知引擎侧的消费点）。
_SYNC_FILTER = {
    "presence": {"not_types": ["*"]},
    "account_data": {"types": ["m.muted_room"]},
    # timeline limit=10（.271 从 2 回调）：limit=2 的动机是带宽（实测
    # 初始 sync 1.4MB 中消息占 ~1MB = 75 房 × 10 条，5Mbps 链路每次启动
    # 省 ~0.9MB），但 Matrix timeline limit 语义 = 每个 /sync 窗口内每房
    # 只回**最新 N 条**——一个 30s 长轮询窗口内某房新事件 >N 条时，被裁
    # 掉的事件不进 room_message 广播/mention 检测/审批解析；活跃房此时
    # 无拉取触发，中间段不可见，直到切 tab/可见性变化/断连 60s 兜底。
    # agent 输出是突发型的，>2 条/30s 常见 → limit=10 覆盖绝大多数突发；
    # 仍极端（>10 条/30s/房）时由前端既有 catchup 触发器（切 tab/可见性/
    # 重连）收口。代价 = 初始 sync 体积回升（仅启动一次，非稳态每轮）。
    "room": {
        "timeline": {
            "limit": 10,
            # types 白名单再收窄——timeline 只保留
            # watcher 实际消费的两类（m.room.message=摘要/推送/工作流载荷、
            # m.room.member=成员增减差分）；样本中 timeline 还混有 ~28KB
            # room.meta 等未被消费的事件。
            "types": ["m.room.message", "m.room.member"],
        }
    },
}

# ── SSE hub ────────────────────────────────────────────────────────────
_subscribers: List[asyncio.Queue] = []
_task: Optional[asyncio.Task] = None
_stop_event = asyncio.Event()
# 事件去重：sync 重连可能重放，按 event_id 去重。
_recent_ids: deque = deque(maxlen=2000)
# 逐房最新消息 ts——扫描跳过判据的
# 变更探针。每轮 /sync 事件就地更新（数据本就在手），空闲期零额外请求。
_room_last_ts: Dict[str, int] = {}


def room_last_ts(room_id: str) -> int:
    """该房最近一条消息 ts（0=本进程未见活动，扫描侧按『有变化』保守处理）。"""
    return _room_last_ts.get(room_id, 0)
_since: Optional[str] = None
_first_sync_done = False
_consecutive_failures = 0  # 连续 /sync 失败计数（token 失效/切账号自愈用）
# matrix access_token 失效检测（登录态可观测性）。
# /sync 401 且响应体是 Matrix JSON + auth 类 errcode（M_UNKNOWN_TOKEN /
# M_MISSING_TOKEN / M_FORBIDDEN）→ 判 token 已失效（改密/设备被踢/admin
# 重置），置位后降级为低频复核（180s）——死 token 轮询零收益，且此前
# 失效对前端完全不可见（@通知静默全断、无人知晓）。
# 注意区分：401 + 非 JSON body = 网关 Basic 门（Caddy），不是 token 失效。
_auth_invalid = False


def reset_state() -> None:
    """账号切换 → 丢弃旧账号的 sync 游标。

 since（next_batch）只对产生它的账号有效——切账号后拿旧 since 请求
 新账号的 /sync 会一直 401，循环空转（@提到我/任务状态通知全断）。
 账号切换（login、config.matrix 身份变更）必须调用。
 """
    global _since, _first_sync_done, _consecutive_failures, _auth_invalid
    _since = None
    _first_sync_done = False
    _consecutive_failures = 0
    _auth_invalid = False  # 新登录=新 token，失效标记清零
    _recent_ids.clear()
    _muted_rooms.clear()  # 静音集合是账号级状态，切账号重建
    _mention_buffer.clear()  # @我缓冲是账号级状态
    _room_meta.clear()  # 房间列表增量基线随账号重建
    _mention_eids.clear()
    _reminder_eids.clear()
    _approval_buffer.clear()  # 审批缓冲是账号级状态
    _approval_eids.clear()
    _invited_rooms.clear()  # 邀请基线是账号级状态


def auth_status() -> str:
    """matrix token 登录态（"valid" | "invalid"）。

 invalid 只在「401 + Matrix auth errcode」时置位——是确定性信号，
 不是连续失败推断（网络抖动/网关 401 不误报）。"""
    return "invalid" if _auth_invalid else "valid"


_AUTH_INVALID_ERRCODES = frozenset(
    ("M_UNKNOWN_TOKEN", "M_MISSING_TOKEN", "M_FORBIDDEN")
)


def is_auth_invalid_401(status_code: int, body: str) -> bool:
    """/sync 响应是否判定 matrix token 失效。

 判据=401 且 body 是 Matrix JSON + auth 类 errcode。401+非 JSON
 （网关 Basic 门，Caddy 空 body）/403/5xx 一律 False——不混淆
 「token 死」与「地址/门问题」。"""
    if status_code != 401:
        return False
    try:
        parsed = _json.loads(body) or {}
    except Exception:  # noqa: BLE001 - 非 JSON=网关门/截断，不判 token 死
        return False
    return str(parsed.get("errcode") or "") in _AUTH_INVALID_ERRCODES


async def restart(reason: str = "") -> None:
    """账号切换 → 重启 sync 循环并重置游标（router /login、put_config 调用）。"""
    await stop()
    reset_state()
    start()
    logger.info("sync watcher restarted (%s)", reason or "no reason")

# ── 任务状态记忆（① 状态变化检测）────────────────────────────────────
# 项目级：runId -> status；任务级："{runId}:{stepId}" -> status。
# 只在「旧状态存在且不同」时通知——首次见到只记录不通知（防噪音）。
_PROJECT_STATES: Dict[str, str] = {}
_TASK_STATES: Dict[str, str] = {}
# 已静音房间集合（account_data m.muted_room，Element 同款
# 跨客户端状态源）。首轮 /sync=全量，增量=diff（muted:false=取消静音）。
# 静音效果：该房间的 @提到我/任务状态变化不再写收件箱+不广播（消息本体
# 仍可见——静音≠退群，Element 语义一致）。
_muted_rooms: set = set()

# @我 实时缓冲——/sync 长轮询事件流即时写入（Element 同款：事件
# 驱动，非轮询扫描）；/room-mentions 端点直接读，零额外房间扫描。
# Element 机制 = Matrix /sync 长连接（事件到达即返回）；QwenPaw 宿主 =
# 2s 轮询本地收件箱（无外部连接只能轮询）；本插件两者都有 = 事件主路 + 轮询兜底。
from collections import OrderedDict

_mention_buffer: "deque[Dict[str, Any]]" = deque(maxlen=50)
_mention_eids: "OrderedDict[str, None]" = OrderedDict()
_reminder_eids: "OrderedDict[str, None]" = OrderedDict()


def get_mention_buffer(limit: int = 30) -> List[Dict[str, Any]]:
    """最近 @我 事件（新→旧），来自 /sync 事件流。"""
    items = list(_mention_buffer)
    items.reverse()
    return items[: max(1, min(int(limit), 50))]

# 工具审批请求（Tool Guard HITL）实时缓冲。
# Worker 受控工具调用会在房间发「🛡️ Approval Required」/旧版「⏳ Waiting
# for approval」——不带 @人类（旧逻辑只检测 @我 → 用户无提示，只能去
# Element 翻房间找，用户真机反馈）。/sync 事件流检测 → 宿主收件箱
# （桌面 toast）+ SSE + 本缓冲；解决检测 = 该房间后续出现 /approval
# 命令消息 → 移除最早一条未决项。
_approval_buffer: "deque[Dict[str, Any]]" = deque(maxlen=50)
_approval_eids: "OrderedDict[str, None]" = OrderedDict()

# 已通知的邀请房间集合（新邀请只通知一次；sync 重连/
# 重放时 rooms.invite 段会重复出现，按 room_id 去重）。首轮 /sync=基线
# （只建集合不通知，防插件启动把存量邀请轰炸成 toast）。
_invited_rooms: set = set()

# 房间列表增量基线（room_id → {name, member_count}）。
# 首轮全量 /sync 建基线，后续增量 diff 用；账号切换 reset_state 清空。
_room_meta: "Dict[str, Dict[str, Any]]" = {}
# ── 成员数低频审计（OBS-4 a+）──────────────────────────────────────────
# badge 口径 = /sync summary.m.joined_member_count（与 /joined_members 63/63
# 一致）；本审计是纵深防御：按 AGENTTEAMS_MEMBER_AUDIT_SECONDS（默认 600s）
# 抽样对账「缓存基线 vs 权威 /joined_members」，只记日志/状态，不发通知。
# 每轮最多 _MEMBER_AUDIT_LIMIT 房，避免大房间数时打爆拨号闸门。
_MEMBER_AUDIT_LIMIT = 200
_last_audit_mono = [0.0]
_member_audit: Dict[str, Any] = {
    "at": None,
    "checked": 0,
    "drift": 0,
    "runs": 0,
    "items": [],
    "error": None,
}


def member_audit_interval() -> float:
    import os as _os

    try:
        return max(
            0.0,
            float(_os.environ.get("AGENTTEAMS_MEMBER_AUDIT_SECONDS", "600") or 600),
        )
    except (TypeError, ValueError):
        return 600.0


def compare_member_counts(
    expect: Dict[str, int], actual: Dict[str, int]
) -> List[Dict[str, Any]]:
    """纯函数：缓存成员数 vs 权威成员数的漂移清单（审计与测试复用）。"""
    drift: List[Dict[str, Any]] = []
    for room_id, authoritative in actual.items():
        if room_id not in expect:
            continue
        badge = expect[room_id]
        try:
            same = int(badge) == int(authoritative)
        except (TypeError, ValueError):
            same = False
        if same:
            continue
        drift.append(
            {"room_id": room_id, "badge": badge, "authoritative": authoritative}
        )
    return drift


async def run_member_audit(limit: int = _MEMBER_AUDIT_LIMIT) -> Dict[str, Any]:
    """抽样对账缓存成员数 vs /joined_members（低频只读，失败不抛）。"""
    from . import config as config_mod
    from .router import _ordered_addresses  # noqa: PLC0415 - 惰性避免循环

    cfg = config_mod.load_config()
    matrix_cfg = cfg.get("matrix") or {}
    token = (matrix_cfg.get("access_token") or "").strip()
    me = (matrix_cfg.get("user_id") or "").strip()
    homeservers = _ordered_addresses(cfg, "matrix")
    now_iso = _time.strftime("%Y-%m-%dT%H:%M:%SZ", _time.gmtime())
    if not token or not me or not homeservers:
        _member_audit.update({"at": now_iso, "error": "matrix not configured", "items": []})
        return dict(_member_audit)
    target = dict(list(_room_meta.items())[: max(0, limit)])
    if not target:
        _member_audit.update(
            {"at": now_iso, "checked": 0, "drift": 0, "items": [], "error": None}
        )
        return dict(_member_audit)
    hs = homeservers[0]
    base = hs.rstrip("/")
    auth_headers = config_mod.headers_with_auth(
        config_mod.auth_for_url(cfg.get("matrix_homeservers"), hs),
        {"Authorization": f"Bearer {token}"},
    )

    async def _one(room_id: str) -> Tuple[str, Optional[int], str]:
        url = (
            base
            + "/_matrix/client/v3/rooms/"
            + _urlparse.quote(room_id, safe="")
            + "/joined_members"
        )
        try:
            async with GatedAsyncClient(timeout=15.0, verify=False) as client:
                resp = await client.get(url, headers=auth_headers)
            if resp.status_code >= 400:
                return room_id, None, f"HTTP {resp.status_code}"
            data = resp.json() if resp.content else {}
            joined = (data or {}).get("joined") or {}
            return room_id, len(joined), ""
        except Exception as exc:  # noqa: BLE001 - 审计不阻断主循环
            return room_id, None, str(exc)[:120]

    results = await asyncio.gather(*[_one(rid) for rid in target])
    actual: Dict[str, int] = {}
    errors: List[str] = []
    for room_id, count, err in results:
        if count is None:
            if err:
                errors.append(f"{room_id}: {err}")
            continue
        actual[room_id] = count
    expect = {
        rid: int((meta or {}).get("member_count") or 0)
        for rid, meta in target.items()
        if rid in actual
    }
    drift = compare_member_counts(expect, actual)
    _member_audit.update(
        {
            "at": now_iso,
            "checked": len(actual),
            "drift": len(drift),
            "runs": int(_member_audit.get("runs") or 0) + 1,
            "items": drift[:20],
            "error": errors[0] if errors and not actual else None,
            "errors": errors[:5],
        }
    )
    if drift:
        logger.warning(
            "member audit drift: %d/%d rooms (e.g. %s)",
            len(drift),
            len(actual),
            drift[:3],
        )
    return dict(_member_audit)


def member_audit_state() -> Dict[str, Any]:
    return dict(_member_audit)


def get_approval_buffer(limit: int = 30) -> List[Dict[str, Any]]:
    """最近未决工具审批请求（新→旧），来自 /sync 事件流。"""
    items = list(_approval_buffer)
    items.reverse()
    return items[: max(1, min(int(limit), 50))]


def parse_approval_request(body: str):
    """识别 Worker 审批请求消息（前端 RoomChat parseApproval 同款判据）。

 返回 (kind, approve_cmd, deny_cmd)；非审批请求 → None。
 """
    if "🛡️" in body and "Approval Required" in body:
        return ("approval", "/approval approve", "/approval deny")
    if "⏳" in body and "Waiting for approval" in body:
        return ("legacy", "/approve", "拒绝")
    return None


_APPROVAL_STATUSES = frozenset(
    ("pending", "approved", "rejected", "cancelled", "expired")
)
_APPROVAL_LEGACY_RUNTIMES = frozenset(
    ("openclaw", "qwenpaw", "hermes", "deepseek-harness", "openhuman", "codex")
)
_APPROVAL_ID_RE = re.compile(r"^[A-Za-z0-9_.:-]+$")
_APPROVAL_LEGACY_CONTEXT_RE = re.compile(r"^[A-Za-z0-9_.-]+$")


def approval_summary_from_content(content: Any) -> Optional[Dict[str, Any]]:
    """Project ``org.agentteams.approval`` to the safe fields the inbox needs.

    The Matrix event carries the full runtime approval (including tool
    ``parameters``).  The workbench SSE only needs identity / status / display
    fields so the frontend can show pending approvals and resolve receipts.
    Field validation mirrors the frontend ``parseRuntimeApproval`` shape; any
    malformed or unrelated content yields ``None``.  For edit events the
    approval is taken from ``m.new_content`` when present.
    """
    if not isinstance(content, dict):
        return None
    raw = content.get("org.agentteams.approval")
    new_content = content.get("m.new_content")
    if isinstance(new_content, dict) and "org.agentteams.approval" in new_content:
        raw = new_content.get("org.agentteams.approval")
    if not isinstance(raw, dict):
        return None

    version = raw.get("version")
    if isinstance(version, bool) or not isinstance(version, int) or version != 1:
        return None
    runtime = raw.get("runtime")
    if not isinstance(runtime, str) or not runtime:
        return None
    request_id = raw.get("request_id")
    if (
        not isinstance(request_id, str)
        or not request_id
        or not _APPROVAL_ID_RE.match(request_id)
    ):
        return None
    status = raw.get("status")
    if status not in _APPROVAL_STATUSES:
        return None

    reply_format = raw.get("reply_format")
    if reply_format is not None:
        if reply_format != "com.agentteams.answer":
            return None
    elif runtime not in _APPROVAL_LEGACY_RUNTIMES:
        return None
    context_id = raw.get("context_id")
    if reply_format == "com.agentteams.answer" or runtime == "codex":
        if (
            not isinstance(context_id, str)
            or not context_id
            or not _APPROVAL_ID_RE.match(context_id)
        ):
            return None
    elif runtime in ("hermes", "deepseek-harness", "openhuman"):
        if (
            not isinstance(context_id, str)
            or not context_id
            or not _APPROVAL_LEGACY_CONTEXT_RE.match(context_id)
        ):
            return None
    tool_name = raw.get("tool_name")
    if status == "pending" and (
        not isinstance(tool_name, str) or not tool_name
    ):
        return None

    summary: Dict[str, Any] = {
        "version": 1,
        "runtime": runtime,
        "request_id": request_id,
        "status": status,
    }
    if isinstance(context_id, str) and context_id:
        summary["context_id"] = context_id
    if isinstance(reply_format, str) and reply_format:
        summary["reply_format"] = reply_format
    if isinstance(tool_name, str) and tool_name:
        summary["tool_name"] = tool_name
    for field in ("severity", "risk_details"):
        value = raw.get(field)
        if isinstance(value, str) and value:
            summary[field] = value
    expires_at = raw.get("expires_at")
    if isinstance(expires_at, (int, float)) and not isinstance(expires_at, bool):
        summary["expires_at"] = expires_at
    return summary


def room_message_event_payload(
    content: Dict[str, Any],
    event_id: str,
    sender: str,
    ts: int,
) -> Dict[str, Any]:
    """Build the minimal ``event`` payload of a room_message SSE trigger."""
    payload: Dict[str, Any] = {
        "event_id": event_id,
        "sender": sender,
        "ts": ts,
        "body": str(content.get("body") or ""),
        "msgtype": str(content.get("msgtype") or ""),
        "relates_to": content.get("m.relates_to"),
        "formatted": content.get("formatted")
        if content.get("format") == "org.matrix.custom.html"
        else None,
    }
    approval = approval_summary_from_content(content)
    if approval is not None:
        payload["approval"] = approval
    return payload


def _approval_command_body(body: str) -> str:
    """剥掉审批命令的 @Worker 前缀，返回纯命令部分。

 插件审批卡发的命令是 ``@worker1 /approval approve``（无 @ 不进
 Worker 消费队列，必须带前缀）；历史/手工命令可能是裸 ``/approval
 approve``。两种形态都要识别——否则房间侧决议传导（宿主桥消解 +
 缓冲清理）对插件卡路径完全失效（修复）。
 """
    b = (body or "").strip()
    if b.startswith("@") and " " in b:
        b = b.split(" ", 1)[1].strip()
    return b


def _is_approval_command(body: str) -> bool:
    """人类发出的审批命令消息（批准/拒绝）——审批解决信号。"""
    return _approval_command_body(body).startswith(
        ("/approval approve", "/approval deny", "/approve"),
    )


def _approval_command_kind(body: str) -> str:
    """'approve' | 'deny'——审批命令方向（房间侧决议传导宿主桥用）。
 仅在 _is_approval_command 为 True 时调用。"""
    b = _approval_command_body(body)
    if b.startswith("/approval deny"):
        return "deny"
    return "approve"  # /approval approve / /approve


_MAX_STATES = 500

# 状态 → 中文标签（通知文案用）。
_STATUS_LABEL = {
    "pending": "待办",
    "planned": "待办",
    "assigned": "已派发",
    "delegated": "已派发",
    "in_progress": "进行中",
    "in-progress": "进行中",
    "submitted": "已提交",
    "completed": "已完成",
    "done": "已完成",
    "success": "已完成",
    "failed": "失败",
    "error": "失败",
    "blocked": "阻塞",
    "cancelled": "已取消",
    "revision": "需修订",
}


def _status_label(status: str) -> str:
    return _STATUS_LABEL.get(status, status or "未知")


def _status_severity(status: str) -> str:
    if status in ("completed", "done", "success"):
        return "success"
    if status in ("failed", "error", "blocked", "cancelled"):
        return "warning"
    return "info"


def _remember(d: Dict[str, str], key: str, value: str) -> None:
    """记录状态并控制容量：超限时清掉最早的一半（近似 LRU，够用）。"""
    if len(d) >= _MAX_STATES:
        keys = list(d.keys())
        for k in keys[: _MAX_STATES // 2]:
            d.pop(k, None)
    d[key] = value


def subscribe() -> "asyncio.Queue":
    q: asyncio.Queue = asyncio.Queue(maxsize=64)
    _subscribers.append(q)
    return q


def unsubscribe(q: "asyncio.Queue") -> None:
    if q in _subscribers:
        _subscribers.remove(q)


# ── SSE 诊断（R1-A3：GET /events?debug=1）─────────────────────────────
# 计数 = 当前连接的 debug 连接数；>0 时逐广播输出 type/room/sender、
# room_message 逐条输出跳过原因（「这条消息为什么没推」一眼定位）。
# 默认关零开销；计数制避免一个 debug 连接断开把另一个的开关关掉。
_debug_refs: int = 0


def debug_enabled() -> bool:
    """是否有 debug SSE 连接在场（_broadcast/room_message 门控）。"""
    return _debug_refs > 0


def debug_acquire() -> None:
    """debug SSE 连接建立（router /events?debug=1 建连时调用）。"""
    global _debug_refs
    _debug_refs += 1


def debug_release() -> None:
    """debug SSE 连接断开（router finally 调用；0 处截断，不会变负）。"""
    global _debug_refs
    if _debug_refs > 0:
        _debug_refs -= 1


def is_agent_internal_projection(content: Any) -> bool:
    """Controller 用房间投递的 agent 调度投影（assistant_digest）不是聊天内容。

    结构见 controller coordination_transport.go 的 coordinationPayload：
    content["org.agentteams.coordination"]["channel_meta"] 中
    api_projection=true 且 teamharness_coordination.kind=assistant_digest。
    """
    if not isinstance(content, dict):
        return False
    coordination = content.get("org.agentteams.coordination")
    if not isinstance(coordination, dict):
        return False
    channel = coordination.get("channel_meta")
    if not isinstance(channel, dict) or channel.get("api_projection") is not True:
        return False
    th = channel.get("teamharness_coordination")
    kind = th.get("kind") if isinstance(th, dict) else ""
    return kind == "assistant_digest"


def room_message_broadcast_decision(
    baseline: bool,
    sender: str,
) -> "Tuple[bool, str]":
    """一条 m.room.message 是否广播 room_message SSE 触发（纯函数，可单测）。

 返回 (是否广播, 跳过原因)：
 - baseline：首轮存量不重放；
 - no-sender：无发送者事件无语义（前端无法归属）。
 R1（16.23）：不再排除自己的消息——前端乐观回显与 SSE 合并按
 event_id 去重，重复合并幂等无副作用；旧行为下非活动房间里的
 自己消息要切房/手动刷新才进缓存。
 """
    if baseline:
        return False, "baseline"
    if not sender:
        return False, "no-sender"
    return True, ""


async def _broadcast(event: Dict[str, Any]) -> None:
    if debug_enabled():
        logger.debug(
            "SSE broadcast: type=%s room=%s sender=%s",
            event.get("type", ""),
            event.get("room_id", ""),
            event.get("sender", ""),
        )
    for q in list(_subscribers):
        try:
            q.put_nowait(event)
        except asyncio.QueueFull:  # noqa: PERF203 - 慢消费者丢事件不阻塞
            pass


def start() -> None:
    """启动后台 /sync 循环（幂等）。由 plugin.register_startup_hook 调用。"""
    global _task
    if _task and not _task.done():
        return
    _stop_event.clear()
    _task = asyncio.create_task(_run())
    logger.info("sync watcher started")


async def stop() -> None:
    """停止后台循环。由 plugin.register_shutdown_hook 调用。"""
    _stop_event.set()
    if _task and not _task.done():
        _task.cancel()
        try:
            await _task
        except asyncio.CancelledError:  # pragma: no cover
            pass
    logger.info("sync watcher stopped")


# 工具调用转录标记（「🔧 **tool** ```json...```」形态，agent 执行记录）
# —— D8 写入侧修复（beta9.13）：L1 inbox_events.json 实证（2026-11-21
# nav-e2e 残留 21 条中 3 条裸显工具转录 JSON）= 正文兜底提及判据被
# 转录内嵌 "@admin" 字面量误触发 → 原始转录体进宿主收件箱。
_TOOL_CALL_MARKER = "🔧 **"


def _is_agent_mechanism(body: str) -> bool:
    """agent 机制消息判据（D8，beta9.13 根因修复）：工具调用转录
    （``🔧 **tool** ```json````` 形态）= agent 自身执行记录，不是
    面向人的消息。实证（2026-11-21 nav-e2e 残留，L1
    inbox_events.json）：manager 的 teamharness__message /
    execute_shell_command 转录消息内嵌 "@admin" 字面量 → 正文兜底
    提及判据（``f"@{localpart}" in body``，L1051 区域）触发 → 原始
    转录体写宿主收件箱 = 「协议 payload 直接当文本显示」的写入侧根因。
    命中 = 不写收件箱、不进 mention 缓冲（/room-mentions 同样非人面）。
    """
    return _TOOL_CALL_MARKER in (body or "")


def _mention_body(sender: str, body: str) -> str:
    local = sender.split(":", 1)[0].lstrip("@")
    return f"{local}：{(body or '').strip().replace(chr(10), ' ')[:100]}"


async def _append_inbox(
    title: str,
    body: str,
    severity: str,
    source_id: str = "agentteams-qwenpaw-workbench",
    payload: Optional[Dict[str, Any]] = None,
) -> None:
    """写宿主收件箱（os_notify → 白名单 source_type → 桌面 toast + 铃铛）。"""
    try:
        from qwenpaw.app.inbox_store import append_event

        await append_event(
            agent_id=None,
            source_type="cron",  # OS 通知白名单 PUSH_MESSAGE_SOURCES
            source_id=source_id,
            event_type="plugin",
            status="info",
            title=title,
            body=body,
            severity=severity,
            payload=payload,
        )
    except Exception as exc:  # noqa: BLE001 - 非 QwenPaw 宿主/IO 失败不阻塞
        logger.debug("inbox append failed: %s", exc)


def _is_muted(room_id: str) -> bool:
    """房间静音门（@通知/任务状态通知共用）。"""
    return room_id in _muted_rooms


async def _notify_mention(
    sender: str,
    body: str,
    room_id: str,
    event_id: str = "",
    ts: int = 0,
) -> None:
    """@提到我：实时缓冲+ 收件箱 + SSE 广播。"""
    if _is_muted(room_id):
        return  # 静音房间不通知（消息本体仍可见）
    if _is_agent_mechanism(body):
        # D8（beta9.13）：agent 机制消息（工具调用转录）不是面向人的
        # 提及——正文兜底判据会因转录内嵌 "@admin" 字面量误触发（实证
        # 2 条：teamharness__message / execute_shell_command）。不写
        # 收件箱、不进 mention 缓冲、不广播。
        return
    # 实时缓冲（event_id 去重；sync 重放安全）。
    if event_id and event_id not in _mention_eids:
        _mention_buffer.append(
            {
                "room_id": room_id,
                "event_id": event_id,
                "sender": sender,
                "body": (body or "")[:200],
                "ts": int(ts or 0),
            }
        )
        _mention_eids[event_id] = None
        while len(_mention_eids) > 200:
            _mention_eids.popitem(last=False)
    payload = {
        "type": "mention",
        "room_id": room_id,
        "sender": sender,
        "body": _mention_body(sender, body),
    }
    await _append_inbox("@ 提到你", payload["body"], "warning")
    await _broadcast(payload)


def assistant_reminder_from_content(content: Any) -> Optional[Dict[str, str]]:
    """Extract the human-addressed assistant reminder marker (root event only)."""
    if not isinstance(content, dict):
        return None
    raw = content.get("org.agentteams.assistant_reminder")
    if not isinstance(raw, dict):
        return None
    recipient = str(raw.get("recipient") or "").strip()
    if not recipient:
        return None
    return {
        "recipient": recipient,
        "title": str(raw.get("title") or "助理提醒").strip() or "助理提醒",
        "kind": str(raw.get("kind") or "").strip(),
        "request_id": str(raw.get("requestId") or "").strip(),
    }


def _reminder_summary(body: str) -> str:
    first = re.split(r"\r?\n\s*\r?\n", body or "", maxsplit=1)[0]
    first = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", first)
    first = re.sub(r"[*_`]", "", first)
    return re.sub(r"\s+", " ", first).strip()[:180]


async def _notify_reminder(
    *,
    title: str,
    recipient: str,
    body: str,
    room_id: str,
    event_id: str,
    sender: str,
    kind: str = "",
    request_id: str = "",
) -> None:
    """Human-addressed assistant reminder -> host inbox + SSE (deduped)."""
    if _is_muted(room_id):
        return
    if event_id and event_id in _reminder_eids:
        return
    if event_id:
        _reminder_eids[event_id] = None
        while len(_reminder_eids) > 200:
            _reminder_eids.popitem(last=False)
    payload = {
        "type": "assistant_reminder",
        "room_id": room_id,
        "event_id": event_id,
        "sender": sender,
        "recipient": recipient,
        "title": title,
        "kind": kind,
        "request_id": request_id,
    }
    await _append_inbox(
        f"{title} 发来一条提醒",
        _reminder_summary(body),
        "info",
        source_id="agentteams-qwenpaw-workbench-assistant-reminder",
        payload=payload,
    )
    await _broadcast(payload)


async def _notify_approval(
    kind: str,
    approve_cmd: str,
    deny_cmd: str,
    sender: str,
    body: str,
    room_id: str,
    event_id: str = "",
    ts: int = 0,
) -> None:
    """工具审批请求 → 缓冲 + 收件箱（桌面 toast）+ SSE。"""
    if _is_muted(room_id):
        return  # 静音房间不通知（与 @我 同语义）
    if event_id and event_id not in _approval_eids:
        _approval_buffer.append(
            {
                "room_id": room_id,
                "event_id": event_id,
                "sender": sender,
                "body": (body or "")[:200],
                "ts": int(ts or 0),
                "kind": kind,
                "approve_cmd": approve_cmd,
                "deny_cmd": deny_cmd,
            }
        )
        _approval_eids[event_id] = None
        while len(_approval_eids) > 200:
            _approval_eids.popitem(last=False)
    local = sender.split(":", 1)[0].lstrip("@")
    payload = {
        "type": "approval_request",
        "room_id": room_id,
        "event_id": str(event_id or ""),
        "sender": sender,
        "body": f"{local}：{(body or '').strip().replace(chr(10), ' ')[:100]}",
        "kind": kind,
        "approve_cmd": approve_cmd,
        "deny_cmd": deny_cmd,
        "ts": int(ts or 0),
    }
    await _append_inbox(
        "🛡️ 工具审批请求", payload["body"], "warning",
        source_id="agentteams-qwenpaw-workbench-approval",
    )
    await _broadcast(payload)
    # 桥接宿主收件箱审批（导航抖动+红点+审批条目+
    # 一键批准/拒绝）。特性探测降级：宿主无 create_pending_summary → 静默
    # 跳过（插件内审批卡不受影响）。决议回传走 host_bridge 的 future 回调。
    try:
        from . import host_bridge

        asyncio.create_task(
            host_bridge.bridge.inject(
                {
                    "room_id": room_id,
                    "event_id": event_id,
                    "sender": sender,
                    "body": body,
                    "approve_cmd": approve_cmd,
                    "deny_cmd": deny_cmd,
                    "ts": int(ts or 0),
                },
            ),
        )
    except Exception as exc:  # noqa: BLE001
        logger.debug("host approval bridge inject skipped: %s", exc)


async def _resolve_approval(
    room_id: str,
    reply_to: str = "",
    thread_root: str = "",
    approved: bool = True,
) -> None:
    """审批已解决（该房间出现 /approval 命令）→
 移除未决项 + SSE 通知前端刷新。
 优先按 reply 链精确匹配删除（命令 thread reply →
 审批 event_id），并把房间侧决议通知宿主桥——宿主收件箱记录立即
 消解，防 30 分钟超时兜底补发陈旧反向命令。"""
    removed = None
    targets = {e for e in (reply_to, thread_root) if e}
    if targets:
        for i, item in enumerate(_approval_buffer):
            if (item.get("room_id") == room_id
                    and str(item.get("event_id") or "") in targets):
                removed = _approval_buffer[i]
                del _approval_buffer[i]  # deque 无 pop(index)——用索引读+del
                break
    if removed is None:
        for i, item in enumerate(_approval_buffer):
            if item.get("room_id") == room_id:
                removed = _approval_buffer[i]
                del _approval_buffer[i]  # deque 无 pop(index)——用索引读+del
                break
    if removed is not None:
        _approval_eids.pop(str(removed.get("event_id") or ""), None)
    removed_event_id = (
        str(removed.get("event_id") or "") if removed is not None else ""
    )
    await _broadcast(
        {
            "type": "approval_resolved",
            "room_id": room_id,
            "event_id": removed_event_id,
        }
    )
    # 房间侧决议传导宿主桥（<2.1 宿主 bridge=None → 静默 no-op）。
    try:
        from . import host_bridge
        hb = host_bridge.bridge
        if hb is not None and removed is not None:
            hb.note_room_resolved(
                approved,
                event_id=str(removed.get("event_id") or ""),
                room_id=room_id,
            )
    except Exception:  # noqa: BLE001
        pass


async def _notify_invite(
    room_id: str,
    name: str,
    inviter: str,
    ts: int = 0,
) -> None:
    """新房间邀请 → 收件箱（桌面 toast）+ SSE。
 接受/拒绝 UI 在团队概览（chat tab）邀请区，单一事实源。"""
    if _is_muted(room_id):
        return
    local = inviter.split(":", 1)[0].lstrip("@") if inviter else ""
    body = f"{local or '未知用户'} 邀请你加入房间：{name}"
    await _append_inbox(
        "📩 新邀请", body, "warning",
        source_id="agentteams-qwenpaw-workbench-invite",
    )
    await _broadcast(
        {
            "type": "invite",
            "room_id": room_id,
            "name": name,
            "inviter": inviter,
            "ts": int(ts or 0),
        }
    )


async def _notify_task_status(
    kind: str,
    title: str,
    old_status: str,
    new_status: str,
    room_id: str,
    project: str,
) -> None:
    """任务状态变化：收件箱（severity 按终态区分）+ SSE 广播。"""
    if _is_muted(room_id):
        return  # 静音房间不通知（消息本体仍可见）
    subject = "任务完成" if new_status in ("completed", "done", "success") else "任务状态变化"
    body = (
        f"{title}：{_status_label(old_status)} → {_status_label(new_status)}"
        f"（{project}）"
    )
    payload = {
        "type": "task_status",
        "kind": kind,
        "room_id": room_id,
        "title": title,
        "old_status": old_status,
        "new_status": new_status,
        "project": project,
        "body": body,
    }
    await _append_inbox(subject, body, _status_severity(new_status))
    await _broadcast(payload)


def _track_workflow(wf: Dict[str, Any], room_id: str) -> None:
    """跟踪 agentteams.workflow 状态：项目级 + steps 任务级。
 同步调用（轻量内存操作），通知经 asyncio 队列由 _run 驱动。"""
    run_id = str(wf.get("runId") or wf.get("run_id") or "")
    project = str(wf.get("title") or wf.get("name") or run_id or "未命名任务")
    project_status = str(wf.get("status") or "")

    # 项目级状态变化。
    if run_id and project_status:
        prev = _PROJECT_STATES.get(run_id)
        if prev and prev != project_status:
            # 项目状态变化也走任务通知（kind=project）。
            asyncio.create_task(
                _notify_task_status(
                    "project", project, prev, project_status, room_id, project
                )
            )
        _remember(_PROJECT_STATES, run_id, project_status)

    # steps 任务级。
    steps = wf.get("steps") or []
    if not isinstance(steps, list):
        return
    for step in steps:
        if not isinstance(step, dict):
            continue
        step_id = str(step.get("id") or step.get("name") or "")
        step_title = str(step.get("name") or step.get("title") or step_id or "任务")
        step_status = str(step.get("status") or "")
        if not step_id or not step_status:
            continue
        key = f"{run_id}:{step_id}"
        prev = _TASK_STATES.get(key)
        if prev and prev != step_status:
            asyncio.create_task(
                _notify_task_status(
                    "task", step_title, prev, step_status, room_id, project
                )
            )
        _remember(_TASK_STATES, key, step_status)


def build_room_list_diff(
    payload: Dict[str, Any], baseline: bool
) -> "Tuple[List[Dict[str, Any]], List[str]]":
    """：从一轮 /sync payload 收集
 各 join 房间元数据增量 diff——(diff_items, left_room_ids)。

 纯函数（除维护模块级基线 ``_room_meta``，账号切换 reset_state 清空）：
 - baseline 轮：首轮全量 /sync 带全部房间 state → 只建基线（name/member
 count），不产 diff（前端首载走全量 /teams/sync，不依赖增量）。
 - 基线后新房间：新房间 /sync 带全 state → 建 summary（name/member_count
 /last_ts/last_sender/last_body），diff 项带 ``new=True``，前端插入。
 - 已有房间：m.room.name 变更 / m.room.member join-leave 增减 /
 timeline 最大 ts（最后活动）/ unread_notifications / m.typing，
 有变更才产项（变更字段最小化载荷）。
 - leave 段：房间退出 join → 从基线移除并进 left（前端从列表移除）。
 """
    room_diff: List[Dict[str, Any]] = []
    room_left: List[str] = []
    rooms = (payload.get("rooms") or {}).get("join") or {}
    for rid_key, rdata in rooms.items():
        rid_str = str(rid_key)
        rdata = rdata if isinstance(rdata, dict) else {}
        state_events = ((rdata.get("state") or {}).get("events")) or []
        tl_events = ((rdata.get("timeline") or {}).get("events")) or []
        ephemeral = ((rdata.get("ephemeral") or {}).get("events")) or []
        meta = _room_meta.get(rid_str)
        if meta is None:
            nm = ""
            # 基线计数与列表 badge 同口径：/sync summary 的权威值优先（OBS-4：
            # state 段只含 timeline 窗口起点前状态，末事件为 join 时少 1）。
            hinted = ((rdata.get("summary") or {}).get("m.joined_member_count"))
            hinted_ok = isinstance(hinted, int) and hinted >= 0
            mc = int(hinted) if hinted_ok else 0
            for sev in state_events:
                if not isinstance(sev, dict):
                    continue
                st = sev.get("type")
                sc = sev.get("content") or {}
                if st == "m.room.name":
                    nm = str(sc.get("name") or "")
                elif st == "m.room.member" and sc.get("membership") == "join" and not hinted_ok:
                    mc += 1
            _room_meta[rid_str] = {"name": nm, "member_count": mc}
            if baseline:
                continue  # 基线轮只建基线不广播
            item: Dict[str, Any] = {
                "room_id": rid_str,
                "new": True,
                "name": nm,
                "member_count": mc,
            }
            last_ts = 0
            last_sender = ""
            last_body = ""
            for ev in tl_events:
                if not isinstance(ev, dict):
                    continue
                ts = int(ev.get("origin_server_ts") or 0)
                if ts > last_ts:
                    last_ts = ts
                if ev.get("type") == "m.room.message":
                    last_sender = str(ev.get("sender") or "")
                    ec = ev.get("content") or {}
                    if isinstance(ec, dict):
                        last_body = str(ec.get("body") or "")[:120]
            if last_ts:
                item["last_ts"] = last_ts
            if last_sender:
                item["last_sender"] = last_sender
            if last_body:
                item["last_body"] = last_body
            room_diff.append(item)
            continue
        # 已有房间：收集变更（无变更不广播）。
        item = {"room_id": rid_str}
        changed = False
        for coll in (state_events, tl_events):
            for ev in coll:
                if not isinstance(ev, dict):
                    continue
                st = ev.get("type")
                ec = ev.get("content") or {}
                if not isinstance(ec, dict):
                    ec = {}
                if st == "m.room.name":
                    nn = str(ec.get("name") or "")
                    if nn != meta["name"]:
                        meta["name"] = nn
                        item["name"] = nn
                        changed = True
                elif st == "m.room.member":
                    mship = ec.get("membership")
                    if mship == "join":
                        meta["member_count"] = int(meta["member_count"]) + 1
                        item["member_count"] = meta["member_count"]
                        changed = True
                    elif mship in ("leave", "kick", "ban"):
                        meta["member_count"] = max(0, int(meta["member_count"]) - 1)
                        item["member_count"] = meta["member_count"]
                        changed = True
        # 最后活动=本批 timeline 最大 ts（增量 /sync 只含新事件，单调前进）。
        last_ts = 0
        for ev in tl_events:
            if not isinstance(ev, dict):
                continue
            ts = int(ev.get("origin_server_ts") or 0)
            if ts > last_ts:
                last_ts = ts
            if ev.get("type") == "m.room.message":
                item["last_sender"] = str(ev.get("sender") or "")
                ec2 = ev.get("content") or {}
                if isinstance(ec2, dict) and not ec2.get("m.new_content"):
                    item["last_body"] = str(ec2.get("body") or "")[:120]
        if last_ts:
            item["last_ts"] = last_ts
            changed = True
        # 未读（sync 增量响应为有新事件的房间带 unread_notifications）。
        un = rdata.get("unread_notifications")
        if isinstance(un, dict):
            if "notification_count" in un:
                item["unread"] = int(un.get("notification_count") or 0)
                changed = True
            if "highlight_count" in un:
                item["unread_highlight"] = int(un.get("highlight_count") or 0)
                changed = True
        # typing（ephemeral；驱动群卡蓝灯）。
        for ev in ephemeral:
            if not isinstance(ev, dict) or ev.get("type") != "m.typing":
                continue
            item["typing"] = list(((ev.get("content") or {}).get("user_ids")) or [])
            changed = True
        if changed:
            room_diff.append(item)
    # leave 段 → 房间列表移除。
    for lrid in ((payload.get("rooms") or {}).get("leave") or {}):
        lrid = str(lrid)
        if lrid in _room_meta:
            _room_meta.pop(lrid, None)
            room_left.append(lrid)
    return room_diff, room_left


async def _run() -> None:
    """常驻 /sync 循环：长连接（timeout=30s）等事件，到达即处理。
 多 homeserver failover：working 地址优先，逐个尝试，失败换下一个。"""
    global _since, _first_sync_done, _consecutive_failures
    from . import config as config_mod
    from .router import _mark_working, _ordered_addresses  # noqa: PLC0415

    while not _stop_event.is_set():
        cfg = config_mod.load_config()
        matrix_cfg = cfg.get("matrix") or {}
        token = (matrix_cfg.get("access_token") or "").strip()
        me = (matrix_cfg.get("user_id") or "").strip()
        homeservers = _ordered_addresses(cfg, "matrix")
        if not token or not me or not homeservers:
            # 未配置/未登录：等配置页填写。
            await asyncio.sleep(20)
            continue

        params = {
            "timeout": "30000" if _since else "0",
            "filter": _json.dumps(_SYNC_FILTER, separators=(",", ":")),
        }
        if _since:
            params["since"] = _since

        synced = False
        for hs in homeservers:
            url = (
                f"{hs.rstrip('/')}/_matrix/client/v3/sync?"
                f"{_urlparse.urlencode(params)}"
            )
            try:
                async with GatedAsyncClient(
                    timeout=40.0, verify=False
                ) as client:
                    # 该地址覆盖凭据（同轮 cfg，无额外读）。
                    resp = await client.get(
                        url,
                        headers=config_mod.headers_with_auth(
                            config_mod.auth_for_url(
                                cfg.get("matrix_homeservers"), hs
                            ),
                            {"Authorization": f"Bearer {token}"},
                        ),
                    )
                if resp.status_code >= 400:
                    # 该地址拒绝（token 失效/服务异常）→ 换下一个。
                    logger.warning(
                        "sync -> %s: %s", hs, resp.text[:120]
                    )
                    # token 失效确定性检测——401 且
                    # Matrix JSON auth errcode（改密/踢设备/重置后旧 token
                    # 死透，此前无限 15s 轮询 + 前端零感知）。
                    if is_auth_invalid_401(resp.status_code, resp.text):
                        global _auth_invalid
                        if not _auth_invalid:
                            logger.warning(
                                "matrix access_token rejected — login state invalid"
                            )
                        _auth_invalid = True
                    continue
                payload = resp.json()
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001 - 网络抖动换下一地址
                logger.debug("sync via %s failed: %s", hs, exc)
                continue
            _mark_working("matrix", hs)
            synced = True
            break

        if not synced:
            # 自愈——连续失败（token 失效/账号切换/服务重启）达到阈值
            # → 重置游标重建基线，不等人工重启（login 已显式 restart，这里
            # 兜底 Matrix 侧 token 过期等边缘场景）。
            _consecutive_failures += 1
            if _consecutive_failures >= 4 and _since:
                logger.warning(
                    "sync failures x%d — resetting cursor (token invalid? account switch?)",
                    _consecutive_failures,
                )
                reset_state()
            # token 已判死 → 180s 低频复核（等用户
            # 重登；login→restart→reset_state 清标记并立即重建）。
            await asyncio.sleep(180 if _auth_invalid else 15)
            continue
        # 复核成功（配置被修复/换账号）→ 失效标记清零。
        _auth_invalid = False
        _consecutive_failures = 0
        # 成员数低频审计（OBS-4 a+）：默认 600s 一轮，只读对账 + 日志。
        # 与主循环解耦（create_task），慢房间不拖慢 /sync 事件分发。
        _audit_every = member_audit_interval()
        if (
            _audit_every > 0
            and _first_sync_done
            and (_time.monotonic() - _last_audit_mono[0]) >= _audit_every
        ):
            _last_audit_mono[0] = _time.monotonic()
            asyncio.create_task(run_member_audit())

        _since = str(payload.get("next_batch") or _since or "")
        # m.muted_room 增量合并（首轮=全量、增量=diff；
        # muted:false=取消静音）。在首轮基线判断之前——静音状态不依赖事件。
        for ev in ((payload.get("account_data") or {}).get("events") or []):
            if not isinstance(ev, dict) or ev.get("type") != "m.muted_room":
                continue
            _c = ev.get("content") or {}
            _rid = str(_c.get("room_id") or "")
            if not _rid:
                continue
            if _c.get("muted"):
                _muted_rooms.add(_rid)
            else:
                _muted_rooms.discard(_rid)
        rooms_invite = (
            ((payload.get("rooms") or {}).get("invite") or {})
        )
        baseline = not _first_sync_done
        if baseline:
            # 首轮（since 为空）邀请只建基线集合不通知——防止插件启动把
            # 存量邀请轰炸成 toast。
            # 首轮 timeline 仍走审批请求/命令检测——
            # 插件停机/重装重启窗口内到达的审批消息还挂着未处理（
            # 「通知没有」：旧逻辑整轮 continue=离线审批永远漏检，RoomChat
            # 12s 轮询能看到卡片但 toast/缓冲/首页卡全空）。@我仍抑制
            # （旧 @ 记录轰炸问题不变），workflow 跟踪跳过（旧事件只产噪音）。
            _invited_rooms.update(str(rid) for rid in rooms_invite)
            _first_sync_done = True

        # ④ 新房间邀请（rooms.invite 段；每房只通知一次，重连/重放不重复）。
        for inv_room_id, inv_data in rooms_invite.items():
            rid = str(inv_room_id)
            if rid in _invited_rooms:
                continue
            _invited_rooms.add(rid)
            inv_name, inviter, inviter_ts = "", "", 0
            for ev in (
                (((inv_data or {}).get("invite_state") or {}).get("events") or [])
            ):
                if not isinstance(ev, dict):
                    continue
                _et = ev.get("type")
                _ct = ev.get("content") or {}
                if _et == "m.room.name":
                    inv_name = (_ct.get("name") or "").strip()
                elif (
                    _et == "m.room.member"
                    and (_ct.get("membership") == "invite")
                ):
                    inviter = ev.get("sender") or ""
                    inviter_ts = int(ev.get("origin_server_ts") or 0)
            asyncio.create_task(
                _notify_invite(rid, inv_name or rid, inviter, inviter_ts)
            )

        rooms = (payload.get("rooms") or {}).get("join") or {}
        # ⑥ （房间列表 Element 化，「刷新慢有点笨，看看
        # Element」）：Element 的 room list 从不全量重拉——/sync 增量事件就地
        # 合并（新房间插入/元数据更新/未读计数/离开移除）。此前插件每次房间
        # 列表更新=全量 /teams/sync=一次带全房间 state 的 Matrix 全量 /sync
        # （76 房间时明显迟钝）。现 watcher 每轮 /sync 收集各 join 房间元数据
        # diff（名字/成员数/未读/最后活动/typing + 新房间 summary + leave），
        # 批量广播 room_list_update SSE → 前端就地合并重排，全量 /teams/sync
        # 降为 60s 兜底+邀请/手动。
        room_diff, room_left = build_room_list_diff(payload, baseline)
        if room_diff or room_left:
            await _broadcast(
                {"type": "room_list_update", "rooms": room_diff, "left": room_left}
            )
        for room_id, room_data in rooms.items():
            events = ((room_data.get("timeline") or {}).get("events")) or []
            for ev in events:
                # 事件级护栏（12-14 live 排障教训）：单条事件处理抛异常
                # 不得拖死整个 sync task——否则 /sync 停摆、IM 式推送
                # 全灭（曾实证：_resolve_approval 的 deque.pop(i) TypeError
                # 首轮 payload 即杀死 task，重启后 10min+ 零广播）。
                try:
                    if not isinstance(ev, dict):
                        continue
                    if ev.get("type") != "m.room.message":
                        continue
                    eid = str(ev.get("event_id") or "")
                    if eid and eid in _recent_ids:
                        continue
                    if eid:
                        _recent_ids.append(eid)
                    sender = str(ev.get("sender") or "")
                    content = ev.get("content") or {}
                    if not isinstance(content, dict):
                        continue
                    # 协议内部投影（assistant_digest 等 agent 调度输入）不进人类聊天面。
                    if is_agent_internal_projection(content):
                        continue
                    # 记录该房最新消息 ts（增量扫描探针）。
                    _ts0 = int(ev.get("origin_server_ts") or 0)
                    if _ts0 and _ts0 > _room_last_ts.get(room_id, 0):
                        _room_last_ts[room_id] = _ts0
                    # ⑤ 房间消息 SSE 触发（P6：12s 轮询 → /sync 事件驱动主路，
                    # IM 式）。载荷只带触发元数据不带正文——内容源 = 前端收到后
                    # 拉该房间最新消息（复用 pollMessages，附件/工作流/媒体渲染
                    # 路径零改动）。排除：基线轮（存量不重放）、无 sender 事件。
                    # R1（16.23）：自己的消息**也**广播——旧 `sender != me`
                    # 过滤下，自己在非活动房间发的消息（乐观回显只覆盖当前
                    # 打开房间的状态）要切房/手动刷新才进消息缓存；前端按
                    # event_id 去重，重复合并幂等无副作用。
                    # 编辑事件（m.replace 带 m.new_content）**必须**广播：否则
                    # 「处理中...」占位根被编辑成正式回复后，前端一直显示旧内容、
                    # 要手动刷新才看见（前端对带 relates_to 的消息走 600ms 合并
                    # 兜底拉取，fetchRoomMessages 已聚合 m.replace 写回原消息）。
                    _rm_ok, _rm_reason = room_message_broadcast_decision(
                        baseline, sender
                    )
                    if not _rm_ok:
                        if debug_enabled():
                            logger.debug(
                                "room_message skip: room=%s sender=%s reason=%s",
                                room_id,
                                sender or "(none)",
                                _rm_reason,
                            )
                    else:
                        # 附最小载荷——文本消息可被前端直接
                        # 合并渲染（活跃房零回拉）；非文本/复杂消息前端仍走兜底拉取。
                        await _broadcast(
                            {
                                "type": "room_message",
                                "room_id": str(room_id),
                                "event_id": eid,
                                "sender": sender,
                                "ts": int(ev.get("origin_server_ts") or 0),
                                "event": room_message_event_payload(
                                    content=content,
                                    event_id=eid,
                                    sender=sender,
                                    ts=int(ev.get("origin_server_ts") or 0),
                                ),
                            }
                        )
                    # ① 任务状态变化：agentteams.workflow payload（基线轮跳过）。
                    if not baseline:
                        wf = content.get("agentteams.workflow")
                        new_content = content.get("m.new_content")
                        if isinstance(new_content, dict) and new_content.get(
                            "agentteams.workflow"
                        ):
                            wf = new_content.get("agentteams.workflow")
                        if isinstance(wf, dict):
                            _track_workflow(wf, str(room_id))
                    # ③ 工具审批请求（Tool Guard HITL）/④ 审批命令（解决信号）。
                    # 编辑消息（m.replace 带 m.new_content）不算新请求/新命令。
                    body0 = str(content.get("body") or "")
                    if not content.get("m.new_content"):
                        if sender and sender != me:
                            _ap = parse_approval_request(body0)
                            if _ap:
                                await _notify_approval(
                                    _ap[0], _ap[1], _ap[2], sender, body0,
                                    str(room_id), event_id=eid,
                                    ts=int(ev.get("origin_server_ts") or 0),
                                )
                                continue
                        if _is_approval_command(body0):
                            # 命令是审批消息的 thread reply：reply-to/线程根
                            # = 审批 event_id → 精确匹配 + 方向传导宿主桥。
                            _relates = content.get("m.relates_to") or {}
                            await _resolve_approval(
                                str(room_id),
                                reply_to=str(
                                    ((_relates.get("m.in_reply_to") or {})
                                     .get("event_id")) or ""
                                ),
                                thread_root=str(_relates.get("event_id") or ""),
                                approved=_approval_command_kind(body0) == "approve",
                            )
                            continue
                    # 助理提醒：marker 明确面向人类，收件箱带 room/event 供跳转。
                    if (
                        not baseline
                        and sender
                        and sender != me
                        and not content.get("m.new_content")
                    ):
                        _rem = assistant_reminder_from_content(content)
                        if _rem and _rem["recipient"] == me:
                            await _notify_reminder(
                                title=_rem["title"],
                                recipient=_rem["recipient"],
                                body=body0,
                                room_id=str(room_id),
                                event_id=eid,
                                sender=sender,
                                kind=_rem["kind"],
                                request_id=_rem["request_id"],
                            )
                            continue
                    # ② @提到我（沿用主判据 m.mentions.user_ids + 正文兜底；
                    # 基线轮抑制——旧 @ 记录不通知，与存量邀请同语义）。
                    if baseline or not sender or sender == me:
                        continue
                    mentions = content.get("m.mentions") or {}
                    user_ids = list(mentions.get("user_ids") or [])
                    body = str(content.get("body") or "")
                    localpart = me.split(":", 1)[0].lstrip("@")
                    if me in user_ids or f"@{localpart}" in body:
                        await _notify_mention(
                            sender, body, str(room_id),
                            event_id=eid, ts=int(ev.get("origin_server_ts") or 0),
                        )
                except Exception as exc:  # noqa: BLE001
                    logger.warning(
                        "sync event processing failed (room=%s eid=%s): %s",
                        room_id,
                        str(ev.get("event_id") or "")
                        if isinstance(ev, dict)
                        else "?",
                        exc,
                    )
        # 立即进入下一轮长连接（事件到达即返回，无需额外 sleep）。
