import assert from "node:assert/strict";
import { test } from "node:test";

import { buildAggDependencyEdges, buildAggTree } from "../src/workflowboard/aggregateModel.ts";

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


test("project-page tree hides only the project root and can retain the room layer", () => {
  const nodes = buildAggTree([event(taskDetails)], [], undefined, false, [], true);
  const values = Array.from(nodes.values());
  assert.equal(values.some((n) => n.kind === "project"), false);
  assert.ok(values.some((n) => n.kind === "room"));
  const group = values.find((n) => n.kind === "subproject" && n.sub === "T1")!;
  assert.equal(group.taskCount, 2);
  const exec = values.find((n) => n.kind === "workflow" && n.taskId === "T1.1")!;
  const room = values.find((n) => n.kind === "room" && n.children.includes(exec.id))!;
  assert.equal(exec.parent, room.id);
  assert.equal(room.taskCount, 2);
  assert.equal(nodes.get(room.parent!)!.kind, "subproject");
});

test("task dependencies become edges (main_task_id + depends_on), collapsed to visible ancestors", () => {
  const tasks: Task[] = [
    { task_id: "T1", title: "Main one", status: "completed", task_kind: "main", room_id: "!r1" },
    { task_id: "T2", title: "Main two", status: "in_progress", task_kind: "main", room_id: "!r2" },
    { task_id: "T2.1", title: "Exec two", status: "planned", task_kind: "execution", main_task_id: "T2", room_id: "!r2" },
    { task_id: "T3", title: "After one", status: "planned", task_kind: "main", depends_on: ["T1", "T1"], room_id: "!r3" },
  ];
  const ev = event(tasks);
  const nodes = buildAggTree([ev], [], undefined, true, [], true);
  const all = new Set(nodes.keys());
  const edges = buildAggDependencyEdges(nodes, all);
  assert.ok(edges.some((e) => e.from === "w:p1:T2" && e.to === "w:p1:T2.1"));
  const t1t3 = edges.find((e) => e.from === "w:p1:T1" && e.to === "w:p1:T3");
  assert.ok(t1t3);
  assert.equal(edges.filter((e) => e.from === "w:p1:T1" && e.to === "w:p1:T3").length, 1);

  const rootsOnly = new Set(Array.from(nodes.values()).filter((n) => !n.parent).map((n) => n.id));
  const collapsed = buildAggDependencyEdges(nodes, rootsOnly);
  assert.ok(collapsed.some((e) => e.from === "s:p1:T1" && e.to === "s:p1:T3"));
  // main→exec stays inside one group and is represented by containment while collapsed.
  assert.equal(collapsed.some((e) => e.from === e.to), false);
});
