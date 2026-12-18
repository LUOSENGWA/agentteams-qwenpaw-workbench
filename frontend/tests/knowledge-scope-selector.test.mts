// KB scope selector 纯函数测试（Node 24 原生类型擦除直跑）。
// 运行：cd frontend && node --test tests/knowledge-scope-selector.test.mts
// 覆盖：数据面映射、分组标题/label、默认 scope 选择、空 scope 可见性、
// 树分组/节点 kind 中文映射（key 保留、未知回退原文）。
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  TREE_GROUP_LABELS,
  aggregateKnowledgeScopes,
  cascadeKnowledgeKind,
  cascadeKnowledgePlane,
  groupKnowledgeScopes,
  groupKnowledgeTree,
  kindFiltersForPlane,
  knowledgeKindFilterLabel,
  knowledgePlaneFilterLabel,
  knowledgePlaneLabel,
  knowledgePlaneOf,
  knowledgeScopesForFilter,
  mergeKnowledgeGraphs,
  mergeKnowledgeTrees,
  nodeKindLabel,
  parseKnowledgeGraph,
  parseKnowledgeTree,
  pickDefaultScope,
  scopeGroupLabel,
  scopeKindLabel,
  scopePlaneTooltip,
  settleWithConcurrency,
  toKnowledgeGraphView,
  treeGroupLabel,
  visibleKnowledgeScopes,
} from "../src/lib/knowledgeService.ts";
import type { KnowledgeScope } from "../src/lib/kbProbe.ts";
import type { KnowledgeTreeNode } from "../src/lib/knowledgeService.ts";

function scope(
  id: string,
  kind: string,
  opts: Partial<KnowledgeScope> = {},
): KnowledgeScope {
  return {
    id,
    kind,
    label: id.split(":")[1] || id,
    stale: false,
    capabilities: [],
    indexedAt: "2026-12-16T00:00:00Z",
    ...opts,
  };
}

function treeNode(
  id: string,
  group: string,
  kind: string,
): KnowledgeTreeNode {
  return {
    id,
    kind,
    path: id,
    label: id,
    scope: "agent:w1",
    group,
    virtual: false,
    resolved: true,
    indexed: true,
    originAgent: "w1",
    updatedAt: "2026-12-16T00:00:00Z",
  };
}

test("knowledgePlaneOf：agent=ReMe，human/team/project=PC", () => {
  assert.equal(knowledgePlaneOf("agent"), "reme");
  assert.equal(knowledgePlaneOf("human"), "pc");
  assert.equal(knowledgePlaneOf("team"), "pc");
  assert.equal(knowledgePlaneOf("project"), "pc");
  assert.equal(knowledgePlaneLabel("agent"), "ReMe");
  assert.equal(knowledgePlaneLabel("team"), "PC");
});

test("分组标签：kind 名 + 数据面，未知 kind 回退原文", () => {
  assert.equal(scopeKindLabel("human"), "个人（human）");
  assert.equal(scopeKindLabel("agent"), "智能体");
  assert.equal(scopeGroupLabel("human"), "个人（human）· PC");
  assert.equal(scopeGroupLabel("team"), "团队 · PC");
  assert.equal(scopeGroupLabel("project"), "项目 · PC");
  assert.equal(scopeGroupLabel("agent"), "智能体 · ReMe（私有）");
  assert.equal(scopeGroupLabel("custom"), "custom");
  assert.match(scopePlaneTooltip("agent"), /ReMe/);
  assert.match(scopePlaneTooltip("human"), /PowerContext/);
});

test("groupKnowledgeScopes：保持 kind 顺序并附带 plane/label", () => {
  const groups = groupKnowledgeScopes([
    scope("agent:b", "agent"),
    scope("team:t", "team"),
    scope("human:h", "human"),
    scope("project:p", "project"),
    scope("custom:x", "custom"),
  ]);
  assert.deepEqual(
    groups.map((g) => g.kind),
    ["human", "team", "project", "agent", "custom"],
  );
  assert.equal(groups[0].label, "个人（human）· PC");
  assert.equal(groups[0].plane, "pc");
  assert.equal(groups[3].label, "智能体 · ReMe（私有）");
  assert.equal(groups[3].plane, "reme");
  assert.equal(groups[4].label, "custom");
});

test("groupKnowledgeScopes：组内按 label/id 排序保持稳定", () => {
  const groups = groupKnowledgeScopes([
    scope("team:b", "team", { label: "Beta" }),
    scope("team:a", "team", { label: "Alpha" }),
  ]);
  assert.deepEqual(
    groups[0].scopes.map((s) => s.id),
    ["team:a", "team:b"],
  );
});

