import assert from "node:assert/strict";
import { test } from "node:test";

import {
  MAX_GRAPH_ZOOM,
  MIN_GRAPH_ZOOM,
  clampGraphZoom,
  fitGraphView,
  normalizeWheelDelta,
  panGraphBy,
  pinchGraphViewport,
  wheelZoomFactor,
  wheelAction,
  isMouseWheelNotch,
  zoomGraphAtPoint,
  type GraphViewport,
} from "../src/workflowboard/graphViewport.ts";

function contentPoint(viewport: GraphViewport, pointer: { x: number; y: number }) {
  return {
    x: (pointer.x - viewport.pan.x) / viewport.zoom,
    y: (pointer.y - viewport.pan.y) / viewport.zoom,
  };
}

test("wheel zoom keeps the content point under the pointer fixed", () => {
  const before: GraphViewport = { zoom: 1.5, pan: { x: 40, y: -20 } };
  const pointer = { x: 300, y: 220 };
  const after = zoomGraphAtPoint(before, 2.1, pointer);
  assert.equal(after.zoom, 2.1);
  const a = contentPoint(before, pointer);
  const b = contentPoint(after, pointer);
  assert.ok(Math.abs(a.x - b.x) < 1e-9);
  assert.ok(Math.abs(a.y - b.y) < 1e-9);
});

test("zoom clamps to the shared bounds and remains anchored", () => {
  const before: GraphViewport = { zoom: 1.2, pan: { x: -80, y: 30 } };
  const pointer = { x: 420, y: 180 };
  const after = zoomGraphAtPoint(before, 0.01, pointer);
  assert.equal(after.zoom, MIN_GRAPH_ZOOM);
  const a = contentPoint(before, pointer);
  const b = contentPoint(after, pointer);
  assert.ok(Math.abs(a.x - b.x) < 1e-9);
  assert.ok(Math.abs(a.y - b.y) < 1e-9);
  assert.equal(clampGraphZoom(999), MAX_GRAPH_ZOOM);
  assert.equal(clampGraphZoom(Number.NaN), 1);
});

test("fit centers a visible graph and can go below the old 0.7 floor", () => {
  const small = fitGraphView(800, 400, { minX: 0, minY: 0, maxX: 100, maxY: 50 });
  assert.equal(small.zoom, 1);
  assert.equal(small.pan.x, 350);
  assert.equal(small.pan.y, 175);

  const tall = fitGraphView(800, 560, { minX: 0, minY: 0, maxX: 200, maxY: 1600 }, 20);
  assert.ok(tall.zoom < 0.7);
  assert.ok(tall.zoom >= MIN_GRAPH_ZOOM);
  const fittedContentHeight = 1600 * tall.zoom;
  assert.ok(fittedContentHeight <= 560 - 40 + 1e-9);
});

test("pinch preserves the content point under the moving midpoint", () => {
  const startViewport: GraphViewport = { zoom: 1, pan: { x: 0, y: 0 } };
  const start = {
    viewport: startViewport,
    midpoint: { x: 100, y: 100 },
    distance: 100,
  };
  const current = { midpoint: { x: 140, y: 90 }, distance: 200 };
  const after = pinchGraphViewport(start, current);
  assert.equal(after.zoom, 2);
  const fromStart = contentPoint(startViewport, start.midpoint);
  const fromMidAfter = contentPoint(after, current.midpoint);
  assert.ok(Math.abs(fromStart.x - fromMidAfter.x) < 1e-9);
  assert.ok(Math.abs(fromStart.y - fromMidAfter.y) < 1e-9);
  assert.equal(pinchGraphViewport(start, { midpoint: current.midpoint, distance: 0 }).zoom, 1);
});

