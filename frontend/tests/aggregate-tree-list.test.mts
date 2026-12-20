import assert from "node:assert/strict";
import { test } from "node:test";

import type { AggNode } from "../src/workflowboard/aggregateLayout.ts";
import {
  aggregateDefaultExpanded,
  aggregateListRows,
  aggregateTreeRoots,
} from "../src/workflowboard/aggregateTreeList.ts";

function node(
  id: string,
  parent: string | undefined,
  children: string[] = [],
): AggNode {
  return {
    id,
    kind: id.startsWith("p") ? "project" : id.startsWith("g") ? "subproject" : id.startsWith("r") ? "room" : "workflow",
    label: id,
    status: "planned",
    parent,
    children,
    projectId: "p1",
  };
}

function fixture(): Map<string, AggNode> {
  const nodes: AggNode[] = [
    node("p1", undefined, ["g1", "g2"]),
    node("g1", "p1", ["r1"]),
    node("r1", "g1", ["w1"]),
    node("w1", "r1"),
    node("g2", "p1"),
  ];
  return new Map(nodes.map((n) => [n.id, n]));
}

test("aggregate tree list defaults to project root expanded", () => {
  const nodes = fixture();
  const roots = aggregateTreeRoots(nodes);
  assert.deepEqual(roots, ["p1"]);
  const expanded = aggregateDefaultExpanded(nodes, roots, 1);
  assert.deepEqual([...expanded], ["p1"]);
  assert.deepEqual(
    aggregateListRows(nodes, expanded).map((r) => [r.node.id, r.depth]),
    [["p1", 0], ["g1", 1], ["g2", 1]],
  );
});

test("aggregate tree list expansion reveals room then workflow rows", () => {
  const nodes = fixture();
  const expanded = new Set(["p1", "g1", "r1"]);
  assert.deepEqual(
    aggregateListRows(nodes, expanded).map((r) => [r.node.id, r.depth]),
    [["p1", 0], ["g1", 1], ["r1", 2], ["w1", 3], ["g2", 1]],
  );
});

test("aggregate default expansion can include rooms but not workflows", () => {
  const nodes = fixture();
  const expanded = aggregateDefaultExpanded(nodes, ["p1"], 2);
  assert.deepEqual([...expanded], ["p1", "g1"]);
  assert.deepEqual(
    aggregateListRows(nodes, expanded).map((r) => [r.node.id, r.depth]),
    [["p1", 0], ["g1", 1], ["r1", 2], ["g2", 1]],
  );
});
