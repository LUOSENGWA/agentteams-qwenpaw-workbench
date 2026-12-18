// 项目排序/分组同步单测（node --test 原生直跑）。
// 覆盖：排序模式持久化 + 同页/跨标签页订阅通知、共享显示顺序
// orderProjectDisplay（分组桶顺序 + 组内顺序）、拓扑投影 projectTopologyOrder
// （首页总图/项目页团队范围图共用）。分组与顺序的最终可见结果只走一个 helper。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const store = new Map<string, string>();
const listeners = new Map<string, Set<(event: unknown) => void>>();
const windowStub = {
  localStorage: {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  },
  addEventListener: (type: string, fn: (event: unknown) => void) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type)!.add(fn);
  },
  removeEventListener: (type: string, fn: (event: unknown) => void) => {
    listeners.get(type)?.delete(fn);
  },
  dispatchEvent: (event: { type: string }) => {
    for (const fn of listeners.get(event.type) || []) fn(event);
    return true;
  },
};
(globalThis as Record<string, unknown>).window = windowStub;

const sort = await import("../src/lib/projectSort.ts");
const org = await import("../src/lib/projectOrg.ts");
const view = await import("../src/lib/projectViewOrder.ts");
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string): string =>
  readFileSync(path.join(here, "..", rel), "utf8");

function emitStorage(key: string | null) {
  for (const fn of listeners.get("storage") || []) fn({ key });
}

const SORT_KEY = "agentteams-qwenpaw-workbench:proj-sort";
const CUSTOM_ORDER_KEY = "agentteams-qwenpaw-workbench:proj-custom-order";

test("排序模式持久化：roundtrip、非法值回退 recent", () => {
  sort.writeProjectSort("name");
  assert.equal(store.get(SORT_KEY), "name");
  assert.equal(sort.readProjectSort(), "name");
  sort.writeProjectSort("custom");
  assert.equal(sort.readProjectSort(), "custom");
  store.set(SORT_KEY, "bogus");
  assert.equal(sort.readProjectSort(), "recent");
  sort.writeProjectSort("recent");
});

test("排序设置订阅：同页写盘 + 跨标签页 storage 事件，退订后静默", () => {
  let calls = 0;
  const off = sort.subscribeProjectSortSettings(() => {
    calls += 1;
  });
  sort.writeProjectSort("custom");
  assert.equal(calls, 1);
  sort.writeProjectCustomOrder(["a"]);
  assert.equal(calls, 2);
  sort.writeProjectGroupOrders({ g1: ["a"] });
  assert.equal(calls, 3);
  assert.equal(store.get(CUSTOM_ORDER_KEY), '["a"]');
  // 无关 localStorage 键不触发；本模块键/clear(null) 触发刷新。
  emitStorage("other-key");
  assert.equal(calls, 3);
  emitStorage(SORT_KEY);
  assert.equal(calls, 4);
  emitStorage(null);
  assert.equal(calls, 5);
  off();
  sort.writeProjectSort("name");
  assert.equal(calls, 5);
});

const projects = [
  { runId: "p1", title: "C", ts: 1, source: "controller" },
  { runId: "p2", title: "A", ts: 5, source: "controller" },
  { runId: "p3", title: "B", ts: 3, source: "controller" },
  // p4 显式移出固定来源组 = 未分组；p6 无覆盖 = 固定来源 cron 组。
  { runId: "p4", title: "D", ts: 4, source: "cron" },
  { runId: "p5", title: "E", ts: 2, source: "controller" },
  { runId: "p6", title: "F", ts: 6, source: "cron" },
];
const orgState = {
  groups: [
    { id: "gA", name: "Alpha" },
    { id: "gB", name: "Beta", pinned: true },
  ],
  projectGroup: { p1: "gA", p2: "gB", p3: "gA", p4: "", p5: "gB" },
  archived: [],
};
const customOrder = ["p3", "p1", "p5", "p2", "p6", "p4"];
const groupOrders = { gA: ["p1", "p3"], gB: ["p5", "p2"] };

function ids(items: Array<{ runId: string }>): string[] {
  return items.map((item) => item.runId);
}

