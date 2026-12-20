// Shared wheel preference for all topology canvases. Default = mouse mode
// (wheel zooms, React Flow default); opt into trackpad mode (two-finger
// scroll pans, ctrl/meta + wheel/pinch still zooms), mirroring Miro's
// Mouse/Trackpad switch. Module store keeps mounted canvases in lockstep.

const host = window.QwenPaw.host;
const React = host.React;
export type TopoWheelMode = "zoom" | "pan";

const KEY = "wb.topoWheelMode";
let current: TopoWheelMode = "zoom";
try {
  if (window.localStorage.getItem(KEY) === "pan") current = "pan";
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
