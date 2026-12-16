// Knowledge hierarchy navigation pure-function tests + feature-detect wiring
// assertions.  Run: node --test tests/knowledge-hierarchy.test.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  firstUsableHierarchyRootNode,
  flattenKnowledgeHierarchy,
  groupHierarchyChildrenByKind,
  hierarchyAggregateNextScopes,
  hierarchyKindLabel,
  hierarchyNodeHasUsableContent,
  hierarchyNodeOwnScopeSelectable,
  hierarchyNodeStatus,
  hierarchyPathForScope,
  hierarchyRootForScope,
  hierarchyRootLabel,
  hierarchyRootNodes,
  hierarchyScopeForChain,
  isHierarchyNodeAggregatable,
  isHierarchyNodeSelectable,
  isKnowledgeHierarchyAvailable,
  parseKnowledgeHierarchy,
  pickDefaultHierarchyRoot,
  pickDefaultHierarchySelection,
  scopeById,
  truncateHierarchyChainForPlane,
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

test("aggregate next level: only immediate children ∩ readable catalog; humans excluded", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  const map = scopeById(scopes);
  const human = hierarchy.humans[0];
  const team = human.children[0];
  const project = team.children[0];
  const w1 = project.children[1];
  assert.deepEqual(hierarchyAggregateNextScopes(human, map), []);
  // Only the direct next level: project p1, not p1's agent grandchildren.
  assert.deepEqual(
    hierarchyAggregateNextScopes(team, map).map((s) => s.id),
    ["project:p1"],
  );
  assert.deepEqual(
    hierarchyAggregateNextScopes(project, map).map((s) => s.id),
    ["agent:w1", "agent:w2"],
  );
  // The node's own scope is not part of the next-level aggregate.
  assert.deepEqual(
    hierarchyAggregateNextScopes(w1, map).map((s) => s.id),
    [],
  );
  // A human's child team still aggregates its next level.
  assert.deepEqual(
    hierarchyAggregateNextScopes(
      human.children[0] as KnowledgeHierarchyNode,
      map,
    ).map((s) => s.id),
    ["project:p1"],
  );
  // A team with a missing own scope can still aggregate its direct children.
  const unreadableTeam = parseKnowledgeHierarchy({
    ...sampleRaw(),
    teams: [
      {
        ...team,
        scopeId: "team:not-in-catalog",
      },
    ],
  }).teams[0];
  assert.deepEqual(
    hierarchyAggregateNextScopes(unreadableTeam, map).map((s) => s.id),
    ["project:p1"],
  );
  // Mixed direct children (project + agent): only direct children, no
  // grandchildren under the project.
  const mixedTeam = { ...team, children: [project, w1] };
  assert.deepEqual(
    hierarchyAggregateNextScopes(mixedTeam, map).map((s) => s.id),
    ["project:p1", "agent:w1"],
  );
});

test("data plane filters next-level aggregate scopes: PC / ReMe / all", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  const map = scopeById(scopes);
  const human = hierarchy.humans[0];
  const team = human.children[0];
  const project = team.children[0];
  const w1 = project.children[1];
  const mixedTeam = { ...team, children: [project, w1] };
  assert.deepEqual(
    hierarchyAggregateNextScopes(mixedTeam, map, "pc").map((s) => s.id),
    ["project:p1"],
  );
  assert.deepEqual(
    hierarchyAggregateNextScopes(mixedTeam, map, "reme").map((s) => s.id),
    ["agent:w1"],
  );
  assert.deepEqual(
    hierarchyAggregateNextScopes(mixedTeam, map, "all").map((s) => s.id),
    ["project:p1", "agent:w1"],
  );
  // Project's direct agents are ReMe; under PC there is no next-level scope.
  assert.deepEqual(hierarchyAggregateNextScopes(project, map, "pc"), []);
  assert.deepEqual(
    hierarchyAggregateNextScopes(project, map, "reme").map((s) => s.id),
    ["agent:w1", "agent:w2"],
  );
  // Human itself is never an aggregate target; its child team can be.
  assert.deepEqual(hierarchyAggregateNextScopes(human, map, "all"), []);
  assert.deepEqual(
    hierarchyAggregateNextScopes(
      human.children[0] as KnowledgeHierarchyNode,
      map,
      "reme",
    ).map((s) => s.id),
    [],
  );
});

