// Inbox event pagination and local counter helpers. The host API returns
// filter-specific total/unread_count alongside a bounded events page; these
// pure helpers keep appended pages, refresh first-page merges, and local
// delete/read count adjustments consistent.
import type { InboxEvent } from "../api";

function dedupeAppend(prev: InboxEvent[], next: InboxEvent[]): InboxEvent[] {
  const seen = new Set(prev.map((e) => e.id));
  const out = prev.slice();
  for (const ev of next) {
    if (!ev || seen.has(ev.id)) continue;
    seen.add(ev.id);
    out.push(ev);
  }
  return out;
}

/** Merge a refreshed first page with pages the user already loaded. When the
 * filter changes (reset=true) the previous list belongs to another filter. */
export function mergeInboxFirstPage(
  prev: InboxEvent[],
  first: InboxEvent[],
  total?: number,
  reset = false,
): InboxEvent[] {
  if (reset) return dedupeAppend([], first);
  const firstIds = new Set(first.map((e) => e.id));
  let merged = dedupeAppend(
    dedupeAppend([], first),
    prev.filter((e) => !firstIds.has(e.id)),
  );
  if (typeof total === "number" && total >= 0 && merged.length > total) {
    merged = merged.slice(0, total);
  }
  return merged;
}

export function appendInboxPage(prev: InboxEvent[], page: InboxEvent[]): InboxEvent[] {
  return dedupeAppend(prev, page);
}

export function inboxCountsAfterMarkRead(
  total: number,
  unread: number,
  ev: InboxEvent,
  unreadOnly: boolean,
): { total: number; unread: number } {
  const wasUnread = !ev.read;
  return {
    total: unreadOnly && wasUnread ? Math.max(0, total - 1) : total,
    unread: wasUnread ? Math.max(0, unread - 1) : unread,
  };
}

export function inboxCountsAfterDelete(
  total: number,
  unread: number,
  ev: InboxEvent,
): { total: number; unread: number } {
  return {
    total: Math.max(0, total - 1),
    unread: ev.read ? unread : Math.max(0, unread - 1),
  };
}
