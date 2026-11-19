// P0-B item1 — NMH 单题视图 / envelope 归一纯函数单测（node --test；Node 24 原生类型擦除）。
// 运行：cd frontend && node --test tests/nmh-question.test.mts
// 契约：contracts/attention.json nmh（record 级 attention[].nmh）。
import assert from "node:assert/strict";
import { test } from "node:test";

import { buildNmhQuestionView, normalizeNmhEnvelope } from "../src/lib/nmh.ts";

test("normalizeNmhEnvelope：非对象/数组 → null（fail-closed）", () => {
  assert.equal(normalizeNmhEnvelope(null), null);
  assert.equal(normalizeNmhEnvelope(undefined), null);
  assert.equal(normalizeNmhEnvelope("x"), null);
  assert.equal(normalizeNmhEnvelope(42), null);
  assert.equal(normalizeNmhEnvelope([1, 2]), null);
});

test("normalizeNmhEnvelope：字段收编（非法 index/total 丢弃、option 无 label 回退 id、未知字段保留）", () => {
  const e = normalizeNmhEnvelope({
    kind: "nmh_question",
    node: "D3",
    index: 1,
    total: "3",
    phase: "explore",
    options: [
      { id: "a", label: "选项 A" },
      { id: "b" },
      { label: "无 id" },
      "junk",
    ],
    suggested: "a",
    options_echo: ["a", 7, "b"],
    mystery: { deep: true },
  });
  assert.ok(e);
  assert.equal(e.node, "D3");
  assert.equal(e.index, 1);
  assert.equal(e.total, undefined);
  assert.deepEqual(e.options, [{ id: "a", label: "选项 A" }, { id: "b", label: "b" }]);
  assert.equal(e.suggested, "a");
  assert.deepEqual(e.options_echo, ["a", "b"]);
  assert.deepEqual((e as Record<string, unknown>).mystery, { deep: true });
});

test("buildNmhQuestionView：无源 / kind 冲突 → null（fail-closed 不渲染）", () => {
  assert.equal(buildNmhQuestionView({}), null);
  assert.equal(buildNmhQuestionView({ nmh: null }), null);
  assert.equal(buildNmhQuestionView({ nmh: { kind: "other_kind", question: "q" } }), null);
  assert.equal(buildNmhQuestionView({ nmh: { kind: "nmh_question" } }), null);
});

test("buildNmhQuestionView：顶层优先、envelope 嵌套别名兜底", () => {
  const v = buildNmhQuestionView({
    question: "顶层题面？",
    options: [{ id: "t", label: "顶层选项" }],
    suggested: "t",
    expires_at: "2026-01-01T00:00:00Z",
    nmh: {
      kind: "nmh_question",
      node: "D1",
      index: 2,
      total: 5,
      phase: "explore",
      question: "嵌套题面？",
      options: [{ id: "n", label: "嵌套选项" }],
      suggested: "n",
      expires_at: "2026-02-02T00:00:00Z",
    },
  });
  assert.ok(v);
  assert.equal(v.question, "顶层题面？");
  assert.deepEqual(v.options, [{ id: "t", label: "顶层选项" }]);
  assert.equal(v.suggested, "t");
  assert.equal(v.expiresAt, "2026-01-01T00:00:00Z");
  assert.equal(v.node, "D1");
  assert.equal(v.index, 2);
  assert.equal(v.total, 5);
  assert.equal(v.terminal, false);

  const v2 = buildNmhQuestionView({
    nmh: {
      kind: "nmh_question",
      index: 1,
      total: 1,
      question: "嵌套题面？",
      options: [{ id: "n", label: "嵌套选项" }],
      suggested: "n",
      expires_at: "2026-02-02T00:00:00Z",
    },
  });
  assert.ok(v2);
  assert.equal(v2.question, "嵌套题面？");
  assert.deepEqual(v2.options, [{ id: "n", label: "嵌套选项" }]);
  assert.equal(v2.suggested, "n");
  assert.equal(v2.expiresAt, "2026-02-02T00:00:00Z");
});

test("buildNmhQuestionView：终局判定（phase=lock 或 index>=total）", () => {
  const lock = buildNmhQuestionView({ nmh: { kind: "nmh_question", phase: "lock", question: "q" } });
  assert.ok(lock);
  assert.equal(lock.terminal, true);
  const idx = buildNmhQuestionView({ nmh: { kind: "nmh_question", index: 3, total: 3, question: "q" } });
  assert.ok(idx);
  assert.equal(idx.terminal, true);
  const mid = buildNmhQuestionView({ nmh: { kind: "nmh_question", index: 2, total: 3, question: "q" } });
  assert.ok(mid);
  assert.equal(mid.terminal, false);
});
