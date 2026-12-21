import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string): string => readFileSync(join(root, rel), "utf8");

test("desktop topology keeps hover information and gates click-card fallback", () => {
  const agg = read("src/workflowboard/AggregateTopology.tsx");
  assert.match(agg, /hasFinePointer && hoverId/);
  assert.doesNotMatch(agg, /hoverId !== selected/);
  assert.match(agg, /\(touchOnly \|\| keyboardInfo\) && selectedNode/);
  assert.match(agg, /kindStatusOf\(hn\)/);
  assert.match(agg, /doubleClickHint\(hn\)/);
});

test("node card does not duplicate the custom hover card with a native title", () => {
  const card = read("src/workflowboard/AggregateNodeCard.tsx");
  assert.doesNotMatch(card, /title=\{fullTitle\}/);
  assert.match(card, /aria-label=\{fullTitle\}/);
});

test("node details use the shared richer drawer and clickable hierarchy", () => {
  const agg = read("src/workflowboard/AggregateTopology.tsx");
  const drawer = read("src/workflowboard/AggNodeInfoDrawer.tsx");
  assert.match(agg, /<AggNodeInfoDrawer/);
  assert.match(agg, /onOpenNode=\{openInfoNode\}/);
  assert.match(drawer, /aggregateNodeTaskNodes\(node, nodes\)/);
  assert.match(drawer, /状态分布/);
  assert.match(drawer, /直接下级/);
  assert.match(drawer, /技术信息/);
});

test("task inspection keeps the owning project visible", () => {
  const panels = read("src/workflowboard/panels.tsx");
  assert.match(panels, /\{tr\("所属项目"\)\}: \{ev\.title \|\| ev\.runId\}/);
});
