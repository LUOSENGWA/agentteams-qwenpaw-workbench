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

const metaEntry = {
  id: "tool-subagent",
  fields: ["approval", "maxDepth", "providers", "flag"],
  types: {
    approval: "string",
    maxDepth: "integer",
    providers: "object",
    flag: "boolean",
  },
  defaults: { approval: "ask" },
  required: ["approval"],
  field_meta: {
    approval: {
      type: "string",
      enum: ["ask", "never"],
      required: true,
      default: "ask",
    },
    maxDepth: {
      type: "integer",
      nullable: true,
      minimum: 0,
      maximum: 100,
      union: [
        { type: "integer", minimum: 0, maximum: 100 },
        { type: "string", const: "provider-managed" },
      ],
    },
    providers: {
      type: "object",
      properties: {
        openai: { type: "string", enum: ["openai-completions", "openai-responses"] },
      },
    },
    flag: { type: "boolean", nullable: true },
  },
};

test("field_meta enum/union/nullable values round-trip without type loss", () => {
  const current = {
    approval: "never",
    maxDepth: "provider-managed",
    providers: { openai: "openai-completions" },
    flag: null,
  };
  const initial = buildDshEntryDraft(metaEntry, current);
  assert.equal(initial.values.approval, "never");
  assert.equal(initial.values.maxDepth, "provider-managed");
  assert.equal(initial.values.flag, null);
  assert.match(initial.json.providers, /"openai-completions"/);
  const built = buildDshEntryConfig(metaEntry, initial, initial, current);
  assert.equal(built.ok, true);
  if (!built.ok) return;
  assert.deepEqual(built.config, current);
});

test("required fields with a schema default are written even when untouched", () => {
  const initial = buildDshEntryDraft(metaEntry, {});
  assert.equal(initial.values.approval, "ask");
  const built = buildDshEntryConfig(metaEntry, initial, initial, {});
  assert.equal(built.ok, true);
  if (!built.ok) return;
  assert.deepEqual(built.config, { approval: "ask" });
});

test("JSON->Form preserves explicit null and nullable draft semantics", () => {
  const converted = dshEntryDraftFromConfig(metaEntry, {
    approval: "ask",
    maxDepth: null,
    providers: { openai: "openai-responses" },
    flag: null,
  });
  assert.equal(converted.ok, true);
  if (!converted.ok) return;
  assert.equal(converted.draft.values.maxDepth, null);
  assert.equal(converted.draft.values.flag, null);
  assert.match(converted.draft.json.providers, /"openai-responses"/);
  const built = buildDshEntryConfig(
    metaEntry,
    converted.draft,
    buildDshEntryDraft(metaEntry, {}),
    {},
  );
  assert.equal(built.ok, true);
  if (built.ok) {
    assert.equal(built.config.maxDepth, null);
    assert.equal(built.config.flag, null);
    assert.deepEqual(built.config.providers, { openai: "openai-responses" });
  }
});
