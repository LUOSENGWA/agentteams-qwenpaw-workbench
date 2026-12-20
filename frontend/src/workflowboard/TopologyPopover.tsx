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
  surface: string;
  borderColor: string;
  children: ReactNS.ReactNode;
}) {
  const { placement, closing = false, label, surface, borderColor, children } = props;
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
          borderRadius: 12,
          border: "1px solid color-mix(in srgb, " + surface + " 62%, " + borderColor + ")",
          background:
            "linear-gradient(135deg, color-mix(in srgb, " + surface + " 78%, transparent) 0%, color-mix(in srgb, " + surface + " 62%, transparent) 100%)",
          backdropFilter: "blur(24px) saturate(1.55)",
          WebkitBackdropFilter: "blur(24px) saturate(1.55)",
          boxShadow:
            "0 20px 56px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.65), inset 0 0 0 1px rgba(255,255,255,0.10)",
        }}
      >
        {children}
      </div>
    </>
  );
}
