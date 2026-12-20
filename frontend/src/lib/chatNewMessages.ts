/**
 * New messages appended after the previously rendered tail.
 *
 * The messages array can also grow by prepending history; only a changed tail
 * means new live messages. When the old tail disappeared (server replaced the
 * page), callers fall back to the single last message so they still stick /
 * count once rather than assuming every loaded message is new.
 */
export function newMessagesAfterTail<T extends { event_id?: string }>(
  messages: readonly T[],
  previousTailId: string,
): T[] {
  if (!previousTailId) return [];
  const idx = messages.findIndex((m) => m.event_id === previousTailId);
  return idx >= 0 ? messages.slice(idx + 1) : [];
}
