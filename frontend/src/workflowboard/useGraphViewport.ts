import type * as ReactNS from "react";
import {
  clampGraphZoom,
  fitGraphView,
  normalizeWheelDelta,
  panGraphBy,
  sameGraphViewport,
  wheelZoomFactor,
  wheelAction,
  zoomGraphAtPoint,
  type GraphBounds,
  type GraphFitAxis,
  type GraphPoint,
  type GraphViewport,
} from "./graphViewport";

const host = window.QwenPaw.host;
const React = host.React;

type PointerEntry = {
  pointerType: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  startViewport: GraphViewport;
};

type Gesture = {
  mode: "idle" | "pan" | "pinch";
  panPointerId: number;
  moved: boolean;
};

type Pinch = {
  pointerIds: [number, number];
  viewport: GraphViewport;
  midpoint: GraphPoint;
  distance: number;
  /** Semantic zoom pivot; a focused node center or the raw midpoint. */
  focusPoint: GraphPoint;
  focusSource: "pointer" | "node";
};

export interface UseGraphViewportOptions {
  viewportRef: { current: HTMLDivElement | null };
  /** Reattach the native wheel listener when an async canvas appears. */
  attachKey?: string | number;
  fitPadding?: number;
  /** Coarse pointers should not shrink cards below touch size for a "fit all". */
  minFitZoom?: number;
  getFitBounds?: () => GraphBounds | null;
  onEscape?: () => void;
  minZoom?: number;
  maxZoom?: number;
  /** `scroll` = wheel scrolls; `zoom` = mouse wheel zooms. Trackpad gestures
   * always pan/pinch regardless of this preference. */
  wheelMode?: "zoom" | "scroll";
  /** Optional object focus for zoom gestures. Return a screen-space pivot (for
   * example a node center) to zoom about instead of the raw pointer/midpoint. */
  resolveZoomAnchor?: (
    pointer: GraphPoint,
    gesture: "wheel" | "pinch",
    viewport: GraphViewport,
  ) => GraphPoint | null;
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return Boolean(
    el.closest("button,a,input,textarea,select,[role='button'],[contenteditable='true']"),
  );
}

