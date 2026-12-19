import { describe, expect, it } from "vitest";

import { tasksForEvent } from "../src/lib/workflowTasks.ts";
import {
  mergeServiceTaskRows,
  type ServiceTaskRow,
} from "../src/api/domains/workflow.ts";

describe("ProjectWorkflowPanel service-row merge", () => {
  it("keeps node-only workflow tasks when service rows are partial", () => {
    const event = {
      runId: "p1",
      title: "Project",
      status: "active",
      nodes: [
        { id: "n1", name: "Node one", status: "running" },
        { id: "n2", name: "Node two", status: "planned" },
      ],
      taskDetails: [],
    } as never;
    const workflowTasks = tasksForEvent(event);
    const serviceRows: ServiceTaskRow[] = [
      { id: "svc1", status: "completed", title: "Service one" },
    ];
    const merged = mergeServiceTaskRows(workflowTasks, serviceRows);
    expect(merged.map((t) => t.task_id)).toEqual(["n1", "n2", "svc1"]);
    expect(merged.find((t) => t.task_id === "n1")?.status).toBe("running");
    expect(merged.find((t) => t.task_id === "svc1")?.status).toBe("completed");
  });

  it("preserves workflow-only fields when a service row matches", () => {
    const event = {
      runId: "p2",
      title: "Project",
      status: "active",
      nodes: [{ id: "task-1", name: "Workflow title", status: "running" }],
      taskDetails: [
        {
          task_id: "task-1",
          status: "assigned",
          result_status: "SUCCESS",
          deliverables: ["out.md"],
        },
      ],
    } as never;
    const serviceRows: ServiceTaskRow[] = [
      { id: "task-1", status: "completed", title: "Service title" },
    ];
    const merged = mergeServiceTaskRows(tasksForEvent(event), serviceRows);
    expect(merged).toHaveLength(1);
    expect(merged[0].status).toBe("completed");
    expect(merged[0].title).toBe("Service title");
    expect(merged[0].result_status).toBe("SUCCESS");
    expect(merged[0].deliverables).toEqual(["out.md"]);
  });
});
