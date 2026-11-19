// 阶段 1「项目→房间」导航——lib/projectRooms 纯函数单测
// （权威房间派生 / 归一比较 / roomMatchesProject 严格 vs 启发式 fallback）。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeRoomId,
  sameRoomId,
  deriveProjectRooms,
  authoritativeRoomIds,
  roomMatchesProject,
} from "../src/lib/projectRooms.ts";

test("normalizeRoomId: matrix: 前缀归一（大小写不敏感）+ trim + 空值", () => {
  assert.equal(normalizeRoomId("matrix:!a:b"), "!a:b");
  assert.equal(normalizeRoomId("MATRIX:!a:b"), "!a:b");
  assert.equal(normalizeRoomId("  !a:b  "), "!a:b");
  assert.equal(normalizeRoomId(""), "");
  assert.equal(normalizeRoomId(undefined), "");
  assert.equal(normalizeRoomId(null), "");
});

test("sameRoomId: 归一后比较；空值恒不等", () => {
  assert.equal(sameRoomId("matrix:!a:b", "!a:b"), true);
  assert.equal(sameRoomId("!a:b", "matrix:!a:b"), true);
  assert.equal(sameRoomId("!a:b", "!c:d"), false);
  assert.equal(sameRoomId("", "!a:b"), false);
  assert.equal(sameRoomId(undefined, undefined), false);
});

test("deriveProjectRooms: 优先级 project > source > task；归一去重先到者胜", () => {
  const rooms = deriveProjectRooms({
    projectRoomId: "matrix:!p:x",
    sourceRoomId: "!s:x",
    taskRooms: [
      { taskId: "t1", roomId: "matrix:!p:x" }, // 与项目群撞 → 去重（project 先）
      { taskId: "t2", roomId: "!t2:x", title: "任务二" },
      { taskId: "t3" }, // 无 room_id → 跳过
      { taskId: "t4", roomId: "  " }, // 空白 → 跳过
    ],
    title: "项目X",
  });
  assert.deepEqual(rooms, [
    { roomId: "matrix:!p:x", kind: "project", title: "项目X" },
    { roomId: "!s:x", kind: "source", title: "项目X" },
    { roomId: "!t2:x", kind: "task", taskId: "t2", title: "任务二" },
  ]);
});

test("deriveProjectRooms: 任务房无 title → 回退 taskId；全空 → []", () => {
  const rooms = deriveProjectRooms({
    taskRooms: [{ taskId: "t9" }, { taskId: "t10", roomId: "!t10:x" }],
  });
  assert.deepEqual(rooms, [
    { roomId: "!t10:x", kind: "task", taskId: "t10", title: "t10" },
  ]);
  assert.deepEqual(deriveProjectRooms({}), []);
});

test("authoritativeRoomIds: 无任何权威数据 → null（退回启发式）", () => {
  assert.equal(authoritativeRoomIds({}), null);
  assert.equal(authoritativeRoomIds({ projectRoomId: "", taskRooms: [] }), null);
});

test("authoritativeRoomIds: 有数据 → 归一集合（可能只剩部分源）", () => {
  assert.deepEqual(
    authoritativeRoomIds({ sourceRoomId: "matrix:!s:x" }),
    ["!s:x"],
  );
  assert.deepEqual(
    authoritativeRoomIds({
      projectRoomId: "!p:x",
      taskRooms: [
        { roomId: "!p:x" }, // 撞 project → 去重
        { roomId: "!t:x" },
      ],
    }),
    ["!p:x", "!t:x"],
  );
});

test("roomMatchesProject 严格模式：只按写端集合，名称不参与判定", () => {
  const ev = { runId: "p1", title: "项目X", room_id: "!s:x" };
  // 命中（含 matrix: 前缀变体）
  assert.equal(roomMatchesProject("!s:x", "随便", undefined, ev, ["!s:x"]), true);
  assert.equal(
    roomMatchesProject("matrix:!s:x", "随便", undefined, ev, ["!s:x"]),
    true,
  );
  // 名称启发式源（Project: <title>）在严格模式下不生效
  assert.equal(
    roomMatchesProject("!other:x", "Project: 项目X", undefined, ev, ["!s:x"]),
    false,
  );
  // 空权威集合 = 写端说「无关联房间」→ 恒 false
  assert.equal(
    roomMatchesProject("!s:x", "Project: 项目X", undefined, ev, []),
    false,
  );
});

test("roomMatchesProject fallback（无权威数据）：旧三源启发式保持", () => {
  const ev = { runId: "p1", title: "项目X", room_id: "!s:x" };
  // ① source_room_id 严格匹配（matrix: 前缀归一）
  assert.equal(roomMatchesProject("!s:x", "别的", undefined, ev, undefined), true);
  assert.equal(
    roomMatchesProject("matrix:!s:x", "别的", undefined, ev, null),
    true,
  );
  // ② 旧约定项目房 Project: <title>（引号容错；名称或话题任一命中）
  assert.equal(roomMatchesProject("!r:x", "Project: 项目X", undefined, ev), true);
  assert.equal(
    roomMatchesProject("!r:x", undefined, '"Project: 项目X"', ev),
    true,
  );
  // ③ 新约定任务房 TASK：<projectId>（全/半角冒号；与 runId 精确相等）
  assert.equal(roomMatchesProject("!r:x", "TASK: p1", undefined, ev), true);
  assert.equal(roomMatchesProject("!r:x", "TASK：p1", undefined, ev), true);
  assert.equal(roomMatchesProject("!r:x", "TASK: p2", undefined, ev), false);
  // 无命中
  assert.equal(roomMatchesProject("!r:x", "随便", undefined, ev), false);
  // 空房间 id 恒 false
  assert.equal(roomMatchesProject("", "Project: 项目X", undefined, ev), false);
});
