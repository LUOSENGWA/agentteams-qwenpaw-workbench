import test from "node:test";
import assert from "node:assert/strict";
import { tasksForEvent, workflowTaskEntries } from "../src/lib/workflowTasks.ts";
import { scopeProjectWorkflow } from "../src/lib/workflowScope.ts";
import { boardTasksFromEvents } from "../src/workflowboard/helpers.ts";

const base = {
  runId: "p1",
  title: "P1",
  status: "active",
  room_id: "!project:x",
  room_name: "",
  sender: "",
  ts: 0,
};

test("nodes-only event: nodes become tasks and Board agrees", () => {
  const ev = {
    ...base,
    nodes: [
      { id: "n1", name: "Node one", task: "T1", status: "completed", dependsOn: [] },
      { id: "n2", task: "T2", status: "in-progress", dependsOn: ["n1"] },
    ],
  } as never;
  const tasks = tasksForEvent(ev);
  assert.equal(tasks.length, 2);
  assert.deepEqual(tasks.map((t) => t.task_id), ["n1", "n2"]);
  assert.equal(tasks[0].title, "Node one");
  assert.equal(tasks[0].status, "completed");
  assert.equal(tasks[1].title, "T2");
  assert.equal(boardTasksFromEvents([ev]).length, 2);
});

test("details-only event: task rows and Board agree", () => {
  const ev = {
    ...base,
    taskDetails: [
      { task_id: "d1", title: "Detail one", status: "planned" },
      { task_id: "d2", title: "Detail two", status: "completed", result_status: "SUCCESS" },
    ],
  } as never;
  const tasks = tasksForEvent(ev);
  assert.deepEqual(tasks.map((t) => t.task_id), ["d1", "d2"]);
  const board = boardTasksFromEvents([ev]);
  assert.equal(board.length, 2);
  assert.equal(board[1].outcome, "SUCCESS");
});

test("mixed nodes/details: case-insensitive match, no duplicates, detail fields win", () => {
  const ev = {
    ...base,
    nodes: [
      { id: "t1", name: "Node one", task: "T1", status: "running" },
      { id: "t2", name: "Node two", task: "T2", status: "completed" },
    ],
    taskDetails: [
      { task_id: "T1", title: "Detailed one", status: "completed", result_status: "REVISION_NEEDED" },
      { task_id: "T2", room_id: "!task:x" },
      { task_id: "T3", title: "Detail only", status: "planned" },
    ],
  } as never;
  const entries = workflowTaskEntries(ev);
  assert.deepEqual(entries.map((e) => e.task.task_id), ["T1", "T2", "T3"]);
  assert.ok(entries[0].node);
  assert.equal(entries[0].task.title, "Detailed one");
  assert.equal(entries[0].task.status, "completed");
  const board = boardTasksFromEvents([ev]);
  assert.equal(board.length, 3);
  assert.equal(board[0].outcome, "REVISION_NEEDED");
});

test("node.task can resolve a task detail whose task_id differs from node.id", () => {
  const ev = {
    ...base,
    nodes: [{ id: "n1", task: "T9", status: "paused" }],
    taskDetails: [{ task_id: "T9", title: "Resolved by task", status: "blocked" }],
  } as never;
  const entries = workflowTaskEntries(ev);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].task.task_id, "T9");
  assert.equal(entries[0].task.status, "blocked");
  assert.ok(entries[0].node);
});

test("project scope (header/topology) now counts nodes-only tasks", () => {
  const ev = {
    ...base,
    projectRoomId: "!project:x",
    nodes: [
      { id: "n1", task: "T1", status: "completed" },
      { id: "n2", task: "T2", status: "running" },
    ],
  } as never;
  const scoped = scopeProjectWorkflow(ev);
  assert.equal(scoped.isTaskRoomScope, false);
  assert.equal(scoped.tasksScoped.length, 2);
});
