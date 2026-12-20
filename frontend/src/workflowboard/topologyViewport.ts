import type { TopoOrientation } from "./topologyModel";

/** Semantic-zoom thresholds shared by topology canvases. */
export const TOPOLOGY_DETAIL_ZOOM = {
  compactToCard: 1.45,
  cardToCompact: 1.15,
  wideCardToDot: 0.62,
  wideDotToCard: 0.82,
} as const;

export type TopologyDetailMode = "dot" | "card";

/** Horizontal flow when the canvas is wide enough and materially landscape. */
export function isWideTopology(
  width: number,
  height: number,
  minWidth = 560,
): boolean {
  return width >= minWidth && height > 0 && width >= height * 1.1;
}

/** Next node-detail tier for the current zoom; null means stay put. */
export function nextTopologyDetailMode(
  current: TopologyDetailMode,
  zoom: number,
  sizeDense: boolean,
): TopologyDetailMode | null {
  if (!Number.isFinite(zoom) || zoom <= 0) return null;
  if (current === "dot" && zoom >= (sizeDense ? TOPOLOGY_DETAIL_ZOOM.compactToCard : TOPOLOGY_DETAIL_ZOOM.wideDotToCard)) {
    return "card";
  }
  if (current === "card" && zoom <= (sizeDense ? TOPOLOGY_DETAIL_ZOOM.cardToCompact : TOPOLOGY_DETAIL_ZOOM.wideCardToDot)) {
    return "dot";
  }
  return null;
}

export type { TopoOrientation };
