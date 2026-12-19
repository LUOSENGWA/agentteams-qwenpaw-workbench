import test from "node:test";
import assert from "node:assert/strict";
import {
  compactReminderOptionLabel,
  isAssistantReminderForUser,
  parseAssistantReminder,
} from "../src/lib/assistantReminder.ts";
import { parseOptions } from "../src/pending/parse.ts";

test("assistant reminder marker parses safe fields and filters invalid values", () => {
  const marker = parseAssistantReminder({
    kind: "daily_digest",
    recipient: "@alice:test",
    requestId: "r1",
    title: "DSH Lab",
  });
  assert.deepEqual(marker, {
    kind: "daily_digest",
    recipient: "@alice:test",
    requestId: "r1",
    title: "DSH Lab",
  });
  assert.equal(parseAssistantReminder(null), undefined);
  assert.equal(parseAssistantReminder([]), undefined);
  assert.equal(parseAssistantReminder({ kind: 1, recipient: 2 }), undefined);
});

test("assistant reminder options and user match", () => {
  const body = "分析结果\n\n接下来如何处理？\n1. **重新提交**（推荐）\n2. **交给 Admin**\n3. **暂时搁置**";
  const options = parseOptions(body);
  assert.deepEqual(options?.map((o) => o.id), ["1", "2", "3"]);
  assert.equal(options?.[0].label, "重新提交（推荐）");
  assert.equal(isAssistantReminderForUser({ recipient: "@alice:test" }, "@alice:test"), true);
  assert.equal(isAssistantReminderForUser({ recipient: "@alice:test" }, "@bob:test"), false);
  assert.equal(isAssistantReminderForUser({ recipient: "@alice:test" }, ""), false);
});

test("compactReminderOptionLabel keeps the lead clause and full text for title", () => {
  assert.equal(compactReminderOptionLabel("暂时搁置"), "暂时搁置");
  assert.equal(
    compactReminderOptionLabel("通过 QP002 向导再重提交一次（推荐）：新源事件形成全新 fence 范围"),
    "通过 QP002 向导再重提交一次（推荐）",
  );
  assert.equal(compactReminderOptionLabel("x".repeat(80)).endsWith("…"), true);
});
