// 前端批 #9：固定来源分组（QwenPaw 会话 cron/subagents 分组等价物）单测
//（node --test 原生直跑；r56 门第 3 步）。覆盖：project meta source 分类
//（明确来源才归组、歧义/渠道/空 = 不猜）、固定来源组 id/名称稳定、手动分配
// 权威（含显式移出覆盖来源）、分组桶派生顺序/计数、删除用户组回退来源。
//
// 加载路径：projectOrg.ts 模块顶层只做 localStorage 读取（try/catch 兜底），
// 宿主 React 延迟到 useProjectOrg 内取 → 本文件先挂 window 桩再动态 import
// （node:test 顺序执行，单例状态按用例顺序演进，各用例用独立 pid 隔离）。
import { test } from "node:test";
import assert from "node:assert/strict";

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

const org = await import("../src/lib/projectOrg.ts");

test("classifyProjectSource：只认明确来源；歧义 / 渠道 / 空 = 不归组", () => {
  assert.equal(org.classifyProjectSource("cron"), "cron");
  assert.equal(org.classifyProjectSource("Scheduled task 09:00"), "cron");
  assert.equal(org.classifyProjectSource("定时任务"), "cron");
  assert.equal(org.classifyProjectSource("subagent"), "subagent");
  assert.equal(org.classifyProjectSource("Sub-Agents"), "subagent");
  assert.equal(org.classifyProjectSource("delegated by leader"), "subagent");
  assert.equal(org.classifyProjectSource("Manager"), "manager");
  assert.equal(org.classifyProjectSource("Manager handoff from sysdev team"), "manager");
  // 人工渠道 / 自由文本 / 缺字段 = 来源未知（手动分组权威，诚实不猜）。
  assert.equal(org.classifyProjectSource("matrix"), "");
  assert.equal(org.classifyProjectSource("qq"), "");
  assert.equal(org.classifyProjectSource(""), "");
  assert.equal(org.classifyProjectSource(undefined), "");
  // 同时命中多类 = 歧义 → 不归组。
  assert.equal(org.classifyProjectSource("cron job spawned by subagent"), "");
});

test("固定来源组 id / 名称稳定（派生视图键，不与用户组 id 冲突）", () => {
  assert.equal(org.fixedSourceGroupIdOf("cron"), "__src:cron");
  assert.equal(org.fixedSourceGroupIdOf("subagent"), "__src:subagent");
  assert.equal(org.fixedSourceGroupIdOf("Manager handoff"), "__src:manager");
  assert.equal(org.fixedSourceGroupIdOf("matrix"), "");
  assert.equal(org.isFixedSourceGroupId("__src:subagent"), true);
  assert.equal(org.isFixedSourceGroupId("gabc"), false);
  assert.equal(org.fixedSourceGroupName("__src:manager"), "Manager 派发");
  assert.deepEqual(org.FIXED_SOURCE_GROUPS.map((g: { source: string }) => g.source), ["cron", "subagent", "manager"]);
});

test("手动分配权威：覆盖固定来源；显式移出也覆盖来源", () => {
  org.assignProjectGroup("p-manual", "g-test-manual");
  assert.equal(org.effectiveProjectGroupOf("p-manual", "cron"), "g-test-manual");
  assert.equal(org.effectiveProjectGroupOf("p-src", "subagent"), "__src:subagent");
  assert.equal(org.effectiveProjectGroupOf("p-unknown", "matrix"), "");
  org.assignProjectGroup("p-out", null);
  assert.equal(org.hasProjectGroupOverride("p-out"), true);
  assert.equal(org.effectiveProjectGroupOf("p-out", "cron"), ""); // 显式移出 > 来源
  assert.equal(org.projectGroupOf("p-out"), ""); // 旧 API 语义不变（未分组）
});

test("projectGroupBucketId：未分组归一 __none__；显式空串覆盖来源", () => {
  assert.equal(org.projectGroupBucketId("p", "cron", {}), "__src:cron");
  assert.equal(org.projectGroupBucketId("p", "cron", { p: "" }), "__none__");
  assert.equal(org.projectGroupBucketId("p", "matrix", {}), "__none__");
  assert.equal(org.projectGroupBucketId("p", undefined, { p: "g1" }), "g1");
});

test("projectGroupBuckets：用户组 → 固定来源组 → 未分组；空固定组不渲染", () => {
  const buckets = org.projectGroupBuckets(
    [
      { runId: "p1", source: "cron" },
      { runId: "p2", source: "matrix" },
      { runId: "p3", source: "Manager handoff" },
      { runId: "p4" },
    ],
    {
      groups: [{ id: "gA", name: "人工组" }, { id: "gP", name: "置顶组", pinned: true }],
      projectGroup: { p4: "gA" },
    },
  );
  assert.deepEqual(buckets.map((b: { id: string }) => b.id), [
    "gP", "gA", "__src:cron", "__src:manager", "__none__",
  ]);
  assert.deepEqual(buckets.map((b: { count: number }) => b.count), [0, 1, 1, 1, 1]);
  assert.equal(buckets[2].fixed, true);
  assert.equal(buckets[2].name, "定时任务");
  // 无成员的固定来源组不渲染（不制造空分类噪音）。
  assert.ok(!buckets.some((b: { id: string }) => b.id === "__src:subagent"));
  // 显式移出（空串覆盖）→ 未分组，即使来源是 cron。
  const buckets2 = org.projectGroupBuckets(
    [{ runId: "p5", source: "cron" }],
    { groups: [], projectGroup: { p5: "" } },
  );
  assert.deepEqual(
    buckets2.map((b: { id: string; count: number }) => ({ id: b.id, count: b.count })),
    [{ id: "__none__", count: 1 }],
  );
});

test("删除用户组：手动分配清除，项目回退固定来源派生", () => {
  org.assignProjectGroup("p-del", "g-del");
  assert.equal(org.effectiveProjectGroupOf("p-del", "cron"), "g-del");
  org.deleteProjectGroup("g-del");
  assert.equal(org.projectGroupOf("p-del"), "");
  assert.equal(org.effectiveProjectGroupOf("p-del", "cron"), "__src:cron");
});

test("本地组织面持久化：手动覆盖写 localStorage，固定来源派生不落盘", () => {
  const raw = JSON.parse(store.get("wb.projectOrg.v1") || "{}");
  assert.equal(raw.projectGroup["p-out"], ""); // 显式移出 = 空串覆盖
  assert.equal(raw.projectGroup["p-manual"], "g-test-manual");
  // 固定来源分组是派生视图：来源命中的项目不应被写进 projectGroup。
  assert.equal(
    Object.prototype.hasOwnProperty.call(raw.projectGroup, "p-src"),
    false,
  );
});
