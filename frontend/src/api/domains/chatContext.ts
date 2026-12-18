// 会话上下文用量 / 压缩 / 取消（Controller 1.3.0、Dashboard #390）。
// 端点：GET /api/v1/chat/context?room_id&agent_id；POST /compact；POST /cancel。
// 响应：{status: ready|busy|queued|compacting|failed|unsupported|unavailable,
//        used_tokens?, window_tokens?, run_id?, read_only?}。
import { controllerRequest } from "../shared";
import { listWorkerSummaries } from "./crd";
import {
  parseManagerIdentities,
  type ChatContextUsageLike,
} from "../../lib/chatContext";
import { workerDisplayName } from "../../lib/workerDisplayName";

export interface ChatContextUsage extends ChatContextUsageLike {
  status: string;
  run_id?: string;
}

export interface RoomAgentIdentity {
  id: string;
  name: string;
  kind: "worker" | "manager";
}

export async function fetchChatContext(
  roomId: string,
  agentId: string,
): Promise<ChatContextUsage> {
  const query =
    "room_id=" + encodeURIComponent(roomId) + "&agent_id=" + encodeURIComponent(agentId);
  return (await controllerRequest(
    "GET",
    "/chat/context?" + query,
  )) as ChatContextUsage;
}

export async function compactChatContext(
  roomId: string,
  agentId: string,
): Promise<ChatContextUsage> {
  return (await controllerRequest("POST", "/chat/context/compact", {
    room_id: roomId,
    agent_id: agentId,
  })) as ChatContextUsage;
}

export async function cancelChatContext(
  roomId: string,
  agentId: string,
): Promise<ChatContextUsage> {
  return (await controllerRequest("POST", "/chat/context/cancel", {
    room_id: roomId,
    agent_id: agentId,
  })) as ChatContextUsage;
}

interface IdentityCache {
  at: number;
  rows: RoomAgentIdentity[];
}

let identityCache: IdentityCache | null = null;

/** 可查询 Agent 身份清单（Worker 恒可读；Manager 需 L1，L2 403 时忽略）。
 * 结果缓存 60s；真实可查询范围由 Controller（房间成员/权限）二次校验。 */
export async function listRoomAgentIdentities(
  force = false,
): Promise<RoomAgentIdentity[]> {
  if (!force && identityCache && Date.now() - identityCache.at < 60_000) {
    return identityCache.rows;
  }
  const seen = new Map<string, RoomAgentIdentity>();
  try {
    for (const w of await listWorkerSummaries()) {
      if (w.matrixUserID && !seen.has(w.matrixUserID)) {
        seen.set(w.matrixUserID, {
          id: w.matrixUserID,
          name: workerDisplayName(w),
          kind: "worker",
        });
      }
    }
  } catch {
    // Worker 列表不可用（旧 Controller/权限）→ 只尝试 managers。
  }
  try {
    const raw = await controllerRequest("GET", "/managers");
    for (const m of parseManagerIdentities(raw)) {
      if (!seen.has(m.id)) {
        seen.set(m.id, { id: m.id, name: m.name, kind: "manager" });
      }
    }
  } catch {
    // Manager 列表仅 L1 可读；L2 忽略（仅 Worker 可查）。
  }
  const rows = Array.from(seen.values());
  identityCache = { at: Date.now(), rows };
  return rows;
}
