// 会话上下文用量纯逻辑（Controller 1.3.0 / Dashboard #390）单测。
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CONTEXT_RING_COLOR,
  compactContextTokens,
  contextNeedsPoll,
  contextPercentLabel,
  contextRatio,
  contextRingColor,
  contextStatusKey,
  parseManagerIdentities,
  pickRoomAgents,
  shouldRetryUnavailableContext,
} from "../src/lib/chatContext.ts";

test("contextRatio: 已用/窗口；缺失或非法 → null", () => {
  assert.equal(contextRatio({ used_tokens: 50, window_tokens: 200 }), 0.25);
  assert.equal(contextRatio({ used_tokens: 0, window_tokens: 100 }), 0);
  assert.equal(contextRatio({ used_tokens: 10 }), null);
  assert.equal(contextRatio({ used_tokens: 10, window_tokens: 0 }), null);
  assert.equal(contextRatio({ used_tokens: -1, window_tokens: 10 }), null);
  assert.equal(contextRatio(null), null);
});

test("context 紧凑显示：K/M 与 <0.1% 边界", () => {
  assert.equal(compactContextTokens(0), "0");
  assert.equal(compactContextTokens(999), "999");
  assert.equal(compactContextTokens(1000), "1K");
  assert.equal(compactContextTokens(21147), "21.1K");
  assert.equal(compactContextTokens(258400), "258.4K");
  assert.equal(compactContextTokens(1048576), "1.05M");
  assert.equal(contextPercentLabel(0), "0%");
  assert.equal(contextPercentLabel(0.02), "2%");
  assert.equal(contextPercentLabel(0.21147), "21.1%");
  assert.equal(contextPercentLabel(0.0005), "<0.1%");
  assert.equal(contextPercentLabel(null), "");
});

test("回复后晚到快照判断：只认无错误的 unavailable 行", () => {
  assert.equal(
    shouldRetryUnavailableContext([
      { usage: { status: "ready", used_tokens: 10, window_tokens: 100 } },
      { usage: { status: "unavailable" } },
    ]),
    true,
  );
  assert.equal(
    shouldRetryUnavailableContext([
      { usage: { status: "unavailable" }, error: "HTTP 503" },
      { usage: { status: "ready", used_tokens: 10, window_tokens: 100 } },
    ]),
    false,
  );
  assert.equal(shouldRetryUnavailableContext([]), false);
});

test("contextRingColor: 50/65/80 阈值不取整", () => {
  assert.equal(contextRingColor(null), CONTEXT_RING_COLOR.unknown);
  assert.equal(contextRingColor(0.4999), CONTEXT_RING_COLOR.green);
  assert.equal(contextRingColor(0.5), CONTEXT_RING_COLOR.yellow);
  assert.equal(contextRingColor(0.6499), CONTEXT_RING_COLOR.yellow);
  assert.equal(contextRingColor(0.65), CONTEXT_RING_COLOR.orange);
  assert.equal(contextRingColor(0.7999), CONTEXT_RING_COLOR.orange);
  assert.equal(contextRingColor(0.8), CONTEXT_RING_COLOR.red);
  assert.equal(contextRingColor(1.2), CONTEXT_RING_COLOR.red);
});

test("contextNeedsPoll: 仅 pending/进行中相位轮询", () => {
  for (const s of ["queued", "compacting", "busy"]) {
    assert.equal(contextNeedsPoll(s), true, s);
  }
  for (const s of ["ready", "failed", "unsupported", "unavailable", "", undefined]) {
    assert.equal(contextNeedsPoll(s), false, String(s));
  }
});

test("contextStatusKey: 已知状态映射到 i18n 源键", () => {
  assert.equal(contextStatusKey("ready"), "可用");
  assert.equal(contextStatusKey("busy"), "本轮繁忙（可排队）");
  assert.equal(contextStatusKey("queued"), "已排队");
  assert.equal(contextStatusKey("compacting"), "压缩中");
  assert.equal(contextStatusKey("failed"), "压缩失败");
  assert.equal(contextStatusKey("unsupported"), "不支持");
  assert.equal(contextStatusKey("unavailable"), "不可用");
  assert.equal(contextStatusKey("whatever"), "whatever");
  assert.equal(contextStatusKey(undefined), "加载中…");
});

test("pickRoomAgents: 身份清单 ∩ 房间成员，去重保序", () => {
  const ids = [
    { id: "@a:hs", name: "a" },
    { id: "@b:hs", name: "b" },
    { id: "@a:hs", name: "a2" },
    { id: "@c:hs", name: "c" },
  ];
  const picked = pickRoomAgents(ids, new Set(["@b:hs", "@a:hs", "@admin:hs"]));
  assert.deepEqual(
    picked.map((x) => x.id),
    ["@a:hs", "@b:hs"],
  );
  assert.deepEqual(pickRoomAgents(ids, ["@c:hs"]).map((x) => x.id), ["@c:hs"]);
});

test("parseManagerIdentities: 数组 / {managers} 两种形态", () => {
  assert.deepEqual(
    parseManagerIdentities({
      managers: [{ name: "default", matrixUserID: "@manager:hs" }],
    }),
    [{ id: "@manager:hs", name: "default" }],
  );
  assert.deepEqual(
    parseManagerIdentities([{ name: "m2", matrixUserId: "@m2:hs" }]),
    [{ id: "@m2:hs", name: "m2" }],
  );
  assert.deepEqual(parseManagerIdentities({ managers: [{ name: "x" }] }), []);
  assert.deepEqual(parseManagerIdentities(null), []);
});
