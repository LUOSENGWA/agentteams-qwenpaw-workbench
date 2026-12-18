// 前端批 #9：项目分组「组内拖拽排序」纯函数单测（node --test 原生直跑，
// 走 r56 门第 3 步 tests/*.test.ts 原生通道；tsconfig include 只含 src，
// 测试文件不进 tsc 面）。
// 覆盖：组内顺序只改目标组桶（跨组零副作用 = 本条黄灯的核心需求）、未排项
// 稳定尾随、moveBefore 幂等/缺目标追加、组内顺序 localStorage 读写与脏数据
// 防御、全局 customOrder 语义回归（不改扁平全局序的既有语义）。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  moveBefore,
  moveProjectWithinGroup,
  orderGroupProjects,
  orderProjects,
  projectGroupOrderOf,
  readProjectGroupOrders,
  writeProjectGroupOrders,
  type ProjectGroupOrders,
} from "../src/lib/projectSort.ts";

// localStorage 桩：projectSort 只在函数调用时访问 window（模块顶层零访问）→
// 本文件先挂最小 window，用例内读写。
const store = new Map<string, string>();
(globalThis as Record<string, unknown>).window = {
  localStorage: {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  },
};

const GROUP_ORDER_KEY = "agentteams-qwenpaw-workbench:proj-group-order";

function projects(ids: string[]) {
  return ids.map((runId, i) => ({ runId, title: runId, ts: 1000 - i }));
}

function ids(arr: Array<{ runId: string }>): string[] {
  return arr.map((p) => p.runId);
}

test("moveBefore：移到目标前 / 缺目标追加 / 同 id 幂等", () => {
  assert.deepEqual(moveBefore(["a", "b", "c"], "c", "a"), ["c", "a", "b"]);
  assert.deepEqual(moveBefore(["a", "b", "c"], "a", "c"), ["b", "a", "c"]);
  assert.deepEqual(moveBefore(["a", "b", "c"], "a", "zzz"), ["b", "c", "a"]);
  assert.deepEqual(moveBefore(["a", "b", "c"], "a", "a"), ["a", "b", "c"]);
  assert.deepEqual(moveBefore([], "a", "b"), ["a"]);
});

test("orderGroupProjects：自定义排序下显式组内序优先，未排项保持输入序尾随", () => {
  const g = projects(["b", "a", "c", "d"]);
  assert.deepEqual(ids(orderGroupProjects(g, "custom", ["a", "b"])), ["a", "b", "c", "d"]);
  // 组内序里没有的新项目不挤进已排段（输入序 = 全局 customOrder 兜底）。
  assert.deepEqual(ids(orderGroupProjects(projects(["new", "b", "a"]), "custom", ["a", "b"])), ["a", "b", "new"]);
  // recent/name：组内序不硬插（排序模式决定顺序）。
  assert.deepEqual(ids(orderGroupProjects(g, "recent", ["a", "b"])), ["b", "a", "c", "d"]);
  assert.deepEqual(ids(orderGroupProjects(g, "name", ["a", "b"])), ["b", "a", "c", "d"]);
  // 无显式组内序 = 输入顺序原样。
  assert.deepEqual(ids(orderGroupProjects(g, "custom", undefined)), ["b", "a", "c", "d"]);
  assert.deepEqual(ids(orderGroupProjects(g, "custom", [])), ["b", "a", "c", "d"]);
});

test("moveProjectWithinGroup：只替换目标组桶，其他组顺序不变（核心需求）", () => {
  const orders: ProjectGroupOrders = { g1: ["a", "b", "c"], g2: ["x", "y"] };
  const next = moveProjectWithinGroup(orders, "g1", ["a", "b", "c"], "c", "a");
  assert.notEqual(next, orders);
  assert.deepEqual(next.g1, ["c", "a", "b"]);
  assert.deepEqual(next.g2, ["x", "y"]); // 其他组零副作用
  assert.deepEqual(orders.g1, ["a", "b", "c"]); // 入参不可变
  // 顺序未变 = 返回原对象（引用守卫：不写盘、不重渲染）。
  assert.equal(moveProjectWithinGroup(orders, "g1", ["a", "b", "c"], "a", "a"), orders);
  assert.equal(moveProjectWithinGroup(orders, "g1", ["a", "b", "c"], "zzz", "zzz"), orders);
});

test("跨组拖入：插入目标组、源组桶不被重排", () => {
  const next = moveProjectWithinGroup({ g1: ["a", "b"], g2: ["x", "y"] }, "g2", ["x", "y"], "a", "y");
  assert.deepEqual(next.g2, ["x", "a", "y"]);
  assert.deepEqual(next.g1, ["a", "b"]); // 源组显式序不动（脏 id 由渲染层按成员过滤）
});

test("组内顺序 localStorage：roundtrip + 脏数据防御", () => {
  writeProjectGroupOrders({ g1: ["a", "b"] });
  assert.deepEqual(readProjectGroupOrders(), { g1: ["a", "b"] });
  store.set(GROUP_ORDER_KEY, "{not json");
  assert.deepEqual(readProjectGroupOrders(), {});
  store.set(
    GROUP_ORDER_KEY,
    JSON.stringify({ g1: ["a", 3, null, ""], g2: [], g3: "x" }),
  );
  assert.deepEqual(readProjectGroupOrders(), { g1: ["a"] });
  assert.deepEqual(projectGroupOrderOf({ g1: ["a"] }, "g1"), ["a"]);
  assert.deepEqual(projectGroupOrderOf({}, "g9"), []);
});

test("全局 customOrder 语义回归（与产物面板共用的扁平序不变）", () => {
  assert.deepEqual(ids(orderProjects(projects(["a", "b", "c"]), "custom", ["c"])), ["c", "a", "b"]);
  assert.deepEqual(ids(orderProjects(projects(["a", "b", "c"]), "custom", [])), ["a", "b", "c"]);
  assert.deepEqual(ids(orderProjects(projects(["a", "b", "c"]), "recent", [])), ["a", "b", "c"]);
});
