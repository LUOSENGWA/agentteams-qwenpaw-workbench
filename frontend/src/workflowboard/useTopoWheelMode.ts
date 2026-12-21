// Shared mouse-wheel preference for all topology canvases. Default = scroll
// (standard vertical wheel scroll); opt into mouse wheel zoom. Trackpad
// gestures never take a mode: two-finger scrolling pans and pinch zooms.
// Module store keeps mounted canvases in lockstep.

const host = window.QwenPaw.host;
const React = host.React;
export type TopoWheelMode = "zoom" | "scroll";

const KEY = "wb.topoWheelMode";
let current: TopoWheelMode = "scroll";
try {
  const saved = window.localStorage.getItem(KEY);
  if (saved === "zoom") current = "zoom";
  else if (saved === "pan") current = "scroll";
} catch {
  /* localStorage unavailable */
}
const listeners = new Set<(mode: TopoWheelMode) => void>();

export function setTopoWheelMode(mode: TopoWheelMode): void {
  current = mode;
  try {
    window.localStorage.setItem(KEY, mode);
  } catch {
    /* localStorage unavailable */
  }
  listeners.forEach((fn) => fn(mode));
}

export function useTopoWheelMode(): [
  TopoWheelMode,
  (mode: TopoWheelMode) => void,
] {
  const [mode, setMode] = React.useState<TopoWheelMode>(current);
  React.useEffect(() => {
    const fn = (m: TopoWheelMode) => setMode(m);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return [mode, setTopoWheelMode];
}
