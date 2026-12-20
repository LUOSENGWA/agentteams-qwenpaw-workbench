/**
 * Focus-aligned semantic zoom helpers.
 *
 * Point/card layouts have different geometry, so the node set really does need
 * a reflow. Instead of panning the camera after the switch (which instantly
 * shifts every other node on screen), translate the *new* layout so the
 * focused node's center lands on its previous screen-world position. The
 * camera stays untouched, so reflow starts from the user's focus point.
 */
import type { LayoutMetrics, TopoLayout, TopoOrientation } from "./topologyModel";

export const TOPOLOGY_COMPACT_METRICS: LayoutMetrics = {
  nodeW: 30,
  nodeH: 30,
  gapX: 20,
  gapY: 52,
};

export const TOPOLOGY_CARD_METRICS: LayoutMetrics = {
  nodeW: 172,
  nodeH: 80,
  gapX: 26,
  gapY: 88,
};

/** One focused node expands in the narrow rail; 160px stays inside 304px at
 * the compact-to-card threshold and still fits at the 187% rail zoom. */
export const TOPOLOGY_FOCUS_CARD_METRICS: LayoutMetrics = {
  nodeW: 160,
  nodeH: 80,
  gapX: 26,
  gapY: 88,
};

export function topologyMetrics(compact: boolean): LayoutMetrics {
  return compact ? TOPOLOGY_COMPACT_METRICS : TOPOLOGY_CARD_METRICS;
}

export function topologyMaxCross(
  metrics: LayoutMetrics,
  orientation: TopoOrientation,
  containerW: number,
  canvasH: number,
): number | undefined {
  return orientation === "vertical-flow"
    ? containerW > 0
      ? Math.max(metrics.nodeW, containerW - 32)
      : undefined
    : canvasH > 0
      ? Math.max(metrics.nodeH, canvasH - 32)
      : undefined;
}

/** Wrap capacity for a detail tier. Cards must never collapse to a single
 * line when a container dimension is narrower/shorter than two card slots. */
export function topologyMaxCrossForDetail(
  metrics: LayoutMetrics,
  orientation: TopoOrientation,
  containerW: number,
  canvasH: number,
  compact: boolean,
): number | undefined {
  const base = topologyMaxCross(metrics, orientation, containerW, canvasH);
  if (compact || base === undefined) return base;
  const crossNode = orientation === "horizontal-flow" ? metrics.nodeH : metrics.nodeW;
  const crossGap = orientation === "horizontal-flow" ? metrics.gapY : metrics.gapX;
  return Math.max(base, 2 * crossNode + crossGap);
}

export interface TopologyShift {
  x: number;
  y: number;
}

/** Shift an already-computed layout in world coordinates. */
export function shiftTopologyLayout(
  layout: TopoLayout,
  shift: TopologyShift,
  metrics: LayoutMetrics,
): TopoLayout {
  if (!shift.x && !shift.y) return layout;
  const nodes = layout.nodes.map((n) => ({ ...n, x: n.x + shift.x, y: n.y + shift.y }));
  let maxX = layout.width + shift.x;
  let maxY = layout.height + shift.y;
  for (const n of nodes) {
    maxX = Math.max(maxX, n.x + metrics.nodeW);
    maxY = Math.max(maxY, n.y + metrics.nodeH);
  }
  return { ...layout, nodes, width: Math.max(1, maxX), height: Math.max(1, maxY) };
}

/** Compact dots are 24px inside the 30px layout slot; cards fill the slot. */
export const TOPOLOGY_DOT_VISUAL_SIZE = 24;

export interface TopologyVisualBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The box a user actually sees/hits for one layout node. */
export function topologyNodeVisualBox(
  node: { x: number; y: number },
  compact: boolean,
  metrics: LayoutMetrics,
): TopologyVisualBox {
  if (!compact) return { x: node.x, y: node.y, w: metrics.nodeW, h: metrics.nodeH };
  const d = TOPOLOGY_DOT_VISUAL_SIZE;
  return {
    x: node.x + (metrics.nodeW - d) / 2,
    y: node.y + (metrics.nodeH - d) / 2,
    w: d,
    h: d,
  };
}

export function topologyLayoutBounds(
  layout: TopoLayout,
  metrics: LayoutMetrics,
): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = 0;
  let minY = 0;
  let maxX = 0;
  let maxY = 0;
  for (const n of layout.nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + metrics.nodeW);
    maxY = Math.max(maxY, n.y + metrics.nodeH);
  }
  const edgePad = Math.max(metrics.gapX, metrics.gapY) / 2 + 8;
  return {
    minX: Math.min(minX, 0) - edgePad,
    minY: Math.min(minY, 0) - edgePad,
    maxX: Math.max(maxX, layout.width) + edgePad,
    maxY: Math.max(maxY, layout.height) + edgePad,
  };
}

/** Translation that puts a target node center back on the old focus center. */
export function topologyFocusCenterShift(
  oldCenter: { x: number; y: number },
  targetCenter: { x: number; y: number },
): TopologyShift {
  return { x: oldCenter.x - targetCenter.x, y: oldCenter.y - targetCenter.y };
}

/** Undirected graph distance from the focus node, for focus-first reflow. */
export function topologyFocusDistances(
  nodes: ReadonlyArray<{ id: string }>,
  edges: ReadonlyArray<{ from: string; to: string }>,
  startId: string | null,
): Map<string, number> {
  const distances = new Map<string, number>();
  if (!startId || !nodes.some((n) => n.id === startId)) return distances;
  const adjacency = new Map<string, string[]>();
  for (const n of nodes) adjacency.set(n.id, []);
  for (const e of edges) {
    if (!adjacency.has(e.from) || !adjacency.has(e.to)) continue;
    adjacency.get(e.from)!.push(e.to);
    adjacency.get(e.to)!.push(e.from);
  }
  distances.set(startId, 0);
  const queue = [startId];
  for (let i = 0; i < queue.length; i += 1) {
    const id = queue[i];
    const d = distances.get(id) ?? 0;
    for (const next of adjacency.get(id) ?? []) {
      if (distances.has(next)) continue;
      distances.set(next, d + 1);
      queue.push(next);
    }
  }
  return distances;
}
