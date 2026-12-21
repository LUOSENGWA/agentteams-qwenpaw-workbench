import assert from "node:assert/strict";
import { test } from "node:test";

import type { AggNode } from "../src/workflowboard/aggregateModel.ts";
import {
  aggregateNodeAncestors,
  aggregateNodeDependencies,
  aggregateNodeRoomId,
  aggregateNodeTaskNodes,
  aggregateNodeTeamId,
} from "../src/workflowboard/aggregateNodeDetails.ts";

function node(
  id: string,
  kind: AggNode["kind"],
  extra: Partial<AggNode> = {},
): AggNode {
  return {
    id,
    kind,
    label: id,
    status: "planned",
    children: [],
    projectId: "p",
    ...extra,
  };
}

function fixture(): Map<string, AggNode> {
  const nodes = new Map<string, AggNode>();
  nodes.set(
    "p",
    node("p", "project", {
      status: "running",
      teamId: "team-1",
      children: ["g1", "g2"],
    }),
  );
  nodes.set(
    "g1",
    node("g1", "subproject", {
      parent: "p",
      taskCount: 2,
      children: ["r1"],
    }),
  );
  nodes.set(
    "r1",
    node("r1", "room", {
      parent: "g1",
      roomId: "!room:1",
      taskCount: 2,
      children: ["t1", "t2"],
    }),
  );
  nodes.set(
    "t1",
    node("t1", "workflow", {
      parent: "r1",
      taskId: "task-1",
      status: "completed",
    }),
  );
  nodes.set(
    "t2",
    node("t2", "workflow", {
      parent: "r1",
      taskId: "task-2",
      status: "running",
      dependsOn: ["task-1", "task-missing"],
    }),
  );
  nodes.set(
    "g2",
    node("g2", "subproject", {
      parent: "p",
      taskCount: 1,
      children: ["t3"],
    }),
  );
  nodes.set(
    "t3",
    node("t3", "workflow", {
      parent: "g2",
      taskId: "task-3",
      status: "planned",
    }),
  );
  return nodes;
}

test("descendant task walk is depth-first and includes a task node itself", () => {
  const nodes = fixture();
  assert.deepEqual(
    aggregateNodeTaskNodes(nodes.get("p")!, nodes).map((n) => n.id),
    ["t1", "t2", "t3"],
  );
  assert.deepEqual(
    aggregateNodeTaskNodes(nodes.get("t1")!, nodes).map((n) => n.id),
    ["t1"],
  );
});

test("ancestor chain runs root to direct parent and avoids cycles", () => {
  const nodes = fixture();
  assert.deepEqual(
    aggregateNodeAncestors(nodes.get("t2")!, nodes).map((n) => n.id),
    ["p", "g1", "r1"],
  );
  const cyclic = new Map(nodes);
  cyclic.set("cycle-a", node("cycle-a", "room", { parent: "cycle-b" }));
  cyclic.set("cycle-b", node("cycle-b", "room", { parent: "cycle-a" }));
  assert.deepEqual(
    aggregateNodeAncestors(cyclic.get("cycle-a")!, cyclic).map((n) => n.id),
    ["cycle-b"],
  );
});

test("dependency ids resolve to workflow nodes and keep unresolved ids", () => {
  const nodes = fixture();
  assert.deepEqual(
    aggregateNodeDependencies(nodes.get("t2")!, nodes).map((d) => ({
      taskId: d.taskId,
      nodeId: d.node?.id,
    })),
    [
      { taskId: "task-1", nodeId: "t1" },
      { taskId: "task-missing", nodeId: undefined },
    ],
  );
});

test("room and team ids are inherited from ancestors", () => {
  const nodes = fixture();
  assert.equal(aggregateNodeRoomId(nodes.get("t2")!, nodes), "!room:1");
  assert.equal(aggregateNodeTeamId(nodes.get("t2")!, nodes), "team-1");
});