test("pickDefaultScope：remembered 可见优先", () => {
  const scopes = [
    scope("agent:a", "agent"),
    scope("human:h", "human"),
    scope("team:t", "team"),
  ];
  assert.equal(pickDefaultScope(scopes, "team:t"), "team:t");
  assert.equal(pickDefaultScope(scopes, "gone:x"), "human:h");
});

test("pickDefaultScope：L2 优先本人 human（即使未索引）", () => {
  const scopes = [
    scope("agent:a", "agent"),
    scope("human:h", "human", { indexedAt: undefined }),
    scope("team:t", "team"),
  ];
  assert.equal(pickDefaultScope(scopes, "", { l2: true }), "human:h");
  assert.equal(
    pickDefaultScope(scopes.filter((s) => s.kind !== "human"), "", {
      l2: true,
    }),
    "team:t",
  );
});

test("pickDefaultScope：非 L2 取个人→团队→项目→智能体首个已索引", () => {
  const scopes = [
    scope("agent:a", "agent"),
    scope("human:h", "human", { indexedAt: undefined }),
    scope("team:t", "team"),
    scope("project:p", "project"),
  ];
  assert.equal(pickDefaultScope(scopes), "team:t");
  assert.equal(pickDefaultScope(scopes, "", { l2: false }), "team:t");
  // 全部未索引 → 回退服务端列表第一个
  assert.equal(
    pickDefaultScope(
      scopes.map((s) => ({ ...s, indexedAt: undefined })),
    ),
    "agent:a",
  );
  assert.equal(pickDefaultScope([]), "");
});

test("visibleKnowledgeScopes：默认隐藏未索引、保留选中、全空兜底", () => {
  const scopes = [
    scope("human:h", "human", { indexedAt: undefined }),
    scope("team:t", "team"),
  ];
  assert.deepEqual(
    visibleKnowledgeScopes(scopes).map((s) => s.id),
    ["team:t"],
  );
  assert.deepEqual(
    visibleKnowledgeScopes(scopes, { selected: "human:h" }).map((s) => s.id),
    ["human:h", "team:t"],
  );
  assert.deepEqual(
    visibleKnowledgeScopes(scopes, { showEmpty: true }).map((s) => s.id),
    ["human:h", "team:t"],
  );
  const allEmpty = scopes.map((s) => ({ ...s, indexedAt: undefined }));
  assert.deepEqual(
    visibleKnowledgeScopes(allEmpty).map((s) => s.id),
    ["human:h", "team:t"],
  );
});

test("树分组中文名：key 保留、label 本地化、未知回退原文", () => {
  const groups = groupKnowledgeTree([
    treeNode("digest/weekly.md", "digest", "digest"),
    treeNode("memory/2026-12-16.md", "memory", "daily"),
  ]);
  assert.deepEqual(
    groups.map((g) => g.key),
    ["memory", "digest"],
  );
  assert.deepEqual(
    groups.map((g) => g.label),
    ["记忆", "摘要"],
  );
  assert.equal(TREE_GROUP_LABELS["atomic-memory"], "原子记忆");
  assert.equal(treeGroupLabel("topic-memory"), "主题记忆");
  assert.equal(treeGroupLabel("unknown-group"), "unknown-group");
  assert.equal(nodeKindLabel("daily"), "每日记录");
  assert.equal(nodeKindLabel("atomic-memory"), "原子记忆");
  assert.equal(nodeKindLabel("unknown-kind"), "unknown-kind");
});

test("多级过滤：Level2 kind 随 Level1 plane 动态，标签正确", () => {
  assert.deepEqual(kindFiltersForPlane("all"), [
    "human",
    "team",
    "project",
    "agent",
  ]);
  assert.deepEqual(kindFiltersForPlane("pc"), ["human", "team", "project"]);
  assert.deepEqual(kindFiltersForPlane("reme"), ["agent"]);
  assert.equal(knowledgePlaneFilterLabel("all"), "全部");
  assert.equal(knowledgePlaneFilterLabel("pc"), "PC");
  assert.equal(knowledgePlaneFilterLabel("reme"), "ReMe");
  assert.equal(knowledgeKindFilterLabel("all"), "全部类型");
  assert.equal(knowledgeKindFilterLabel("agent"), "智能体");
});

