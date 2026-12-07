// 房间归属回填规划器单测（node --test；纯函数，无网络）。
// 运行：node --test tools/room-attribution-backfill/planner.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyPlan,
  bindingBody,
  buildPlan,
  canonicalRoomId,
  collectProjectCandidates,
  isMatrixRoomId,
  normalizeRoomId,
  projectIdOf,
  summarizePlan,
} from "./planner.mjs";

const ROOM = "!room1:matrix.local";
const ROOM2 = "!room2:matrix.local";

function project(pid, extra = {}) {
  return { project_uid: pid, project_key: pid, owner_team_id: "team-a", name: pid, ...extra };
}

test("normalizeRoomId / isMatrixRoomId / canonicalRoomId", () => {
  assert.equal(normalizeRoomId("  matrix:!a:b  "), "!a:b");
  assert.equal(normalizeRoomId("!a:b"), "!a:b");
  assert.equal(normalizeRoomId(undefined), "");
  assert.equal(isMatrixRoomId("!a:b"), true);
  assert.equal(isMatrixRoomId("!a:b:18080"), true);
  assert.equal(isMatrixRoomId("smoke-room4"), false);
  assert.equal(isMatrixRoomId("!a: b"), false);
  assert.equal(canonicalRoomId("matrix:!a:b"), "!a:b");
  assert.equal(canonicalRoomId("not-a-room"), null);
});

test("projectIdOf: 两代 project shape 归一", () => {
  assert.equal(projectIdOf({ project_uid: "u1" }), "u1");
  assert.equal(projectIdOf({ project_id: "p1" }), "p1");
  assert.equal(projectIdOf({ project_key: "k1" }), "k1");
  // fetchEvidence 归一后的 shape
  assert.equal(projectIdOf({ projectId: "n1" }), "n1");
  assert.equal(projectIdOf(null), "");
});

test("collectProjectCandidates: 新代际 meta.room_id", () => {
  const c = collectProjectCandidates({ room_id: ROOM });
  assert.equal(c.length, 1);
  assert.equal(c[0].roomId, ROOM);
  assert.equal(c[0].role, "project");
  assert.equal(c[0].evidence, "meta.room_id");
});

test("collectProjectCandidates: 旧代际 meta.project_room_id（历史缺口）", () => {
  const c = collectProjectCandidates({ project_room_id: ROOM });
  assert.equal(c.length, 1);
  assert.equal(c[0].roomId, ROOM);
  assert.equal(c[0].role, "project");
  assert.equal(c[0].evidence, "meta.project_room_id");
});

test("collectProjectCandidates: tasks[].room_id → task 房（task_id 必填）", () => {
  const c = collectProjectCandidates({
    tasks: [
      { task_id: "t1", room_id: ROOM },
      { room_id: ROOM2 }, // 无 task_id = 不可归属，忽略
      { task_id: "t2", room_id: "not-a-room" }, // 非法 id 保留给 plan 层 rejected
    ],
  });
  assert.equal(c.length, 2);
  assert.equal(c[0].roomId, ROOM);
  assert.equal(c[0].role, "task");
  assert.equal(c[0].evidence, "meta.tasks[].room_id");
  assert.equal(c[1].roomId, null);
});

test("buildPlan: 旧代际 project_room_id 物化为 role=project 绑定（is_primary=false）", () => {
  const plan = buildPlan({
    projects: [project("p1")],
    metaDocs: { p1: { project_id: "p1", project_room_id: ROOM } },
    roomsByProject: { p1: { project_id: "p1", rooms: [] } },
  });
  assert.equal(plan.bindings.length, 1);
  assert.deepEqual(plan.bindings[0], {
    projectId: "p1",
    roomId: ROOM,
    role: "project",
    isPrimary: false,
    evidence: ["meta.project_room_id"],
  });
  assert.deepEqual(bindingBody(plan.bindings[0]), {
    room_id: ROOM,
    role: "project",
    is_primary: false,
  });
});

test("buildPlan: room_id 与 project_room_id 同房 = 去重 + 证据合并", () => {
  const plan = buildPlan({
    projects: [project("p1")],
    metaDocs: { p1: { room_id: ROOM, project_room_id: ROOM } },
  });
  assert.equal(plan.bindings.length, 1);
  assert.deepEqual(plan.bindings[0].evidence, ["meta.project_room_id", "meta.room_id"]);
});

test("buildPlan: 已归属（本项目 /rooms 已返回）→ 跳过，不重复写", () => {
  const plan = buildPlan({
    projects: [project("p1")],
    metaDocs: { p1: { project_room_id: ROOM } },
    roomsByProject: { p1: { rooms: [{ room_id: "matrix:" + ROOM, kind: "project" }] } },
  });
  assert.equal(plan.bindings.length, 0);
  assert.equal(plan.alreadyAttributed.length, 1);
});

