// Knowledge hierarchy navigation pure-function tests + feature-detect wiring
// assertions.  Run: node --test tests/knowledge-hierarchy.test.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  firstSelectableHierarchyNode,
  firstSelectableHierarchyRootNode,
  flattenKnowledgeHierarchy,
  groupHierarchyChildrenByKind,
  hierarchyAggregateScopes,
  hierarchyKindLabel,
  hierarchyNodeStatus,
  hierarchyPathForScope,
  hierarchyRootForScope,
  hierarchyRootLabel,
  hierarchyRootNodes,
  isHierarchyNodeAggregatable,
  isHierarchyNodeSelectable,
  isKnowledgeHierarchyAvailable,
  parseKnowledgeHierarchy,
  pickDefaultHierarchyRoot,
  scopeById,
} from "../src/lib/knowledgeHierarchy.ts";
import type { KnowledgeHierarchyNode } from "../src/lib/knowledgeHierarchy.ts";
import type { KnowledgeScope } from "../src/lib/kbProbe.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(here, "..");
const read = (rel: string): string =>
  readFileSync(path.join(frontend, rel), "utf8");

function scope(
  id: string,
  kind: string,
  indexedAt: string | undefined = "2026-12-16T00:00:00Z",
): KnowledgeScope {
  const result: KnowledgeScope = {
    id,
    kind,
    label: id.split(":")[1] || id,
    stale: false,
    capabilities: [],
  };
  if (indexedAt) result.indexedAt = indexedAt;
  return result;
}

function agentNode(
  id: string,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id,
    kind: "agent",
    label: id,
    scopeId: `agent:${id}`,
    dataPlane: "reme",
    aggregatable: true,
    role: "worker",
    children: [],
    ...extra,
  };
}

function sampleRaw(overrides: Record<string, unknown> = {}) {
  const projectChildren = [
    {
      id: "n1",
      kind: "project_node",
      label: "Phase 1",
      scopeId: null,
      dataPlane: "pc",
      aggregatable: false,
      nodeType: "phase",
      children: [],
    },
    agentNode("w1"),
    agentNode("w2"),
    agentNode("secret"),
  ];
  const project = {
    id: "p1",
    kind: "project",
    label: "Project One",
    scopeId: "project:p1",
    teamId: "alpha",
    dataPlane: "pc",
    aggregatable: true,
    children: projectChildren,
  };
  const team = {
    id: "alpha",
    kind: "team",
    label: "Alpha",
    scopeId: "team:alpha",
    dataPlane: "pc",
    aggregatable: true,
    children: [project],
  };
  const human = {
    id: "alice",
    kind: "human",
    label: "Alice",
    scopeId: "human:alice",
    dataPlane: "pc",
    aggregatable: true, // parser must force human=false
    accessibleTeams: ["alpha"],
    children: [team],
  };
  return {
    humans: [human],
    teams: [team],
    projects: [project],
    projectNodesAvailable: true,
    warnings: ["project nodes unavailable for 1 project(s)"],
    ...overrides,
  };
}

const scopes = [
  scope("human:alice", "human"),
  scope("team:alpha", "team"),
  scope("project:p1", "project"),
  scope("agent:w1", "agent"),
  scope("agent:w2", "agent", ""),
];

test("parseKnowledgeHierarchy: node fields, nested children, project_nodes, aggregation flags", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  assert.equal(hierarchy.available, true);
  assert.equal(hierarchy.projectNodesAvailable, true);
  assert.deepEqual(hierarchy.warnings, ["project nodes unavailable for 1 project(s)"]);
  assert.equal(hierarchy.humans.length, 1);
  const human = hierarchy.humans[0];
  assert.equal(human.kind, "human");
  assert.equal(human.scopeId, "human:alice");
  assert.equal(human.dataPlane, "pc");
  assert.equal(human.aggregatable, false, "human must never aggregate");
  assert.deepEqual(human.accessibleTeams, ["alpha"]);
  const team = human.children[0];
  assert.equal(team.kind, "team");
  assert.equal(team.aggregatable, true);
  const project = team.children[0];
  assert.equal(project.kind, "project");
  assert.equal(project.teamId, "alpha");
  assert.equal(project.aggregatable, true);
  const [projectNode, w1, w2] = project.children;
  assert.equal(projectNode.kind, "project_node");
  assert.equal(projectNode.scopeId, null);
  assert.equal(projectNode.nodeType, "phase");
  assert.equal(projectNode.aggregatable, false);
  assert.equal(projectNode.dataPlane, "pc");
  assert.equal(w1.kind, "agent");
  assert.equal(w1.dataPlane, "reme");
  assert.equal(w1.role, "worker");
  assert.equal(w1.aggregatable, true);
  assert.equal(w2.kind, "agent");
});

