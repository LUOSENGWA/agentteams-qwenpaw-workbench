import assert from "node:assert/strict";
import { test } from "node:test";

import {
  canonicalTaskStatus,
  shortActor,
  statusMeta,
  taskActionLabel,
  taskKindLabel,
} from "../src/workflowboard/helpers.ts";

test("task lifecycle synonyms share one canonical vocabulary", () => {
  assert.equal(canonicalTaskStatus("planned"), "pending");
  assert.equal(canonicalTaskStatus("done"), "completed");
  assert.equal(canonicalTaskStatus("running"), "in_progress");
  assert.equal(canonicalTaskStatus("prepared"), "prepared");
  // project lifecycle states keep their own labels/colours
  assert.equal(canonicalTaskStatus("active"), null);
  assert.equal(canonicalTaskStatus("planning"), null);
});

test("status colours cover previously raw review states", () => {
  assert.equal(statusMeta("assigned").color, "#1677ff");
  assert.equal(statusMeta("submitted").color, "#d48806");
  assert.equal(statusMeta("revision").color, "#faad14");
  assert.equal(statusMeta("prepared").color, "#8c8c8c");
});

test("actors and action labels are humanized", () => {
  assert.equal(shortActor("@android-dev:matrix.example"), "android-dev");
  assert.equal(shortActor("android-dev"), "android-dev");
  assert.equal(shortActor("task-system"), "task-system");
  assert.equal(taskKindLabel("main"), taskKindLabel("main"));
  assert.ok(taskKindLabel("execution").length > 0);
  assert.equal(taskActionLabel("custom_server_action"), "Custom server action");
  assert.ok(taskActionLabel("assign_task").length > 0);
});
