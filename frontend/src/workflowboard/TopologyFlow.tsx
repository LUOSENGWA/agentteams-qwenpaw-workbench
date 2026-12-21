import type * as ReactNS from "react";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

export const TOPOLOGY_FLOW_STYLE =
  "@keyframes topo-edge-flow { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -100; } }" +
  // One glint, declared only while the edge is under the pointer. Declaring an
  // infinite animation on every running edge (even paused) kept an Animation
  // object alive for each edge and let a canvas-wide hover gate resume them
  // all. An untouched graph now has zero topo-edge-flow animations.
  ".topo-canvas [data-edge-id]:hover .topo-edge-flow, .agg-canvas [data-edge-id]:hover .topo-edge-flow { animation: topo-edge-flow 2.4s linear infinite; }" +
  "html[data-wb-fx=\"off\"] .topo-edge-flow { animation: none !important; }" +
  "@media (prefers-reduced-motion: reduce) { .topo-edge-flow { animation: none !important; stroke-dasharray: none; } }";

function TopologyFlowImpl(props: {
  d: string;
  color: string;
  hot?: boolean;
  zoom?: number;
  reduceMotion?: boolean;
}) {
  const { d, color, hot = false, zoom = 1, reduceMotion = false } = props;
  const scale = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={(hot ? 5 : 4.5) / scale}
        strokeLinecap="round"
        opacity={0.12}
      />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={(hot ? 2.8 : 2.4) / scale}
        strokeLinecap="round"
        strokeDasharray="10 90"
        pathLength={100}
        className={reduceMotion ? undefined : "topo-edge-flow"}
        opacity={0.95}
      />
    </g>
  );
}

// Flow paths only depend on path/color/hot; memo prevents unchanged active
// edges from re-rendering on unrelated hover/selection updates.
export const TopologyFlow = React.memo(TopologyFlowImpl);