export function useGraphViewport(options: UseGraphViewportOptions) {
  const { viewportRef, attachKey, getFitBounds, onEscape } = options;
  const fitPadding = options.fitPadding ?? 24;
  const minFitZoom = Math.max(0, options.minFitZoom ?? 0);
  const minZoom = options.minZoom ?? 0.25;
  const maxZoom = options.maxZoom ?? 2.5;
  const wheelMode = options.wheelMode ?? "scroll";
  const resolveZoomAnchorRef = React.useRef(options.resolveZoomAnchor);
  resolveZoomAnchorRef.current = options.resolveZoomAnchor;
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState<GraphPoint>({ x: 0, y: 0 });
  const [panning, setPanning] = React.useState(false);
  const zoomRef = React.useRef(1);
  zoomRef.current = zoom;
  const panRef = React.useRef<GraphPoint>({ x: 0, y: 0 });
  panRef.current = pan;
  const pointersRef = React.useRef<Map<number, PointerEntry>>(new Map());
  const gestureRef = React.useRef<Gesture>({ mode: "idle", panPointerId: -1, moved: false });
  const pinchRef = React.useRef<Pinch | null>(null);
  // Last zoom gesture focus (canvas-local CSS px). A wheel/pinch may resolve
  // to a node centre (resolveZoomAnchor); otherwise it is the raw pointer or
  // pinch midpoint. Semantic detail switches use the same focus object, so the
  // camera zoom and the tier re-layout cannot disagree about what is anchored.
  const lastZoomAnchorRef = React.useRef<{
    x: number;
    y: number;
    ts: number;
    /** Pointer/pinch anchors are the user's literal zoom focus; node anchors
     * come from the object-focus resolver; center anchors come from buttons or
     * keyboard and may defer to an explicit selection. */
    source: "pointer" | "pinch" | "node" | "center";
  } | null>(null);
  const userMovedRef = React.useRef(false);
  const suppressClickRef = React.useRef(false);
  const suppressTimerRef = React.useRef<number | null>(null);

  const currentViewport = React.useCallback(
    (): GraphViewport => ({ zoom: zoomRef.current, pan: panRef.current }),
    [],
  );

  const applyViewport = React.useCallback((next: GraphViewport, byUser = true) => {
    const z = Math.min(maxZoom, Math.max(minZoom, clampGraphZoom(next.zoom)));
    if (byUser) userMovedRef.current = true;
    // A fit/render may recompute the exact viewport that is already in state.
    // Applying it would allocate a new pan object and re-render for nothing.
    if (sameGraphViewport({ zoom: zoomRef.current, pan: panRef.current }, { zoom: z, pan: next.pan })) {
      return;
    }
    zoomRef.current = z;
    panRef.current = next.pan;
    setZoom(z);
    setPan(next.pan);
  }, [maxZoom, minZoom]);

  const viewportMetrics = React.useCallback(() => {
    const el = viewportRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      el,
      left: rect.left + el.clientLeft,
      top: rect.top + el.clientTop,
      width: el.clientWidth,
      height: el.clientHeight,
    };
  }, [viewportRef]);

  const toLocalPoint = React.useCallback((clientX: number, clientY: number): GraphPoint => {
    const metrics = viewportMetrics();
    return {
      x: clientX - (metrics?.left ?? 0),
      y: clientY - (metrics?.top ?? 0),
    };
  }, [viewportMetrics]);

  const suppressNextClick = React.useCallback(() => {
    suppressClickRef.current = true;
    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, 120);
  }, []);

  const releasePointerCapture = React.useCallback((pointerId: number) => {
    const el = viewportRef.current;
    if (!el) return;
    try {
      if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
    } catch {
      /* pointer already released */
    }
  }, [viewportRef]);

  const captureAllPointers = React.useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    pointersRef.current.forEach((_entry, id) => {
      try {
        if (!el.hasPointerCapture(id)) el.setPointerCapture(id);
      } catch {
        /* pointer can disappear between events */
      }
    });
  }, [viewportRef]);

  const resetGesture = React.useCallback((release = true, quiet = false) => {
    if (release) {
      pointersRef.current.forEach((_entry, id) => releasePointerCapture(id));
    }
    pointersRef.current.clear();
    pinchRef.current = null;
    gestureRef.current = { mode: "idle", panPointerId: -1, moved: false };
    if (!quiet) setPanning(false);
  }, [releasePointerCapture]);

  const startPinch = React.useCallback(() => {
    if (pointersRef.current.size < 2) return;
    const entries = Array.from(pointersRef.current.entries()).slice(0, 2);
    const [idA, a] = entries[0];
    const [idB, b] = entries[1];
    const midA = toLocalPoint(a.x, a.y);
    const midB = toLocalPoint(b.x, b.y);
    const distance = Math.hypot(midA.x - midB.x, midA.y - midB.y);
    const midpoint = { x: (midA.x + midB.x) / 2, y: (midA.y + midB.y) / 2 };
    const viewport = currentViewport();
    const resolved = resolveZoomAnchorRef.current?.(midpoint, "pinch", viewport) ?? null;
    const focusPoint = resolved ?? midpoint;
    const focusSource = resolved ? "node" : "pointer";
    pinchRef.current = {
      pointerIds: [idA, idB],
      viewport,
      midpoint,
      distance,
      focusPoint,
      focusSource,
    };
    lastZoomAnchorRef.current = { ...focusPoint, ts: performance.now(), source: focusSource };
    gestureRef.current = { mode: "pinch", panPointerId: -1, moved: false };
  }, [currentViewport, toLocalPoint]);

  const finishGesture = React.useCallback((suppressClick: boolean) => {
    if (suppressClick) suppressNextClick();
    gestureRef.current = { mode: "idle", panPointerId: -1, moved: false };
    pinchRef.current = null;
    setPanning(false);
  }, [suppressNextClick]);

  const fitTo = React.useCallback((bounds: GraphBounds | null | undefined, opts?: { interactive?: boolean; padding?: number; axis?: GraphFitAxis }) => {
    if (!bounds) return;
    const metrics = viewportMetrics();
    if (!metrics || metrics.width <= 0 || metrics.height <= 0) return;
    const pad = opts?.padding ?? fitPadding;
    let next = fitGraphView(metrics.width, metrics.height, bounds, pad, opts?.axis ?? "both");
    if (minFitZoom > 0 && next.zoom < minFitZoom) {
      const zoom = Math.min(maxZoom, Math.max(minZoom, minFitZoom));
      const contentW = Math.max(1, bounds.maxX - bounds.minX);
      const contentH = Math.max(1, bounds.maxY - bounds.minY);
      next = {
        zoom,
        pan: {
          x: (metrics.width - contentW * zoom) / 2 - bounds.minX * zoom,
          y: (metrics.height - contentH * zoom) / 2 - bounds.minY * zoom,
        },
      };
    }
    lastZoomAnchorRef.current = null;
    applyViewport(next, opts?.interactive !== false);
  }, [applyViewport, fitPadding, maxZoom, minFitZoom, minZoom, viewportMetrics]);

  const zoomBy = React.useCallback((factor: number, opts?: { interactive?: boolean; at?: GraphPoint }) => {
    const metrics = viewportMetrics();
    const point = opts?.at ?? (metrics ? { x: metrics.width / 2, y: metrics.height / 2 } : { x: 0, y: 0 });
    const next = zoomGraphAtPoint(currentViewport(), currentViewport().zoom * factor, point);
    lastZoomAnchorRef.current = { ...point, ts: performance.now(), source: "center" };
    applyViewport(next, opts?.interactive !== false);
  }, [applyViewport, currentViewport, viewportMetrics]);

  const reset = React.useCallback(() => {
    lastZoomAnchorRef.current = null;
    applyViewport({ zoom: 1, pan: { x: 0, y: 0 } }, true);
  }, [applyViewport]);
  const setViewport = React.useCallback((next: GraphViewport) => {
    applyViewport(next, false);
  }, [applyViewport]);

  const ensureContentBoxVisible = React.useCallback((box: GraphBounds, margin = 24) => {
    const metrics = viewportMetrics();
    if (!metrics) return;
    const z = zoomRef.current;
    const p = panRef.current;
    const left = p.x + box.minX * z;
    const top = p.y + box.minY * z;
    const right = p.x + box.maxX * z;
    const bottom = p.y + box.maxY * z;
    let dx = 0;
    let dy = 0;
    if (right - left > metrics.width - margin * 2) {
      dx = metrics.width / 2 - (left + right) / 2;
    } else if (left < margin) {
      dx = margin - left;
    } else if (right > metrics.width - margin) {
      dx = metrics.width - margin - right;
    }
    if (bottom - top > metrics.height - margin * 2) {
      dy = metrics.height / 2 - (top + bottom) / 2;
    } else if (top < margin) {
      dy = margin - top;
    } else if (bottom > metrics.height - margin) {
      dy = metrics.height - margin - bottom;
    }
    if (dx || dy) applyViewport(panGraphBy({ zoom: z, pan: p }, dx, dy), false);
  }, [applyViewport, viewportMetrics]);

  const onWheel = React.useCallback((e: WheelEvent) => {
    const metrics = viewportMetrics();
    if (!metrics) return;
    e.preventDefault();
    if (wheelAction(e, wheelMode) === "zoom") {
      const factor = wheelZoomFactor(e.deltaY, e.deltaMode, metrics.height);
      if (Math.abs(factor - 1) < 1e-6) return;
      const pointer = {
        x: e.clientX - metrics.left,
        y: e.clientY - metrics.top,
      };
      const viewport = currentViewport();
      const resolved = resolveZoomAnchorRef.current?.(pointer, "wheel", viewport) ?? null;
      const anchor = resolved ?? pointer;
      lastZoomAnchorRef.current = {
        ...anchor,
        ts: performance.now(),
        source: resolved ? "node" : "pointer",
      };
      applyViewport(zoomGraphAtPoint(viewport, viewport.zoom * factor, anchor), true);
      return;
    }
    let dx = normalizeWheelDelta(e.deltaX, e.deltaMode, metrics.height);
    let dy = normalizeWheelDelta(e.deltaY, e.deltaMode, metrics.height);
    if (e.shiftKey && Math.abs(dx) < 0.01) {
      dx = dy;
      dy = 0;
    }
    if (dx || dy) applyViewport(panGraphBy(currentViewport(), -dx, -dy), true);
  }, [applyViewport, currentViewport, viewportMetrics, wheelMode]);

  React.useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [attachKey, onWheel, viewportRef]);

  React.useEffect(() => {
    const cancel = () => resetGesture();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") cancel();
    };
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", onVisibility);
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
      resetGesture(false, true);
    };
  }, [resetGesture]);

  const onPointerDown = React.useCallback((e: ReactNS.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
    if (e.pointerType !== "mouse" && e.button !== 0) return;
    const mouse = e.pointerType === "mouse";
    if (mouse && e.button === 0 && isInteractiveTarget(e.target)) return;
    if (mouse && e.button === 1) e.preventDefault();
    const entry: PointerEntry = {
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      startViewport: currentViewport(),
    };
    pointersRef.current.set(e.pointerId, entry);
    if (pointersRef.current.size >= 2) {
      startPinch();
    }
  }, [currentViewport, startPinch]);

  const onPointerMove = React.useCallback((e: ReactNS.PointerEvent<HTMLDivElement>) => {
    const entry = pointersRef.current.get(e.pointerId);
    if (!entry) return;
    entry.x = e.clientX;
    entry.y = e.clientY;

    if (gestureRef.current.mode === "pinch") {
      const pinch = pinchRef.current;
      if (!pinch || pointersRef.current.size < 2) return;
      const [idA, idB] = pinch.pointerIds;
      const a = pointersRef.current.get(idA);
      const b = pointersRef.current.get(idB);
      if (!a || !b) {
        startPinch();
        return;
      }
      const localA = toLocalPoint(a.x, a.y);
      const localB = toLocalPoint(b.x, b.y);
      const distance = Math.hypot(localA.x - localB.x, localA.y - localB.y);
      const midpoint = { x: (localA.x + localB.x) / 2, y: (localA.y + localB.y) / 2 };
      if (Math.abs(distance - pinch.distance) < 0.5 && Math.abs(midpoint.x - pinch.midpoint.x) < 0.5 && Math.abs(midpoint.y - pinch.midpoint.y) < 0.5) return;
      gestureRef.current.moved = true;
      setPanning(true);
      captureAllPointers();
      const zoom = clampGraphZoom(pinch.viewport.zoom * (distance / pinch.distance));
      const contentPoint = {
        x: (pinch.focusPoint.x - pinch.viewport.pan.x) / pinch.viewport.zoom,
        y: (pinch.focusPoint.y - pinch.viewport.pan.y) / pinch.viewport.zoom,
      };
      // Keep the focused node centre anchored while allowing the two-finger
      // midpoint to translate the canvas (so pinch-pan still works).
      const currentFocus = {
        x: pinch.focusPoint.x + (midpoint.x - pinch.midpoint.x),
        y: pinch.focusPoint.y + (midpoint.y - pinch.midpoint.y),
      };
      lastZoomAnchorRef.current = {
        ...currentFocus,
        ts: performance.now(),
        source: pinch.focusSource,
      };
      applyViewport({
        zoom,
        pan: {
          x: currentFocus.x - contentPoint.x * zoom,
          y: currentFocus.y - contentPoint.y * zoom,
        },
      }, true);
      return;
    }

    if (gestureRef.current.mode === "pan" && gestureRef.current.panPointerId === e.pointerId) {
      const deltaX = e.clientX - entry.startX;
      const deltaY = e.clientY - entry.startY;
      if (deltaX || deltaY) {
        gestureRef.current.moved = true;
        setPanning(true);
        captureAllPointers();
        applyViewport(panGraphBy(entry.startViewport, deltaX, deltaY), true);
      }
      return;
    }

    if (pointersRef.current.size >= 2) {
      startPinch();
      return;
    }

    const threshold = e.pointerType === "mouse" ? 4 : 8;
    if (Math.hypot(e.clientX - entry.startX, e.clientY - entry.startY) < threshold) return;
    gestureRef.current = { mode: "pan", panPointerId: e.pointerId, moved: true };
    captureAllPointers();
    setPanning(true);
    const deltaX = e.clientX - entry.startX;
    const deltaY = e.clientY - entry.startY;
    applyViewport(panGraphBy(entry.startViewport, deltaX, deltaY), true);
  }, [applyViewport, captureAllPointers, startPinch, toLocalPoint]);

  const onPointerUp = React.useCallback((e: ReactNS.PointerEvent<HTMLDivElement>, cancelled = false) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);
    releasePointerCapture(e.pointerId);
    const remaining = Array.from(pointersRef.current.entries());
    if (remaining.length === 0) {
      const moved = gestureRef.current.moved;
      finishGesture(moved && !cancelled);
      return;
    }
    if (gestureRef.current.mode === "pinch") {
      if (remaining.length >= 2) {
        startPinch();
        return;
      }
      const [id, entry] = remaining[0];
      entry.startX = entry.x;
      entry.startY = entry.y;
      entry.startViewport = currentViewport();
      gestureRef.current = { mode: "pan", panPointerId: id, moved: true };
      setPanning(true);
      return;
    }
    if (gestureRef.current.mode === "pan" && remaining.length === 1) {
      const [id, entry] = remaining[0];
      if (gestureRef.current.panPointerId === -1 || gestureRef.current.panPointerId === e.pointerId) {
        entry.startX = entry.x;
        entry.startY = entry.y;
        entry.startViewport = currentViewport();
        gestureRef.current = { mode: "pan", panPointerId: id, moved: true };
        setPanning(true);
        return;
      }
    }
    if (gestureRef.current.mode === "idle") {
      // A second pointer may have started a pinch after the first pointer was
      // already present. Keep the remaining pointer for a new pan.
      const [id, entry] = remaining[0];
      entry.startX = entry.x;
      entry.startY = entry.y;
      entry.startViewport = currentViewport();
      gestureRef.current = { mode: "pan", panPointerId: id, moved: true };
      setPanning(true);
    }
  }, [currentViewport, finishGesture, releasePointerCapture, startPinch]);

  const onPointerCancel = React.useCallback((e: ReactNS.PointerEvent<HTMLDivElement>) => {
    onPointerUp(e, true);
  }, [onPointerUp]);

  const onLostPointerCapture = React.useCallback((e: ReactNS.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) {
      finishGesture(false);
    }
  }, [finishGesture]);

  const onClickCapture = React.useCallback((e: ReactNS.MouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    if (suppressTimerRef.current !== null) {
      window.clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = null;
    }
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const onPointerLeave = React.useCallback(() => {
    // Pointer capture keeps an active pan alive across the canvas edge.
  }, []);

  const onKeyDown = React.useCallback((e: ReactNS.KeyboardEvent<HTMLDivElement>) => {
    if (isEditableTarget(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      onEscape?.();
      return;
    }
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomBy(1.2);
      return;
    }
    if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      zoomBy(1 / 1.2);
      return;
    }
    if (e.key === "0") {
      e.preventDefault();
      reset();
      return;
    }
    if (e.key === "f" || e.key === "F") {
      const bounds = getFitBounds?.();
      if (!bounds) return;
      e.preventDefault();
      fitTo(bounds);
      return;
    }
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      const step = e.shiftKey ? 96 : 48;
      const dx = e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0;
      const dy = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
      applyViewport(panGraphBy(currentViewport(), dx, dy), true);
    }
  }, [applyViewport, currentViewport, fitTo, getFitBounds, onEscape, reset, zoomBy]);

  // Stable callbacks/objects for consumers that only need the camera or the
  // "user has moved" flag. A fresh object per render made the fit layout
  // effect in AggregateTopology re-run on every parent render.
  const hasUserMoved = React.useCallback(() => userMovedRef.current, []);
  const resetUserMoved = React.useCallback(() => {
    userMovedRef.current = false;
  }, []);
  const viewport = React.useMemo(
    () => ({ zoom, pan, panning }),
    [zoom, pan, panning],
  );

  return {
    ...viewport,
    fitTo,
    zoomBy,
    reset,
    setViewport,
    ensureContentBoxVisible,
    lastZoomAnchorRef,
    hasUserMoved,
    resetUserMoved,
    bind: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: ReactNS.PointerEvent<HTMLDivElement>) => onPointerUp(e),
      onPointerCancel,
      onLostPointerCapture,
      onPointerLeave,
      onClickCapture,
      onKeyDown,
    },
  };
}
