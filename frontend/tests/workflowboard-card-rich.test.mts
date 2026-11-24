// beta9.19 F3 · dashboard 看板卡体富信息纯函数单测（node --test；Node 24 原生
// type stripping）。运行：cd frontend && node --test tests/workflowboard-card-rich.test.mts
// 覆盖：relativeTime 边界语义（dashboard tasks-section.tsx L107-116 displayTime）、
// shortId 截断语义（tasks-section.tsx L102-105）、resultStatusToOutcome 真值
// 收敛（kanban/model.ts 同款映射）、downstreamTasksOf/subtaskProgressOf
// dependsOn 反向推导（dashboard SubtaskProgress 语义）、boardTasksFromEvents
// 新字段填充（outcome/sourceRoomName/ts/subtasks）。
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  OUTCOME_META,
  boardTasksFromEvents,
  downstreamTasksOf,
  relativeTime,
  resultStatusToOutcome,
  shortId,
  subtaskProgressOf,
} from "../src/workflowboard/helpers.ts";

const NOW = 1_700_000_000_000; // 固定「现在」（任意 epoch ms；只考差值语义）

test("relativeTime：刚刚(<60s) / N 分钟前 / N 小时前 / MM-DD 边界（dashboard displayTime 语义）", () => {
  assert.equal(relativeTime(0), "—"); // 零 ts = 破折号
  assert.equal(relativeTime(NOW - 5_000, NOW), "刚刚");
  assert.equal(relativeTime(NOW - 59_999, NOW), "刚刚"); // 未满 1 分钟
  assert.equal(relativeTime(NOW - 60_000, NOW), "1 分钟前"); // 恰 1 分钟
  assert.equal(relativeTime(NOW - 5 * 60_000 - 59_000, NOW), "5 分钟前"); // 5 分 59 秒 → floor = 5
  assert.equal(relativeTime(NOW - 3_600_000, NOW), "1 小时前"); // 恰 1 小时
  assert.equal(relativeTime(NOW - 2 * 3_600_000 + 500, NOW), "1 小时前"); // floor
  // ≥24h → MM-DD 本地日期（0 填充）
  const day = NOW - 86_400_000;
  const d = new Date(day);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  assert.equal(relativeTime(day, NOW), `${mm}-${dd}`);
  // 未来 ts（负 diff）→ 刚刚（不出负数）
  assert.equal(relativeTime(NOW + 1_000, NOW), "刚刚");
});

test("shortId：≤head 原样；>head = 前 head 字符 + 省略号（默认 head=14）", () => {
  assert.equal(shortId("abc"), "abc");
  assert.equal(shortId(""), "");
  assert.equal(shortId("a1234567890123"), "a1234567890123"); // 恰 14 不截断
  assert.equal(shortId("a12345678901234"), "a1234567890123…"); // 15 字符
  assert.equal(shortId("x".repeat(30), 8), "xxxxxxxx…"); // 显式 head
});

test("resultStatusToOutcome：只认四真值（未知/缺失 → undefined，角标不渲染）", () => {
  assert.equal(resultStatusToOutcome("SUCCESS"), "SUCCESS");
  assert.equal(resultStatusToOutcome("SUCCESS_WITH_NOTES"), "SUCCESS_WITH_NOTES");
  assert.equal(resultStatusToOutcome("REVISION_NEEDED"), "REVISION_NEEDED");
  assert.equal(resultStatusToOutcome("BLOCKED"), "BLOCKED");
  assert.equal(resultStatusToOutcome("PARTIAL_SUCCESS"), undefined);
  assert.equal(resultStatusToOutcome(""), undefined);
  assert.equal(resultStatusToOutcome(undefined), undefined);
});

test("OUTCOME_META：dashboard 颜色语义（绿 / 绿描边 / 橙 / 红）", () => {
  assert.equal(OUTCOME_META.SUCCESS.color, "#52c41a");
  assert.equal(OUTCOME_META.SUCCESS.outline, false);
  assert.equal(OUTCOME_META.SUCCESS_WITH_NOTES.color, "#52c41a");
  assert.equal(OUTCOME_META.SUCCESS_WITH_NOTES.outline, true); // 绿描边
  assert.equal(OUTCOME_META.REVISION_NEEDED.color, "#fa8c16");
  assert.equal(OUTCOME_META.BLOCKED.color, "#ff4d4f");
});

