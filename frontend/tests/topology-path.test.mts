import assert from "node:assert/strict";
import { test } from "node:test";

import { buildRoundedPath } from "../src/workflowboard/topologyPath.ts";

test("rounded orthogonal path starts/ends at exact points and uses quadratic corners", () => {
  const d = buildRoundedPath(
    [
      { x: 10, y: 20 },
      { x: 10, y: 80 },
      { x: 120, y: 80 },
      { x: 120, y: 140 },
    ],
    12,
  );
  assert.match(d, /^M 10\.0 20\.0/);
  assert.match(d, / Q /);
  assert.match(d, /L 120\.0 140\.0$/);
});

test("rounded path with collinear points stays straight", () => {
  const d = buildRoundedPath(
    [
      { x: 1, y: 1 },
      { x: 1, y: 41 },
      { x: 1, y: 81 },
    ],
    12,
  );
  assert.equal(d, "M 1.0 1.0 L 1.0 41.0 L 1.0 81.0");
});
