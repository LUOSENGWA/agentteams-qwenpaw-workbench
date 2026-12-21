import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CARD_H,
  CARD_W,
  CARD_W_COMPACT,
  PAD,
  PAD_COMPACT,
  layoutAggGroupLabels,
  layoutAggTree,
  type AggNode,
} from "../src/workflowboard/aggregateLayout.ts";

function projectRoot(id: string): AggNode {
  return {
    id,
    kind: "project",
    label: id,
    status: "active",
    children: [],
    projectId: id,
  };
}

function mapOf(nodes: AggNode[]): Map<string, AggNode> {
  return new Map(nodes.map((n) => [n.id, n]));
}

test("multi-root horizontal layout wraps project roots into columns", () => {
  const nodes = mapOf(["p1", "p2", "p3", "p4", "p5"].map(projectRoot));
  const visible = new Set(nodes.keys());
  const layout = layoutAggTree(nodes, visible, "horizontal", 500);
  const xs = new Set(Array.from(layout.pos.values()).map((p) => p.x));
  const ys = new Set(Array.from(layout.pos.values()).map((p) => p.y));
  assert.equal(layout.pos.size, 5);
  assert.equal(xs.size, 2);
  assert.equal(ys.size, 3);
  assert.equal(layout.width, PAD * 2 + CARD_W.project + 28 + CARD_W.project);
  assert.equal(layout.height, PAD * 2 + CARD_H + 2 * (CARD_H + 28));
});

test("narrow wrap width prefers a taller single column over a clipped row", () => {
  const nodes = mapOf(["p1", "p2", "p3", "p4", "p5"].map(projectRoot));
  const visible = new Set(nodes.keys());
  const narrow = layoutAggTree(nodes, visible, "vertical", 360);
  const wide = layoutAggTree(nodes, visible, "vertical", 1160);
  assert.equal(narrow.width, CARD_W.project + PAD * 2);
  assert.equal(narrow.height, PAD * 2 + 5 * CARD_H + 4 * 28);
  assert.ok(narrow.width < wide.width);
  assert.ok(narrow.height > wide.height);
});

test("root-tree packing preserves parent/child positions and edges", () => {
  const root: AggNode = {
    id: "p1",
    kind: "project",
    label: "p1",
    status: "active",
    children: ["sub1"],
    projectId: "p1",
  };
  const child: AggNode = {
    id: "sub1",
    kind: "subproject",
    label: "sub1",
    status: "active",
    parent: "p1",
    children: [],
    projectId: "p1",
  };
  const nodes = mapOf([root, child]);
  const layout = layoutAggTree(nodes, new Set(nodes.keys()), "horizontal", 1160);
  const rp = layout.pos.get("p1");
  const cp = layout.pos.get("sub1");
  assert.ok(rp && cp);
  assert.equal(cp.x, rp.x + 224);
  assert.equal(layout.edges.length, 1);
  assert.deepEqual(layout.edges[0], { from: "p1", to: "sub1" });
});

test("vertical tree wraps a wide sibling layer into rows inside wrapWidth", () => {
  const root: AggNode = {
    id: "p1",
    kind: "project",
    label: "p1",
    status: "active",
    children: ["w1", "w2", "w3", "w4", "w5", "w6"],
    projectId: "p1",
  };
  const kids: AggNode[] = ["w1", "w2", "w3", "w4", "w5", "w6"].map((id) => ({
    id,
    kind: "workflow",
    label: id,
    status: "planned",
    parent: "p1",
    children: [],
    projectId: "p1",
  }));
  const nodes = mapOf([root, ...kids]);
  const layout = layoutAggTree(nodes, new Set(nodes.keys()), "vertical", 400);
  const rp = layout.pos.get("p1")!;
  const rows = new Set(Array.from(layout.pos.entries()).filter(([id]) => id !== "p1").map(([, p]) => p.y));
  assert.equal(rows.size, 3);
  assert.ok(layout.width <= 400 + PAD * 2);
  assert.ok(layout.height > CARD_H * 2);
  assert.equal(layout.edges.length, 6);
  for (const kid of kids) {
    const kp = layout.pos.get(kid.id)!;
    assert.ok(kp.x + CARD_W.workflow <= PAD + 400);
    assert.ok(kp.y > rp.y);
  }
  assert.ok(rp.x > 0);
});