test("parseKnowledgeHierarchy: available:false and empty payloads fall back", () => {
  const missing = parseKnowledgeHierarchy({ available: false, reason: "controller_too_old" });
  assert.equal(missing.available, false);
  assert.equal(missing.humans.length, 0);
  assert.equal(parseKnowledgeHierarchy({}).available, false);
  assert.equal(isKnowledgeHierarchyAvailable(null), false);
  assert.equal(isKnowledgeHierarchyAvailable(missing), false);
  const raw = parseKnowledgeHierarchy(sampleRaw());
  assert.equal(isKnowledgeHierarchyAvailable(raw), true);
});

test("flattenKnowledgeHierarchy: stable path keys + depth", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  const flat = flattenKnowledgeHierarchy(hierarchyRootNodes(hierarchy, "teams"));
  assert.deepEqual(
    flat.map((f) => [f.key, f.depth]),
    [
      ["team:alpha", 0],
      ["team:alpha/project:p1", 1],
      ["team:alpha/project:p1/project_node:n1", 2],
      ["team:alpha/project:p1/agent:w1", 2],
      ["team:alpha/project:p1/agent:w2", 2],
      ["team:alpha/project:p1/agent:secret", 2],
    ],
  );
  assert.equal(flat[1].parentKey, "team:alpha");
});

test("cascade path: parent stops, deeper branches reset, levels follow relationships", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  // team root: team → project → agent (3 levels)
  assert.deepEqual(
    hierarchyPathForScope(hierarchy, "teams", "agent:w1").map((n) => n.id),
    ["alpha", "p1", "w1"],
  );
  // human root: human → team → project → agent (4 levels)
  assert.deepEqual(
    hierarchyPathForScope(hierarchy, "humans", "agent:w1").map((n) => n.id),
    ["alice", "alpha", "p1", "w1"],
  );
  // project root: project → agent (2 levels)
  assert.deepEqual(
    hierarchyPathForScope(hierarchy, "projects", "agent:w1").map((n) => n.id),
    ["p1", "w1"],
  );
  // Changing an upper select truncates the lower chain.
  assert.deepEqual(
    hierarchyPathForScope(hierarchy, "teams", "team:alpha").map((n) => n.id),
    ["alpha"],
  );
  assert.deepEqual(
    hierarchyPathForScope(hierarchy, "teams", "project:p1").map((n) => n.id),
    ["alpha", "p1"],
  );
  assert.deepEqual(hierarchyPathForScope(hierarchy, "teams", "human:alice"), []);
});

test("children groups: mixed kinds grouped with kind labels; project_node included", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  const project = hierarchy.humans[0].children[0].children[0];
  const groups = groupHierarchyChildrenByKind(project.children);
  assert.deepEqual(
    groups.map((g) => g.kind),
    ["project_node", "agent"],
  );
  assert.deepEqual(
    groups.map((g) => g.label),
    ["项目节点", "智能体"],
  );
  // Mixed team-level children: project before agent.
  const team = hierarchy.humans[0].children[0];
  const w1 = project.children[1];
  assert.deepEqual(
    groupHierarchyChildrenByKind([team.children[0], w1]).map((g) => g.kind),
    ["project", "agent"],
  );
});

test("pickDefaultHierarchyRoot: team-first, then humans, then projects", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  assert.equal(pickDefaultHierarchyRoot(hierarchy), "teams");
  assert.equal(
    pickDefaultHierarchyRoot({ ...hierarchy, teams: [] }),
    "humans",
  );
  assert.equal(
    pickDefaultHierarchyRoot({ ...hierarchy, teams: [], humans: [] }),
    "projects",
  );
  assert.equal(
    pickDefaultHierarchyRoot({ ...hierarchy, teams: [], humans: [], projects: [] }),
    "teams",
  );
});

test("scope intersection: available / unindexed / unreadable / display_only", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  const map = scopeById(scopes);
  const human = hierarchy.humans[0];
  const team = human.children[0];
  const project = team.children[0];
  const [projectNode, w1, w2, secret] = project.children;
  assert.equal(hierarchyNodeStatus(human, map), "available");
  assert.equal(hierarchyNodeStatus(team, map), "available");
  assert.equal(hierarchyNodeStatus(project, map), "available");
  assert.equal(hierarchyNodeStatus(w1, map), "available");
  assert.equal(hierarchyNodeStatus(w2, map), "unindexed");
  assert.equal(hierarchyNodeStatus(secret, map), "unreadable");
  assert.equal(hierarchyNodeStatus(projectNode, map), "display_only");
  assert.equal(isHierarchyNodeSelectable(w1, map), true);
  assert.equal(isHierarchyNodeSelectable(w2, map), false);
  assert.equal(isHierarchyNodeSelectable(secret, map), false);
  assert.equal(isHierarchyNodeSelectable(projectNode, map), false);
  assert.equal(
    isHierarchyNodeSelectable(
      { ...projectNode, kind: "project_node", scopeId: "project:p1" },
      map,
    ),
    false,
  );
});

