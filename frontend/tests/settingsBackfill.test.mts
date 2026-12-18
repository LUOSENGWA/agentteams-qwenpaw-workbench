// 设置页配置回填键单测（node --test；Node 24 原生类型擦除）。
import assert from "node:assert/strict";
import { test } from "node:test";

import { settingsBackfillKey } from "../src/lib/settingsBackfill.ts";

const base = {
  matrix: { user_id: "@luo:hs" },
  entry_url: "http://192.168.54.107:6867",
  entry_url_wan: "https://dash.example.com:7113",
  address_mode: "wan",
  admin_username: "luo",
  config_schema: "single",
  entry_auth_lan: null,
  entry_auth_wan: { type: "basic", username: "luo" },
};

test("相同配置 → 相同回填键", () => {
  assert.equal(settingsBackfillKey(base), settingsBackfillKey({ ...base }));
  assert.equal(settingsBackfillKey(null), "");
});

test("账号 / 服务器 / 地址模式 / 认证方式任一变化 → 键变化", () => {
  const k = settingsBackfillKey(base);
  assert.notEqual(k, settingsBackfillKey({ ...base, admin_username: "admin" }));
  assert.notEqual(k, settingsBackfillKey({ ...base, matrix: { user_id: "@admin:hs" } }));
  assert.notEqual(k, settingsBackfillKey({ ...base, entry_url: "http://127.0.0.1:18080" }));
  assert.notEqual(k, settingsBackfillKey({ ...base, entry_url_wan: "" }));
  assert.notEqual(k, settingsBackfillKey({ ...base, address_mode: "auto" }));
  assert.notEqual(
    k,
    settingsBackfillKey({
      ...base,
      entry_auth_wan: { type: "bearer", username: "luo" },
    }),
  );
  assert.notEqual(
    k,
    settingsBackfillKey({ ...base, entry_auth_lan: { type: "basic", username: "gate" } }),
  );
});
