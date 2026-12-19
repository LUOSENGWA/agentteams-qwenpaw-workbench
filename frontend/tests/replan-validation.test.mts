import assert from "node:assert/strict";
import { test } from "node:test";

import { validateReplanTasks } from "../src/workflowboard/replanValidation.ts";

test("accepts a valid DAG and warns on unassigned tasks", () => {
  const result = validateReplanTasks([
    { taskId: "a", assignedTo: "w1" },
    { taskId: "b", assignedTo: "w1", dependsOn: ["a"] },
    { taskId: "c" },
  ]);
  assert.deepEqual(result.errors, []);
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /c/);
});

test("rejects duplicate ids and missing ids", () => {
  const result = validateReplanTasks([
    { taskId: "a", assignedTo: "w1" },
    { taskId: "a", assignedTo: "w1" },
    { title: "missing" },
  ]);
  assert.equal(result.errors.length, 2);
  assert.match(result.errors.join(" "), /重复 taskId：a/);
  assert.match(result.errors.join(" "), /第 3 项缺少 taskId/);
});

test("rejects unknown dependencies and cycles", () => {
  const result = validateReplanTasks([
    { taskId: "a", assignedTo: "w1", dependsOn: ["b"] },
    { taskId: "b", assignedTo: "w1", dependsOn: ["a"] },
    { taskId: "c", assignedTo: "w1", dependsOn: ["missing"] },
  ]);
  const text = result.errors.join(" ");
  assert.match(text, /依赖未知任务：missing/);
  assert.match(text, /依赖成环/);
});
