// humanizeInboxBody 审批模板紧凑化单测（.275：Inbox 审批卡此前裸渲染
// {a.body}，worker tool-guard 审批消息 = 固定 markdown 模板 → 用户可见
// 字面 ** 星号与 ``` 围栏；修复 = 渲染层紧凑单行，先例 D8 beta9.13）。
// 直跑：node --experimental-strip-types frontend/tests/inbox-humanize-approval.test.ts
//（node:assert/strict；util.ts 纯模块无浏览器依赖，直 import）。
import assert from "node:assert/strict";

import { humanizeInboxBody } from "../src/util.ts";

// 活体审批消息模板（/room-approvals 2026-12-14 取证，event
// $-oiSjl56ybGEg_4JTB_dVEBkBmfU55VEvpELx0dCMO8，Bash HIGH 样例）。
const LIVE_BODY = [
  "🛡️ **Approval Required**",
  "",
  "• **Tool**: `Bash`",
  "• **Severity**: 🔴 HIGH",
  "• **Findings**: 1",
  "",
  "**Risk Details:**",
  "- [HIGH] Shell command contains 'rm' which may cause data loss",
  "",
  "**Parameters:**",
  "```json",
  '{',
  '  "command": "rm -rf /tmp/x"',
  "}",
  "```",
].join("\n");

// 1. 完整活体模板 → 紧凑单行（Tool + Severity + 首条风险发现；
//    无字面 **、无 ``` 围栏、无 Parameters 泄漏）
const r1 = humanizeInboxBody(LIVE_BODY);
assert.equal(
  r1,
  "🛡️ 审批请求：Bash · 🔴 HIGH — Shell command contains 'rm' which may cause data loss",
);
assert.ok(!r1.includes("**"), "不得含字面 **");
assert.ok(!r1.includes("```"), "不得含代码围栏");
assert.ok(!r1.includes("Parameters"), "不得含 Parameters 段");

// 2. 无 Risk Details 的审批模板（仅 Tool/Severity/Findings）→
//    紧凑行止于 Severity
const NO_RISK = [
  "🛡️ **Approval Required**",
  "",
  "• **Tool**: `ReadFile`",
  "• **Severity**: 🟡 MEDIUM",
  "• **Findings**: 0",
].join("\n");
assert.equal(
  humanizeInboxBody(NO_RISK),
  "🛡️ 审批请求：ReadFile · 🟡 MEDIUM",
);

// 3. 模板残缺（只有 🛡️ 标记 + Approval Required 字样，无项目符号）→
//    降级行不崩
const DEGRADED = humanizeInboxBody(
  "🛡️ **Approval Required**（tool guard 输出异常）",
);
assert.equal(DEGRADED, "🛡️ 审批请求");

// 4. 宿主通知事件 body = 「sender：🛡️ …」前缀形态（活体取证：
//    Notification Center 宿主事件「🛡️ 工具审批请求」条目 body =
//    「manager：🛡️ **Approval Required**\n\n• **Tool**: …」）→
//    gate 用 includes（非 startsWith）命中 → 紧凑化
const SENDER_PREFIXED = "manager：" + LIVE_BODY;
assert.equal(
  humanizeInboxBody(SENDER_PREFIXED),
  "🛡️ 审批请求：Bash · 🔴 HIGH — Shell command contains 'rm' which may cause data loss",
);

// 5. 旧版「⏳ Waiting for approval」形态 = 不命中审批 gate → 原样
const LEGACY = "⏳ Waiting for approval of tool call `Bash`…";
assert.equal(humanizeInboxBody(LEGACY), LEGACY);

// 6. 普通文本（非审批、非 🔧、非 JSON）→ 原样
const PLAIN = "hello from worker";
assert.equal(humanizeInboxBody(PLAIN), PLAIN);

// 7. 回归：既有 ① 🔧 工具调用转录块紧凑化分支不受影响
const TOOL_CALL =
  '🔧 **execute** ```json\n{"cmd": "ls"}\n``` 已执行';
assert.equal(humanizeInboxBody(TOOL_CALL), "🔧 工具调用：execute 已执行");

// 8. 回归：既有 ③ 纯裸 JSON 正文 → 人面字段提取
const RAW_JSON = '{"message": "构建完成"}';
assert.equal(humanizeInboxBody(RAW_JSON), "构建完成");

// 9. 回归：空输入 → 空串
assert.equal(humanizeInboxBody(""), "");

console.log("inbox-humanize-approval: 12 assertions ok");
