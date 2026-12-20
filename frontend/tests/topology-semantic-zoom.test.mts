import assert from "node:assert/strict";
import { test } from "node:test";

import { isWideTopology } from "../src/workflowboard/topologyViewport.ts";

test("orientation is canvas-aspect driven, not node-detail driven", () => {
  assert.equal(isWideTopology(304, 420), false);
  assert.equal(isWideTopology(640, 420), true);
  assert.equal(isWideTopology(600, 900), false);
  assert.equal(isWideTopology(1024, 768), true);
  assert.equal(isWideTopology(700, 500, 720), false);
  assert.equal(isWideTopology(760, 500, 720), true);
});