test("container/aggregate: team atp2 (own scope absent) → agent atp2-133850-lead → aggregate team includes readable agent", () => {
  const hierarchy = parseKnowledgeHierarchy({
    humans: [],
    teams: [
      {
        id: "atp2-133850-team",
        kind: "team",
        label: "atp2-133850-team",
        scopeId: "team:atp2-133850-team",
        dataPlane: "pc",
        aggregatable: true,
        children: [
          {
            id: "atp2-133850-lead",
            kind: "agent",
            label: "atp2-133850-lead",
            scopeId: "agent:atp2-133850-lead",
            dataPlane: "reme",
            aggregatable: true,
            children: [],
          },
        ],
      },
    ],
    projects: [],
    projectNodesAvailable: false,
    warnings: [],
  });
  const map = scopeById([scope("agent:atp2-133850-lead", "agent")]);
  const team = hierarchy.teams[0];
  const lead = team.children[0];
  assert.equal(isHierarchyNodeSelectable(team, map, "reme"), true);
  assert.equal(isHierarchyNodeSelectable(team, map, "pc"), true);
  assert.equal(isHierarchyNodeSelectable(lead, map, "reme"), true);
  assert.equal(isHierarchyNodeSelectable(lead, map, "pc"), false);
  assert.equal(hierarchyNodeHasUsableContent(team, map, "reme"), true);
  assert.equal(hierarchyNodeHasUsableContent(team, map, "pc"), false);
  assert.equal(
    firstUsableHierarchyRootNode(hierarchy.teams, map, "reme")?.id,
    "atp2-133850-team",
  );
  assert.equal(firstUsableHierarchyRootNode(hierarchy.teams, map, "pc"), null);
  assert.deepEqual(
    hierarchyAggregateNextScopes(team, map, "reme").map((s) => s.id),
    ["agent:atp2-133850-lead"],
  );
  assert.deepEqual(hierarchyAggregateNextScopes(team, map, "pc"), []);
  // ReMe default auto-drills to the readable agent instead of stopping at
  // the empty team; PC has no openable content.
  const defaultValue = pickDefaultHierarchySelection(hierarchy, map, "reme");
  assert.deepEqual(
    defaultValue?.chain.map((n) => n.id),
    ["atp2-133850-team", "atp2-133850-lead"],
  );
  assert.equal(defaultValue?.scope, "agent:atp2-133850-lead");
  assert.equal(pickDefaultHierarchySelection(hierarchy, map, "pc"), null);
  // A human without its own scope remains navigable to its child team.
  const humanHierarchy = parseKnowledgeHierarchy({
    humans: [
      {
        id: "admin",
        kind: "human",
        label: "admin",
        scopeId: "human:admin",
        dataPlane: "pc",
        aggregatable: false,
        children: [
          {
            ...team,
            children: [lead],
          },
        ],
      },
    ],
    teams: [],
    projects: [],
    projectNodesAvailable: false,
    warnings: [],
  });
  const human = humanHierarchy.humans[0];
  assert.equal(isHierarchyNodeSelectable(human, map, "reme"), true);
  assert.deepEqual(hierarchyAggregateNextScopes(human, map, "reme"), []);
  assert.deepEqual(
    hierarchyAggregateNextScopes(
      human.children[0] as KnowledgeHierarchyNode,
      map,
      "reme",
    ).map((s) => s.id),
    ["agent:atp2-133850-lead"],
  );
});