test("Level1+2 过滤：PC 三 kind / ReMe 仅 agent / kind 二次过滤", () => {
  const scopes = [
    scope("agent:a", "agent"),
    scope("human:h1", "human"),
    scope("team:t1", "team"),
    scope("project:p1", "project"),
  ];
  assert.deepEqual(
    knowledgeScopesForFilter(scopes, { plane: "pc", kind: "all" }).map(
      (s) => s.id,
    ),
    ["human:h1", "team:t1", "project:p1"],
  );
  assert.deepEqual(
    knowledgeScopesForFilter(scopes, { plane: "reme", kind: "all" }).map(
      (s) => s.id,
    ),
    ["agent:a"],
  );
  assert.deepEqual(
    knowledgeScopesForFilter(scopes, { plane: "all", kind: "team" }).map(
      (s) => s.id,
    ),
    ["team:t1"],
  );
  assert.deepEqual(
    knowledgeScopesForFilter(scopes, { plane: "pc", kind: "agent" }),
    [],
  );
});

test("级联联动：Level1 重置 Level2 为 all，scope 保留或换默认", () => {
  const scopes = [
    scope("agent:a", "agent"),
    scope("human:h1", "human"),
    scope("team:t1", "team"),
    scope("project:p1", "project"),
  ];
  // plane 改动但当前 scope 仍在新筛选内：scope 保留，kind 重置为 all。
  const kept = cascadeKnowledgePlane(scopes, {
    plane: "pc",
    currentScope: "team:t1",
  });
  assert.deepEqual(kept, {
    plane: "pc",
    kind: "all",
    scope: "team:t1",
    changed: false,
    empty: false,
  });
  // plane 改动且当前 scope 不在新筛选内：选默认（PC 内首个已索引 human）。
  const switched = cascadeKnowledgePlane(scopes, {
    plane: "pc",
    currentScope: "agent:a",
  });
  assert.equal(switched.scope, "human:h1");
  assert.equal(switched.changed, true);
  // Level2 改动：当前 scope 不在筛选内换默认；L2 优先 human。
  const kindRes = cascadeKnowledgeKind(scopes, {
    plane: "all",
    kind: "team",
    currentScope: "human:h1",
    l2: true,
  });
  assert.equal(kindRes.scope, "team:t1");
  // 筛选内无 scope：清空并标记 empty。
  const emptyRes = cascadeKnowledgeKind(scopes, {
    plane: "reme",
    kind: "human",
    currentScope: "agent:a",
  });
  assert.deepEqual(emptyRes, {
    plane: "reme",
    kind: "human",
    scope: "",
    changed: true,
    empty: true,
  });
});

test("聚合 scope 集合：Level1+2 过滤后沿用空 scope 开关", () => {
  const scopes = [
    scope("human:h1", "human"),
    scope("human:h2", "human", { indexedAt: undefined }),
    scope("team:t1", "team"),
    scope("agent:a", "agent"),
  ];
  assert.deepEqual(
    aggregateKnowledgeScopes(scopes, { plane: "pc", kind: "all" }).map(
      (s) => s.id,
    ),
    ["human:h1", "team:t1"],
  );
  assert.deepEqual(
    aggregateKnowledgeScopes(scopes, {
      plane: "pc",
      kind: "all",
      showEmpty: true,
    }).map((s) => s.id),
    ["human:h1", "human:h2", "team:t1"],
  );
  assert.deepEqual(
    aggregateKnowledgeScopes(scopes, { plane: "reme", kind: "agent" }).map(
      (s) => s.id,
    ),
    ["agent:a"],
  );
  assert.equal(
    aggregateKnowledgeScopes(scopes, { plane: "reme", kind: "human" }).length,
    0,
  );
  assert.equal(
    aggregateKnowledgeScopes([scope("agent:a", "agent")], {
      plane: "reme",
      kind: "agent",
    }).length,
    1,
  );
});

