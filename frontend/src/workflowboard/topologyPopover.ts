export type TopologyPopoverPlacement = {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  transformOrigin: string;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Shared anchoring math for node popovers on both topology renderers. */
export function placeTopologyPopover(input: {
  nodeScreenX: number;
  nodeScreenY: number;
  nodeScreenHeight: number;
  canvasW: number;
  canvasH: number;
}): TopologyPopoverPlacement {
  const canvasW = Math.max(1, input.canvasW);
  const canvasH = Math.max(1, input.canvasH);
  const width = Math.min(300, Math.max(160, canvasW - 16));
  const maxHeight = Math.min(300, Math.max(140, canvasH - 24));
  const left = clamp(
    input.nodeScreenX - width / 2,
    8,
    Math.max(8, canvasW - width - 8),
  );
  const below = input.nodeScreenY + input.nodeScreenHeight / 2 + 10;
  const above = input.nodeScreenY - input.nodeScreenHeight / 2 - 10 - maxHeight;
  const top = clamp(
    below + maxHeight <= canvasH - 8 ? below : above,
    8,
    Math.max(8, canvasH - maxHeight - 8),
  );
  return {
    left,
    top,
    width,
    maxHeight,
    transformOrigin:
      clamp(input.nodeScreenX - left, 0, width).toFixed(1) +
      "px " +
      clamp(input.nodeScreenY - top, 0, maxHeight).toFixed(1) +
      "px",
  };
}
