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
    onPointerEnter,
    onPointerLeave,
    children,
  } = props;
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
          strokeWidth={width + 2.8}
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
        strokeWidth={Math.max(14, width + 10)}
        strokeLinecap="round"
        pointerEvents="stroke"
        style={{ cursor: "pointer" }}
      />
    </g>
  );
}
