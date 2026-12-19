import test from "node:test";
import assert from "node:assert/strict";
import {
  DSH_FEATURE_GROUPS,
  dshFeatureEntryMeta,
} from "../src/lib/dshFeatureMeta.ts";

test("DSH native model group exposes advanced backend entries only", () => {
  const group = DSH_FEATURE_GROUPS.find((g) => g.title === "DSH 原生模型（高级）");
  assert.ok(group);
  assert.deepEqual(
    group.entries.map((e) => e.id),
    ["llm-deepseek", "llm-pi-ai"],
  );
  assert.equal(dshFeatureEntryMeta("llm-deepseek")?.primary?.includes("retryPolicy"), true);
  assert.equal(dshFeatureEntryMeta("llm-pi-ai")?.primary?.includes("providers"), true);
  assert.equal(dshFeatureEntryMeta("agent-default-model"), undefined);
  assert.equal(dshFeatureEntryMeta("session-title-llm"), undefined);
});
