import assert from "node:assert/strict";
import { test } from "node:test";

import { dotStatusGlyph } from "../src/workflowboard/topologyStatusGlyph.ts";
import {
  isWideTopology,
  nextTopologyDetailMode,
} from "../src/workflowboard/topologyViewport.ts";

test("orientation is canvas-aspect driven, not node-detail driven", () => {
  assert.equal(isWideTopology(304, 420), false);
  assert.equal(isWideTopology(640, 420), true);
  assert.equal(isWideTopology(600, 900), false);
  assert.equal(isWideTopology(1024, 768), true);
  assert.equal(isWideTopology(700, 500, 720), false);
  assert.equal(isWideTopology(760, 500, 720), true);
});

test("detail thresholds use hysteresis and both size regimes", () => {
  assert.equal(nextTopologyDetailMode("dot", 1.44, true), null);
  assert.equal(nextTopologyDetailMode("dot", 1.45, true), "card");
  assert.equal(nextTopologyDetailMode("card", 1.16, true), null);
  assert.equal(nextTopologyDetailMode("card", 1.15, true), "dot");

  assert.equal(nextTopologyDetailMode("card", 0.63, false), null);
  assert.equal(nextTopologyDetailMode("card", 0.62, false), "dot");
  assert.equal(nextTopologyDetailMode("dot", 0.81, false), null);
  assert.equal(nextTopologyDetailMode("dot", 0.82, false), "card");
});

test("dot glyphs add state information without text labels", () => {
  assert.equal(dotStatusGlyph("completed"), "✓");
  assert.equal(dotStatusGlyph("running"), "▶");
  assert.equal(dotStatusGlyph("blocked"), "!");
  assert.equal(dotStatusGlyph("failed"), "×");
  assert.equal(dotStatusGlyph("cancelled"), "⊘");
  assert.equal(dotStatusGlyph("revision"), "↻");
  assert.equal(dotStatusGlyph("planned"), "");
});
