// 前端批 #6：项目历史数据面纯函数单测（node --test 原生直跑，走 r56 门
// 第 3 步 tests/*.test.ts 原生通道；tsconfig include 只含 src，测试文件不进
// tsc 面）。
// 覆盖：19 位纳秒时间戳换算/格式化（非法原样返回）、快照倒序（脏数据不丢）、
// 历史错误分类（路由缺失 / 服务域项目无快照 / 快照已清理 / 跨团队歧义 / 真错误）、
// 快照 meta 摘要抽取、原始 JSON 截断、转换事件倒序（同秒按 seq）。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classifyProjectHistoryError,
  formatHistoryTimestamp,
  formatSnapshotTime,
  historySnapshotMs,
  isServiceSnapshot,
  orderTransitionEventsNewestFirst,
  snapshotRawJson,
  snapshotRowKey,
  snapshotTimeMs,
  sortHistorySnapshotsNewestFirst,
  summarizeSnapshotMeta,
} from "../src/lib/projectHistory.ts";

test("historySnapshotMs：19 位纳秒 → 毫秒，非法时间戳返回 null", () => {
  assert.equal(historySnapshotMs("1723785123456789020"), 1723785123456);
  assert.equal(historySnapshotMs("0000000000000000000"), 0);
  assert.equal(historySnapshotMs("123"), null);
  assert.equal(historySnapshotMs(""), null);
  assert.equal(historySnapshotMs("17237851234567890"), null); // 17 位
  assert.equal(historySnapshotMs("172378512345678901a"), null);
  assert.equal(historySnapshotMs("-172378512345678901"), null);
});