test("aggregatable: only team/project/agent; human and project_node never", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  const human = hierarchy.humans[0];
  const team = human.children[0];
  const project = team.children[0];
  const [projectNode, w1] = project.children;
  assert.equal(isHierarchyNodeAggregatable(human), false);
  assert.equal(isHierarchyNodeAggregatable(team), true);
  assert.equal(isHierarchyNodeAggregatable(project), true);
  assert.equal(isHierarchyNodeAggregatable(w1), true);
  assert.equal(isHierarchyNodeAggregatable(projectNode), false);
  const forcedHuman = parseKnowledgeHierarchy(
    sampleRaw({
      humans: [
        {
          ...human,
          aggregatable: true,
          children: [],
        },
      ],
    }),
  ).humans[0];
  assert.equal(forcedHuman.aggregatable, false);
});

test("aggregate scopes: available node subtree ∩ readable catalog; humans excluded", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  const map = scopeById(scopes);
  const human = hierarchy.humans[0];
  const team = human.children[0];
  const project = team.children[0];
  assert.deepEqual(hierarchyAggregateScopes(human, map), []);
  assert.deepEqual(
    hierarchyAggregateScopes(team, map).map((s) => s.id),
    // w2 is unindexed but readable (in catalog), so a parent's subtree
    // aggregate includes it; it just cannot start an aggregate itself.
    ["team:alpha", "project:p1", "agent:w1", "agent:w2"],
  );
  assert.deepEqual(
    hierarchyAggregateScopes(project, map).map((s) => s.id),
    ["project:p1", "agent:w1", "agent:w2"],
  );
  // A human's child team itself remains aggregatable.
  assert.deepEqual(
    hierarchyAggregateScopes(
      human.children[0] as KnowledgeHierarchyNode,
      map,
    ).map((s) => s.id),
    ["team:alpha", "project:p1", "agent:w1", "agent:w2"],
  );
  // An unindexed node cannot start an aggregate itself.
  assert.deepEqual(
    hierarchyAggregateScopes(project.children[2] as KnowledgeHierarchyNode, map),
    [],
  );
  // Unreadable parent scope cannot start an aggregate even if children are readable.
  const unreadableTeam = parseKnowledgeHierarchy({
    ...sampleRaw(),
    teams: [
      {
        ...team,
        scopeId: "team:not-in-catalog",
      },
    ],
  }).teams[0];
  assert.deepEqual(hierarchyAggregateScopes(unreadableTeam, map), []);
});

test("labels + roots expose controller kind/dataPlane fields", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  assert.equal(hierarchyKindLabel("project_node"), "项目节点");
  assert.equal(hierarchyRootLabel("teams"), "团队");
  assert.equal(hierarchyRootLabel("humans"), "个人（human）");
  assert.equal(hierarchyRootLabel("projects"), "项目");
  assert.equal(hierarchyRootNodes(hierarchy, "projects").length, 1);
  assert.equal(
    hierarchyRootNodes(hierarchy, "projects")[0].children[0].kind,
    "project_node",
  );
});

test("initial scope helpers: first available node + root for remembered scope", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  const map = scopeById(scopes);
  assert.equal(
    firstSelectableHierarchyNode(hierarchy.teams, map)?.id,
    "alpha",
  );
  // Team scope missing from the catalog → skip to the available project.
  const withoutTeam = scopeById(scopes.filter((s) => s.id !== "team:alpha"));
  assert.equal(
    firstSelectableHierarchyNode(hierarchy.teams, withoutTeam)?.id,
    "p1",
  );
  assert.equal(
    firstSelectableHierarchyRootNode(hierarchy.teams, map)?.id,
    "alpha",
  );
  assert.equal(
    firstSelectableHierarchyRootNode(hierarchy.teams, withoutTeam),
    null,
  );
  assert.equal(hierarchyRootForScope(hierarchy, "human:alice"), "humans");
  assert.equal(hierarchyRootForScope(hierarchy, "team:alpha"), "teams");
  assert.equal(hierarchyRootForScope(hierarchy, "project:p1"), "projects");
  assert.equal(hierarchyRootForScope(hierarchy, "agent:w1"), "teams");
  assert.equal(hierarchyRootForScope(hierarchy, "gone:x"), null);
});

test("feature-detect wiring: KnowledgeBase imports hierarchy and keeps legacy flat selector fallback", () => {
  const page = read("src/components/KnowledgeBase.tsx");
  const api = read("src/api/domains/kb.ts");
  assert.match(page, /fetchKnowledgeHierarchy/);
  assert.match(page, /KnowledgeHierarchySelector/);
  assert.match(page, /isKnowledgeHierarchyAvailable/);
  assert.match(page, /activeHierarchy \?/);
  assert.match(page, /loadHierarchy\(false\)/);
  assert.match(page, /loadHierarchy\(true\)/);
  // The legacy .312 selector remains in the non-hierarchy branch.
  assert.match(page, /tr\("数据面"\)/);
  assert.match(page, /tr\("归属类型"\)/);
  assert.match(page, /handleAggregateChange/);
  // New BFF route (not the retired /kb file channel) and force refresh.
  assert.match(api, /agentteams-proxy\/knowledge\/hierarchy/);
  assert.match(api, /force=1/);
});
