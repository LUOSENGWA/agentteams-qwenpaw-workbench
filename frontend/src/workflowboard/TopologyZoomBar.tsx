// Shared zoom/fit/reset controls for AggregateTopology and TopologyView.
// Graph models stay separate; only the user-visible viewport controls are shared.
import type { ThemeColors } from "../theme";

const host = window.QwenPaw.host;
const React = host.React;

export interface TopologyZoomBarProps {
  t: ThemeColors;
  tr: (key: string) => string;
  zoom: number;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onFit: () => void;
  onReset: () => void;
  /** "overlay" sits inside a bordered pill; "inline" is used in a header row. */
  variant?: "overlay" | "inline";
  resetLabel?: string;
}

export function TopologyZoomBar({
  t,
  tr,
  zoom,
  onZoomOut,
  onZoomIn,
  onFit,
  onReset,
  variant = "overlay",
  resetLabel,
}: TopologyZoomBarProps) {
  const button = (label: string, title: string, onClick: () => void, size = 11) => (
    <button
      type="button"
      aria-label={title}
      title={title}
      onClick={onClick}
      style={
        variant === "inline"
          ? {
              border: "1px solid " + t.border,
              background: "transparent",
              borderRadius: 6,
              cursor: "pointer",
              fontSize: size,
              color: t.textSecondary,
              padding: size === 11 ? "1px 6px" : "0 7px",
              lineHeight: "20px",
            }
          : {
              border: "none",
              background: "transparent",
              color: t.textSecondary,
              cursor: "pointer",
              fontSize: size,
              lineHeight: "18px",
              padding: "0 4px",
            }
      }
    >
      {label}
    </button>
  );
  return (
    <>
      {button("−", tr("缩小"), onZoomOut, 12)}
      <span
        style={{
          fontSize: 11,
          color: t.textSecondary,
          minWidth: variant === "inline" ? 34 : 36,
          textAlign: "center",
        }}
      >
        {Math.round(zoom * 100)}%
      </span>
      {button("+", tr("放大"), onZoomIn, 12)}
      {button(tr("适应画布"), tr("适应画布"), onFit)}
      {button(resetLabel || tr("重置"), resetLabel || tr("重置"), onReset)}
    </>
  );
}
