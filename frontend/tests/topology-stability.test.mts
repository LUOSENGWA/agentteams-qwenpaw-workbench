// Regression guards for the beta9.525 right-rail "endless refresh / flashing
// cards" report (fixed after 9.525).
//
// Live trigger (headed Chromium + classic 15px scrollbars, 1920x1200, project
// rail width 640): AggregateTopology's inline header chrome toggles at
// canvas clientWidth 620. Showing it made the rail's scroll area overflow, the
// scrollbar narrowed the canvas 624→609, which hid the chrome again — canvas
// width oscillated 609↔624 every ~16ms (375 ResizeObserver callbacks and 5444
// topology DOM mutations in 6s). Headless Chromium uses overlay scrollbars
// (width 0), so the earlier idle probes never saw it.
//
// Node cannot reproduce layout/scrollbar feedback, so the guards below pin the
// structural invariants that remove the feedback and the per-parent-render
// graph rebuild; the pure viewport-equality check runs directly.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { sameGraphViewport } from "../src/workflowboard/graphViewport.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string): string => readFileSync(join(root, rel), "utf8");

test("viewport no-op equality ignores equal pans and detects any change", () => {
  assert.equal(
    sameGraphViewport({ zoom: 1, pan: { x: 2, y: 3 } }, { zoom: 1, pan: { x: 2, y: 3 } }),
    true,
  );
  assert.equal(
    sameGraphViewport({ zoom: 1, pan: { x: 2, y: 3 } }, { zoom: 1, pan: { x: 2.1, y: 3 } }),
    false,
  );
  assert.equal(
    sameGraphViewport({ zoom: 1, pan: { x: 2, y: 3 } }, { zoom: 1.01, pan: { x: 2, y: 3 } }),
    false,
  );
});

test("AggregateTopology stable empty defaults survive parent re-renders", () => {
  const src = read("src/workflowboard/AggregateTopology.tsx");
  assert.match(src, /const EMPTY_ORG_GROUPS: \{ id: string; name: string \}\[\] = \[\];/);
  assert.match(src, /const EMPTY_PROJECT_ORDER: string\[\] = \[\];/);
  assert.match(src, /orgGroups = EMPTY_ORG_GROUPS/);
  assert.match(src, /projectOrder = EMPTY_PROJECT_ORDER/);
  // Inline defaults are evaluated on every call and invalidate nodes/layout.
  assert.doesNotMatch(src, /orgGroups = \[\]/);
  assert.doesNotMatch(src, /projectOrder = \[\]/);
});

test("ResizeObserver and fit updates bail out when nothing moved", () => {
  const agg = read("src/workflowboard/AggregateTopology.tsx");
  assert.match(agg, /prev\.w === w && prev\.h === h \? prev : \{ w, h \}/);
  assert.match(agg, /const \{ fitTo, hasUserMoved, resetUserMoved \} = viewport;/);
  const hook = read("src/workflowboard/useGraphViewport.ts");
  assert.match(hook, /if \(sameGraphViewport\(/);
  assert.match(hook, /const viewport = React\.useMemo\(/);
  assert.match(hook, /const hasUserMoved = React\.useCallback\(/);
  assert.match(hook, /const resetUserMoved = React\.useCallback\(/);
});

test("project rail reserves the scrollbar gutter so chrome cannot feed its width", () => {
  const src = read("src/components/ProjectWorkflowPanel.tsx");
  assert.match(src, /scrollbarGutter: "stable"/);
  // Team-scope inputs stay referentially stable across parent renders.
  assert.match(src, /const teamEvents = React\.useMemo\(/);
  assert.match(src, /const teamTopologyOrder = React\.useMemo\(/);
  // A failed service fetch must clear the signature so the next identical
  // successful response is not dropped.
  assert.match(src, /serviceSigRef\.current = "";\s*\n\s*setServiceRows\(null\);/);
});

test("edge flow is declared only while hovered and fx-off gates node motion", () => {
  const flow = read("src/workflowboard/TopologyFlow.tsx");
  assert.doesNotMatch(flow, /animation-play-state: paused/);
  assert.doesNotMatch(flow, /"\.topo-edge-flow \{ animation/);
  assert.match(flow, /:hover \.topo-edge-flow[^"]*\{ animation: topo-edge-flow/);
  assert.match(flow, /html\[data-wb-fx=\\"off\\"\] \.topo-edge-flow \{ animation: none !important; \}/);

  const agg = read("src/workflowboard/AggregateTopology.tsx");
  assert.match(
    agg,
    /html\[data-wb-fx=\\"off\\"\] \.agg-node \{ transition: none !important; animation: none !important; \}/,
  );
});

test("project roots expand one level, while task groups keep the room/task chain", () => {
  const agg = read("src/workflowboard/AggregateTopology.tsx");
  assert.match(agg, /nodes\.get\(p\)\?\.kind !== "project" && expanded\.has\(p\)/);
  assert.match(agg, /const projectParentExpanded =/);
});
