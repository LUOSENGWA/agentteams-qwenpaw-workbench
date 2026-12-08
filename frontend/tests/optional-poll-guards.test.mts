// optional-poll-guards：可选模块轮询「停车/重武装」+ L2 同步降级 + 管理域深链的
// 源码锚点单测（沿用 p1/r2 先例：readSrc 字符串断言，不触发真实请求/DOM）。
// 运行：cd frontend && node --experimental-strip-types tests/optional-poll-guards.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (rel: string): string =>
  readFileSync(path.join(here, "..", "src", rel), "utf8");

test("首页快捷卡/全局页头：openManageSection 走 requestManageSection 深链", () => {
  const wp = src("WorkbenchPage.tsx");
  const start = wp.indexOf("const openManageSection");
  assert.ok(start > 0, "openManageSection 不存在");
  const block = wp.slice(start, start + 700);
  assert.match(block, /requestManageSection\(section\)/);
  assert.doesNotMatch(block, /setManageSection\(section\);/, "旧 state-only 通道残留");
});

test("HomePage：成功清零失败计数 + 迟到失败门 + 切回重武装", () => {
  const hp = src("components/HomePage.tsx");
  assert.match(hp, /成功即清零失败计数[\s\S]{0,80}sgFailRef\.current = 0;/);
  assert.match(
    hp,
    /if \(!sglangEnabledRef\.current \|\| !sglangAliveRef\.current\) return;[\s\S]{0,80}404/
  );
  assert.match(hp, /homeActivePrevRef[\s\S]{0,500}setSglangStopped\(false\)/);
});

test("OpsPanel：暂停态无条件复位 + opsActive 上升沿重探", () => {
  const op = src("components/OpsPanel.tsx");
  assert.match(op, /无条件放开暂停[\s\S]{0,200}setSglangPaused\(false\);/);
  assert.match(op, /manageTabActive[\s\S]{0,600}setSglangOff\(false\)/);
  assert.match(op, /active: manageTabActive && !sglangOff && !sglangPaused/);
});

test("FilesSection：loadSync 先复位再判 L1 + 弹窗传 syncAvailable", () => {
  const fs2 = src("manage/FilesSection.tsx");
  assert.match(
    fs2,
    /setSt\(null\);\s*\/\/[\s\S]{0,200}if \(!humanName \|\| !data\.hasToken\) return;/
  );
  assert.match(fs2, /syncAvailable=\{!!data\.hasToken\}/);
});

test("SyncSettingsModal：L2 显式降级并禁用立即同步", () => {
  const sm = src("manage/files/SyncSettingsModal.tsx");
  assert.match(sm, /syncAvailable\?: boolean;/);
  assert.match(sm, /!syncAvailable \?/);
  assert.match(sm, /disabled=\{runUnsupported \|\| !syncAvailable\}/);
  assert.match(src("i18n/domains/manage.ts"), /需要 L1 管理员权限，L2 不读取同步状态/);
});

test("RoomChatCore：400 能力信号立即停，404 走失败计数", () => {
  const rc = src("components/RoomChatCore.tsx");
  assert.match(rc, /if \(\/HTTP 400\/\.test\(msg\)\)/);
  assert.doesNotMatch(rc, /\/HTTP 40\[04\]\//, "404 仍被当作能力信号立即停");
});

test("死代码清理：ProjectGroupManager 已删除", () => {
  assert.equal(
    existsSync(path.join(here, "..", "src", "components", "ProjectGroupManager.tsx")),
    false
  );
});
