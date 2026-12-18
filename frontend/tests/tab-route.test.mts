// P0-5 四 tab 路由/持久化迁移纯函数单测（node --test；Node 24 原生类型擦除）。
// 运行：cd frontend && node --test tests/tab-route.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  isWbTabKey,
  normalizeManageSection,
  normalizeRightTab,
  resolveTabRoute,
} from "../src/lib/tabRoute.ts";

test("现行顶层 tab key 原样保留（beta9.290 = 5 tab：新增接入/纳管）", () => {
  for (const key of ["home", "projects", "team", "join", "inbox"] as const) {
    assert.deepEqual(resolveTabRoute(key), { tab: key });
  }
});

test("接入/纳管入口/旧 onboarding key 均落 join tab", () => {
  assert.deepEqual(resolveTabRoute("join"), { tab: "join" });
  assert.deepEqual(resolveTabRoute("onboarding"), { tab: "join" });
});

test("旧顶层 board key（beta9.17 持久化残留）= 首页 + 打开任务看板独立页", () => {
  assert.deepEqual(resolveTabRoute("board"), {
    tab: "home",
    openTaskBoard: true,
  });
});

test("旧 chat tab 收敛进项目页（不记忆右栏）", () => {
  assert.deepEqual(resolveTabRoute("chat"), { tab: "projects" });
});

test("旧 workflow/artifacts tab 收敛进项目页并记忆右栏子 tab", () => {
  assert.deepEqual(resolveTabRoute("workflow"), {
    tab: "projects",
    rightTab: "workflow",
  });
  assert.deepEqual(resolveTabRoute("artifacts"), {
    tab: "projects",
    rightTab: "artifacts",
  });
});

test("旧 knowledge/models/selfcheck/settings tab 收敛进管理页并记忆域", () => {
  assert.deepEqual(resolveTabRoute("knowledge"), {
    tab: "team",
    manageSection: "knowledge",
  });
  assert.deepEqual(resolveTabRoute("models"), {
    tab: "team",
    manageSection: "models",
  });
  assert.deepEqual(resolveTabRoute("selfcheck"), {
    tab: "team",
    manageSection: "selfcheck",
  });
  assert.deepEqual(resolveTabRoute("settings"), {
    tab: "team",
    manageSection: "settings",
  });
});

test("旧待决策 tab 落通知页待决策子页", () => {
  assert.deepEqual(resolveTabRoute("attention"), {
    tab: "inbox",
    attentionSubTab: true,
  });
});

test("更早下线 tab（技能中心/运维/审计）落管理页", () => {
  // 技能中心 = 管理页 skills 域深链（beta9.156 起管理页域记忆模式，同 knowledge/models/selfcheck/settings）。
  for (const legacy of ["skill-center", "skills"]) {
    assert.deepEqual(resolveTabRoute(legacy), { tab: "team", manageSection: "skills" });
  }
  // 运维/审计 = 无对应管理域 = 纯落管理页（不记忆域）。
  for (const legacy of ["ops", "audit"]) {
    assert.deepEqual(resolveTabRoute(legacy), { tab: "team" });
  }
});

test("未知/空 key 一律落 home（不白屏）", () => {
  for (const garbage of ["", null, undefined, "nope", "models2", "settings "]) {
    assert.deepEqual(resolveTabRoute(garbage), { tab: "home" });
  }
});

test("key/子状态校验函数", () => {
  assert.equal(isWbTabKey("projects"), true);
  assert.equal(isWbTabKey("join"), true);
  assert.equal(isWbTabKey("chat"), false);
  assert.equal(isWbTabKey(null), false);
  assert.equal(normalizeRightTab("workflow"), "workflow");
  assert.equal(normalizeRightTab("artifacts"), "artifacts");
  assert.equal(normalizeRightTab("bogus"), undefined);
  assert.equal(normalizeManageSection("knowledge"), "knowledge");
  assert.equal(normalizeManageSection("bogus"), undefined);
});
