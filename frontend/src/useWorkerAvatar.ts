// Shared avatar images (Controller OSS) for Workers and Teams, with Matrix
// fallback at call sites. The Team list previously read only Matrix member
// avatars while Worker detail read the shared image, so a just-updated avatar
// could appear twice with two different images until Matrix profile sync /
// room refresh completed.
import type * as ReactNS from "react";

import { fetchManagerAvatarBlob } from "./api/domains/managerAvatar";
import { fetchTeamAvatarBlob } from "./api/domains/teamAvatar";
import { fetchWorkerAvatarBlob } from "./api/domains/workerAvatar";

export type SharedAvatarKind = "worker" | "team" | "manager";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

const CHANGED_EVENT = "agentteams-avatar-changed";
const CACHE_CAP = 300;
/** Cache key = "<kind>:<name>" so Worker and Team namespaces never collide. */
const cache = new Map<string, string | null>();
const inflight = new Map<string, Promise<string | null>>();
const generations = new Map<string, number>();

const keyOf = (kind: SharedAvatarKind, name: string): string => kind + ":" + name;

function generationOf(key: string): number {
  return generations.get(key) || 0;
}

/** Drop one cache entry and release its object URL, if it had one. */
function release(key: string): void {
  const existing = cache.get(key);
  if (typeof existing === "string") URL.revokeObjectURL(existing);
  cache.delete(key);
}

function remember(key: string, url: string | null): void {
  if (cache.has(key)) release(key);
  if (cache.size >= CACHE_CAP) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) release(oldest);
  }
  cache.set(key, url);
}

async function fetchShared(
  kind: SharedAvatarKind,
  name: string,
  key: string,
  at: number,
): Promise<string | null> {
  try {
    const blob =
      kind === "team"
        ? await fetchTeamAvatarBlob(name)
        : kind === "manager"
          ? await fetchManagerAvatarBlob(name)
          : await fetchWorkerAvatarBlob(name);
    if (!blob) {
      if (generationOf(key) === at) remember(key, null);
      return null;
    }
    const url = URL.createObjectURL(blob);
    // A newer generation superseded this fetch: drop the result and release
    // its object URL instead of caching a stale image.
    if (generationOf(key) !== at) {
      URL.revokeObjectURL(url);
      return null;
    }
    remember(key, url);
    return url;
  } catch {
    /* endpoint missing/network failure → fallback at call site */
    return null;
  }
}

function loadShared(
  kind: SharedAvatarKind,
  name: string,
  key: string,
  at: number,
): Promise<string | null> {
  const pending = fetchShared(kind, name, key, at);
  pending.finally(() => {
    if (inflight.get(key) === pending) inflight.delete(key);
  });
  return pending;
}

/** Invalidate one shared avatar and notify its subscribers. */
export function notifyAvatarChanged(kind: SharedAvatarKind, name: string): void {
  const key = keyOf(kind, name);
  generations.set(key, generationOf(key) + 1);
  release(key);
  inflight.delete(key);
  window.dispatchEvent(
    new CustomEvent(CHANGED_EVENT, { detail: { kind, name } }),
  );
}

export function notifyWorkerAvatarChanged(name: string): void {
  notifyAvatarChanged("worker", name);
}

export function notifyTeamAvatarChanged(name: string): void {
  notifyAvatarChanged("team", name);
}

export function notifyManagerAvatarChanged(name: string): void {
  notifyAvatarChanged("manager", name);
}

/** Shared avatar object URL; undefined while loading or unset. */
export function useSharedAvatar(
  kind: SharedAvatarKind,
  name?: string,
): string | undefined {
  const key = name ? keyOf(kind, name) : "";
  const [tick, setTick] = React.useState(0);
  const [src, setSrc] = React.useState<string | undefined>(() => {
    if (!key) return undefined;
    return cache.get(key) || undefined;
  });

  React.useEffect(() => {
    if (!key) return;
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ kind?: string; name?: string }>)
        .detail;
      if (detail?.kind === kind && detail?.name === name) {
        setTick((value) => value + 1);
      }
    };
    window.addEventListener(CHANGED_EVENT, onChange);
    return () => window.removeEventListener(CHANGED_EVENT, onChange);
  }, [key, kind, name]);

  React.useEffect(() => {
    if (!key || !name) {
      setSrc(undefined);
      return;
    }
    if (cache.has(key)) {
      setSrc(cache.get(key) || undefined);
      return;
    }
    setSrc(undefined);
    let alive = true;
    const at = generationOf(key);
    let pending = inflight.get(key);
    if (!pending) {
      pending = loadShared(kind, name, key, at);
      inflight.set(key, pending);
    }
    void pending.then((url) => {
      if (alive) setSrc(url || undefined);
    });
    return () => {
      alive = false;
    };
  }, [key, name, kind, tick]);

  return src;
}

export function useSharedWorkerAvatar(name?: string): string | undefined {
  return useSharedAvatar("worker", name);
}

export function useSharedTeamAvatar(name?: string): string | undefined {
  return useSharedAvatar("team", name);
}

export function useSharedManagerAvatar(name?: string): string | undefined {
  return useSharedAvatar("manager", name);
}
