// 审批域（/approval/*、controller /workers/*/approval、/room-approvals）：QwenPaw approval_level + 房间审批队列。

import { requestJson } from "../shared";
import { cachedRequest, invalidateTags } from "../../requestCache";
import { publishApprovalCount } from "../../approvalsStore";

// 原「宿主审批队列」段（PendingApproval /
// fetchPendingApprovals / sendApprovalAction，GET /console/push-messages）
// 已删除——集群 Worker 的 Tool Guard 审批发生在 Worker 所在进程，本机宿主队列
// 恒 0（查证 + 真机「首页没有」实锤）。房间审批源 =
// GET /room-approvals（下方 RoomApproval/fetchRoomApprovals）+ 批准/拒绝
// 走 sendApprovalCommand（带 @Worker 的房间命令）。

// ── Worker 工具执行安全（QwenPaw 原生 approval_level 四模式）────
interface ApprovalItem {
  agent: string;
  container: string;
  kind: string;
  state: string;
  approval_level: string | null;
  error: string;
}

interface ApprovalListResponse {
  items: ApprovalItem[];
  levels: string[];
}

/** 30s 缓存（列表类；key 含 agent；setApprovalLevel/setWorkerApproval
 * 成功后 invalidateTags(["approvals"]) 覆盖）。 */
export function fetchApprovalList(
  agent?: string,
): Promise<ApprovalListResponse> {
  const q = agent ? `?agent=${encodeURIComponent(agent)}` : "";
  return cachedRequest(
    `approval-list:${agent ?? ""}`,
    30_000,
    () =>
      requestJson(
        `/agentteams-proxy/approval/list${q}`,
      ) as Promise<ApprovalListResponse>,
    { tags: ["approvals"] },
  );
}

interface ApprovalSetResult {
  ok: boolean;
  agent: string;
  level: string;
  verified: string | null;
  note: string;
}

export async function setApprovalLevel(
  agent: string,
  level: string,
): Promise<ApprovalSetResult> {
  const r = (await requestJson(`/agentteams-proxy/approval/set`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agent, level }),
  })) as ApprovalSetResult;
  invalidateTags(["approvals"]);
  return r;
}

// ── #1216 Controller 审批端点（L1/L2 统一主路径）────
// 走 catch-all 透传（agentteams-proxy/controller/api/v1/...）：admin
// token 在 → Bearer admin token；空 → Matrix access_token（L2
// team-scoped 可读写本团队 Worker；OFF 需 approval_policy capability
// #1273→403 透传；team leader 只读→PUT 403；跨团队→404）。
// 旧 Controller（< 含 #1216 版本）→ 404 = 版本门控，调用方回退旧
// /approval/list|set（docker 直读/PUT running-config，L1-only）。
/** 30s 缓存（key=worker 名；setWorkerApproval 成功后失效同 tag）。 */
export function fetchWorkerApproval(
  name: string,
): Promise<{ approval_level: string }> {
  return cachedRequest(
    `worker-approval:${name}`,
    30_000,
    () =>
      requestJson(
        `/agentteams-proxy/controller/api/v1/workers/${encodeURIComponent(
          name,
        )}/approval`,
      ) as Promise<{ approval_level: string }>,
    { tags: ["approvals"] },
  );
}

export async function setWorkerApproval(
  name: string,
  level: string,
): Promise<{ approval_level: string }> {
  const r = (await requestJson(
    `/agentteams-proxy/controller/api/v1/workers/${encodeURIComponent(
      name,
    )}/approval`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approval_level: level }),
    },
  )) as { approval_level: string };
  invalidateTags(["approvals"]);
  return r;
}

// ── 待工具审批请求（Worker Tool Guard HITL 主动通知）────
// 数据源 = sync_watcher /sync 事件流实时缓冲 + 全量扫描 bootstrap（10s
// 缓存）。approve/deny 走 sendRoomMessage 发房间命令（RoomChat 审批卡
// 同款语义），非宿主原生审批队列。

