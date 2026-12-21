// Shared pan/zoom math for the workflow topology canvases.
export type GraphPoint = { x: number; y: number };

export interface GraphViewport {
  zoom: number;
  pan: GraphPoint;
}

/** Value equality for viewports. Viewport updates that resolve to the same
 * zoom/pan are no-ops (a fit that does not move the camera must not schedule
 * another render, otherwise a parent-driven re-render can feed itself). */
export function sameGraphViewport(a: GraphViewport, b: GraphViewport): boolean {
  return a.zoom === b.zoom && a.pan.x === b.pan.x && a.pan.y === b.pan.y;
}

export interface GraphBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Which axis an automatic fit should prioritize. `both` keeps the historic
 * fit-all behavior; `width`/`height` keep the cross axis readable and let the
 * main (scrollable) axis overflow. */
export type GraphFitAxis = "both" | "width" | "height";

/** The user preference for a *mouse wheel*: scroll vertically (standard) or
 * zoom. Trackpad gestures do not have a mode; two-finger scrolling always
 * pans and pinch always zooms. */
export type WheelPreference = "zoom" | "scroll";

export interface WheelActionEvent {
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  deltaX: number;
  deltaY: number;
  /** Firefox reports notched wheels in lines/pages (`1`/`2`). */
  deltaMode?: number;
  /** Chromium's legacy per-notch value: ±120 for a classic mouse wheel. */
  wheelDeltaY?: number;
  wheelDelta?: number;
  /** Newer Chromium marks the momentum tail of a trackpad swipe. */
  momentum?: boolean;
}

/** A positive mouse-wheel-notch signal, not a device identity. Browsers expose
 * no reliable wheel source type (W3C pointerevents#596), so only use the
 * mouse-wheel preference for a confident notch; everything ambiguous stays a
 * trackpad pan. This keeps two-finger scrolling fixed for trackpad users. */
export function isMouseWheelNotch(e: WheelActionEvent): boolean {
  if (e.momentum) return false;
  if (Math.abs(e.deltaX) > 0) return false;
  if ((e.deltaMode ?? 0) !== 0) return true;
  const legacy = e.wheelDeltaY ?? e.wheelDelta;
  return typeof legacy === "number" && legacy !== 0 && Math.abs(legacy) % 120 === 0;
}

/** Wheel intent. Ctrl/Cmd+wheel and pinch always zoom; Shift+wheel and
 * horizontal/diagonal scrolling always pan. Only a recognized mouse-wheel
 * notch follows the preference; a trackpad's two-finger scroll remains a pan
 * in both settings. */
export function wheelAction(
  e: WheelActionEvent,
  preference: WheelPreference = "scroll",
): "zoom" | "pan" {
  if (e.ctrlKey || e.metaKey) return "zoom";
  if (e.shiftKey) return "pan";
  if (Math.abs(e.deltaX) > 0) return "pan";
  if (preference === "zoom" && isMouseWheelNotch(e)) return "zoom";
  return "pan";
}

export const MIN_GRAPH_ZOOM = 0.25;
export const MAX_GRAPH_ZOOM = 2.5;
/** Ctrl/Cmd-wheel and trackpad pinch both arrive as ctrl/meta wheel events. */
export const WHEEL_ZOOM_SENSITIVITY = 0.015;

export function clampGraphZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAX_GRAPH_ZOOM, Math.max(MIN_GRAPH_ZOOM, zoom));
}

/** Keep the content point under `pointer` fixed while changing zoom. */
export function zoomGraphAtPoint(
  viewport: GraphViewport,
  nextZoom: number,
  pointer: GraphPoint,
): GraphViewport {
  const zoom = clampGraphZoom(nextZoom);
  const ratio = zoom / viewport.zoom;
  return {
    zoom,
    pan: {
      x: pointer.x - (pointer.x - viewport.pan.x) * ratio,
      y: pointer.y - (pointer.y - viewport.pan.y) * ratio,
    },
  };
}

export function panGraphBy(viewport: GraphViewport, dx: number, dy: number): GraphViewport {
  return {
    zoom: viewport.zoom,
    pan: { x: viewport.pan.x + dx, y: viewport.pan.y + dy },
  };
}

/** Fit the visible bounds into the viewport, centered, without blowing past 100%. */
export function fitGraphView(
  viewportWidth: number,
  viewportHeight: number,
  bounds: GraphBounds,
  padding = 24,
  axis: GraphFitAxis = "both",
): GraphViewport {
  if (
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(viewportHeight) ||
    viewportWidth <= 0 ||
    viewportHeight <= 0 ||
    !Number.isFinite(bounds.minX) ||
    !Number.isFinite(bounds.minY) ||
    !Number.isFinite(bounds.maxX) ||
    !Number.isFinite(bounds.maxY)
  ) {
    return { zoom: 1, pan: { x: 0, y: 0 } };
  }
  const contentWidth = Math.max(1, bounds.maxX - bounds.minX);
  const contentHeight = Math.max(1, bounds.maxY - bounds.minY);
  const pad = Math.max(0, Math.min(padding, viewportWidth / 2, viewportHeight / 2));
  const widthScale = (viewportWidth - pad * 2) / contentWidth;
  const heightScale = (viewportHeight - pad * 2) / contentHeight;
  const scale =
    axis === "width"
      ? Math.min(1, widthScale)
      : axis === "height"
        ? Math.min(1, heightScale)
        : Math.min(1, widthScale, heightScale);
  const zoom = clampGraphZoom(scale);
  const scaledWidth = contentWidth * zoom;
  const scaledHeight = contentHeight * zoom;
  return {
    zoom,
    pan: {
      x:
        (axis === "height" && scaledWidth > viewportWidth - pad * 2
          ? pad - bounds.minX * zoom
          : (viewportWidth - scaledWidth) / 2 - bounds.minX * zoom),
      y:
        (axis === "width" && scaledHeight > viewportHeight - pad * 2
          ? pad - bounds.minY * zoom
          : (viewportHeight - scaledHeight) / 2 - bounds.minY * zoom),
    },
  };
}

/**
 * Two-pointer pinch: preserve the content point under the initial midpoint,
 * while following the current midpoint so two-finger translation works too.
 */
export function pinchGraphViewport(
  start: { viewport: GraphViewport; midpoint: GraphPoint; distance: number },
  current: { midpoint: GraphPoint; distance: number },
): GraphViewport {
  if (!(start.distance > 0) || !(current.distance > 0)) return start.viewport;
  const zoom = clampGraphZoom(start.viewport.zoom * (current.distance / start.distance));
  const contentPoint = {
    x: (start.midpoint.x - start.viewport.pan.x) / start.viewport.zoom,
    y: (start.midpoint.y - start.viewport.pan.y) / start.viewport.zoom,
  };
  return {
    zoom,
    pan: {
      x: current.midpoint.x - contentPoint.x * zoom,
      y: current.midpoint.y - contentPoint.y * zoom,
    },
  };
}

export function normalizeWheelDelta(
  deltaY: number,
  deltaMode: number,
  pageHeight: number,
): number {
  const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? Math.max(1, pageHeight) : 1;
  return deltaY * unit;
}

export function wheelZoomFactor(
  deltaY: number,
  deltaMode: number,
  pageHeight: number,
): number {
  const delta = Math.max(-300, Math.min(300, normalizeWheelDelta(deltaY, deltaMode, pageHeight)));
  const factor = Math.exp(-delta * WHEEL_ZOOM_SENSITIVITY);
  return Math.max(0.8, Math.min(1.25, factor));
}
