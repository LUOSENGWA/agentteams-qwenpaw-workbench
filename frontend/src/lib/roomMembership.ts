import type { RoomInfo, TeamMember, TeamRoom } from "../api";

/** SSE room_list_update 房间载荷里与成员刷新相关的子集。 */
export interface RoomListMemberUpdate {
  room_id?: string;
  member_count?: number;
  new?: boolean;
}

/**
 * 找出成员数发生变化的房间（含 SSE 新增房间）。
 * 成员数未变不请求，避免每个 /sync 帧对全量房间打 /info。
 */
export function roomIdsWithMemberCountChange(
  rooms: TeamRoom[],
  updates: RoomListMemberUpdate[],
): string[] {
  const byId = new Map(rooms.map((room) => [room.room_id, room]));
  const changed = new Set<string>();
  for (const update of updates) {
    if (!update?.room_id || typeof update.member_count !== "number") continue;
    const current = byId.get(update.room_id);
    if (!current || current.member_count !== update.member_count) {
      changed.add(update.room_id);
    }
  }
  return [...changed];
}

/** /matrix/rooms/{id}/info 成员 → 工作台房间成员索引。 */
export function membersFromRoomInfo(
  info: Pick<RoomInfo, "members">,
): Record<string, TeamMember> {
  const members: Record<string, TeamMember> = {};
  for (const member of info.members || []) {
    if (!member?.user_id) continue;
    members[member.user_id] = {
      display_name: member.display_name || member.user_id,
      ...(member.avatar_url ? { avatar_url: member.avatar_url } : {}),
    };
  }
  return members;
}

/** 将刚取回的房间成员合并进已有房间对象，保留其他字段。 */
export function mergeRoomMembers(
  room: TeamRoom,
  info: Pick<RoomInfo, "members" | "member_count">,
): TeamRoom {
  return {
    ...room,
    member_count:
      typeof info.member_count === "number"
        ? info.member_count
        : room.member_count,
    members: membersFromRoomInfo(info),
  };
}
