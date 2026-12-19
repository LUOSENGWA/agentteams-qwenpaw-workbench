import { sameRoomId } from "./projectRooms.ts";

export interface SecureInputRoom {
  room_id: string;
  member_count?: number;
  members?: Record<string, unknown>;
}

export interface ManagerRoomRef {
  matrixUserID?: string;
  roomID?: string;
}

/** Manager credential cards are only valid in the private Manager room:
 * exactly two members, the current user plus one unambiguous Manager. */
export function managerCredentialSender(
  room: SecureInputRoom | null | undefined,
  managers: ManagerRoomRef[] | undefined,
  myUserId: string | undefined,
): string | undefined {
  if (!room || !managers?.length) return undefined;
  const memberIds = Object.keys(room.members || {});
  if (memberIds.length !== 2) return undefined;
  if (typeof room.member_count === "number" && room.member_count !== 2) {
    return undefined;
  }
  const me = String(myUserId || "").trim();
  if (!me || !memberIds.includes(me)) return undefined;
  const matches = managers.filter(
    (m) => m.matrixUserID && sameRoomId(m.roomID, room.room_id),
  );
  if (matches.length !== 1) return undefined;
  const manager = matches[0];
  const managerId = manager.matrixUserID || "";
  if (!managerId || managerId === me || !memberIds.includes(managerId)) {
    return undefined;
  }
  return managerId;
}

export function isManagerCredentialRoom(
  room: SecureInputRoom | null | undefined,
  managers: ManagerRoomRef[] | undefined,
  myUserId: string | undefined,
): boolean {
  return Boolean(managerCredentialSender(room, managers, myUserId));
}
