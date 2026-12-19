import assert from "node:assert/strict";
import { test } from "node:test";

import { workflowStats } from "../src/lib/workflowStats.ts";

test("workflowStats maps active workflows to running and pauses to blocked", () => {
  const stats = workflowStats([
    { status: "active" },
    { status: "in_progress" },
    { status: "paused" },
    { status: "failed" },
    { status: "completed" },
    { status: "success" },
    { status: "planning" },
  ] as never);
  assert.deepEqual(stats, { running: 2, blocked: 2, done: 2 });
});
