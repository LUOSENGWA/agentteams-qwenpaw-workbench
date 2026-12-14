// DSH entry-config draft helper unit tests (node --test; Node 24 native type
// stripping). Run: cd frontend && node --test tests/dshEntryDraft.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildDshEntryConfig,
  buildDshEntryDraft,
  dshEntryDraftFromConfig,
  filterDshEntryFields,
  parseDshEntryConfigText,
} from "../src/lib/dshEntryDraft.ts";

const entry = {
  id: "agent-loop",
  fields: ["maxParallelToolCalls", "enabled", "label", "agents"],
  types: {
    maxParallelToolCalls: "integer",
    enabled: "boolean",
    label: "string",
    agents: "other",
  },
};

test("buildDshEntryConfig 只输出 entry.fields，旧 patch 隐藏 key 不回传", () => {
  const current = {
    maxParallelToolCalls: 4,
    enabled: true,
    label: "old",
    agents: { mode: "x" },
    "agent-loop.agents": [{ name: "legacy" }],
    hiddenExtra: 1,
  };
  const initial = buildDshEntryDraft(entry, current);
  const built = buildDshEntryConfig(entry, initial, initial, current);
  assert.equal(built.ok, true);
  if (!built.ok) return;
  assert.deepEqual(built.config, {
    maxParallelToolCalls: 4,
    enabled: true,
    label: "old",
    agents: { mode: "x" },
  });
  assert.equal("agent-loop.agents" in built.config, false);
  assert.equal("hiddenExtra" in built.config, false);
});

test("未改动默认值不落盘，显式 null 保持原样", () => {
  const initialEmpty = buildDshEntryDraft(entry, {});
  const builtEmpty = buildDshEntryConfig(entry, initialEmpty, initialEmpty, {});
  assert.equal(builtEmpty.ok, true);
  if (builtEmpty.ok) assert.deepEqual(builtEmpty.config, {});

  const current = { maxParallelToolCalls: null };
  const initialNull = buildDshEntryDraft(entry, current);
  const builtNull = buildDshEntryConfig(entry, initialNull, initialNull, current);
  assert.equal(builtNull.ok, true);
  if (builtNull.ok) assert.deepEqual(builtNull.config, { maxParallelToolCalls: null });
});

test("JSON→Form 应用编辑字段，并保留“删除字段”语义", () => {
  const current = {
    maxParallelToolCalls: 4,
    enabled: true,
    label: "old",
    agents: { a: 1 },
  };
  const initial = buildDshEntryDraft(entry, current);
  const converted = dshEntryDraftFromConfig(entry, {
    maxParallelToolCalls: 8,
    label: "new",
    agents: { a: 2 },
    "agent-loop.agents": [{ name: "unknown" }],
  });
  assert.equal(converted.ok, true);
  if (!converted.ok) return;
  assert.equal(converted.draft.values.maxParallelToolCalls, 8);
  assert.equal(converted.draft.values.label, "new");
  // 文本中缺失的 boolean 字段 = 未设置（不能回退成 false 显式写入）。
  assert.equal(converted.draft.values.enabled, undefined);

  const built = buildDshEntryConfig(entry, converted.draft, initial, current);
  assert.equal(built.ok, true);
  if (!built.ok) return;
  assert.deepEqual(built.config, {
    maxParallelToolCalls: 8,
    label: "new",
    agents: { a: 2 },
  });
  assert.equal("enabled" in built.config, false);
});

test("dshEntryDraftFromConfig 拒绝类型不符的字段", () => {
  assert.deepEqual(
    dshEntryDraftFromConfig(entry, { label: 3 }),
    { ok: false, field: "label" },
  );
  assert.deepEqual(
    dshEntryDraftFromConfig(entry, { enabled: "yes" }),
    { ok: false, field: "enabled" },
  );
});

test("parseDshEntryConfigText 只接受 JSON 对象；filter 裁掉未知 key", () => {
  assert.deepEqual(parseDshEntryConfigText(""), { ok: true, config: {} });
  assert.equal(parseDshEntryConfigText("{bad").ok, false);
  assert.equal(parseDshEntryConfigText("[]").ok, false);
  assert.equal(parseDshEntryConfigText("null").ok, false);

  const parsed = parseDshEntryConfigText(
    JSON.stringify({ label: "x", "agent-loop.agents": [{ name: "legacy" }] }),
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(filterDshEntryFields(entry, parsed.config), { label: "x" });
});
