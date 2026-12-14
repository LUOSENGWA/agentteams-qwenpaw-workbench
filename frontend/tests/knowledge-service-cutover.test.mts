// 知识库切统一 service Knowledge API 的适配层单测（node --test 原生直跑）。
// 覆盖：scope/tree/graph/content/search 响应映射、分组与图卡视图转换、
// 失败分类（not-wired/not-deployed/401/403），以及“旧 QwenPaw 通道 /
// 运行时门控 / L2 客户端门控已退出 KB 页”的源码断言。
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  classifyKnowledgeFailure,
  groupKnowledgeScopes,
  groupKnowledgeTree,
  parseKnowledgeContent,
  parseKnowledgeGraph,
  parseKnowledgeScopes,
  parseKnowledgeSearch,
  parseKnowledgeTree,
  toKnowledgeGraphView,
} from "../src/lib/knowledgeService.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(here, "..");
const read = (rel: string): string => readFileSync(path.join(frontend, rel), "utf8");

test("scopes 映射：字段归一化、非法项丢弃、按 kind 分组", () => {
  const scopes = parseKnowledgeScopes({
    scopes: [
      {
        id: "team:alpha",
        kind: "team",
        label: "Alpha",
        stale: true,
        indexed_at: "2026-12-14T00:00:00Z",
        capabilities: ["tree", "graph", "reindex", 7],
      },
      { id: "agent:w1", kind: "", label: "" },
      { id: "project:p1", kind: "project", label: "P1", parent: "team:alpha" },
      { id: "human:h1", kind: "human", label: "Alice" },
      { kind: "team" },
      null,
    ],
  });
  assert.equal(scopes.length, 4);
  const alpha = scopes.find((s) => s.id === "team:alpha")!;
  assert.equal(alpha.stale, true);
  assert.equal(alpha.indexedAt, "2026-12-14T00:00:00Z");
  assert.deepEqual(alpha.capabilities, ["tree", "graph", "reindex"]);
  const agent = scopes.find((s) => s.id === "agent:w1")!;
  assert.equal(agent.kind, "agent");
  assert.equal(agent.label, "agent:w1");
  assert.equal(scopes.find((s) => s.id === "project:p1")!.parent, "team:alpha");

  const groups = groupKnowledgeScopes(scopes);
  assert.deepEqual(
    groups.map((g) => g.kind),
    ["human", "team", "project", "agent"],
  );
});

test("tree 映射：节点字段 + 按 group 分组排序 + cursor", () => {
  const tree = parseKnowledgeTree({
    scope: "agent:w1",
    nodes: [
      {
        id: "memory/2026-12-14.md",
        kind: "daily",
        path: "memory/2026-12-14.md",
        label: "2026-12-14.md",
        scope: "agent:w1",
        group: "memory",
        resolved: true,
        indexed: true,
        updated_at: "2026-12-14T00:00:00Z",
      },
      {
        id: "digest/wiki/a.md",
        kind: "digest",
        path: "digest/wiki/a.md",
        label: "a.md",
        scope: "agent:w1",
        group: "digest",
        origin_agent: "w1",
      },
    ],
    next_cursor: "cursor-2",
    stale: true,
  });
  assert.equal(tree.scope, "agent:w1");
  assert.equal(tree.nextCursor, "cursor-2");
  assert.equal(tree.stale, true);
  assert.equal(tree.nodes[0].updatedAt, "2026-12-14T00:00:00Z");
  assert.equal(tree.nodes[1].originAgent, "w1");
  assert.deepEqual(
    groupKnowledgeTree(tree.nodes).map((g) => g.key),
    ["memory", "digest"],
  );
});

test("graph 映射：冻结 graph schema → GraphCard 视图", () => {
  const data = parseKnowledgeGraph({
    scope: "team:alpha",
    depth: 2,
    nodes: [
      {
        id: "n1",
        kind: "memory",
        path: "teams/alpha/memory/a.md",
        label: "A",
        scope: "team:alpha",
        resolved: true,
        indexed: true,
        origin_agent: "w1",
      },
      {
        id: "n2",
        kind: "topic",
        path: "teams/alpha/topic/b.md",
        label: "",
        scope: "team:alpha",
        resolved: false,
      },
    ],
    edges: [{ source: "n1", target: "n2", kind: "wikilink" }],
    stale: true,
  });
  const view = toKnowledgeGraphView(data);
  assert.equal(view.nodes[0].name, "A");
  assert.equal(view.nodes[0].agent, "w1");
  assert.equal(view.nodes[0].category, "memory");
  assert.equal(view.nodes[1].name, "b.md");
  assert.equal(view.nodes[1].resolved, false);
  assert.deepEqual(view.edges, [{ source: "n1", target: "n2" }]);
});

