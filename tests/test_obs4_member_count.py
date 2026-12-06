"""OBS-4（房间成员数 badge vs Matrix 权威成员表）回归测试。

覆盖：
- summary.m.joined_member_count 优先（与 /joined_members 同口径，63/63 实证）；
- summary 缺失 → state ∪ timeline 回退（末事件为 join 的房间不再少 1）；
- 两处都无 → state 段计数（老服务端兜底）；
- members_verified 标记随口径翻转；
- 审计纯函数 compare_member_counts 的漂移判定。
"""
from agentteams_connector.router_parse import _parse_sync_rooms
from agentteams_connector.sync_watcher import compare_member_counts

ME = "@admin:hs"


def _member(mxid, membership="join"):
    return {
        "type": "m.room.member",
        "state_key": mxid,
        "content": {"membership": membership},
        "sender": mxid,
        "origin_server_ts": 1000,
    }


def _message(body="hi", sender="@w1:hs", ts=2000):
    return {
        "type": "m.room.message",
        "sender": sender,
        "content": {"msgtype": "m.text", "body": body},
        "origin_server_ts": ts,
    }


def _room(room_id, state, timeline=(), summary=None, name=None):
    data = {"state": {"events": state}, "timeline": {"events": list(timeline)}}
    if summary is not None:
        data["summary"] = {"m.joined_member_count": summary}
    if name:
        data["state"]["events"].append(
            {"type": "m.room.name", "state_key": "", "content": {"name": name}}
        )
    return room_id, data


def _parse(*rooms):
    payload = {"rooms": {"join": dict(rooms)}}
    return _parse_sync_rooms(payload, ME, {})


def test_summary_count_wins_over_state_segment():
    # state 段只有 me+w1（2），summary 权威值 3（末事件 join 未进 state 段）。
    rid, data = _room(
        "!r1:hs",
        [_member(ME), _member("@w1:hs")],
        timeline=[_message()],
        summary=3,
        name="Team A",
    )
    room = _parse((rid, data))["rooms"][0]
    assert room["member_count"] == 3
    assert room["members_verified"] is True


def test_timeline_join_fallback_when_summary_missing():
    rid, data = _room(
        "!r2:hs",
        [_member(ME), _member("@w1:hs")],
        timeline=[_member("@w2:hs"), _message()],
        name="Team B",
    )
    room = _parse((rid, data))["rooms"][0]
    assert room["member_count"] == 3
    assert room["members_verified"] is False


def test_state_only_fallback_when_summary_and_timeline_missing():
    rid, data = _room(
        "!r3:hs", [_member(ME), _member("@w1:hs")], timeline=[_message()], name="Team C"
    )
    room = _parse((rid, data))["rooms"][0]
    assert room["member_count"] == 2
    assert room["members_verified"] is False


def test_dm_room_not_in_worker_tree_but_counted():
    rid, data = _room(
        "!dm:hs",
        [_member(ME), _member("@w1:hs")],
        timeline=[_message()],
        summary=2,
        name="DM",
    )
    parsed = _parse((rid, data))
    room = parsed["rooms"][0]
    assert room["member_count"] == 2
    assert room["members_verified"] is True
    # <=2 人的房间不进 worker_tree（DM 语义）。
    assert all(t["room_id"] != "!dm:hs" for t in parsed["worker_tree"])


def test_compare_member_counts_detects_drift_only():
    assert compare_member_counts({"a": 2, "b": 3}, {"a": 2, "b": 3}) == []
    assert compare_member_counts({"a": 2}, {"a": 3}) == [
        {"room_id": "a", "badge": 2, "authoritative": 3}
    ]
    # 未参与本轮权威结果的房间不计漂移。
    assert compare_member_counts({"a": 2, "c": 9}, {"a": 2}) == []
