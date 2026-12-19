import type { PendingItem } from "./types";

/** 结构化运行时审批与 legacy 房间审批的稳定 id 命名空间。两者都以
 * Matrix event 为事实边界；同一 event 的 runtime 结构化事件与 legacy
 * 文本审批只保留一份待办。 */
export const RUNTIME_APPROVAL_ID_PREFIX = "runtime:";
export const LEGACY_APPROVAL_ID_PREFIX = "legacy:";

function idPart(value: string): string {
  return encodeURIComponent(value);
}

export function legacyApprovalPendingId(
  roomId: string,
  eventId: string,
): string {
  return `${LEGACY_APPROVAL_ID_PREFIX}${idPart(roomId)}:${idPart(eventId)}`;
}

/**
 * Pending upsert 前的审批同源去重：
 * - runtime 是 event 级规范源：legacy 到达时若已有同 room/event runtime 项，
 *   返回 null（跳过）；
 * - runtime 到达时移除同 room/event 的 legacy 影子；
 * - 其它情况原样返回。
 */
export function approvalUpsertGuard(
  items: PendingItem[],
  item: PendingItem,
): PendingItem[] | null {
  if (item.kind !== "approval" || !item.roomId || !item.eventId) return items;
  if (item.id.startsWith(LEGACY_APPROVAL_ID_PREFIX)) {
    const runtimeExists = items.some(
      (it) =>
        it.id !== item.id &&
        it.kind === "approval" &&
        it.id.startsWith(RUNTIME_APPROVAL_ID_PREFIX) &&
        it.roomId === item.roomId &&
        it.eventId === item.eventId,
    );
    return runtimeExists ? null : items;
  }
  if (!item.id.startsWith(RUNTIME_APPROVAL_ID_PREFIX)) return items;
  return items.filter(
    (it) =>
      it.id === item.id ||
      it.kind !== "approval" ||
      !it.id.startsWith(LEGACY_APPROVAL_ID_PREFIX) ||
      it.roomId !== item.roomId ||
      it.eventId !== item.eventId,
  );
}
