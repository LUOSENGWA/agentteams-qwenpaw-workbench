// D8（beta9.13）：Inbox 正文人性化回归冒烟（node 直跑）。
//
// 背景：D8 = 通知中心宿主通知裸显协议 payload / 工具转录 JSON（L1
// inbox_events.json 实证 21 条 2026-11-21 nav-e2e 残留，其中 3 条
// 裸显工具转录）。写入侧由 sync_watcher._is_agent_mechanism 修复
//（不再产新垃圾）；本冒烟锁 humanizeInboxBody 渲染面行为（转录块
// → 紧凑标记 / 截断残段 → 保前文 / 裸 JSON → 人面字段提取）。
//
// util.ts 零 React/window 依赖，直接 esbuild 编译 import 即可。
// 用法：node scripts/inboxHumanize.smoke.mjs
import { buildSync } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert";

const F = String.fromCharCode(96).repeat(3); // 代码围栏（三反引号），避免本文件内嵌围栏
const tmp = mkdtempSync(path.join(tmpdir(), "inboxHumanize-smoke-"));
buildSync({
  entryPoints: ["src/util.ts"],
  bundle: true,
  format: "esm",
  outfile: path.join(tmp, "util.mjs"),
  platform: "node",
});
const { humanizeInboxBody } = await import(path.join(tmp, "util.mjs"));

// C1: 工具转录块（实证数据形态）→ 紧凑标记
assert.strictEqual(
  humanizeInboxBody("🔧 **teamharness__message** " + F + ' {"action": "send", "channel": "matrix"} ' + F),
  "🔧 工具调用：teamharness__message",
);
console.log("C1 转录块 → 标记 ✓");

// C2: 带发送者前缀（存量旧数据形态：旧 _mention_body 已加 "manager：" 前缀）
assert.strictEqual(
  humanizeInboxBody("manager：🔧 **execute_shell_command** " + F + ' {"command": "echo hi"} ' + F),
  "manager：🔧 工具调用：execute_shell_command",
);
console.log("C2 前缀 + 转录 ✓");

// C3: 截断残段（开围栏无闭合）→ 保标记前部分
assert.strictEqual(humanizeInboxBody("任务收尾中 🔧 **tool** " + F + " {"), "任务收尾中 …");
console.log("C3 残段截断保前文 ✓");

// C4: 纯转录残段（无前文）→ 标记占位
assert.strictEqual(humanizeInboxBody("🔧 **tool** " + F + " truncated"), "🔧 工具调用转录");
console.log("C4 纯残段占位 ✓");

// C5: 裸 JSON 正文 → 人面字段提取（message）
assert.strictEqual(
  humanizeInboxBody('{"action":"send","message":"主任务 X 已完成"}'),
  "主任务 X 已完成",
);
console.log("C5 裸 JSON 提取 ✓");

// C6: 裸 JSON 无人面字段 → 原样
const raw = '{"action":"send"}';
assert.strictEqual(humanizeInboxBody(raw), raw);
console.log("C6 无人面字段 JSON 原样 ✓");

// C7: 普通正文 → 不变
assert.strictEqual(humanizeInboxBody("主任务 hello-py-task 已完成"), "主任务 hello-py-task 已完成");
console.log("C7 普通正文不变 ✓");

// C8: 空串 → 空串
assert.strictEqual(humanizeInboxBody(""), "");
console.log("C8 空串 ✓");

// C9: 两条转录（多块）→ 全部标记化
assert.strictEqual(
  humanizeInboxBody("🔧 **a** " + F + " {} " + F + " mid 🔧 **b** " + F + " {} " + F),
  "🔧 工具调用：a mid 🔧 工具调用：b",
);
console.log("C9 多块标记化 ✓");

console.log("inboxHumanize.smoke: 9/9 PASS");
