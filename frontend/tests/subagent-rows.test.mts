import test from "node:test";
import assert from "node:assert/strict";
import { subagentRows } from "../src/chat/subagentRows.ts";

const base = (key: string, subagents: unknown[], status = "ok") => ({
  key,
  name: "spawn_agent",
  status,
  subagents,
});

test("subagent rows merge child tools by child id and keep the latest status", () => {
  const rows = subagentRows([
    base("c1", [{ id: "child-1", name: "Hubble", task: "核对", status: "running" }]),
    base("c2", [
      { id: "child-1", name: "Hubble", task: "核对", status: "completed" },
      { id: "child-2", name: "Bacon", task: "准备", status: "running" },
    ]),
    base("c3", [], "ok"),
  ]);

  assert.equal(rows.length, 3);
  assert.equal(rows[0].child?.name, "Hubble");
  assert.deepEqual(rows[0].child?.indices, [0, 1]);
  assert.equal(rows[0].child?.statusKey, "已完成");
  assert.equal(rows[1].child?.name, "Bacon");
  assert.deepEqual(rows[1].child?.indices, [1]);
  assert.equal(rows[1].child?.statusKey, "工作中");
  assert.equal(rows[2].callIndex, 2);
  assert.equal(rows[2].child, undefined);
});

test("subagent rows fall back to subagent_target and keep plain tools", () => {
  const rows = subagentRows([
    {
      key: "s1",
      name: "spawn_agent",
      status: "call",
      subagentLabelKey: "创建子智能体",
      subagentTarget: "Laplace · 扫描目录",
    },
    { key: "s2", name: "read_file", status: "ok" },
  ]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].child?.name, "Laplace");
  assert.equal(rows[0].child?.task, "扫描目录");
  assert.equal(rows[0].child?.statusKey, "创建中");
  assert.equal(rows[1].callIndex, 1);
});
