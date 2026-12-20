import test from "node:test";
import assert from "node:assert/strict";
import {
  TOPOLOGY_CARD_METRICS,
  TOPOLOGY_COMPACT_METRICS,
  TOPOLOGY_DOT_VISUAL_SIZE,
  shiftTopologyLayout,
  topologyFocusCenterShift,
  topologyFocusDistances,
  topologyLayoutBounds,
  topologyNodeVisualBox,
} from "../src/workflowboard/topologyFocusLayout.ts";

const layout = {
  nodes: [
    { id: "a", x: 10, y: 20, layer: 0 },
    { id: "b", x: 80, y: 90, layer: 1 },
  ] as any,
  edges: [],
  width: 200,
  height: 200,
};

test("dot visual box is centered in the compact slot and cards fill the slot", () => {
  const dot = topologyNodeVisualBox(layout.nodes[0], true, TOPOLOGY_COMPACT_METRICS);
  assert.equal(dot.w, TOPOLOGY_DOT_VISUAL_SIZE);
  assert.equal(dot.x, 10 + (30 - TOPOLOGY_DOT_VISUAL_SIZE) / 2);
  const card = topologyNodeVisualBox(layout.nodes[0], false, TOPOLOGY_CARD_METRICS);
  assert.deepEqual(card, { x: 10, y: 20, w: 172, h: 80 });
});

test("object-centric shift keeps the focused node center fixed", () => {
  const shift = topologyFocusCenterShift(
    { x: 25, y: 35 },
    { x: 500, y: 700 },
  );
  assert.deepEqual(shift, { x: -475, y: -665 });
});

test("layout shift preserves relative distances", () => {
  const shifted = shiftTopologyLayout(layout, { x: 100, y: -50 }, TOPOLOGY_CARD_METRICS);
  assert.equal(shifted.nodes[1].x - shifted.nodes[0].x, 70);
  assert.equal(shifted.nodes[1].y - shifted.nodes[0].y, 70);
});

test("fit bounds include shifted nodes and outer gutters", () => {
  const b = topologyLayoutBounds(layout, TOPOLOGY_CARD_METRICS);
  assert.ok(b.minX < 10);
  assert.ok(b.minY < 20);
  assert.ok(b.maxX >= 80 + 172);
});

test("focus-first reflow order follows undirected graph distance", () => {
  const d = topologyFocusDistances(
    [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
    [{ from: "a", to: "b" }, { from: "b", to: "c" }, { from: "d", to: "b" }],
    "a",
  );
  assert.equal(d.get("a"), 0);
  assert.equal(d.get("b"), 1);
  assert.equal(d.get("c"), 2);
  assert.equal(d.get("d"), 2);
  assert.equal(topologyFocusDistances([], [], null).size, 0);
});
