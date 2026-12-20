import type * as ReactNS from "react";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

import type { TopologyPopoverPlacement } from "./topologyPopover";

const STYLE =
  "@keyframes topo-pop-in { from { opacity: 0; transform: scale(0.86); } to { opacity: 1; transform: scale(1); } }" +
  "@keyframes topo-pop-out { from { opacity: 1; transform: scale(1); } to { opacity: 0; transform: scale(0.86); } }" +
  ".topo-popover { animation: topo-pop-in 160ms ease-out both; }" +
  ".topo-popover-closing { animation: topo-pop-out 150ms ease-in both; pointer-events: none; }" +
  "@media (prefers-reduced-motion: reduce) { .topo-popover, .topo-popover-closing { animation: none; } }";

export function TopologyPopover(props: {
  placement: TopologyPopoverPlacement;
  closing?: boolean;
  label: string;
  children: ReactNS.ReactNode;
}) {
  const { placement, closing = false, label, children } = props;
  return (
    <>
      <style>{STYLE}</style>
      <div
        className={"topo-popover" + (closing ? " topo-popover-closing" : "")}
        role="dialog"
        aria-label={label}
        style={{
          position: "absolute",
          left: placement.left,
          top: placement.top,
          width: placement.width,
          maxHeight: placement.maxHeight,
          overflowY: "auto",
          zIndex: 40,
          transformOrigin: placement.transformOrigin,
          borderRadius: 10,
          boxShadow: "0 10px 28px rgba(0,0,0,0.20)",
        }}
      >
        {children}
      </div>
    </>
  );
}