test("聚合 tree 合并：scope 前缀 id、scope 归属、去重、stale/degraded OR", () => {
  const treeA = parseKnowledgeTree({
    scope: "human:h1",
    nodes: [
      {
        id: "memory/a.md",
        kind: "memory",
        path: "memory/a.md",
        label: "A1",
        scope: "human:h1",
        group: "memory",
      },
      {
        id: "atomic-memory/art_1",
        kind: "memory",
        path: "atomic-memory/art_1",
        label: "Art1",
        scope: "human:h1",
        group: "atomic-memory",
      },
    ],
    stale: false,
    degraded: true,
  });
  const treeB = parseKnowledgeTree({
    scope: "human:h2",
    nodes: [
      {
        id: "memory/a.md",
        kind: "memory",
        path: "memory/a.md",
        label: "A2",
        scope: "human:h2",
        group: "memory",
      },
    ],
    stale: true,
    degraded: false,
  });
  const merged = mergeKnowledgeTrees([
    { scope: "human:h1", data: treeA },
    { scope: "human:h2", data: treeB },
  ]);
  assert.equal(merged.scope, "aggregate");
  assert.equal(merged.stale, true);
  assert.equal(merged.degraded, true);
  assert.equal(merged.nextCursor, "");
  assert.deepEqual(
    merged.nodes.map((n) => n.id),
    [
      "human:h1::atomic-memory/art_1",
      "human:h1::memory/a.md",
      "human:h2::memory/a.md",
    ],
  );
  assert.equal(
    merged.nodes.find((n) => n.id === "human:h2::memory/a.md")?.scope,
    "human:h2",
  );
  const dup = mergeKnowledgeTrees([
    { scope: "human:h1", data: treeA },
    { scope: "human:h1", data: treeA },
  ]);
  assert.equal(dup.nodes.length, 2);
});

test("聚合 graph 合并：节点/边 scope 前缀、去重、depth/stale/degraded", () => {
  const graphA = parseKnowledgeGraph({
    scope: "human:h1",
    depth: 2,
    nodes: [
      {
        id: "memory/a.md",
        kind: "memory",
        path: "memory/a.md",
        label: "A1",
        scope: "human:h1",
      },
      {
        id: "atomic-memory/art_1",
        kind: "memory",
        path: "atomic-memory/art_1",
        label: "Art1",
        scope: "human:h1",
      },
    ],
    edges: [
      {
        source: "memory/a.md",
        target: "atomic-memory/art_1",
        kind: "reference",
      },
    ],
    stale: false,
    degraded: false,
  });
  const graphB = parseKnowledgeGraph({
    scope: "human:h2",
    depth: 1,
    nodes: [
      {
        id: "memory/a.md",
        kind: "memory",
        path: "memory/a.md",
        label: "A2",
        scope: "human:h2",
      },
    ],
    edges: [],
    stale: true,
    degraded: true,
  });
  const merged = mergeKnowledgeGraphs([
    { scope: "human:h1", data: graphA },
    { scope: "human:h2", data: graphB },
  ]);
  assert.equal(merged.scope, "aggregate");
  assert.equal(merged.depth, 2);
  assert.equal(merged.stale, true);
  assert.equal(merged.degraded, true);
  assert.deepEqual(
    merged.nodes.map((n) => n.id),
    [
      "human:h1::atomic-memory/art_1",
      "human:h1::memory/a.md",
      "human:h2::memory/a.md",
    ],
  );
  assert.deepEqual(merged.edges, [
    {
      source: "human:h1::memory/a.md",
      target: "human:h1::atomic-memory/art_1",
      kind: "reference",
    },
  ]);
  const dup = mergeKnowledgeGraphs([
    { scope: "human:h1", data: graphA },
    { scope: "human:h1", data: graphA },
  ]);
  assert.equal(dup.nodes.length, 2);
  assert.equal(dup.edges.length, 1);
  // 聚合图视图保留 scope 归属（打开内容时定位来源 scope）。
  const view = toKnowledgeGraphView(merged);
  assert.equal(
    view.nodes.find((n) => n.id === "human:h2::memory/a.md")?.scope,
    "human:h2",
  );
});

test("settleWithConcurrency：并发上限 + 顺序 + 单项失败不中断", async () => {
  let inFlight = 0;
  let maxInFlight = 0;
  const items = [1, 2, 3, 4, 5, 6];
  const results = await settleWithConcurrency(items, 3, async (item) => {
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((resolve) => setTimeout(resolve, 5));
    inFlight--;
    if (item === 4) throw new Error("boom");
    return item * 2;
  });
  assert.equal(results.length, 6);
  assert.ok(maxInFlight <= 3, `maxInFlight=${maxInFlight}`);
  assert.ok(maxInFlight >= 1);
  assert.equal(results[0].status, "fulfilled");
  assert.equal(results[5].status, "fulfilled");
  if (results[0].status === "fulfilled") assert.equal(results[0].value, 2);
  if (results[5].status === "fulfilled") assert.equal(results[5].value, 12);
  assert.equal(results[3].status, "rejected");
});
