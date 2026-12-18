// Shared Worker avatar (Controller OSS) with Matrix fallback at call sites.
// The Team list previously read only Matrix member avatars while Worker detail
// read the shared image, so a just-updated avatar could appear twice with two
// different images until Matrix profile sync / room refresh completed.
import type * as ReactNS from "react";

import { fetchWorkerAvatarBlob } from "./api/domains/workerAvatar";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

const CHANGED_EVENT = "agentteams-worker-avatar-changed";
const CACHE_CAP = 300;
const cache = new Map<string, string | null>();
const inflight = new Map<string, Promise<string | null>>();
const generations = new Map<string, number>();

function generationOf(name: string): number {
  return generations.get(name) || 0;
}

function remember(name: string, url: string | null): void {
  if (cache.size >= CACHE_CAP) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(name, url);
}

async function fetchShared(name: string, at: number): Promise<string | null> {
  try {
    const blob = await fetchWorkerAvatarBlob(name);
    if (!blob) {
      if (generationOf(name) === at) remember(name, null);
      return null;
    }
    const url = URL.createObjectURL(blob);
    if (generationOf(name) === at) remember(name, url);
    return url;
  } catch {
    /* endpoint missing/network failure → Matrix fallback at call site */
    return null;
  }
}

function loadShared(name: string, at: number): Promise<string | null> {
  const pending = fetchShared(name, at);
  pending.finally(() => {
    if (inflight.get(name) === pending) inflight.delete(name);
  });
  return pending;
}

export function notifyWorkerAvatarChanged(name: string): void {
  generations.set(name, generationOf(name) + 1);
  cache.delete(name);
  inflight.delete(name);
  window.dispatchEvent(new CustomEvent(CHANGED_EVENT, { detail: { name } }));
}

/** Shared Worker avatar object URL; undefined while loading or unset. */
export function useSharedWorkerAvatar(name?: string): string | undefined {
  const [tick, setTick] = React.useState(0);
  const [src, setSrc] = React.useState<string | undefined>(() => {
    if (!name) return undefined;
    return cache.get(name) || undefined;
  });

  React.useEffect(() => {
    if (!name) return;
    const onChange = (event: Event) => {
      const changed = (event as CustomEvent<{ name?: string }>).detail?.name;
      if (changed === name) setTick((value) => value + 1);
    };
    window.addEventListener(CHANGED_EVENT, onChange);
    return () => window.removeEventListener(CHANGED_EVENT, onChange);
  }, [name]);

  React.useEffect(() => {
    if (!name) {
      setSrc(undefined);
      return;
    }
    if (cache.has(name)) {
      setSrc(cache.get(name) || undefined);
      return;
    }
    setSrc(undefined);
    let alive = true;
    const at = generationOf(name);
    let pending = inflight.get(name);
    if (!pending) {
      pending = loadShared(name, at);
      inflight.set(name, pending);
    }
    void pending.then((url) => {
      if (alive) setSrc(url || undefined);
    });
    return () => {
      alive = false;
    };
  }, [name, tick]);

  return src;
}
