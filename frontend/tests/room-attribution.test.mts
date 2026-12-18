// beta9.28：房间归属/分类客户端过滤层纯函数单测
//（node --test；Node 24 原生类型擦除）。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  attributeRoom,
  attributeRooms,
  buildProjectRoomIndex,
  buildTeamRoomIndex,
  filterAttributableRooms,
  groupTeamLevelRooms,
  isDirectDmCount,
} from "../src/lib/roomAttribution.ts";

function room(partial: Record<string, unknown>): any {
  return {
    room_id: "!r:x",
    name: "room",
    member_count: 3,
    members: {},
    ...partial,
  };
}

test("isDirectDmCount: 已知 ≤2 = 私聊；0/未知不误判", () => {
  assert.equal(isDirectDmCount(2), true);
  assert.equal(isDirectDmCount(1), true);
  assert.equal(isDirectDmCount(3), false);
  assert.equal(isDirectDmCount(0), false);
  assert.equal(isDirectDmCount(undefined), false);
});

test("buildProjectRoomIndex: 权威字段建 kind 索引；无权威字段项目跳过", () => {
  const idx = buildProjectRoomIndex([
    {
      runId: "p1",
      title: "项目一",
      team_id: "t1",
      room_id: "matrix:!src:x",
      projectRoomId: "!proj:x",
      taskDetails: [{ task_id: "t1", room_id: "!task:x" }],
    } as any,
    // 无任何权威房间字段 → 不参与归属（不做名称推断）
    { runId: "p2", title: "项目二", room_id: "" } as any,
  ]);
  assert.equal(idx.length, 1);
  assert.deepEqual(idx[0].ids.sort(), ["!proj:x", "!src:x", "!task:x"]);
  assert.equal(idx[0].kindById["!proj:x"], "project");
  assert.equal(idx[0].kindById["!src:x"], "source");
  assert.equal(idx[0].kindById["!task:x"], "task");
  assert.equal(idx[0].teamId, "t1");
});

test("buildTeamRoomIndex: 团队房 + Worker 个人房 + Worker MXID", () => {
  const idx = buildTeamRoomIndex([
    {
      team_name: "team-a",
      room_id: "!team:x",
      workers: [
        { worker_name: "w1", mxid: "@w1:x", role: "leader", room_id: "matrix:!w1dm:x", spawns: [] },
        { worker_name: "w2", mxid: "@w2:x", role: "worker", spawns: [] },
      ],
    } as any,
  ]);
  assert.equal(idx.length, 1);
  assert.deepEqual(idx[0].ids.sort(), ["!team:x", "!w1dm:x"]);
  assert.deepEqual(idx[0].memberMxids.sort(), ["@w1:x", "@w2:x"]);
});

test("attributeRoom: 项目房间（kind=project）优先于团队归属", () => {
  const pidx = buildProjectRoomIndex([
    { runId: "p1", title: "P1", team_id: "t1", projectRoomId: "!proj:x", room_id: "!src:x" } as any,
  ]);
  const tidx = buildTeamRoomIndex([]);
  const row = attributeRoom(room({ room_id: "!proj:x" }), pidx, tidx);
  assert.equal(row.owner?.runId, "p1");
  assert.equal(row.owner?.kind, "project");
  assert.equal(row.className, "project");
  assert.equal(row.unattributed, false);
});

test("attributeRoom: 未认领项目房间按成员 MXID 归属团队；双人=私聊", () => {
  const pidx = buildProjectRoomIndex([]);
  const tidx = buildTeamRoomIndex([
    {
      team_name: "team-a",
      workers: [
        { worker_name: "w1", mxid: "@w1:x", role: "leader", spawns: [] },
        { worker_name: "w2", mxid: "@w2:x", role: "worker", spawns: [] },
      ],
    } as any,
  ]);
  const row = attributeRoom(
    room({
      room_id: "!dm:x",
      member_count: 2,
      members: { "@w1:x": {}, "@admin:x": {} },
    }),
    pidx,
    tidx,
  );
  assert.equal(row.owner, null);
  assert.equal(row.teamName, "team-a");
  assert.equal(row.className, "dm");
  assert.equal(row.isDirectDm, true);
  assert.equal(row.unattributed, false);
});

test("attributeRoom: 项目/团队都归不上 → unattributed（UI 过滤不渲染）", () => {
  const pidx = buildProjectRoomIndex([]);
  const tidx = buildTeamRoomIndex([]);
  const row = attributeRoom(room({ room_id: "!admin:x" }), pidx, tidx);
  assert.equal(row.unattributed, true);
  assert.equal(filterAttributableRooms([row]).length, 0);
});

test("groupTeamLevelRooms: 仅无项目归属且有团队的房间按团队分组", () => {
  const pidx = buildProjectRoomIndex([
    { runId: "p1", title: "P1", projectRoomId: "!proj:x" } as any,
  ]);
  const tidx = buildTeamRoomIndex([
    {
      team_name: "team-b",
      workers: [{ worker_name: "w9", mxid: "@w9:x", role: "leader", spawns: [] }],
    } as any,
  ]);
  const rows = attributeRooms(
    [
      room({ room_id: "!proj:x" }), // 项目归属 → 不进团队级列表
      room({ room_id: "!b1:x", member_count: 4, members: { "@w9:x": {} } }),
      room({ room_id: "!b2:x", member_count: 2, members: { "@w9:x": {} } }),
      room({ room_id: "!unknown:x" }),
    ],
    pidx,
    tidx,
  );
  const groups = groupTeamLevelRooms(rows);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].teamName, "team-b");
  assert.deepEqual(groups[0].rooms.map((r) => r.room.room_id).sort(), ["!b1:x", "!b2:x"]);
  assert.equal(groups[0].rooms.find((r) => r.room.room_id === "!b1:x")?.className, "group");
  assert.equal(groups[0].rooms.find((r) => r.room.room_id === "!b2:x")?.className, "dm");
});
