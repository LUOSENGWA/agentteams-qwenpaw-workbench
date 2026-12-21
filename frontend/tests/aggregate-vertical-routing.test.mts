import assert from "node:assert/strict";
import { test } from "node:test";

import {
  planAggVerticalRoutes,
  type AggRouteBox,
  type AggRouteEdge,
} from "../src/workflowboard/aggregateVerticalRouting.ts";

const box = (id: string, x: number, y: number, w = 160, h = 48): AggRouteBox => ({ id, x, y, w, h });

function hitsBox(points: { x: number; y: number }[], b: AggRouteBox): boolean {
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const c = points[i];
    if (Math.abs(a.y - c.y) < 0.01) {
      const lo = Math.min(a.x, c.x);
      const hi = Math.max(a.x, c.x);
      if (a.y > b.y + 1 && a.y < b.y + b.h - 1 && hi > b.x + 1 && lo < b.x + b.w - 1) return true;
    } else if (Math.abs(a.x - c.x) < 0.01) {
      const lo = Math.min(a.y, c.y);
      const hi = Math.max(a.y, c.y);
      if (a.x > b.x + 1 && a.x < b.x + b.w - 1 && hi > b.y + 1 && lo < b.y + b.h - 1) return true;
    }
  }
  return false;
}

function assertNoCrossings(
  routed: Map<string, { x: number; y: number }[]>,
  edges: AggRouteEdge[],
  boxes: AggRouteBox[],
) {
  for (const edge of edges) {
    const points = routed.get(edge.from + "->" + edge.to);
    assert.ok(points, "missing route for " + edge.from + "->" + edge.to);
    for (const b of boxes) {
      if (b.id === edge.from || b.id === edge.to) continue;
      assert.equal(hitsBox(points, b), false, `${edge.from}->${edge.to} crosses ${b.id}`);
    }
  }
}

test("wrapped sibling rows hang off a left rail and never cross their own columns", () => {
  const root = box("p1", 260, 0, 178);
  const kids = ["g1", "g2", "g3", "g4", "g5", "g6"].map((id, index) =>
    box(id, 100 + (index % 3) * 180, index < 3 ? 84 : 420, 170),
  );
  const rooms = kids.map((kid) => box("r" + kid.id, kid.x + 5, kid.y + 84, 160));
  const tasks = kids.map((kid) => box("w" + kid.id, kid.x + 7, kid.y + 168, 156));
  const edges: AggRouteEdge[] = [
    ...kids.map((kid) => ({ from: "p1", to: kid.id })),
    ...kids.map((kid) => ({ from: kid.id, to: "r" + kid.id })),
    ...kids.map((kid) => ({ from: "r" + kid.id, to: "w" + kid.id })),
  ];
  const boxes = new Map([root, ...kids, ...rooms, ...tasks].map((b) => [b.id, b]));
  const routed = planAggVerticalRoutes(edges, boxes, { gap: 24, bandGap: 12 });

  assertNoCrossings(routed, edges, [...boxes.values()]);

  const topBand = routed.get("p1->g4")!;
  const railX = topBand[2].x;
  assert.ok(railX < 100, "rail must sit left of every column");
  assert.equal(topBand[2].y, 54, "rail starts in the gutter under the parent");
  assert.equal(routed.get("p1->g1")!.at(-1)!.x, kids[0].x + kids[0].w / 2);
  assert.equal(routed.get("p1->g1")!.at(-1)!.y, kids[0].y);
});

test("stacked leaf children enter each child's left edge through a rail", () => {
  const room = box("r", 100, 0, 160);
  const t1 = box("t1", 102, 84, 156);
  const t2 = box("t2", 102, 168, 156);
  const edges: AggRouteEdge[] = [
    { from: "r", to: "t1" },
    { from: "r", to: "t2" },
  ];
  const boxes = new Map([room, t1, t2].map((b) => [b.id, b]));
  const routed = planAggVerticalRoutes(edges, boxes, { gap: 24 });

  assertNoCrossings(routed, edges, [...boxes.values()]);

  const p1 = routed.get("r->t1")!;
  const p2 = routed.get("r->t2")!;
  assert.equal(p1.at(-1)!.x, t1.x, "enters the first task on its left edge");
  assert.equal(p1.at(-1)!.y, t1.y + 24);
  assert.equal(p2.at(-1)!.x, t2.x);
  assert.equal(p2.at(-1)!.y, t2.y + 24);
  assert.ok(p2.some((point) => point.x < t1.x), "rail is left of the stacked tasks");
});

test("a single sibling row keeps one horizontal bus above the row", () => {
  const root = box("p1", 160, 0, 178);
  const kids = ["g1", "g2", "g3"].map((id, index) => box(id, 20 + index * 180, 84, 170));
  const edges: AggRouteEdge[] = kids.map((kid) => ({ from: "p1", to: kid.id }));
  const boxes = new Map([root, ...kids].map((b) => [b.id, b]));
  const routed = planAggVerticalRoutes(edges, boxes, { gap: 24 });
  assertNoCrossings(routed, edges, [...boxes.values()]);
  for (const kid of kids) {
    const points = routed.get("p1->" + kid.id)!;
    assert.equal(points.length, 4);
    assert.equal(points[1].y, 48 + 12, "bus sits in the parent/child gutter");
    assert.equal(points.at(-1)!.y, kid.y);
  }
});

test("a single child uses a straight drop", () => {
  const root = box("p1", 0, 0, 170);
  const kid = box("r1", 5, 84, 160);
  const edges: AggRouteEdge[] = [{ from: "p1", to: "r1" }];
  const boxes = new Map([root, kid].map((b) => [b.id, b]));
  const routed = planAggVerticalRoutes(edges, boxes);
  assert.deepEqual(routed.get("p1->r1"), [
    { x: 85, y: 48 },
    { x: 85, y: 84 },
  ]);
});
