import { humanizeInboxBody } from "../util.ts";
import {
  LEGACY_APPROVAL_ID_PREFIX,
  legacyApprovalPendingId,
} from "./approvalIds.ts";
import type { PendingItem } from "./types";

export interface LegacyApprovalInput {
  room_id?: string;
  event_id?: string;
  sender?: string;
  body?: string;
  ts?: number;
}

/** legacy 房间文本审批（/room-approvals 或 approval_request SSE）→ 统一 pending。
 * event_id 是去重键；扫描/SSE 均可能重复触发，稳定 id 保证只落一条。 */
export function legacyApprovalPendingItem(
  approval: LegacyApprovalInput,
  now = Date.now(),
): PendingItem | null {
  const roomId = String(approval.room_id || "");
  const eventId = String(approval.event_id || "");
  if (!roomId || !eventId) return null;
  const body = String(approval.body || "");
  const ts = Number(approval.ts);
  return {
    id: legacyApprovalPendingId(roomId, eventId),
    source: "room_message",
    kind: "approval",
    roomId,
    eventId,
    sender: approval.sender || undefined,
    question: humanizeInboxBody(body) || undefined,
    createdAt: Number.isFinite(ts) && ts > 0 ? ts : now,
    raw: body.slice(0, 500) || undefined,
  };
}

export { LEGACY_APPROVAL_ID_PREFIX };
