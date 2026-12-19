import type { PendingItem } from "./types";

export interface MentionRoomInput {
  room_id: string;
  name?: string;
  unread_highlight?: number;
  last_ts?: number;
}

export function mentionRoomPendingId(roomId: string, lastTs = 0): string {
  return `mention:${roomId}:${lastTs}`;
}

/** 房间上下文的全局 @我 待办（一个未读 @ 房间一条，而不是每消息一条）。
 * id 带 last_ts：新消息使房间更新后自然换代，已读清零后旧 id 不会再复活。 */
export function mentionRoomPendingItem(
  room: MentionRoomInput,
  now = Date.now(),
): PendingItem | null {
  const highlight = Number(room.unread_highlight) || 0;
  if (!room.room_id || highlight <= 0) return null;
  const lastTs = Number(room.last_ts) || 0;
  return {
    id: mentionRoomPendingId(room.room_id, lastTs),
    source: "room_message",
    kind: "mention",
    roomId: room.room_id,
    question: room.name || room.room_id,
    createdAt: lastTs > 0 ? lastTs : now,
    raw: `${highlight} unread @`,
  };
}