export interface RoomApproval {
  room_id: string;
  room_name: string;
  event_id: string;
  sender: string;
  body: string;
  ts: number;
  /** approval=🛡️ Approval Required（新版）；legacy=⏳ Waiting for approval。 */
  kind: string;
  approve_cmd: string;
  deny_cmd: string;
}

export interface RoomApprovalPage {
  approvals: RoomApproval[];
  count: number;
}

/** 房间审批队列（/room-approvals）。
 * 15s 读缓存 + 在飞去重：首页/通知面板/聊天页三组件多触发源合流——
 * 任一 15s 窗内已取过即零拨号，同刻并发共享同一 Promise。
 * force=true 绕过缓存（审批动作后由 sendApprovalCommand 统一失效
 * "room-approvals" 标签，无需调用方逐个 force）。 */
async function loadRoomApprovalsPage(
  limit = 30,
  force = false,
): Promise<RoomApprovalPage> {
  return cachedRequest(
    `room-approvals:${limit}`,
    15000,
    async () => {
      const raw = (await requestJson(
        `/agentteams-proxy/room-approvals?limit=${limit}`,
      )) as Record<string, unknown>;
      const list = (Array.isArray(raw.approvals)
        ? raw.approvals
        : []) as RoomApproval[];
      // 真实取数（缓存未命中/loader 执行）→ 发布共享计数：侧栏徽标
      // 等被动订阅者零拨号跟随（见 approvalsStore 模块头注释）。
      publishApprovalCount(list.length);
      const total = Number(raw.count);
      return {
        approvals: list,
        count: Number.isFinite(total) && total >= 0 ? total : list.length,
      };
    },
    { force, tags: ["room-approvals"] },
  );
}

export async function fetchRoomApprovals(
  limit = 30,
  force = false,
): Promise<RoomApproval[]> {
  return (await loadRoomApprovalsPage(limit, force)).approvals;
}

/** 统一 pending 同步需要知道 /room-approvals 是否被截断（count > 列表），
 * 截断时不拿短列表去移除已有待办。 */
export async function fetchRoomApprovalsPage(
  limit = 30,
  force = false,
): Promise<RoomApprovalPage> {
  return loadRoomApprovalsPage(limit, force);
}
// ── TaskForge 通用审批（work.approvals，服务端已有；按 caller ACL 过滤）──
export interface TaskApproval {
  approval_id: string;
  subject_type: string;
  subject_id: string;
  action: string;
  requested_by: string;
  status: string;
  reason?: string;
  comment?: string;
  decision?: string;
  version: number;
  created_at: string;
  required_role?: string;
  quorum?: number;
  approver_type?: string;
  approver_uid?: string;
  resolved_role?: string;
  resolved_via?: string;
  resolved_actor?: string;
  expires_at?: string;
  decided_at?: string;
}

/** Pending TaskForge approvals (generic work.approvals surface). */
export async function fetchTaskApprovals(
  limit = 20,
  force = false,
): Promise<TaskApproval[]> {
  return cachedRequest(
    `task-approvals:${limit}`,
    15000,
    async () => {
      const raw = (await requestJson(
        `/agentteams-proxy/controller/api/v1/approvals?status=pending&limit=${limit}`,
      )) as { approvals?: TaskApproval[] };
      return Array.isArray(raw.approvals) ? raw.approvals : [];
    },
    { force, tags: ["task-approvals"] },
  );
}

/** Approve or reject one TaskForge approval; version is sent via If-Match. */
export async function decideTaskApproval(
  approvalId: string,
  decision: "approve" | "reject",
  comment = "",
  version?: number,
): Promise<TaskApproval> {
  const r = (await requestJson(
    `/agentteams-proxy/controller/api/v1/approvals/${encodeURIComponent(
      approvalId,
    )}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(version && version > 0 ? { "If-Match": String(version) } : {}),
      },
      body: JSON.stringify({ decision, comment }),
    },
  )) as TaskApproval;
  invalidateTags(["task-approvals"]);
  return r;
}