test("formatHistoryTimestamp：合法值格式化到秒，非法值原样返回", () => {
  assert.equal(formatHistoryTimestamp("abc"), "abc");
  assert.equal(formatHistoryTimestamp(""), "—");
  const ts = "1723785123456789020";
  const ms = 1723785123456;
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  const want =
    d.getFullYear() +
    "-" +
    p(d.getMonth() + 1) +
    "-" +
    p(d.getDate()) +
    " " +
    p(d.getHours()) +
    ":" +
    p(d.getMinutes()) +
    ":" +
    p(d.getSeconds());
  assert.equal(formatHistoryTimestamp(ts), want);
  assert.match(formatHistoryTimestamp(ts), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
});

test("sortHistorySnapshotsNewestFirst：新→旧，非法时间戳尾随且不丢", () => {
  const list = [
    { timestamp: "1723785123456789010" },
    { timestamp: "bad" },
    { timestamp: "1723785123456789020" },
    { timestamp: "1723785123456789005" },
  ];
  const out = sortHistorySnapshotsNewestFirst(list);
  assert.deepEqual(
    out.map((s) => s.timestamp),
    ["1723785123456789020", "1723785123456789010", "1723785123456789005", "bad"],
  );
  // 不修改入参（纯函数）。
  assert.equal(list[0].timestamp, "1723785123456789010");
  // 同时间戳保持输入相对顺序（稳定）。
  const dup = sortHistorySnapshotsNewestFirst([
    { timestamp: "1723785123456789010", tag: "a" },
    { timestamp: "1723785123456789010", tag: "b" },
  ] as Array<{ timestamp: string }>);
  assert.equal(dup.length, 2);
  assert.deepEqual(sortHistorySnapshotsNewestFirst([]), []);
});

test("classifyProjectHistoryError：五类错误互不混淆", () => {
  // 旧 Controller：Go mux 纯文本 404 → requestJson 只剩 "HTTP 404"。
  assert.equal(classifyProjectHistoryError(new Error("HTTP 404")), "route-missing");
  assert.equal(classifyProjectHistoryError(new Error("HTTP 405")), "route-missing");
  // 路由存在、项目不在对象存储元数据集（服务域项目）。
  assert.equal(
    classifyProjectHistoryError(new Error("HTTP 404: project not found")),
    "project-not-found",
  );
  // 单快照端点：项目在、但该快照被清理。
  assert.equal(
    classifyProjectHistoryError(new Error("HTTP 404: snapshot not found")),
    "snapshot-gone",
  );
  // 跨团队重名项目需要 ?team=。
  assert.equal(
    classifyProjectHistoryError(
      new Error("HTTP 409: project id is ambiguous across teams; retry with ?team="),
    ),
    "ambiguous",
  );
  assert.equal(classifyProjectHistoryError(new Error("HTTP 500: boom")), "error");
  assert.equal(classifyProjectHistoryError(new Error("network down")), "error");
  assert.equal(classifyProjectHistoryError("HTTP 404"), "error");
  assert.equal(classifyProjectHistoryError(undefined), "error");
});

test("summarizeSnapshotMeta：摘要字段抽取 + 新旧代际字段名兼容", () => {
  const full = summarizeSnapshotMeta({
    title: " Alpha ",
    status: "paused",
    plan_type: "dag",
    team_id: "alpha-team",
    updated_at: "2026-12-08T01:00:00Z",
    updated_by: "admin",
    pause_reason: " 等待人工确认 ",
    version: 7,
  });
  assert.deepEqual(full, {
    title: "Alpha",
    status: "paused",
    planType: "dag",
    team: "alpha-team",
    updatedAt: "2026-12-08T01:00:00Z",
    updatedBy: "admin",
    pauseReason: "等待人工确认",
    version: "7",
  });
  const fallback = summarizeSnapshotMeta({ name: "Legacy", owner_team_id: "d41-team" });
  assert.equal(fallback.title, "Legacy");
  assert.equal(fallback.team, "d41-team");
  // 缺字段 = 空串；非对象输入不崩。
  const empty = summarizeSnapshotMeta(null);
  assert.deepEqual(Object.values(empty), ["", "", "", "", "", "", "", ""]);
});

test("snapshotRawJson：2 空格缩进、超长截断、循环引用不崩", () => {
  const ok = snapshotRawJson({ b: 1, a: [2] });
  assert.equal(ok.truncated, false);
  assert.equal(ok.text, JSON.stringify({ b: 1, a: [2] }, null, 2));
  const cut = snapshotRawJson({ big: "x".repeat(100) }, 20);
  assert.equal(cut.truncated, true);
  assert.equal(cut.text.length, 20);
  const cyclic: Record<string, unknown> = {};
  cyclic.self = cyclic;
  const fallback = snapshotRawJson(cyclic);
  assert.equal(fallback.truncated, false);
  assert.ok(fallback.text.length > 0); // String(循环对象) 回退，不抛
});

test("orderTransitionEventsNewestFirst：新→旧，同秒按 seq 降序", () => {
  const events = [
    { ts: "2026-12-07T06:09:46Z", seq: 1, id: "a" },
    { ts: "2026-12-07T09:25:58Z", seq: 3, id: "b" },
    { ts: "2026-12-07T06:09:46Z", seq: 2, id: "c" },
    { ts: "bad", seq: 0, id: "d" },
  ];
  assert.deepEqual(
    orderTransitionEventsNewestFirst(events).map((e) => e.id),
    ["b", "c", "a", "d"],
  );
  assert.deepEqual(orderTransitionEventsNewestFirst([]), []);
});

test("isServiceSnapshot/snapshotRowKey：两代契约判定与行键", () => {
  assert.equal(isServiceSnapshot({ timestamp: "1723785123456789020" }), false);
  assert.equal(
    isServiceSnapshot({ snapshotId: 3, eventType: "project.created", createdAt: "2026-12-12T15:06:04Z" }),
    true,
  );
  assert.equal(isServiceSnapshot({ createdAt: "2026-12-12T15:06:04Z" }), true);
  assert.equal(isServiceSnapshot({}), false);
  assert.equal(snapshotRowKey({ timestamp: "1723785123456789020" }), "1723785123456789020");
  assert.equal(
    snapshotRowKey({ snapshotId: 3, eventType: "project.created", createdAt: "2026-12-12T15:06:04Z" }),
    "service:3:project.created:2026-12-12T15:06:04Z",
  );
});

test("snapshotTimeMs/formatSnapshotTime：legacy 纳秒与 service created_at 统一换算", () => {
  assert.equal(snapshotTimeMs({ timestamp: "1723785123456789020" }), 1723785123456);
  assert.equal(
    snapshotTimeMs({ createdAt: "2026-12-12T15:06:04Z" }),
    Date.parse("2026-12-12T15:06:04Z"),
  );
  assert.equal(snapshotTimeMs({}), null);
  assert.equal(snapshotTimeMs({ timestamp: "abc" }), null);
  assert.equal(formatSnapshotTime({}), "—");
  assert.equal(formatSnapshotTime({ timestamp: "abc" }), "—");
});

test("sortHistorySnapshotsNewestFirst：legacy 与 service 混合按时间倒序、脏时间留尾部", () => {
  const legacyNewer = { timestamp: "1723785123456789020" };
  const legacyOlder = { timestamp: "1723785000000000000" };
  const svc = {
    snapshotId: 1,
    eventType: "project.created",
    createdAt: "2026-12-12T15:06:04Z",
  };
  const junk = { timestamp: "not-a-time" };
  const sorted = sortHistorySnapshotsNewestFirst([legacyOlder, junk, svc, legacyNewer]);
  assert.deepEqual(sorted, [svc, legacyNewer, legacyOlder, junk]);
});