test("default selection: own-openable top-level first, else auto-drill to first openable descendant", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  const map = scopeById(scopes);
  const all = pickDefaultHierarchySelection(hierarchy, map, "all");
  assert.equal(all?.root, "teams");
  assert.deepEqual(all?.chain.map((n) => n.id), ["alpha"]);
  assert.equal(all?.scope, "team:alpha");
  // ReMe: no top-level own ReMe scope → auto-drill to the first openable agent.
  const reme = pickDefaultHierarchySelection(hierarchy, map, "reme");
  assert.equal(reme?.root, "teams");
  assert.deepEqual(reme?.chain.map((n) => n.id), ["alpha", "p1", "w1"]);
  assert.equal(reme?.scope, "agent:w1");
  // A later top-level object with an own openable scope beats an earlier
  // container whose own scope is missing.
  const alphaNoOwn = { ...hierarchy.teams[0], scopeId: "team:not-in-catalog" };
  const beta = {
    ...hierarchy.teams[0],
    id: "beta",
    label: "beta",
    scopeId: "team:beta",
    children: [],
  };
  const twoTeams = parseKnowledgeHierarchy({
    ...sampleRaw(),
    teams: [alphaNoOwn, beta],
  });
  const twoMap = scopeById([
    ...scopes.filter((s) => s.id !== "team:alpha"),
    scope("team:beta", "team"),
  ]);
  const picked = pickDefaultHierarchySelection(twoTeams, twoMap, "all");
  assert.equal(picked?.root, "teams");
  assert.deepEqual(picked?.chain.map((n) => n.id), ["beta"]);
  assert.equal(picked?.scope, "team:beta");
  // Own-openable priority crosses roots: a human own scope is chosen before
  // falling back to a team's readable descendant.
  const noTeamOwn = scopeById(scopes.filter((s) => s.id !== "team:alpha"));
  const humanOwn = pickDefaultHierarchySelection(hierarchy, noTeamOwn, "all");
  assert.equal(humanOwn?.root, "humans");
  assert.deepEqual(humanOwn?.chain.map((n) => n.id), ["alice"]);
  assert.equal(humanOwn?.scope, "human:alice");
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

test("initial/default helpers: container with readable descendants is usable; root for remembered scope", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  const map = scopeById(scopes);
  assert.equal(
    firstUsableHierarchyRootNode(hierarchy.teams, map)?.id,
    "alpha",
  );
  // Team scope missing but its agent descendants are readable → still usable.
  const withoutTeam = scopeById(scopes.filter((s) => s.id !== "team:alpha"));
  assert.equal(
    firstUsableHierarchyRootNode(hierarchy.teams, withoutTeam)?.id,
    "alpha",
  );
  // No own scope and no readable descendants → not a default target.
  const withoutTeamContent = scopeById(
    scopes.filter(
      (s) =>
        !s.id.startsWith("team:") &&
        !s.id.startsWith("project:") &&
        !s.id.startsWith("agent:"),
    ),
  );
  assert.equal(
    firstUsableHierarchyRootNode(hierarchy.teams, withoutTeamContent),
    null,
  );
  assert.equal(
    firstUsableHierarchyRootNode(hierarchy.teams, map, "reme")?.id,
    "alpha",
  );
  assert.equal(
    firstUsableHierarchyRootNode(
      hierarchy.teams,
      withoutTeam,
      "pc",
    )?.id,
    "alpha",
  );
  assert.equal(
    firstUsableHierarchyRootNode(hierarchy.teams, withoutTeam, "reme")?.id,
    "alpha",
  );
  assert.equal(
    hierarchyNodeHasUsableContent(hierarchy.teams[0], withoutTeamContent),
    false,
  );
  assert.equal(
    hierarchyRootForScope(hierarchy, "human:alice"),
    "humans",
  );
  assert.equal(
    hierarchyRootForScope(hierarchy, "team:alpha"),
    "teams",
  );
  assert.equal(
    hierarchyRootForScope(hierarchy, "project:p1"),
    "projects",
  );
  assert.equal(
    hierarchyRootForScope(hierarchy, "agent:w1"),
    "teams",
  );
  assert.equal(hierarchyRootForScope(hierarchy, "gone:x"), null);
  assert.equal(
    hierarchyNodeOwnScopeSelectable(hierarchy.teams[0], map, "all"),
    true,
  );
  assert.equal(
    hierarchyNodeOwnScopeSelectable(hierarchy.teams[0], map, "reme"),
    false,
  );
  assert.equal(
    hierarchyNodeOwnScopeSelectable(hierarchy.teams[0], withoutTeam),
    false,
  );
});