test("downstreamTasksOf：dependsOn 反向「依赖我」集合（无 id/未知 id 不误报）", () => {
  const nodes = [
    { id: "a" },
    { id: "b", dependsOn: ["a"] },
    { id: "c", dependsOn: ["a"] },
    { id: "d", dependsOn: ["b", "c"], status: "completed" },
  ];
  assert.deepEqual(
    downstreamTasksOf(nodes[0], nodes).map((n) => n.id),
    ["b", "c"],
  );
  assert.deepEqual(downstreamTasksOf(nodes[3], nodes), []); // 叶节点无下游
  assert.deepEqual(downstreamTasksOf({ status: "completed" }, nodes), []); // 无 id
  assert.deepEqual(downstreamTasksOf({ id: "ghost" }, nodes), []); // dependsOn 引用不存在的 id
});

test("subtaskProgressOf：completed = 归一化状态 completed（dashboard subtaskProgress 语义）", () => {
  const nodes = [
    { id: "a" },
    { id: "b", dependsOn: ["a"], status: "completed" },
    { id: "c", dependsOn: ["a"], status: "in-progress" },
    { id: "d", dependsOn: ["a"], status: "failed" },
  ];
  assert.deepEqual(subtaskProgressOf(nodes[0], nodes), {
    completed: 1,
    total: 3,
    percent: 33,
  });
  assert.deepEqual(subtaskProgressOf(nodes[1], nodes), {
    completed: 0,
    total: 0,
    percent: 0,
  }); // 叶节点 = total 0（卡上不显示进度行）
});

test("boardTasksFromEvents：填充 outcome/sourceRoomName/ts/subtasks（dashboard 卡体富信息）", () => {
  const events = [
    {
      runId: "run-abc-0123456789",
      title: "项目 P",
      status: "active",
      room_id: "!src:x",
      room_name: "发起房 Alpha",
      sender: "@u:x",
      ts: 1_700_000_000_000,
      nodes: [
        { id: "t1", name: "上游任务", status: "completed" },
        { id: "t2", name: "下游任务", status: "in-progress", dependsOn: ["t1"] },
      ],
      taskDetails: [
        { task_id: "t2", status: "in-progress", result_status: "REVISION_NEEDED" },
      ],
    },
  ];
  const tasks = boardTasksFromEvents(events);
  assert.equal(tasks.length, 2);
  const [t1, t2] = tasks;
  assert.equal(t1.outcome, undefined); // 无 detail 背书 = 不显示角标
  assert.equal(t2.outcome, "REVISION_NEEDED"); // detail.result_status 归一化
  // t1 下游 = [t2]（in-progress → 未完成）
  assert.deepEqual(t1.subtasks, { completed: 0, total: 1, percent: 0 });
  assert.equal(t2.subtasks, undefined); // t2 无下游
  assert.equal(t1.sourceRoomName, "发起房 Alpha");
  assert.equal(t2.sourceRoomName, "发起房 Alpha");
  assert.equal(t1.ts, 1_700_000_000_000);
  assert.equal(t2.ts, 1_700_000_000_000);
  assert.equal(t1.runId, "run-abc-0123456789");
});

test("boardTasksFromEvents：回退行（无节点图）带 detail 自身 outcome；空 room_name/ts = undefined", () => {
  const events = [
    {
      runId: "r2",
      title: "项目 Q",
      status: "planning",
      room_id: "!s2:x",
      room_name: "",
      sender: "@u:x",
      ts: 0,
      taskDetails: [
        {
          task_id: "only",
          title: "合成行",
          status: "completed",
          result_status: "SUCCESS_WITH_NOTES",
        },
      ],
    },
  ];
  const tasks = boardTasksFromEvents(events);
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].outcome, "SUCCESS_WITH_NOTES");
  assert.equal(tasks[0].sourceRoomName, undefined); // 空 room_name → 不显示来源行
  assert.equal(tasks[0].ts, undefined); // ts=0 → 不显示相对时间行
  assert.equal(tasks[0].subtasks, undefined); // 无节点图 = 无下游
});

test("result_status 未知值 → outcome undefined（badge 只在真值时渲染）", () => {
  const events = [
    {
      runId: "r3",
      title: "R",
      status: "active",
      room_id: "!s3:x",
      room_name: "房3",
      sender: "@u:x",
      ts: 1_700_000_000_000,
      nodes: [{ id: "tx", name: "任务", status: "completed" }],
      taskDetails: [{ task_id: "tx", status: "completed", result_status: "WEIRD_VALUE" }],
    },
  ];
  const tasks = boardTasksFromEvents(events);
  assert.equal(tasks[0].outcome, undefined);
});