test("compact vertical tree keeps two task-group columns in a 304px rail", () => {
  const root: AggNode = {
    id: "p1",
    kind: "project",
    label: "p1",
    status: "active",
    children: ["g1", "g2", "g3", "g4", "g5", "g6"],
    projectId: "p1",
  };
  const groups: AggNode[] = ["g1", "g2", "g3", "g4", "g5", "g6"].map((id) => ({
    id,
    kind: "subproject",
    label: id,
    status: "planned",
    parent: "p1",
    children: [],
    projectId: "p1",
  }));
  const nodes = mapOf([root, ...groups]);
  const layout = layoutAggTree(nodes, new Set(nodes.keys()), "vertical", 260, CARD_W_COMPACT);
  const rows = new Map<number, number>();
  groups.forEach((g) => {
    const p = layout.pos.get(g.id)!;
    rows.set(p.y, (rows.get(p.y) || 0) + 1);
  });
  assert.deepEqual([...rows.values()], [2, 2, 2]);
  assert.equal(layout.width, PAD_COMPACT * 2 + CARD_W_COMPACT.subproject * 2 + 12);
});

test("vertical leaf tasks stack under a room so task-group siblings share rows", () => {
  const root: AggNode = {
    id: "p1",
    kind: "project",
    label: "p1",
    status: "active",
    children: ["g1", "g2"],
    projectId: "p1",
  };
  const children: AggNode[] = [];
  for (const gid of ["g1", "g2"]) {
    const rid = "r-" + gid;
    children.push({
      id: gid,
      kind: "subproject",
      label: gid,
      status: "active",
      parent: "p1",
      children: [rid],
      projectId: "p1",
    });
    children.push({
      id: rid,
      kind: "room",
      label: rid,
      status: "active",
      parent: gid,
      children: ["t-" + gid + "-1", "t-" + gid + "-2"],
      projectId: "p1",
    });
    for (const tid of ["t-" + gid + "-1", "t-" + gid + "-2"]) {
      children.push({
        id: tid,
        kind: "workflow",
        label: tid,
        status: "planned",
        parent: rid,
        children: [],
        projectId: "p1",
      });
    }
  }
  const nodes = mapOf([root, ...children]);
  const layout = layoutAggTree(nodes, new Set(nodes.keys()), "vertical", 500);
  const g1 = layout.pos.get("g1")!;
  const g2 = layout.pos.get("g2")!;
  const t1 = layout.pos.get("t-g1-1")!;
  const t2 = layout.pos.get("t-g1-2")!;
  assert.equal(g1.y, g2.y);
  assert.equal(t1.x, t2.x);
  assert.notEqual(t1.y, t2.y);
  assert.ok(t1.y > layout.pos.get("r-g1")!.y);
});

test("group labels anchor to the first project of each packed group", () => {
  const nodes = mapOf(["p1", "p2", "p3"].map(projectRoot));
  const visible = new Set(nodes.keys());
  const layout = layoutAggTree(nodes, visible, "horizontal", 500);
  const labels = layoutAggGroupLabels(
    nodes,
    visible,
    layout.pos,
    (pid) => (pid === "p2" ? "g2" : "g1"),
    [
      { id: "g1", name: "G1" },
      { id: "g2", name: "G2" },
    ],
    "ungrouped",
  );
  const g1 = labels.find((label) => label.id === "g1");
  const g2 = labels.find((label) => label.id === "g2");
  assert.ok(g1 && g2);
  assert.equal(g1.x, layout.pos.get("p1")!.x);
  assert.equal(g1.y, layout.pos.get("p1")!.y);
  assert.equal(g2.x, layout.pos.get("p2")!.x);
  assert.equal(g2.y, layout.pos.get("p2")!.y);
  assert.notEqual(g1.x, g2.x);
});
