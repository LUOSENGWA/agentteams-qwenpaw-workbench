
/** Horizontal flow when the canvas is wide enough and materially landscape. */
export function isWideTopology(
  width: number,
  height: number,
  minWidth = 560,
): boolean {
  return width >= minWidth && height > 0 && width >= height * 1.1;
}
