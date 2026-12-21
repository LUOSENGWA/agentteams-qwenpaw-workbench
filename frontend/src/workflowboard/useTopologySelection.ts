import type * as ReactNS from "react";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

/** Selection with a short, reversible popover-close transition. */
export function useTopologySelection(onClear?: () => void, closeMs = 180) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [closingId, setClosingId] = React.useState<string | null>(null);
  const timerRef = React.useRef<number | null>(null);

  const cancelClose = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setClosingId(null);
  }, []);

  const select = React.useCallback(
    (id: string) => {
      cancelClose();
      setSelectedId(id);
    },
    [cancelClose],
  );

  const restore = React.useCallback(
    (id: string | null) => {
      cancelClose();
      setSelectedId(id);
    },
    [cancelClose],
  );

  const clear = React.useCallback(
    (immediate = false) => {
      onClear?.();
      if (immediate) {
        cancelClose();
        setSelectedId(null);
        return;
      }
      if (!selectedId) return;
      setClosingId(selectedId);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setSelectedId(null);
        setClosingId(null);
        timerRef.current = null;
      }, closeMs);
    },
    [cancelClose, closeMs, onClear, selectedId],
  );

  React.useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  return { selectedId, closingId, select, clear, cancelClose, restore };
}
