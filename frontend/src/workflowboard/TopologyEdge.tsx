import type * as ReactNS from "react";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

/** Shared project/aggregate edge painter. The halo is a canvas-colored
 * underlay that creates a small gap where two edges cross, so lines stay
 * readable without changing routing or semantics. */
export function TopologyEdgePath(props: {
  d: string;
  stroke: string;
  width: number;
  dash?: string;
  opacity: number;
  markerEnd?: string;
  haloColor?: string;
  haloOpacity?: number;
  edgeId?: string;
  /** World-to-screen scale of the enclosing viewport. Stroke widths in the
   * project/aggregate canvases are specified in screen pixels and divided by
   * this value so zooming cards does not turn edges into ribbons and the
   * hover hit strip stays ~14px at every zoom. */
  zoom?: number;
  onPointerEnter?: (pointerType: string) => void;
  onPointerLeave?: () => void;
  children?: ReactNS.ReactNode;
}) {
  const {
    d,
    stroke,
    width,
    dash,
    opacity,
    markerEnd,
    haloColor,
    haloOpacity = Math.min(1, opacity + 0.25),
    edgeId,
    zoom = 1,
    onPointerEnter,
    onPointerLeave,
    children,
  } = props;
  const scale = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  return (
    <g
      data-edge-id={edgeId}
      onPointerEnter={(ev) => onPointerEnter?.(ev.pointerType || "")}
      onPointerLeave={() => onPointerLeave?.()}
    >
      {haloColor ? (
        <path
          data-topo-edge="halo"
          d={d}
          fill="none"
          stroke={haloColor}
          strokeWidth={width + 2.8 / scale}
          strokeLinecap="round"
          strokeDasharray={dash && dash !== "0" ? dash : undefined}
          opacity={haloOpacity}
        />
      ) : null}
      <path
        data-topo-edge="line"
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={width}
        strokeLinecap="round"
        strokeDasharray={dash}
        markerEnd={markerEnd}
        opacity={opacity}
      />
      {children}
      <path
        data-topo-edge="hit"
        d={d}
        fill="none"
        stroke="transparent"
        strokeWidth={Math.max(14, width * scale + 10) / scale}
        strokeLinecap="round"
        pointerEvents="stroke"
        style={{ cursor: "pointer" }}
      />
    </g>
  );
}
