// KB scope selector 纯函数测试（Node 24 原生类型擦除直跑）。
// 运行：cd frontend && node --test tests/knowledge-scope-selector.test.mts
// 覆盖：数据面映射、分组标题/label、默认 scope 选择、空 scope 可见性、
// 树分组/节点 kind 中文映射（key 保留、未知回退原文）。
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  TREE_GROUP_LABELS,
  groupKnowledgeScopes,
  groupKnowledgeTree,
  knowledgePlaneLabel,
  knowledgePlaneOf,
  nodeKindLabel,
  pickDefaultScope,
  scopeGroupLabel,
  scopeKindLabel,
  scopePlaneTooltip,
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
  assert.equal(scopeKindLabel("human"), "个人");
  assert.equal(scopeKindLabel("agent"), "智能体");
  assert.equal(scopeGroupLabel("human"), "个人 · PC");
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
  assert.equal(groups[0].label, "个人 · PC");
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
