// formatChatTime 单位自动归一单测（联合回归 OBS-1 = 缺陷：Inbox host
// notifications 把 qwenpaw console created_at（Unix 秒浮点）当毫秒渲染
// 成 1970-01-21「01-21 19:49」；修复 = ts < 1e12 判为秒 ×1000）。
// 直跑：node --experimental-strip-types frontend/tests/util-format-chat-time.test.ts
//（node:assert/strict；util.ts 纯模块无浏览器依赖，直 import）。
import assert from "node:assert/strict";

import { formatChatTime } from "../src/util.ts";

function hm(s: string): string {
  const m = s.match(/(\d{2}:\d{2})$/);
  return m ? m[1] : "";
}

// 1. 0/undefined → 空串
assert.equal(formatChatTime(), "");
assert.equal(formatChatTime(0), "");

// 2. Unix 秒（浮点）= qwenpaw console created_at → 归一毫秒，不再是 01-21
// LIVE 实测事件：1795751444.7943878 s = 2026-11-27T03:50:44Z
const outSec = formatChatTime(1795751444.7943878);
assert.ok(!outSec.includes("01-21"), "不得渲染 1970-01-21: " + outSec);
assert.match(outSec, /^\d{2}:\d{2}$|^\d{2}-\d{2} \d{2}:\d{2}$/);
// TZ 无关断言：与本地 Date 直接构造的 HH:mm 自洽
const d = new Date(1795751444.7943878 * 1000);
const expectedHm =
  String(d.getHours()).padStart(2, "0") + ":" +
  String(d.getMinutes()).padStart(2, "0");
assert.equal(hm(outSec), expectedHm);

// 3. 同一时刻的秒输入 vs Matrix 毫秒输入（≥1e12）→ 输出逐字一致
const ms = Date.UTC(2026, 10, 27, 3, 50, 44);
assert.equal(formatChatTime(ms / 1000), formatChatTime(ms));

// 4. 边界：1e12-1 仍判为秒（×1000 不崩）；1e12 ms = 2001-09-09T01:46:40Z
assert.equal(typeof formatChatTime(999999999999), "string");
assert.ok(formatChatTime(1000000000000).includes("09-09")); // MM-DD 跨天格式 = 2001-09-09

console.log("util-format-chat-time: 4 case groups PASS");
