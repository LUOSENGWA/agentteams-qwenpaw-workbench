// P0-B item2 — NMH 锁定决策卡纯函数单测（node --test；Node 24 原生类型擦除）。
// 运行：cd frontend && node --test tests/nmh-lock.test.mts
// 契约：contracts/attention.json nmh_lock（task 级 meta nmhLock/nmh_lock）。
import assert from "node:assert/strict";
import { test } from "node:test";

import { lockPlanSections, normalizeNmhLock } from "../src/lib/nmh.ts";

test("lockPlanSections：非对象/数组/空对象 → null（无数据不渲染）", () => {
  assert.equal(lockPlanSections(null), null);
  assert.equal(lockPlanSections([]), null);
  assert.equal(lockPlanSections("x"), null);
  assert.equal(lockPlanSections({}), null);
});

test("normalizeNmhLock：nodes 收编（无 id 丢弃、非 answered 状态降级 pending）", () => {
  const l = normalizeNmhLock({
    locked_at: "2026-01-02T03:04:05Z",
    nodes: [
      { id: "D1", status: "answered", answer: "a" },
      { id: "D2", status: "pending" },
      { id: "D3", status: "done" },
      { status: "answered" },
    ],
  });
  assert.ok(l);
  assert.equal(l.locked_at, "2026-01-02T03:04:05Z");
  assert.deepEqual(l.nodes, [
    { id: "D1", status: "answered", answer: "a" },
    { id: "D2", status: "pending" },
    { id: "D3", status: "pending" },
  ]);
});

test("lockPlanSections：spec 四字段（goal/acceptance/out_of_scope/decision_class）", () => {
  const v = lockPlanSections({
    locked_at: "2026-01-02T03:04:05Z",
    nodes: [{ id: "D1", status: "answered", answer: "a" }],
    spec_ref: {
      goal: "G",
      acceptance: ["x", "y"],
      out_of_scope: ["z"],
      decision_class: "irreversible",
    },
  });
  assert.ok(v);
  assert.equal(v.lockedAt, "2026-01-02T03:04:05Z");
  assert.equal(v.nodes.length, 1);
  assert.deepEqual(v.spec, {
    goal: "G",
    acceptance: ["x", "y"],
    out_of_scope: ["z"],
    decision_class: "irreversible",
  });
  assert.deepEqual(v.extras, []);
});

test("lockPlanSections：未知字段 → extras（spec_ref.* 前缀）", () => {
  const v = lockPlanSections({
    locked_at: "t",
    constraints: "C1",
    spec_ref: { goal: "G", custom: "c" },
  });
  assert.ok(v);
  assert.deepEqual(v.extras, [
    { key: "constraints", value: "C1" },
    { key: "spec_ref.custom", value: "c" },
  ]);
  assert.deepEqual(v.spec, { goal: "G" });
});
