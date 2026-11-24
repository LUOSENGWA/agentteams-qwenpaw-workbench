// NEW-3（beta9.14）：卡片预览人性化跨面回归冒烟（node 直跑）。
//
// 背景：D8 家族渲染面闭环——DM 卡/群卡预览（lastBodyPreview）= 全预览面
// 共用函数，此前裸显协议 payload / 工具转录（NEW-3 登记实证「* 已处理」
// = 协议哨兵类；本冒烟锁工具转录类 + 裸 JSON 类两实证垃圾类在卡预览面
// 的人性化行为）。
//
// TeamOverviewShared.tsx 模块级 window.QwenPaw.host 访问（宿主执行环境
// 约定），node 环境需 stub globalThis.window 后 import；lastBodyPreview
// 本身纯函数不触碰 React。
// 用法：node scripts/cardPreview.smoke.mjs
import { buildSync } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert";

// 宿主执行环境 stub（模块级 window.QwenPaw.host 访问）
globalThis.window = { QwenPaw: { host: { React: {} } } };

const F = String.fromCharCode(96).repeat(3); // 代码围栏（三反引号）
const tmp = mkdtempSync(path.join(tmpdir(), "cardPreview-smoke-"));
buildSync({
  entryPoints: ["src/components/TeamOverviewShared.tsx"],
  bundle: true,
  format: "esm",
  outfile: path.join(tmp, "shared.mjs"),
  platform: "node",
});
const { lastBodyPreview } = await import(path.join(tmp, "shared.mjs"));

// C1: 普通正文 → 不变
const r1 = lastBodyPreview("主任务 X 已完成，待验收");
assert.strictEqual(r1.text, "主任务 X 已完成，待验收");
assert.strictEqual(r1.marker, null);
console.log("C1 普通正文 ✓");

// C2: 工具转录块 → 紧凑标记（NEW-3 核心面）
const r2 = lastBodyPreview("🔧 **teamharness__message** " + F + ' {"action": "send"} ' + F);
assert.strictEqual(r2.text, "🔧 工具调用：teamharness__message");
console.log("C2 转录块 → 标记 ✓");

// C3: 裸 JSON 正文 → 人面字段提取
const r3 = lastBodyPreview('{"action":"send","message":"任务已完成"}');
assert.strictEqual(r3.text, "任务已完成");
console.log("C3 裸 JSON 提取 ✓");

// C4: 图片文件名 → 媒体标记不变 + 文本不变
const r4 = lastBodyPreview("report.png");
assert.strictEqual(r4.marker, "img");
assert.strictEqual(r4.text, "report.png");
console.log("C4 媒体标记 ✓");

// C5: 长正文 → 72 字截断（72 + 省略号 = 73 字符）
const r5 = lastBodyPreview("a".repeat(100));
assert.strictEqual(r5.text.length, 73);
assert.ok(r5.text.endsWith("…"));
console.log("C5 截断 ✓");

// C6: 空 → null
assert.strictEqual(lastBodyPreview(""), null);
assert.strictEqual(lastBodyPreview(undefined), null);
console.log("C6 空值 ✓");

// C7: 裸 JSON 含媒体文件名 → marker = null（媒体语义 = 正文以扩展名
// 结尾；JSON 正文以 } 结尾 ≠ 文件名 = 语义判定在原始 body 且正确）
const r7 = lastBodyPreview('{"filename":"data.csv","note":"x"}');
assert.strictEqual(r7.marker, null);
console.log("C7 裸 JSON 非文件名标记 ✓");

// C8: 转录整体 → 紧凑标记（无截断：标记短于 72）
const r8 = lastBodyPreview("🔧 **tool** " + F + ' {"x":"' + "y".repeat(200) + '"} ' + F);
assert.strictEqual(r8.text, "🔧 工具调用：tool");
console.log("C8 转录整体 → 标记 ✓");

// C9: 长正文含转录 → 人性化后仍走 72 截断
const r9 = lastBodyPreview("🔧 **tool** " + F + " {} " + F + " 收尾 " + "z".repeat(80));
assert.ok(r9.text.startsWith("🔧 工具调用：tool"));
assert.strictEqual(r9.text.length, 73, "72 + 省略号");
console.log("C9 人性化 + 截断组合 ✓");

console.log("cardPreview.smoke: 9/9 PASS");
