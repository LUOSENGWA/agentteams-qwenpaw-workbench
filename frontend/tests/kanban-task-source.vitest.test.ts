import { describe, it, expect } from "vitest";
import { eventsToBoard } from "../src/kanban/model.ts";

describe("legacy Kanban unified task source", () => {
  it("nodes-only event produces board tasks", () => {
    const ev = {
      runId: "p1",
      title: "P1",
      status: "active",
      room_id: "!r:x",
      room_name: "",
      sender: "",
      ts: 0,
      nodes: [
        { id: "n1", name: "Node one", status: "completed" },
        { id: "n2", name: "Node two", status: "running" },
      ],
    } as never;
    const { tasks } = eventsToBoard([ev], []);
    expect(tasks.map((t) => t.runId)).toEqual(["n1", "n2"]);
    expect(tasks.map((t) => t.title)).toEqual(["Node one", "Node two"]);
  });

  it("preserves parentTaskId for execution rows", () => {
    const ev = {
      runId: "p2",
      title: "P2",
      status: "active",
      room_id: "!r:x",
      room_name: "",
      sender: "",
      ts: 0,
      nodes: [
        { id: "main", name: "Main", status: "completed" },
        { id: "exec", name: "Exec", status: "running" },
      ],
      taskDetails: [
        { task_id: "main", task_kind: "main", main_task_id: "main" },
        { task_id: "exec", task_kind: "execution", main_task_id: "main" },
      ],
    } as never;
    const { tasks } = eventsToBoard([ev], []);
    expect(tasks.length).toBe(2);
    expect(tasks.find((t) => t.runId === "main")?.parentTaskId).toBeUndefined();
    expect(tasks.find((t) => t.runId === "exec")?.parentTaskId).toBe("main");
  });
});
