import type { PendingItem } from "../pending/types";
import type { RuntimeApproval } from "./runtimeHitl";
import { runtimeApprovalPendingId } from "../pending/runtimeApproval.ts";
import { legacyApprovalPendingId } from "../pending/approvalIds.ts";

export type HitlAuditAction = "request" | "answer" | "expire";

export interface HitlAuditWrite {
  action: HitlAuditAction;
  request_key: string;
  confirmation_id: string;
  room_id?: string;
  agent_id?: string;
  runtime?: string;
  tool_name?: string;
  answer?: string;
  elapsed_ms?: number;
}

function pendingAudit(
  item: PendingItem,
  action: HitlAuditAction,
  answer?: string,
): HitlAuditWrite | null {
  if (item.kind !== "approval" || !item.id) return null;
  return {
    action,
    request_key: item.id,
    confirmation_id: item.requestId || item.eventId || item.id,
    ...(item.roomId ? { room_id: item.roomId } : {}),
    ...(item.sender ? { agent_id: item.sender } : {}),
    runtime: item.id.startsWith("runtime:") ? "runtime" : "legacy",
    ...(item.toolName ? { tool_name: item.toolName } : {}),
    ...(answer ? { answer } : {}),
    elapsed_ms: Math.max(0, Date.now() - item.createdAt),
  };
}

export function hitlAuditForPendingItem(
  item: PendingItem,
  action: "request" | "expire",
): HitlAuditWrite | null {
  return pendingAudit(item, action, action === "expire" ? "expired" : undefined);
}

export function hitlAuditForLegacyAnswer(
  roomId: string,
  eventId: string,
  targetMxid: string,
  command: string,
): HitlAuditWrite {
  return {
    action: "answer",
    request_key: legacyApprovalPendingId(roomId, eventId),
    confirmation_id: eventId,
    room_id: roomId,
    agent_id: targetMxid,
    runtime: "legacy",
    answer: /deny|reject|拒绝/i.test(command) ? "deny" : "approve",
  };
}

export function hitlAuditForRuntimeAnswer(
  roomId: string,
  sender: string,
  approval: RuntimeApproval,
  decision: "approved" | "rejected",
): HitlAuditWrite {
  return {
    action: "answer",
    request_key: runtimeApprovalPendingId(roomId, sender, approval),
    confirmation_id: approval.request_id,
    room_id: roomId,
    agent_id: sender,
    runtime: approval.runtime || "runtime",
    ...(approval.tool_name ? { tool_name: approval.tool_name } : {}),
    answer: decision,
  };
}
