import type { RuntimeApproval } from "../lib/runtimeHitl";
import {
  RUNTIME_APPROVAL_ID_PREFIX,
  legacyApprovalPendingId,
} from "./approvalIds.ts";
import type { PendingItem } from "./types";

export type RuntimeApprovalResolution = {
  id: string;
  status: "answered" | "expired";
  answer?: string;
};

export interface RuntimeApprovalPendingSink {
  upsert(item: PendingItem): void;
  resolve(
    id: string,
    input: { status: "answered" | "expired"; answer?: string },
  ): void;
}

function idPart(value: string): string {
  return encodeURIComponent(value);
}

/** 同一请求的 pending / 终态事件必须得到同一 id；room/sender/request/context
 * 缺一不可，否则跨房间或跨 runtime 会把不同审批混成一条。 */
export function runtimeApprovalPendingId(
  roomId: string,
  sender: string,
  approval: RuntimeApproval,
): string {
  return RUNTIME_APPROVAL_ID_PREFIX + [
    idPart(roomId),
    idPart(sender),
    idPart(approval.request_id),
    idPart(approval.context_id ?? ""),
  ].join(":");
}

function isExpired(approval: RuntimeApproval, now: number): boolean {
  return (
    typeof approval.expires_at === "number" &&
    approval.expires_at > 0 &&
    approval.expires_at < now
  );
}

/** pending 请求 → 统一待办。只保留摘要字段；parameters 永远不进 pending
 * store / localStorage（聊天卡片仍按原消息渲染）。 */
export function runtimeApprovalPendingItem(
  roomId: string,
  eventId: string,
  sender: string,
  ts: number,
  approval: RuntimeApproval,
  now = Date.now(),
): PendingItem | null {
  if (!roomId || !sender || !approval.request_id) return null;
  if (approval.status !== "pending" || isExpired(approval, now)) return null;
  return {
    id: runtimeApprovalPendingId(roomId, sender, approval),
    source: "room_message",
    kind: "approval",
    roomId,
    eventId,
    sender,
    toolName: approval.tool_name || undefined,
    severity: approval.severity || undefined,
    requestId: approval.request_id,
    contextId: approval.context_id || undefined,
    createdAt: ts > 0 ? ts : now,
    expiresAt:
      typeof approval.expires_at === "number" && approval.expires_at > 0
        ? approval.expires_at
        : undefined,
  };
}

/** 终态事件（approved/rejected/cancelled/expired）或已过 expires_at 的 pending
 * 请求 → 精确移除同一 id 的待办。pending 且未过期返回 null。 */
export function runtimeApprovalResolution(
  roomId: string,
  sender: string,
  approval: RuntimeApproval,
  now = Date.now(),
): RuntimeApprovalResolution | null {
  if (!roomId || !sender || !approval.request_id) return null;
  if (approval.status === "pending") {
    if (!isExpired(approval, now)) return null;
    return {
      id: runtimeApprovalPendingId(roomId, sender, approval),
      status: "expired",
    };
  }
  return {
    id: runtimeApprovalPendingId(roomId, sender, approval),
    status: approval.status === "expired" ? "expired" : "answered",
    ...(approval.status === "expired" ? {} : { answer: approval.status }),
  };
}

/** 单条运行时审批事件 → store。两个入口（SSE、活动房间时间线）共用同一
 * 判定，避免“房间内已经清掉、全局池还亮着”或反向残留。 */
export function applyRuntimeApprovalEvent(
  sink: RuntimeApprovalPendingSink,
  roomId: string,
  eventId: string,
  sender: string,
  ts: number,
  approval: RuntimeApproval,
  now = Date.now(),
  onPending?: (item: PendingItem) => void,
): void {
  const item = runtimeApprovalPendingItem(
    roomId,
    eventId,
    sender,
    ts,
    approval,
    now,
  );
  if (item) {
    sink.upsert(item);
    onPending?.(item);
    return;
  }
  const resolution = runtimeApprovalResolution(roomId, sender, approval, now);
  if (resolution) {
    const input = {
      status: resolution.status,
      ...(resolution.answer ? { answer: resolution.answer } : {}),
    };
    sink.resolve(resolution.id, input);
    // Legacy 文本审批与 structured runtime approval 可指向同一 Matrix event；
    // runtime 终态时顺手封掉 legacy companion id，避免 /room-approvals 的
    // 滞后列表把同一请求重新放回待办池。
    if (eventId) sink.resolve(legacyApprovalPendingId(roomId, eventId), input);
  }
}
