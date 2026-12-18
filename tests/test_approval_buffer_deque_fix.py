# -*- coding: utf-8 -*-
"""_resolve_approval 的 deque 索引移除修复回归测试（12-14 live 排障实证）。

背景：``_approval_buffer`` 是 ``collections.deque(maxlen=50)``，而旧代码
在移除匹配项时写 ``_approval_buffer.pop(i)``——``deque.pop()`` 不接受
索引参数，一到该分支必抛 ``TypeError('deque.pop() takes no arguments
(1 given)')``。

事故链（QP002 容器 2026-12-14 03:43-04:04 实证）：容器重启 → 首轮
baseline /sync payload（118 房 × 最新 10 条）含历史审批请求（缓冲被
填充）+ 历史 /approval 命令消息 → ``_resolve_approval`` 命中
``pop(i)`` → sync task 死亡 → **此后 /sync 请求归零、room_message
广播全灭**（dial-stats 的 /sync count 停在 1），IM 式推送长期静默。
旧代码自 v0.5.0-beta.12.3 首个版本即携带该缺陷——只要 payload 里
「先有他人审批请求进缓冲、后出现同房间审批命令」就会触发。

修复：``removed = _approval_buffer[i]; del _approval_buffer[i]``
（deque 支持索引读与索引删除）。另加事件级护栏：单条事件处理抛
异常只记 warning 不拖死 sync task。

护栏：

- 缓冲非空 + reply 链精确匹配 → 只移除匹配项，其余保留，无异常；
- 缓冲非空 + 无 reply_to/thread_root → 兜底移除该房间最早一条；
- 缓冲空 → no-op 不抛；
- 多房间混合缓冲 → 精确匹配优先于房间兜底。
"""
from __future__ import annotations

import asyncio

from agentteams_connector import sync_watcher as sw

ROOM_A = "!roomA:example.org"
ROOM_B = "!roomB:example.org"
EID_A1 = "$eid-a1"
EID_A2 = "$eid-a2"
EID_B1 = "$eid-b1"


def _seed(*items):
    """直接填充模块级 _approval_buffer（测试夹具，走 append 保 deque 语义）。"""
    for it in items:
        sw._approval_buffer.append(dict(it))


def _restore_buffer():
    sw._approval_buffer.clear()


def test_resolve_removes_exact_match_from_deque():
    """原事故路径：缓冲已有项 + 审批命令带 reply_to → 旧代码必 TypeError。"""
    _restore_buffer()
    _seed(
        {"room_id": ROOM_A, "event_id": EID_A1, "sender": "@w:example.org",
         "body": "b1", "ts": 1, "kind": "k",
         "approve_cmd": "a", "deny_cmd": "d"},
        {"room_id": ROOM_A, "event_id": EID_A2, "sender": "@w:example.org",
         "body": "b2", "ts": 2, "kind": "k",
         "approve_cmd": "a", "deny_cmd": "d"},
    )

    async def main():
        await sw._resolve_approval(ROOM_A, reply_to=EID_A2)

    asyncio.run(main())  # 旧代码在此处抛 TypeError 杀死调用方 task

    remaining = list(sw._approval_buffer)
    assert len(remaining) == 1
    assert remaining[0]["event_id"] == EID_A1
    assert EID_A2 not in sw._approval_eids
    _restore_buffer()


def test_resolve_fallback_room_match_removes_earliest():
    """无 reply 链 → 兜底移除该房间最早一条（deque 序 = 时间序）。"""
    _restore_buffer()
    _seed(
        {"room_id": ROOM_A, "event_id": EID_A1, "sender": "@w:example.org",
         "body": "b1", "ts": 1, "kind": "k",
         "approve_cmd": "a", "deny_cmd": "d"},
        {"room_id": ROOM_A, "event_id": EID_A2, "sender": "@w:example.org",
         "body": "b2", "ts": 2, "kind": "k",
         "approve_cmd": "a", "deny_cmd": "d"},
        {"room_id": ROOM_B, "event_id": EID_B1, "sender": "@w:example.org",
         "body": "b3", "ts": 3, "kind": "k",
         "approve_cmd": "a", "deny_cmd": "d"},
    )

    async def main():
        await sw._resolve_approval(ROOM_A)

    asyncio.run(main())

    remaining = list(sw._approval_buffer)
    assert [r["event_id"] for r in remaining] == [EID_A2, EID_B1]
    _restore_buffer()


def test_resolve_empty_buffer_is_noop():
    """空缓冲：无移除动作、不抛、仍广播 approval_resolved。"""
    _restore_buffer()

    async def main():
        q = sw.subscribe()
        try:
            await sw._resolve_approval(ROOM_A, reply_to=EID_A1)
            event = q.get_nowait()
            assert event["type"] == "approval_resolved"
            assert event["room_id"] == ROOM_A
        finally:
            sw.unsubscribe(q)

    asyncio.run(main())
    _restore_buffer()


def test_resolve_multiroom_exact_match_wins_over_fallback():
    """A 房有精确匹配时不得误删 B 房条目。"""
    _restore_buffer()
    _seed(
        {"room_id": ROOM_B, "event_id": EID_B1, "sender": "@w:example.org",
         "body": "b1", "ts": 1, "kind": "k",
         "approve_cmd": "a", "deny_cmd": "d"},
        {"room_id": ROOM_A, "event_id": EID_A1, "sender": "@w:example.org",
         "body": "b2", "ts": 2, "kind": "k",
         "approve_cmd": "a", "deny_cmd": "d"},
    )

    async def main():
        await sw._resolve_approval(ROOM_A, reply_to=EID_A1)

    asyncio.run(main())

    remaining = list(sw._approval_buffer)
    assert [r["room_id"] for r in remaining] == [ROOM_B]
    _restore_buffer()
