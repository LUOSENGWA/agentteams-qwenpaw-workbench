// 邀请归属过滤单测（用户硬规则：未归属邀请不展示；只有已归属项目房间
// 或初始团队群允许出现邀请）。
// 运行：cd frontend && node --test tests/room-invite-attribution.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  attributeInvite,
  attributeInvites,
  buildProjectRoomIndex,
  buildTeamRoomIndex,
  extendProjectRoomIndex,
  splitInvites,
} from "../src/lib/roomAttribution.ts";

function invite(partial: Record<string, unknown>): any {
  return {
    room_id: "!r:x",
    name: "room",
    ...partial,
  };
}

const projectIndex = () =>
  buildProjectRoomIndex([
    {
      runId: "p1",
      title: "项目一",
      team_id: "t1",
      projectRoomId: "!proj:x",
      room_id: "!src:x",
      taskDetails: [{ task_id: "task-1", room_id: "!task:x" }],
    } as any,
  ]);

const teamIndex = () =>
  buildTeamRoomIndex([
    {
      team_name: "team-a",
      room_id: "!team:x",
      workers: [
        { worker_name: "w1", mxid: "@w1:x", role: "leader", room_id: "!w1dm:x", spawns: [] },
      ],
    } as any,
  ]);

test("buildTeamRoomIndex: mainIds 只含初始团队群（Worker 个人房不算）", () => {
  const idx = teamIndex();
  assert.deepEqual(idx[0].mainIds, ["!team:x"]);
  assert.ok(idx[0].ids.includes("!team:x"));
  assert.ok(idx[0].ids.includes("!w1dm:x"));
});

test("attributeInvite: 已归属项目房间（群/源房/任务房）→ 可见，owner=project", () => {
  const pidx = projectIndex();
  const tidx = teamIndex();
  for (const roomId of ["!proj:x", "!src:x", "!task:x"]) {
    const row = attributeInvite(invite({ room_id: roomId }), pidx, tidx);
    assert.equal(row.visible, true);
    assert.deepEqual(row.owner, { kind: "project", runId: "p1", title: "项目一" });
  }
});

test("attributeInvite: 初始团队群 → 可见，owner=team", () => {
  const row = attributeInvite(invite({ room_id: "!team:x" }), projectIndex(), teamIndex());
  assert.equal(row.visible, true);
  assert.deepEqual(row.owner, { kind: "team", teamName: "team-a" });
});

test("attributeInvite: Worker 个人房邀请 → 隐藏（不是初始团队群）", () => {
  const row = attributeInvite(invite({ room_id: "!w1dm:x" }), projectIndex(), teamIndex());
  assert.equal(row.visible, false);
  assert.equal(row.owner, null);
});

test("attributeInvite: 未知房间 → 隐藏（不做名称推断）", () => {
  const pidx = projectIndex();
  const tidx = teamIndex();
  const row = attributeInvite(
    invite({ room_id: "!unknown:x", name: "Project: 项目一" }),
    pidx,
    tidx,
  );
  assert.equal(row.visible, false);
  assert.equal(row.owner, null);
});

test("attributeInvite: matrix: 前缀归一后仍命中", () => {
  const row = attributeInvite(
    invite({ room_id: "matrix:!proj:x" }),
    projectIndex(),
    teamIndex(),
  );
  assert.equal(row.visible, true);
  assert.equal(row.owner?.kind, "project");
});

test("project 归属优先于 team 归属", () => {
  const pidx = buildProjectRoomIndex([
    { runId: "p1", title: "P1", projectRoomId: "!both:x" } as any,
  ]);
  const tidx = buildTeamRoomIndex([
    { team_name: "team-a", room_id: "!both:x", workers: [] } as any,
  ]);
  const row = attributeInvite(invite({ room_id: "!both:x" }), pidx, tidx);
  assert.equal(row.owner?.kind, "project");
});

test("splitInvites: 可见/隐藏分流，输入顺序与归属不丢", () => {
  const invites = [
    invite({ room_id: "!proj:x" }),
    invite({ room_id: "!unknown:x" }),
    invite({ room_id: "!team:x" }),
    invite({ room_id: "!w1dm:x" }),
  ];
  const out = splitInvites(invites, projectIndex(), teamIndex());
  assert.deepEqual(
    out.visible.map((i) => i.room_id),
    ["!proj:x", "!team:x"],
  );
  assert.deepEqual(
    out.hidden.map((i) => i.room_id),
    ["!unknown:x", "!w1dm:x"],
  );
  assert.equal(out.rows.length, 4);
  assert.equal(out.rows[0].owner?.kind, "project");
  assert.equal(out.rows[2].owner?.kind, "team");
});

test("splitInvites: 空输入 = 空输出（不抛）", () => {
  const out = splitInvites([], projectIndex(), teamIndex());
  assert.deepEqual(out.visible, []);
  assert.deepEqual(out.hidden, []);
  assert.deepEqual(out.rows, []);
});

test("attributeInvites: 空索引 = 全部隐藏", () => {
  const rows = attributeInvites(
    [invite({ room_id: "!proj:x" }), invite({ room_id: "!team:x" })],
    [],
    [],
  );
  assert.equal(rows.every((r) => !r.visible), true);
});

test("extendProjectRoomIndex: 回填后的 /rooms 房间叠加进索引 → 邀请可见", () => {
  const base = buildProjectRoomIndex([]);
  const pidx = extendProjectRoomIndex(base, [
    {
      runId: "p1",
      title: "回填项目",
      kind: "project",
      roomId: "!backfilled:x",
    },
  ]);
  const row = attributeInvite(
    invite({ room_id: "!backfilled:x" }),
    pidx,
    buildTeamRoomIndex([]),
  );
  assert.equal(row.visible, true);
  assert.deepEqual(row.owner, { kind: "project", runId: "p1", title: "回填项目" });
});

test("extendProjectRoomIndex: 不改输入索引（不可变）；无新增原引用返回", () => {
  const base = buildProjectRoomIndex([
    { runId: "p1", title: "P1", projectRoomId: "!a:x" } as any,
  ]);
  const snapshot = JSON.stringify(base);
  const same = extendProjectRoomIndex(base, []);
  assert.equal(same, base);
  const merged = extendProjectRoomIndex(base, [
    { runId: "p1", title: "P1", kind: "task", roomId: "!b:x" },
  ]);
  assert.equal(JSON.stringify(base), snapshot);
  assert.deepEqual(merged[0].ids.sort(), ["!a:x", "!b:x"]);
  assert.equal(merged[0].kindById["!b:x"], "task");
});

test("extendProjectRoomIndex: 无项目归属的 /rooms 行忽略（无 runId/非法 id）", () => {
  const base = buildProjectRoomIndex([]);
  const same = extendProjectRoomIndex(base, [
    { runId: "", title: "x", kind: "project", roomId: "!a:x" },
    { runId: "p1", title: "x", kind: "project", roomId: "" },
  ]);
  assert.equal(same, base);
});