test("wheel normalization and zoom factor stay bounded", () => {
  assert.equal(normalizeWheelDelta(3, 1, 560), 48);
  assert.equal(normalizeWheelDelta(1, 2, 560), 560);
  assert.equal(normalizeWheelDelta(10, 0, 560), 10);
  assert.equal(wheelZoomFactor(0, 0, 560), 1);
  assert.ok(wheelZoomFactor(-1000, 0, 560) <= 1.25);
  assert.ok(wheelZoomFactor(1000, 0, 560) >= 0.8);
  assert.ok(wheelZoomFactor(-100, 0, 560) > 1);
  assert.ok(wheelZoomFactor(100, 0, 560) < 1);
});

test("panning changes only pan coordinates", () => {
  const before: GraphViewport = { zoom: 1.75, pan: { x: 12, y: 34 } };
  assert.deepEqual(panGraphBy(before, -5, 8), {
    zoom: 1.75,
    pan: { x: 7, y: 42 },
  });
});

test("width-fit keeps the cross axis readable and leaves tall content scrollable", () => {
  const v = fitGraphView(300, 420, { minX: 0, minY: 0, maxX: 180, maxY: 1200 }, 24, "width");
  assert.equal(v.zoom, 1);
  assert.equal(v.pan.x, 60);
  assert.equal(v.pan.y, 24);
});

test("height-fit keeps the cross axis readable and leaves wide content scrollable", () => {
  const v = fitGraphView(420, 300, { minX: 0, minY: 0, maxX: 1200, maxY: 200 }, 24, "height");
  assert.equal(v.zoom, 1);
  assert.equal(v.pan.x, 24);
  assert.equal(v.pan.y, 50);
});

test("wheel notch signal: notched mouse wheels only, ambiguous events stay trackpad", () => {
  const e = { ctrlKey: false, metaKey: false, shiftKey: false, deltaX: 0, deltaY: 100 };
  assert.equal(isMouseWheelNotch({ ...e, deltaMode: 1 }), true);
  assert.equal(isMouseWheelNotch({ ...e, wheelDeltaY: -120 }), true);
  assert.equal(isMouseWheelNotch({ ...e, wheelDeltaY: -3 }), false);
  assert.equal(isMouseWheelNotch({ ...e, deltaX: 4 }), false);
  assert.equal(isMouseWheelNotch({ ...e, momentum: true, wheelDeltaY: -120 }), false);
  assert.equal(isMouseWheelNotch(e), false);
});

test("wheel preference only affects a recognized mouse wheel; modifiers and trackpad stay fixed", () => {
  const e = { ctrlKey: false, metaKey: false, shiftKey: false, deltaX: 0, deltaY: 100 };
  const mouse = { ...e, wheelDeltaY: -120 };
  const trackpad = { ...e, deltaY: 8, wheelDeltaY: -8 };
  // The default is the standard mouse-wheel scroll behavior.
  assert.equal(wheelAction(mouse), "pan");
  assert.equal(wheelAction(mouse, "scroll"), "pan");
  assert.equal(wheelAction(mouse, "zoom"), "zoom");
  // A trackpad's two-finger scroll never becomes zoom.
  assert.equal(wheelAction(trackpad, "scroll"), "pan");
  assert.equal(wheelAction(trackpad, "zoom"), "pan");
  // Modifier mappings are fixed in both wheel preferences.
  assert.equal(wheelAction({ ...mouse, ctrlKey: true }, "scroll"), "zoom");
  assert.equal(wheelAction({ ...trackpad, ctrlKey: true }, "scroll"), "zoom");
  assert.equal(wheelAction({ ...mouse, metaKey: true }, "zoom"), "zoom");
  assert.equal(wheelAction({ ...mouse, shiftKey: true }, "scroll"), "pan");
  assert.equal(wheelAction({ ...trackpad, shiftKey: true }, "zoom"), "pan");
  assert.equal(wheelAction({ ...mouse, deltaX: 40, deltaY: 20 }, "zoom"), "pan");
  assert.equal(wheelAction({ ...mouse, momentum: true }, "zoom"), "pan");
});
