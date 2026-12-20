import test from "node:test";
import assert from "node:assert/strict";
import { routeTopoEdge } from "../src/workflowboard/topologyRouting.ts";

const source = { id: "s", x: 0, y: 0, w: 172, h: 80 };
const target = { id: "t", x: 360, y: 0, w: 172, h: 80 };
const input = {
  source,
  target,
  nodes: [source, target],
  nodeW: 172,
  nodeH: 80,
  gapX: 40,
  gapY: 88,
  orientation: "horizontal-flow" as const,
  laneOffset: 0,
};

test("topology routing: source/target ports separate parallel edges at nodes", () => {
  const a = routeTopoEdge({ ...input, sourceOffset: 20, targetOffset: -20 });
  assert.equal(a[0].y, 60);
  assert.equal(a[a.length - 1].y, 20);
});

test("topology routing: lane offset moves the mid vertical segment", () => {
  const base = routeTopoEdge(input);
  const shifted = routeTopoEdge({ ...input, laneOffset: 8 });
  assert.equal(shifted[1].x - base[1].x, 8);
  assert.equal(shifted[2].x - base[2].x, 8);
});

test("topology routing: vertical ports are x offsets", () => {
  const a = { id: "a", x: 0, y: 0, w: 172, h: 80 };
  const b = { id: "b", x: 0, y: 220, w: 172, h: 80 };
  const points = routeTopoEdge({
    source: a,
    target: b,
    nodes: [a, b],
    nodeW: 172,
    nodeH: 80,
    gapX: 40,
    gapY: 88,
    orientation: "vertical-flow",
    laneOffset: 0,
    sourceOffset: 12,
    targetOffset: 12,
  });
  assert.equal(points[0].x, 98);
  assert.equal(points[points.length - 1].x, 98);
});
