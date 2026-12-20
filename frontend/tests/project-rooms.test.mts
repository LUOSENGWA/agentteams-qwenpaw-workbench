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
  partitionProjectRoomsByKind,
  roomDisplayName,
  stripRoomKindPrefix,
  PROJECT_ROOM_KIND_ORDER,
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
  assert.equal(roomMatchesProject("!r:x", "随便", undefined, ev), false);
  // 空房间 id 恒 false
  assert.equal(roomMatchesProject("", "Project: 项目X", undefined, ev), false);
});

test("PROJECT_ROOM_KIND_ORDER: 展示分级 project → task → source", () => {
  assert.deepEqual(PROJECT_ROOM_KIND_ORDER, ["project", "task", "source"]);
});

test("partitionProjectRoomsByKind: 段按分级序输出，空 kind 段跳过", () => {
  const rows = [
    { kind: "task" as const, roomId: "!t1:x" },
    { kind: "project" as const, roomId: "!p:x" },
    { kind: "task" as const, roomId: "!t2:x" },
    { kind: "source" as const, roomId: "!s:x" },
  ];
  assert.deepEqual(
    partitionProjectRoomsByKind(rows).map((s) => s.kind),
    ["project", "task", "source"],
  );
  const parts = partitionProjectRoomsByKind(rows);
  assert.deepEqual(parts[0].rooms, [rows[1]]);
  assert.deepEqual(parts[1].rooms, [rows[0], rows[2]]); // 段内保持输入序
  assert.deepEqual(parts[2].rooms, [rows[3]]);
});

test("partitionProjectRoomsByKind: 单一 kind / 空输入", () => {
  assert.deepEqual(
    partitionProjectRoomsByKind([{ kind: "task", roomId: "!t:x" }]),
    [{ kind: "task", rooms: [{ kind: "task", roomId: "!t:x" }] }],
  );
  assert.deepEqual(partitionProjectRoomsByKind([]), []);
});

test("partitionProjectRoomsByKind: 泛型透传——RoomRow 形状字段不丢失", () => {
  const rows = [
    { kind: "source" as const, name: "来源群", unread: 3, memberCount: 5 },
    { kind: "project" as const, name: "项目群", unread: 0, memberCount: 2 },
  ];
  const parts = partitionProjectRoomsByKind(rows);
  assert.equal((parts[0].rooms[0] as { name: string; unread: number }).name, "项目群");
  assert.equal((parts[0].rooms[0] as { memberCount: number }).memberCount, 2);
  assert.equal((parts[1].rooms[0] as { unread: number }).unread, 3);
});


test("roomDisplayName: task rooms prefer the human task title and never show TASK prefix or short id", () => {
  assert.equal(
    roomDisplayName("task", "TASK: 包名迁移到 io.agentscope · a1b2c3", "包名迁移到 io.agentscope"),
    "包名迁移到 io.agentscope",
  );
  assert.equal(
    roomDisplayName("task", "TASK：登录页接统一入口 · 5f8968"),
    "登录页接统一入口",
  );
  assert.equal(
    roomDisplayName("task", "任务：鸿蒙连接模型移植 · abc123"),
    "鸿蒙连接模型移植",
  );
  assert.equal(roomDisplayName("task", "TASK:   · 5f8968"), "");
  assert.equal(roomDisplayName("task", "TASK: 任务房 · 5f8968"), "任务房");
});

test("stripRoomKindPrefix: project/kind prefixes are display-only and leave ordinary names untouched", () => {
  assert.equal(stripRoomKindPrefix("PROJECT: mobileDev · Android"), "mobileDev · Android");
  assert.equal(stripRoomKindPrefix("项目：移动端"), "移动端");
  assert.equal(stripRoomKindPrefix("普通群名"), "普通群名");
  assert.equal(roomDisplayName("project", "PROJECT: mobileDev · Android"), "mobileDev · Android");
});
