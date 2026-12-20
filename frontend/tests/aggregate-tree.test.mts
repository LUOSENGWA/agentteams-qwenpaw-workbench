import assert from "node:assert/strict";
import { test } from "node:test";

import { buildAggTree } from "../src/workflowboard/aggregateModel.ts";

type Task = Record<string, unknown>;

function event(taskDetails: Task[], extra: Record<string, unknown> = {}) {
  return {
    runId: "p1",
    title: "Project One",
    status: "active",
    room_id: "!source:x",
    projectRoomId: "!project:x",
    room_name: "Project room",
    sender: "@lead:x",
    ts: 0,
    nodes: [],
    taskDetails,
    ...extra,
  } as never;
}

const taskDetails: Task[] = [
  {
    task_id: "T1",
    title: "Main one",
    status: "assigned",
    task_kind: "main",
    room_id: "!group:x",
  },
  {
    task_id: "T1.1",
    title: "Exec one",
    status: "in_progress",
    task_kind: "execution",
    main_task_id: "T1",
    room_id: "!group:x",
  },
  {
    task_id: "T2",
    title: "Main two",
    status: "planned",
    task_kind: "main",
    room_id: "!group:x",
  },
];

test("home tree keeps project → task group → workflow and readable titles", () => {
  const nodes = buildAggTree([event(taskDetails)], [], undefined, true);
  const values = Array.from(nodes.values());
  const project = values.find((n) => n.kind === "project")!;
  const group = values.find((n) => n.kind === "subproject" && n.sub === "T1")!;
  assert.ok(project.children.length === 2);
  assert.equal(group.label, "Main one");
  assert.equal(group.parent, project.id);
  assert.equal(group.children.length, 2);
  const exec = values.find((n) => n.kind === "workflow" && n.taskId === "T1.1")!;
  assert.equal(exec.label, "Exec one");
  assert.equal(exec.parent, group.id);
  assert.equal(exec.assignedTo, undefined);
  const mainTask = values.find((n) => n.kind === "workflow" && n.taskId === "T1")!;
  assert.equal(mainTask.taskKind, "main");
  assert.equal(exec.taskKind, "execution");
});

test("project-page tree hides the project root but keeps task-group roots", () => {
  const nodes = buildAggTree([event(taskDetails)], [], undefined, true, [], true);
  const values = Array.from(nodes.values());
  assert.equal(values.some((n) => n.kind === "project"), false);
  assert.equal(values.filter((n) => n.kind === "subproject").length, 2);
  for (const n of values.filter((x) => x.kind === "subproject")) {
    assert.equal(n.parent, undefined);
    assert.equal(n.projectId, "p1");
    assert.ok(n.children.length > 0);
  }
});

test("room labels prefer the explicit room-name map; room IDs stay out of labels", () => {
  const noName = event(taskDetails, { room_name: "" });
  const nodes = buildAggTree([noName], [], undefined, false, [], false, new Map([["!project:x", "Room from cache"]]));
  const room = Array.from(nodes.values()).find((n) => n.kind === "room")!;
  assert.equal(room.label, "Room from cache");
  assert.equal(room.label.includes("!project:x"), false);
});
