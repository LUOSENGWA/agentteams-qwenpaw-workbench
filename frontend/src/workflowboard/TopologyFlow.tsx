import type * as ReactNS from "react";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

export const TOPOLOGY_FLOW_STYLE =
  "@keyframes topo-edge-flow { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -100; } }" +
  // One glint, paused outside hover/focus. 9.522 removed the pause gate and
  // made every running edge repaint continuously; right-rail topologies with
  // many active tasks looked like an endless refresh and saturated the CPU.
  ".topo-edge-flow { animation: topo-edge-flow 2.4s linear infinite; animation-play-state: paused; }" +
  // Animate only the edge under the pointer (not every running edge on the
  // canvas). The 9.522 canvas-wide gate made an untouched right-rail graph
  // keep repainting while the pointer happened to rest over the canvas.
  ".topo-canvas [data-edge-id]:hover .topo-edge-flow, .agg-canvas [data-edge-id]:hover .topo-edge-flow { animation-play-state: running; }" +
  "html[data-wb-fx=\"off\"] .topo-edge-flow { animation: none; }" +
  "@media (prefers-reduced-motion: reduce) { .topo-edge-flow { animation: none; stroke-dasharray: none; } }";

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