test("content / search 映射：正文、版本、命中与 degraded", () => {
  const content = parseKnowledgeContent({
    scope: "human:h1",
    path: "memory/profile.md",
    node: {
      id: "n1",
      kind: "profile",
      path: "memory/profile.md",
      label: "Profile",
      scope: "human:h1",
    },
    content: "# hi",
    content_type: "text/markdown",
    revision: "r7",
    updated_at: "2026-12-14T00:00:00Z",
  });
  assert.equal(content.content, "# hi");
  assert.equal(content.contentType, "text/markdown");
  assert.equal(content.revision, "r7");
  assert.equal(content.node.kind, "profile");

  const search = parseKnowledgeSearch({
    scope: "team:alpha",
    q: "decision",
    mode: "keyword",
    hits: [
      {
        node: {
          id: "n1",
          kind: "memory",
          path: "teams/alpha/memory/decision.md",
          label: "Decision",
          scope: "team:alpha",
        },
        score: 3,
        snippet: "decision record",
      },
    ],
    total: 1,
    degraded: true,
  });
  assert.equal(search.query, "decision");
  assert.equal(search.hits.length, 1);
  assert.equal(search.hits[0].node.path, "teams/alpha/memory/decision.md");
  assert.equal(search.total, 1);
  assert.equal(search.degraded, true);
});

test("失败分类：401/403 鉴权类 + 503 not-wired + 404 not-deployed + 其他 error", () => {
  assert.equal(classifyKnowledgeFailure(401, "unauthorized"), "unauthorized");
  assert.equal(classifyKnowledgeFailure(403, "forbidden"), "forbidden");
  assert.equal(
    classifyKnowledgeFailure(503, "upstream_unavailable: knowledge backend not wired"),
    "not-wired",
  );
  assert.equal(classifyKnowledgeFailure(404, '{"code":"not_found"}'), "not-deployed");
  assert.equal(classifyKnowledgeFailure(500, "boom"), "error");
});

test("KB 页已切 service Knowledge API：无旧 /kb 通道、无运行时门控、无 L2 客户端门控", () => {
  const apiSource = read("src/api/domains/kb.ts");
  assert.match(apiSource, /\/agentteams-proxy\/controller\/api\/v1\/knowledge/);
  assert.match(apiSource, /fetchKnowledgeScopes/);
  assert.match(apiSource, /fetchKnowledgeTree/);
  assert.match(apiSource, /fetchKnowledgeGraph/);
  assert.match(apiSource, /fetchKnowledgeContent/);
  assert.match(apiSource, /fetchKnowledgeSearch/);
  // 旧插件代理通道（/agentteams-proxy/kb/*）不得再出现在任何调用点。
  assert.doesNotMatch(apiSource, /["'`]\/agentteams-proxy\/kb\//);

  const page = read("src/components/KnowledgeBase.tsx");
  assert.doesNotMatch(page, /runtimeGuard/);
  assert.doesNotMatch(page, /isQwenpawOnlyDisabled/);
  assert.doesNotMatch(page, /RuntimeNotice/);
  assert.doesNotMatch(page, /QwenPaw 运行时/);
  assert.doesNotMatch(page, /isAdmin/);
  assert.doesNotMatch(page, /L2 团队只读视图待接入/);
  assert.doesNotMatch(page, /fetchKb/);
  assert.match(page, /fetchKnowledgeScopes/);
  assert.match(page, /fetchKnowledgeTree/);
  assert.match(page, /fetchKnowledgeGraph/);
  assert.match(page, /fetchKnowledgeContent/);
  assert.match(page, /fetchKnowledgeSearch/);

  // 旧文件视图与其 API 类型已退役（不再保留第二套 KB UI）。
  for (const removed of [
    "src/kb/RemoteKbView.tsx",
    "src/kb/parts.tsx",
    "src/kb/persist.ts",
  ]) {
    assert.equal(existsSync(path.join(frontend, removed)), false, `${removed} 应已删除`);
  }
});