test("orderProjectDisplay：用户组/固定来源组/未分组按桶顺序，组内顺序 overlay", () => {
  const recent = view.orderProjectDisplay(projects, "recent", customOrder, groupOrders, orgState);
  assert.equal(recent.grouped, true);
  assert.deepEqual(recent.groups.map((g) => g.id), [
    "gB",
    "gA",
    "__src:cron",
    "__none__",
  ]);
  assert.deepEqual(recent.groups.map((g) => ids(g.projects)), [
    ["p2", "p5"],
    ["p3", "p1"],
    ["p6"],
    ["p4"],
  ]);
  assert.deepEqual(ids(recent.order), ["p2", "p5", "p3", "p1", "p6", "p4"]);

  // 自定义排序：组内显式序优先；recent/name 下组内序不硬插。
  const custom = view.orderProjectDisplay(projects, "custom", customOrder, groupOrders, orgState);
  assert.deepEqual(custom.groups.map((g) => ids(g.projects)), [
    ["p5", "p2"],
    ["p1", "p3"],
    ["p6"],
    ["p4"],
  ]);
  assert.deepEqual(ids(custom.order), ["p5", "p2", "p1", "p3", "p6", "p4"]);
});

test("orderProjectDisplay：无任何分组时保持平铺，不回退分组头", () => {
  const flatProjects = [
    { runId: "a", title: "B", ts: 1, source: "matrix" },
    { runId: "b", title: "A", ts: 3, source: "matrix" },
    { runId: "c", title: "C", ts: 2, source: "matrix" },
  ];
  const byName = view.orderProjectDisplay(
    flatProjects,
    "name",
    [],
    {},
    { groups: [], projectGroup: {}, archived: [] },
  );
  assert.equal(byName.grouped, false);
  assert.deepEqual(byName.groups, []);
  assert.deepEqual(ids(byName.order), ["b", "a", "c"]);
  const byCustom = view.orderProjectDisplay(
    flatProjects,
    "custom",
    ["c", "a"],
    {},
    { groups: [], projectGroup: {}, archived: [] },
  );
  assert.deepEqual(ids(byCustom.order), ["c", "a", "b"]);
});

test("projectTopologyOrder：projectOrder = 分组后的完整顺序，组名与桶 id 同源", () => {
  const tr = (key: string) =>
    key === "定时任务" ? "Cron" : key === "未分组" ? "Ungrouped" : key;
  const topo = view.projectTopologyOrder(
    projects,
    "custom",
    customOrder,
    groupOrders,
    orgState,
    tr,
  );
  assert.deepEqual(topo.projectOrder, ["p5", "p2", "p1", "p3", "p6", "p4"]);
  assert.deepEqual(topo.orgGroups, [
    { id: "gB", name: "Beta" },
    { id: "gA", name: "Alpha" },
    { id: "__src:cron", name: "Cron" },
    { id: "__none__", name: "Ungrouped" },
  ]);
  assert.equal(topo.projectGroupOf?.("p1"), "gA");
  assert.equal(topo.projectGroupOf?.("p6"), "__src:cron");
  assert.equal(topo.projectGroupOf?.("p4"), "__none__");

  const flat = view.projectTopologyOrder(
    [
      { runId: "b", title: "B", ts: 1, source: "matrix" },
      { runId: "a", title: "A", ts: 2, source: "matrix" },
    ],
    "name",
    [],
    {},
    { groups: [], projectGroup: {}, archived: [] },
    tr,
  );
  assert.deepEqual(flat.projectOrder, ["a", "b"]);
  assert.deepEqual(flat.orgGroups, []);
  assert.equal(flat.projectGroupOf, undefined);
});

test("projectOrg 固定来源默认分组不写盘（与分组同步测试同源）", () => {
  // 模块级项目组织面仍以手动分配 + 固定来源派生为准；本测试只钉住
  // fixed source -> bucket 的共享口径（Helper 依赖的同一函数）。
  assert.equal(org.effectiveProjectGroupOf("p6", "cron"), "__src:cron");
  assert.equal(org.projectGroupBucketId("p4", "cron", { p4: "" }), "__none__");
});

test("接线：项目页/首页总图/团队范围图/产物面板共用同一排序设置与分组顺序", () => {
  const sidebar = read("src/components/ProjectSidebar.tsx");
  const drawer = read("src/components/WorkflowOverviewDrawer.tsx");
  const panel = read("src/components/ProjectWorkflowPanel.tsx");
  const artifacts = read("src/components/Artifacts.tsx");
  for (const source of [sidebar, drawer, artifacts]) {
    assert.match(source, /useProjectSortSettings\(\)/);
    assert.match(source, /writeProjectSort\(v as ProjectSort\)/);
  }
  assert.match(sidebar, /orderProjectDisplay\(/);
  assert.match(drawer, /projectTopologyOrder\(/);
  assert.match(panel, /useProjectSortSettings\(\)/);
  assert.match(panel, /projectTopologyOrder\(/);
  assert.match(artifacts, /orderProjectDisplay\(/);
});
