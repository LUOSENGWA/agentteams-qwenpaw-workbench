import assert from "node:assert/strict";
import { test } from "node:test";

import { routeTopoEdge } from "../src/workflowboard/topologyRouting.ts";

const mk = (id: string, x: number, y: number) =>
  ({ id, x, y, layer: 0, kind: "task", label: id, status: "planned" }) as never;

test("edge through an obstacle reroutes via a free gutter", () => {
  const source = mk("s", 100, 0);
  const target = mk("t", 100, 160);
  const obstacle = mk("o", 100, 70);
  const points = routeTopoEdge({
    source,
    target,
    nodes: [source, obstacle, target],
    nodeW: 30,
    nodeH: 30,
    gapX: 20,
    gapY: 52,
    orientation: "vertical-flow",
    laneOffset: 0,
    layoutWidth: 300,
    layoutHeight: 220,
  });
  assert.ok(points.length > 4);
  const channelX = points.find((p, i) => i > 0 && p.x !== 115)!.x;
  assert.ok(channelX < 100 || channelX > 130);
});
