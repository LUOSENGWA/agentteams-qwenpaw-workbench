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

test("single-click acts immediately and a double-click rolls back the click state", () => {
  const agg = read("src/workflowboard/AggregateTopology.tsx");
  const selection = read("src/workflowboard/useTopologySelection.ts");
  assert.match(agg, /event\.detail >= 2/);
  assert.match(agg, /restoreSelection\(snapshot\.selectedBefore\)/);
  assert.match(agg, /applyNodeClick\(n, false\)/);
  assert.doesNotMatch(agg, /clickTimerRef/);
  assert.match(selection, /const restore = React\.useCallback/);
  const canvas = agg.slice(
    agg.indexOf("const onCanvasClick"),
    agg.indexOf("const openInfoNode"),
  );
  assert.match(canvas, /target\.closest\("button, \.agg-node, \.topo-popover, \.topo-controls"\)/);
});

test("task inspection wraps long content and shows an overview", () => {
  const panels = read("src/workflowboard/panels.tsx");
  assert.match(panels, /width="min\(480px, 100vw\)"/);
  assert.match(panels, /gridTemplateColumns: "minmax\(0, 1fr\)"/);
  assert.match(panels, /whiteSpace: "normal"/);
  assert.match(panels, /tr\("状态历史"\)/);
  assert.match(panels, /tr\("创建者"\)/);
  assert.match(panels, /tr\("概览"\)/);
});
