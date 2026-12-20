import type * as ReactNS from "react";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

/**
 * Shared canvas shell for the aggregate topology (Home, team scope and the
 * project page all render the same hierarchy). It owns only the input/viewport
 * surface contract: sizing, border/background, grab cursor, touch-action and
 * focusability. Data models, cards and headers stay in their own modules.
 */
export function TopologyCanvasSurface(props: {
  canvasRef: ReactNS.RefObject<HTMLDivElement>;
  className: string;
  ariaLabel: string;
  height: number;
  borderColor: string;
  cardBg: string;
  panning: boolean;
  viewportBind: ReactNS.HTMLAttributes<HTMLDivElement>;
  onClick?: (event: ReactNS.MouseEvent<HTMLDivElement>) => void;
  onPointerLeave?: () => void;
  dataDetail?: "dot" | "card";
  dataOrientation?: string;
  children?: ReactNS.ReactNode;
}) {
  const {
    canvasRef,
    className,
    ariaLabel,
    height,
    borderColor,
    cardBg,
    panning,
    viewportBind,
    onClick,
    onPointerLeave,
    dataDetail,
    dataOrientation,
    children,
  } = props;
  return (
    <div
      ref={canvasRef}
      className={className}
      role="region"
      aria-label={ariaLabel}
      data-topo-detail={dataDetail}
      data-topo-orientation={dataOrientation}
      tabIndex={0}
      {...viewportBind}
      onClick={onClick}
      onPointerLeave={(ev) => {
        viewportBind.onPointerLeave?.(ev);
        onPointerLeave?.();
      }}
      style={{
        position: "relative",
        height,
        overflow: "hidden",
        border: "1px solid " + borderColor,
        borderRadius: 10,
        background: cardBg,
        cursor: panning ? "grabbing" : "grab",
        // Dragging a canvas must not select surrounding UI text.
        userSelect: "none",
        touchAction: "none",
      }}
    >
      {children}
    </div>
  );
}
