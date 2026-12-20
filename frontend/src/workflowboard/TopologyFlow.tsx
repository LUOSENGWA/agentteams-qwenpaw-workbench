import type * as ReactNS from "react";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

export const TOPOLOGY_FLOW_STYLE =
  "@keyframes topo-edge-flow { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -100; } }" +
  // One glint instead of a dense dashed stream. Paused while the pointer is
  // outside the canvas so an idle topology does not repaint every frame.
  ".topo-edge-flow { animation: topo-edge-flow 2.4s linear infinite; animation-play-state: paused; }" +
  ".topo-canvas:hover .topo-edge-flow, .topo-canvas:focus-within .topo-edge-flow, .agg-canvas:hover .topo-edge-flow, .agg-canvas:focus-within .topo-edge-flow { animation-play-state: running; }" +
  "@media (hover: none) { .topo-edge-flow { animation-play-state: running; } }" +
  "html[data-wb-fx=\"off\"] .topo-edge-flow { animation: none; }" +
  "@media (prefers-reduced-motion: reduce) { .topo-edge-flow { animation: none; stroke-dasharray: none; } }";

function TopologyFlowImpl(props: {
  d: string;
  color: string;
  hot?: boolean;
  reduceMotion?: boolean;
}) {
  const { d, color, hot = false, reduceMotion = false } = props;
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={hot ? 9 : 8}
        strokeLinecap="round"
        opacity={0.12}
      />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={hot ? 2.8 : 2.4}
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
