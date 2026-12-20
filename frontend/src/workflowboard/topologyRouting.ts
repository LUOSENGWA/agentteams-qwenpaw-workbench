import type { TopoOrientation, PositionedNode } from "./topologyModel";
import type { TopoPathPoint } from "./topologyPath";

const MARGIN = 2;

function boxOf(n: PositionedNode, w: number, h: number) {
  return { x1: n.x - MARGIN, y1: n.y - MARGIN, x2: n.x + w + MARGIN, y2: n.y + h + MARGIN };
}

type Box = { x1: number; y1: number; x2: number; y2: number };

function segmentHitsBox(ax: number, ay: number, bx: number, by: number, b: Box): boolean {
  if (Math.abs(ay - by) < 0.01) {
    const xlo = Math.min(ax, bx);
    const xhi = Math.max(ax, bx);
    return ay > b.y1 && ay < b.y2 && xhi > b.x1 && xlo < b.x2;
  }
  if (Math.abs(ax - bx) < 0.01) {
    const ylo = Math.min(ay, by);
    const yhi = Math.max(ay, by);
    return ax > b.x1 && ax < b.x2 && yhi > b.y1 && ylo < b.y2;
  }
  return false;
}

function pathHitsObstacles(
  points: TopoPathPoint[],
  obstacles: Box[],
): boolean {
  for (let i = 1; i < points.length; i += 1) {
    for (const b of obstacles) {
      if (segmentHitsBox(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y, b)) {
        return true;
      }
    }
  }
  return false;
}

function freeChannels(
  nodes: PositionedNode[],
  w: number,
  h: number,
  axis: "x" | "y",
  extent: number,
  rangeStart: number,
  rangeEnd: number,
): number[] {
  const relevant = nodes.filter((n) =>
    axis === "x"
      ? n.y + h > rangeStart && n.y < rangeEnd
      : n.x + w > rangeStart && n.x < rangeEnd,
  );
  const spans = relevant
    .map((n) =>
      axis === "x"
        ? [n.x - MARGIN, n.x + w + MARGIN]
        : [n.y - MARGIN, n.y + h + MARGIN],
    )
    .sort((a, b) => a[0] - b[0]);
  const out: number[] = [];
  let cursor = 0;
  for (const [start, end] of spans) {
    if (start > cursor + 1) out.push((cursor + start) / 2);
    cursor = Math.max(cursor, end);
  }
  if (cursor < extent - 1) out.push((cursor + extent) / 2);
  return out;
}

/**
 * Route one DAG edge without crossing node boxes. Most edges use the cheap
 * two-bend path; edges that collide go through a free column/row gutter.
 */
export function routeTopoEdge(input: {
  source: PositionedNode;
  target: PositionedNode;
  nodes: PositionedNode[];
  nodeW: number;
  nodeH: number;
  gapX: number;
  gapY: number;
  orientation: TopoOrientation;
  laneOffset: number;
  layoutWidth: number;
  layoutHeight: number;
}): TopoPathPoint[] {
  const {
    source,
    target,
    nodes,
    nodeW,
    nodeH,
    gapX,
    gapY,
    orientation,
    laneOffset,
    layoutWidth,
    layoutHeight,
  } = input;
  const vertical = orientation === "vertical-flow";
  const sx = vertical ? source.x + nodeW / 2 : source.x + nodeW;
  const sy = vertical ? source.y + nodeH : source.y + nodeH / 2;
  const tx = vertical ? target.x + nodeW / 2 : target.x - 7;
  const ty = vertical ? target.y - 7 : target.y + nodeH / 2;
  const obstacles = nodes
    .filter((n) => n.id !== source.id && n.id !== target.id)
    .map((n) => boxOf(n, nodeW, nodeH));
  const mid = vertical ? (sy + ty) / 2 + laneOffset : (sx + tx) / 2 + laneOffset;
  const simple: TopoPathPoint[] = vertical
    ? [
        { x: sx, y: sy },
        { x: sx, y: mid },
        { x: tx, y: mid },
        { x: tx, y: ty },
      ]
    : [
        { x: sx, y: sy },
        { x: mid, y: sy },
        { x: mid, y: ty },
        { x: tx, y: ty },
      ];
  if (!pathHitsObstacles(simple, obstacles)) return simple;

  if (vertical) {
    if (target.y <= source.y) return simple;
    const stub = Math.max(4, Math.min(10, gapY / 2));
    const yStart = source.y + nodeH + stub;
    const yEnd = target.y - stub;
    if (yEnd <= yStart) return simple;
    const channels = [
      ...freeChannels(nodes, nodeW, nodeH, "x", layoutWidth, yStart, yEnd),
      -gapX / 2,
      layoutWidth + gapX / 2,
    ];
    const candidates = channels
      .filter((x) => {
        const verticalPoints: TopoPathPoint[] = [
          { x, y: yStart },
          { x, y: yEnd },
        ];
        const horizontalA: TopoPathPoint[] = [
          { x: sx, y: yStart },
          { x, y: yStart },
        ];
        const horizontalB: TopoPathPoint[] = [
          { x, y: yEnd },
          { x: tx, y: yEnd },
        ];
        return (
          !pathHitsObstacles(verticalPoints, obstacles) &&
          !pathHitsObstacles(horizontalA, obstacles) &&
          !pathHitsObstacles(horizontalB, obstacles)
        );
      })
      .sort((a, b) => Math.abs(a - (sx + tx) / 2) - Math.abs(b - (sx + tx) / 2));
    if (!candidates.length) return simple;
    const channel = candidates[0];
    return [
      { x: sx, y: sy },
      { x: sx, y: yStart },
      { x: channel, y: yStart },
      { x: channel, y: yEnd },
      { x: tx, y: yEnd },
      { x: tx, y: ty },
    ];
  }

  if (target.x <= source.x) return simple;
  const stub = Math.max(4, Math.min(10, gapX / 2));
  const xStart = source.x + nodeW + stub;
  const xEnd = target.x - stub;
  if (xEnd <= xStart) return simple;
  const channels = [
    ...freeChannels(nodes, nodeW, nodeH, "y", layoutHeight, xStart, xEnd),
    -gapY / 2,
    layoutHeight + gapY / 2,
  ];
  const candidates = channels
    .filter((y) => {
      const horizontal: TopoPathPoint[] = [
        { x: xStart, y },
        { x: xEnd, y },
      ];
      const verticalA: TopoPathPoint[] = [
        { x: xStart, y: sy },
        { x: xStart, y },
      ];
      const verticalB: TopoPathPoint[] = [
        { x: xEnd, y },
        { x: xEnd, y: ty },
      ];
      return (
        !pathHitsObstacles(horizontal, obstacles) &&
        !pathHitsObstacles(verticalA, obstacles) &&
        !pathHitsObstacles(verticalB, obstacles)
      );
    })
    .sort((a, b) => Math.abs(a - (sy + ty) / 2) - Math.abs(b - (sy + ty) / 2));
  if (!candidates.length) return simple;
  const channel = candidates[0];
  return [
    { x: sx, y: sy },
    { x: xStart, y: sy },
    { x: xStart, y: channel },
    { x: xEnd, y: channel },
    { x: xEnd, y: ty },
    { x: tx, y: ty },
  ];
}
