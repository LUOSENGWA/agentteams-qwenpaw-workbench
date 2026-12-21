import type { TopoPathPoint } from "./topologyPath";

export type AggRouteBox = { id: string; x: number; y: number; w: number; h: number };
export type AggRouteEdge = { from: string; to: string };
export type AggVerticalRouteOptions = { compact?: boolean; gap?: number; bandGap?: number };

const RAIL_PAD_COMPACT = 6;
const RAIL_PAD = 10;
const BAND_TOLERANCE = 2;
const STUB_DROP = 6;
const ANCHOR_INSET = 6;

type Band = { y: number; items: AggRouteBox[] };

function groupBands(children: AggRouteBox[]): Band[] {
  const sorted = [...children].sort((a, b) => a.y - b.y || a.x - b.x);
  const bands: Band[] = [];
  for (const child of sorted) {
    const band = bands.find((b) => Math.abs(b.y - child.y) <= BAND_TOLERANCE);
    if (band) band.items.push(child);
    else bands.push({ y: child.y, items: [child] });
  }
  return bands;
}

/**
 * Route containment edges for the vertical aggregate tree so they never pass
 * through unrelated cards:
 *
 * - one child: a straight drop (or a single elbow when it is off-centre);
 * - one sibling row: a shared horizontal bus above the row;
 * - multiple wrapped sibling rows: every band hangs off one left rail that
 *   runs beside the subtree, with a short bus into each band;
 * - stacked single children (room → tasks): left stems enter each child's
 *   left edge instead of dropping through the cards above it.
 *
 * The rail stays in the gap left of the whole subtree (which the layout keeps
 * free for same-level sibling columns) and the band buses sit in the vertical
 * gutter above each row, so the parent link reads as one tree instead of a
 * chain of cards. Pure; the caller passes the visible layout boxes/edges.
 */
export function planAggVerticalRoutes(
  edges: AggRouteEdge[],
  boxes: Map<string, AggRouteBox>,
  options: AggVerticalRouteOptions = {},
): Map<string, TopoPathPoint[]> {
  const compact = Boolean(options.compact);
  const gap = options.gap ?? (compact ? 12 : 24);
  const bandGap = options.bandGap ?? (compact ? 8 : 12);
  const railPad = compact ? RAIL_PAD_COMPACT : RAIL_PAD;

  const childrenOf = new Map<string, string[]>();
  for (const edge of edges) {
    const list = childrenOf.get(edge.from);
    if (list) list.push(edge.to);
    else childrenOf.set(edge.from, [edge.to]);
  }

  const minXCache = new Map<string, number>();
  const minXOf = (id: string, seen: Set<string>): number => {
    const cached = minXCache.get(id);
    if (cached !== undefined) return cached;
    const box = boxes.get(id);
    let min = box ? box.x : Infinity;
    if (seen.has(id)) return min;
    seen.add(id);
    for (const child of childrenOf.get(id) ?? []) {
      const childMin = minXOf(child, seen);
      if (childMin < min) min = childMin;
    }
    minXCache.set(id, min);
    return min;
  };

  const out = new Map<string, TopoPathPoint[]>();
  const keyOf = (from: string, to: string) => from + "->" + to;

  for (const [sourceId, childIds] of childrenOf) {
    const source = boxes.get(sourceId);
    const children = childIds
      .map((id) => boxes.get(id))
      .filter((box): box is AggRouteBox => Boolean(box));
    if (!source || children.length === 0) continue;

    const sourceBottom = source.y + source.h;
    const sourceCenterX = source.x + source.w / 2;
    const centerStart: TopoPathPoint = { x: sourceCenterX, y: sourceBottom };

    if (children.length === 1) {
      const child = children[0];
      const childCenterX = child.x + child.w / 2;
      const points: TopoPathPoint[] = [{ x: childCenterX, y: child.y }];
      if (Math.abs(childCenterX - sourceCenterX) > 1) {
        const midY = sourceBottom + Math.max(6, gap / 2);
        points.unshift({ x: childCenterX, y: midY }, { x: sourceCenterX, y: midY });
      }
      points.unshift(centerStart);
      out.set(keyOf(sourceId, child.id), points);
      continue;
    }

    const bands = groupBands(children);
    if (bands.length === 1) {
      const busY = sourceBottom + Math.max(6, gap / 2);
      for (const child of children) {
        const childCenterX = child.x + child.w / 2;
        out.set(
          keyOf(sourceId, child.id),
          [
            centerStart,
            { x: sourceCenterX, y: busY },
            { x: childCenterX, y: busY },
            { x: childCenterX, y: child.y },
          ],
        );
      }
      continue;
    }

    const anchorX = source.x + Math.min(ANCHOR_INSET, source.w / 2);
    const dropY = sourceBottom + STUB_DROP;
    const railX = Math.min(source.x, minXOf(sourceId, new Set())) - railPad;
    const stacked =
      bands.every((band) => band.items.length === 1) &&
      bands.every(
        (band) =>
          Math.abs(
            band.items[0].x + band.items[0].w / 2 -
              (bands[0].items[0].x + bands[0].items[0].w / 2),
          ) <= 1,
      );

    if (stacked) {
      for (const child of children) {
        const childMidY = child.y + child.h / 2;
        out.set(
          keyOf(sourceId, child.id),
          [
            { x: anchorX, y: sourceBottom },
            { x: anchorX, y: dropY },
            { x: railX, y: dropY },
            { x: railX, y: childMidY },
            { x: child.x, y: childMidY },
          ],
        );
      }
      continue;
    }

    for (const band of bands) {
      const bandTop = Math.min(...band.items.map((child) => child.y));
      const busY = bandTop - bandGap;
      for (const child of band.items) {
        const childCenterX = child.x + child.w / 2;
        out.set(
          keyOf(sourceId, child.id),
          [
            { x: anchorX, y: sourceBottom },
            { x: anchorX, y: dropY },
            { x: railX, y: dropY },
            { x: railX, y: busY },
            { x: childCenterX, y: busY },
            { x: childCenterX, y: child.y },
          ],
        );
      }
    }
  }
  return out;
}
