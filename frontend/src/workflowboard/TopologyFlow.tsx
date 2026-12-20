import type * as ReactNS from "react";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

export const TOPOLOGY_FLOW_STYLE =
  "@keyframes topo-edge-flow { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -100; } }" +
  ".topo-edge-flow { animation: topo-edge-flow 1.6s linear infinite; }" +
  "@media (prefers-reduced-motion: reduce) { .topo-edge-flow { animation: none; stroke-dasharray: none; } }";

export function TopologyFlow(props: {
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
        strokeDasharray="2 8"
        pathLength={100}
        className={reduceMotion ? undefined : "topo-edge-flow"}
        opacity={0.95}
      />
    </g>
  );
}
