import test from "node:test";
import assert from "node:assert/strict";
import {
  mergeRegistryProjects,
  workflowEventFromSummary,
} from "../src/lib/projectRegistry.ts";

test("registry-only projects become selectable workflow rows", () => {
  const rows = mergeRegistryProjects(
    [
      {
        runId: "p1",
        title: "Workflow P1",
        status: "active",
        room_id: "",
        room_name: "",
        sender: "",
        ts: 0,
      } as never,
    ],
    [
      { project_id: "p1", title: "Registry P1", status: "paused", team_id: "t1" },
      { project_uid: "p2", name: "Registry P2", team_id: "t1" },
      { project_uid: "" },
    ],
  );
  assert.deepEqual(rows.map((r) => r.runId), ["p1", "p2"]);
  assert.equal(rows[0].title, "Workflow P1");
  assert.equal(rows[1].title, "Registry P2");
  assert.equal(rows[1].team_id, "t1");
});

test("summary mapping tolerates missing optional fields", () => {
  const row = workflowEventFromSummary({ project_id: "p3", name: "Only name" });
  assert.equal(row?.runId, "p3");
  assert.equal(row?.title, "Only name");
  assert.equal(row?.status, "active");
  assert.equal(row?.team_id, undefined);
});