test("data-plane chain: containers survive; current scope only for an openable own scope", () => {
  const hierarchy = parseKnowledgeHierarchy(sampleRaw());
  const map = scopeById(scopes);
  const human = hierarchy.humans[0];
  const team = human.children[0];
  const project = team.children[0];
  const [projectNode, w1, w2] = project.children;
  const chain = [human, team, project, w1];
  assert.equal(hierarchyScopeForChain(chain, map, "all"), "agent:w1");
  assert.equal(hierarchyScopeForChain(chain, map, "pc"), "");
  const pcChain = truncateHierarchyChainForPlane(chain, map, "pc");
  assert.deepEqual(
    pcChain.map((n) => n.id),
    ["alice", "alpha", "p1"],
  );
  assert.equal(hierarchyScopeForChain(pcChain, map, "pc"), "project:p1");
  // Container with children stays navigable even without its own openable
  // scope; leaf scopes without their own openable scope are disabled.
  assert.equal(isHierarchyNodeSelectable(team, map, "reme"), true);
  assert.equal(isHierarchyNodeSelectable(w1, map, "pc"), false);
  assert.equal(isHierarchyNodeSelectable(w2, map, "all"), false);
  assert.equal(isHierarchyNodeSelectable(projectNode, map, "all"), false);
  const leafProject = parseKnowledgeHierarchy({
    ...sampleRaw(),
    projects: [{ ...project, children: [] }],
  }).projects[0];
  assert.equal(isHierarchyNodeSelectable(leafProject, map, "pc"), true);
  assert.equal(isHierarchyNodeSelectable(leafProject, map, "reme"), false);
});

test("feature-detect wiring: KnowledgeBase imports hierarchy and keeps legacy flat selector fallback", () => {
  const page = read("src/components/KnowledgeBase.tsx");
  const api = read("src/api/domains/kb.ts");
  const selector = read("src/components/KnowledgeHierarchySelector.tsx");
  assert.match(page, /fetchKnowledgeHierarchy/);
  assert.match(page, /KnowledgeHierarchySelector/);
  assert.match(page, /isKnowledgeHierarchyAvailable/);
  assert.match(page, /activeHierarchy \?/);
  assert.match(page, /loadHierarchy\(false\)/);
  assert.match(page, /loadHierarchy\(true\)/);
  assert.match(page, /hierarchyPlane/);
  assert.match(page, /hierarchyNodeOwnScopeSelectable/);
  assert.match(page, /pickDefaultHierarchySelection/);
  assert.match(page, /defaultHierarchyChainForNodes/);
  assert.match(page, /firstOpenableHierarchyPath/);
  // The legacy .312 selector remains in the non-hierarchy branch.
  assert.match(page, /tr\("数据面"\)/);
  assert.match(page, /tr\("归属类型"\)/);
  assert.match(page, /handleAggregateChange/);
  // New BFF route (not the retired /kb file channel) and force refresh.
  assert.match(api, /agentteams-proxy\/knowledge\/hierarchy/);
  assert.match(api, /force=1/);
  // Data-plane selector restored at the top of the cascade; aggregation is
  // per row for the immediate next level, filtered by the current plane.
  assert.match(selector, /tr\("数据面"\)/);
  assert.match(selector, /hierarchyAggregateNextScopes\(node, scopesMap, plane\)/);
  assert.match(selector, /renderAggregateToggle/);
  // Responsive rows: labels no longer use a fixed 64px width, selects flex,
  // and rows wrap instead of overflowing.
  assert.match(selector, /flexWrap: "wrap"/);
  assert.match(selector, /flex: "1 1 260px"/);
  assert.doesNotMatch(selector, /minWidth: 300/);
  assert.doesNotMatch(selector, /width: 64/);
  assert.doesNotMatch(selector, /退出聚合/);
  assert.match(selector, /仅分组/);
});
