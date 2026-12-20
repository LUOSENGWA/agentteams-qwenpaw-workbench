export type TopoPathPoint = { x: number; y: number };

function fmt(n: number): string {
  return n.toFixed(1);
}

/** Rounded orthogonal path, in the style of circuit-board routing. */
export function buildRoundedPath(
  points: TopoPathPoint[],
  radius = 12,
): string {
  if (points.length < 2) return "";
  let d = "M " + fmt(points[0].x) + " " + fmt(points[0].y);
  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = points[i - 1];
    const cur = points[i];
    const next = points[i + 1];
    const d1 = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    const d2 = Math.hypot(next.x - cur.x, next.y - cur.y);
    const cross =
      (cur.x - prev.x) * (next.y - cur.y) -
      (cur.y - prev.y) * (next.x - cur.x);
    if (d1 < 0.001 || d2 < 0.001 || Math.abs(cross) < 0.001) {
      d += " L " + fmt(cur.x) + " " + fmt(cur.y);
      continue;
    }
    const r = Math.min(radius, d1 * 0.45, d2 * 0.45);
    if (r < 0.5) {
      d += " L " + fmt(cur.x) + " " + fmt(cur.y);
      continue;
    }
    const ax = cur.x - ((cur.x - prev.x) / d1) * r;
    const ay = cur.y - ((cur.y - prev.y) / d1) * r;
    const bx = cur.x + ((next.x - cur.x) / d2) * r;
    const by = cur.y + ((next.y - cur.y) / d2) * r;
    d += " L " + fmt(ax) + " " + fmt(ay) +
      " Q " + fmt(cur.x) + " " + fmt(cur.y) + " " + fmt(bx) + " " + fmt(by);
  }
  const last = points[points.length - 1];
  return d + " L " + fmt(last.x) + " " + fmt(last.y);
}