test("buildPlan: 已绑到别的项目 → refused，永不改绑", () => {
  const plan = buildPlan({
    projects: [project("p1"), project("p2")],
    metaDocs: { p1: { project_room_id: ROOM }, p2: {} },
    roomsByProject: { p1: { rooms: [] }, p2: { rooms: [{ room_id: ROOM, kind: "project" }] } },
  });
  assert.equal(plan.bindings.length, 0);
  assert.equal(plan.refused.length, 1);
  assert.equal(plan.refused[0].boundProjectId, "p2");
});

test("buildPlan: 同一房间被两个项目声明 → conflict，全部不绑（交人工裁决）", () => {
  const plan = buildPlan({
    projects: [project("p1"), project("p2")],
    metaDocs: { p1: { project_room_id: ROOM }, p2: { room_id: ROOM } },
  });
  assert.equal(plan.bindings.length, 0);
  assert.equal(plan.conflicts.length, 1);
  assert.deepEqual(
    plan.conflicts[0].claims.map((c) => c.projectId),
    ["p1", "p2"],
  );
});

test("buildPlan: 非法 room id 字段 → rejected，不进计划", () => {
  const plan = buildPlan({
    projects: [project("p1")],
    metaDocs: { p1: { project_room_id: "smoke-room4" } },
  });
  assert.equal(plan.bindings.length, 0);
  assert.equal(plan.rejected.length, 1);
  assert.equal(plan.rejected[0].reason, "invalid-matrix-room-id");
});

test("buildPlan: 只认写入端字段——标题/名称相同不产生绑定（无名称猜测）", () => {
  const plan = buildPlan({
    projects: [project("p1"), project("p2")],
    metaDocs: {
      // 两项目同名、且都无房间字段：不得从名字推断任何绑定。
      p1: { project_id: "p1", title: "same name" },
      p2: { project_id: "p2", title: "same name" },
    },
  });
  assert.equal(plan.bindings.length, 0);
  assert.equal(plan.projectsWithoutEvidence.length, 2);
});

test("buildPlan: 幂等——绑定落库后二次 dry-run 新增为 0", () => {
  const first = buildPlan({
    projects: [project("p1")],
    metaDocs: { p1: { project_room_id: ROOM } },
    roomsByProject: { p1: { rooms: [] } },
  });
  assert.equal(first.bindings.length, 1);
  const second = buildPlan({
    projects: [project("p1")],
    metaDocs: { p1: { project_room_id: ROOM } },
    roomsByProject: {
      p1: { rooms: [{ room_id: ROOM, kind: "project" }] },
    },
  });
  assert.equal(second.bindings.length, 0);
  assert.equal(second.alreadyAttributed.length, 1);
});

test("buildPlan: 输出稳定排序（确定性审计 JSON）", () => {
  const plan = buildPlan({
    projects: [project("p2"), project("p1")],
    metaDocs: {
      p1: { room_id: "!z:matrix.local" },
      p2: { room_id: "!a:matrix.local" },
    },
  });
  assert.deepEqual(
    plan.bindings.map((b) => b.projectId),
    ["p1", "p2"],
  );
});

test("applyPlan: dry-run 零写入", async () => {
  const plan = buildPlan({
    projects: [project("p1")],
    metaDocs: { p1: { project_room_id: ROOM } },
  });
  let calls = 0;
  const out = await applyPlan(plan, async () => {
    calls += 1;
    return { status: 201 };
  });
  assert.equal(calls, 0);
  assert.deepEqual(out.applied, []);
});

test("applyPlan: 201=bound / 409=duplicate（幂等）/ 5xx=failed 且不抛", async () => {
  const plan = {
    bindings: [
      { projectId: "p1", roomId: "!a:m", role: "project", isPrimary: false, evidence: [] },
      { projectId: "p1", roomId: "!b:m", role: "project", isPrimary: false, evidence: [] },
      { projectId: "p1", roomId: "!c:m", role: "project", isPrimary: false, evidence: [] },
    ],
  };
  const statuses = { "!a:m": 201, "!b:m": 409, "!c:m": 500 };
  const out = await applyPlan(
    plan,
    async (binding) => ({ status: statuses[binding.roomId], body: {} }),
    { dryRun: false },
  );
  assert.deepEqual(out.applied.map((x) => x.roomId), ["!a:m"]);
  assert.deepEqual(out.duplicates.map((x) => x.roomId), ["!b:m"]);
  assert.deepEqual(out.failed.map((x) => x.roomId), ["!c:m"]);
});

test("summarizePlan: 计数口径", () => {
  const plan = buildPlan({
    projects: [project("p1"), project("p2")],
    metaDocs: {
      p1: { project_room_id: ROOM },
      p2: { room_id: "!x:m" },
    },
    roomsByProject: { p2: { rooms: [{ room_id: "!x:m", kind: "project" }] } },
  });
  assert.deepEqual(summarizePlan(plan), {
    projectsScanned: 2,
    toBind: 1,
    alreadyAttributed: 1,
    conflicts: 0,
    refused: 0,
    rejected: 0,
  });
});
