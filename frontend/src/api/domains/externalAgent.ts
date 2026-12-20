/**
 * externalAgent.ts — 外部纳管 Agent 接入码域（#1681 Phase 1 前端）。
 *
 * 管理面（C-1 建 Agent / C-2 发码 / C-3 列码 / C-7 解绑）走既有通用
 * Controller 代理（controllerRequest，复用 admin-token 鉴权链；零新增
 * 后端路由）；本机绑定态走本插件 join 域端点（GET /agentteams-proxy/
 * join/status，无鉴权——读本地绑定凭证，Controller 侧带 Bearer bt-…）。
 *
 * Agent 列表口径：Controller 1.2.9+ 提供 GET /api/v1/agents 权威列表；
 * 旧 Controller（404/405）仍回退本地名册（localStorage
 * wb.externalAgents.v1 = 已创建 Agent id 列表），C-1 创建后入册，行数据
 * 逐 Agent GET /agents/{id} 拉（含 status/matrixUserId）。本地名册只是旧
 * Controller 的便利层，不是权威数据——Controller 侧 Agent 以列表或
 * GET /agents/{id} 为准。
 */
import {
  controllerRequest,
  requestJson,
  httpErrorDetail,
  httpErrorStatus,
} from "../shared";
import { translate } from "../../i18n";

/** C-1 请求体（契约冻结 schema 子集；Controller 校验 role ∈
 * worker|assistant，type/runtime 固定 external/qwenpaw）。 */
export interface CreateExternalAgentPayload {
  name: string;
  team: string;
  role: "worker" | "assistant";
  displayName: string;
  /** Owner Human CR name (Controller requires it for external agents). */
  ownerHuman: string;
  /** Optional subset of the owner's accessible teams. */
  delegatedTeams?: string[];
}

/** GET /agents/{id} 响应形态（LIVE 实测字段；跨版本防御性均可选）。 */
export interface ExternalAgentInfo {
  id: string;
  name: string;
  type?: string;
  runtime?: string;
  team?: string;
  role?: string;
  status?: string;
  displayName?: string;
  ownerHuman?: string;
  delegatedTeams?: string[];
  matrixHandle?: string;
  matrixUserId?: string;
  createdAt?: string;
}

/** C-3 码条目（明文 code 绝不出现在 C-3 响应——契约只回 codeId + 状态）。 */
export interface JoinCodeItem {
  codeId: string;
  state: "ISSUED" | "CONSUMED" | "EXPIRED" | "REVOKED" | string;
  createdAt?: string;
  expiresAt?: string;
  consumedAt?: string;
  consumedBy?: string;
}

/** C-2 发码响应（明文 code 仅此一次）。 */
export interface JoinCodeIssued {
  code: string;
  codeId: string;
  agentId?: string;
  state?: string;
}

/** 本机绑定态（GET /join/status；bound=false 时带 reason）。 */
export interface JoinStatus {
  bound: boolean;
  reason?: string;
  /** bound / unbound / revoked（后端本地状态标记与 Controller 状态归一）。 */
  state?: "bound" | "unbound" | "revoked" | string;
  agent?: ExternalAgentInfo;
  team?: string;
  role?: string;
  /** 仅非秘密本机身份：Matrix 账号 + homeserver（无 accessToken/password）。 */
  matrix?: {
    userId?: string;
    homeserverUrl?: string;
  };
  /** 本机绑定记录里的团队房间 id（只读）。 */
  rooms?: string[];
  channelAgentId?: string;
  lastSeenAt?: string;
  boundAt?: string;
  expiresAt?: string;
  localBoundAt?: string;
  revokedAt?: string;
  httpStatus?: number;
  localChannel?: {
    applied?: boolean;
    agentId?: string;
    reason?: string;
  };
}

const ROSTER_KEY = "wb.externalAgents.v1";

/** 读本地名册（id 列表；损坏/不存在 → 空数组）。 */
export function loadExternalAgentRoster(): string[] {
  try {
    const raw = window.localStorage.getItem(ROSTER_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list)
      ? list.filter((x) => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

/** 写本地名册（整表替换）。 */
export function saveExternalAgentRoster(ids: string[]): void {
  try {
    window.localStorage.setItem(ROSTER_KEY, JSON.stringify(ids));
  } catch {
    /* storage 不可用则名册退化为会话内态 */
  }
}

/** C-1：创建外部纳管 Agent。 */
export async function createExternalAgent(
  payload: CreateExternalAgentPayload,
): Promise<ExternalAgentInfo> {
  const body: Record<string, unknown> = {
    ...payload,
    type: "external",
    runtime: "qwenpaw",
  };
  const out = await controllerRequest("POST", "agents", body);
  return (out || {}) as ExternalAgentInfo;
}

/** 读取单个 Agent 详情（本地名册行的权威数据源）。 */
export async function fetchExternalAgent(
  id: string,
): Promise<ExternalAgentInfo> {
  const out = await controllerRequest("GET", "agents/" + id);
  return (out || {}) as ExternalAgentInfo;
}

/** C-2：发接入码（明文 code 仅此次响应返回）。 */
export async function issueJoinCode(
  agentId: string,
  ttlHours?: number,
): Promise<JoinCodeIssued> {
  const body: Record<string, unknown> = {};
  if (ttlHours) body.ttlHours = ttlHours;
  const out = await controllerRequest(
    "POST",
    "agents/" + agentId + "/join-codes",
    body,
  );
  return (out || {}) as JoinCodeIssued;
}

/** C-3：列码（含状态；无明文）。 */
export async function listJoinCodes(
  agentId: string,
): Promise<JoinCodeItem[]> {
  const out = await controllerRequest(
    "GET",
    "agents/" + agentId + "/join-codes",
  );
  const data = out as { items?: JoinCodeItem[] } | JoinCodeItem[];
  if (Array.isArray(data)) return data;
  return (data && Array.isArray(data.items) ? data.items : []) ?? [];
}

/** C-7：admin 解绑。 */
export async function unbindExternalAgent(
  agentId: string,
): Promise<Record<string, unknown>> {
  const out = await controllerRequest(
    "POST",
    "agents/" + agentId + "/unbind",
    {},
  );
  return (out || {}) as Record<string, unknown>;
}

/** 删除外部 Agent（Controller 先撤销 Matrix 身份/flag 任务，再删 CR）。 */
export async function deleteExternalAgent(
  agentId: string,
): Promise<Record<string, unknown>> {
  const out = await controllerRequest(
    "DELETE",
    "agents/" + encodeURIComponent(agentId),
  );
  return (out || {}) as Record<string, unknown>;
}

/** 接入码撤销（#1811 新端点，仅 ISSUED 状态有效；重复撤销为 no-op）。 */
export async function revokeJoinCode(
  agentId: string,
  codeId: string,
): Promise<Record<string, unknown>> {
  const out = await controllerRequest(
    "POST",
    "agents/" +
      encodeURIComponent(agentId) +
      "/join-codes/" +
      encodeURIComponent(codeId) +
      "/revoke",
    {},
  );
  return (out || {}) as Record<string, unknown>;
}

/**
 * 尝试读取 Controller Agent 列表（GET /api/v1/agents）。
 *
 * Controller 1.2.9+ 已有列表端点；旧 Controller 404/405 时返回
 * `{ items: [], unavailable: true }`，调用方回退本地名册诚实展示。
 */
export async function listExternalAgents(): Promise<{
  items: ExternalAgentInfo[];
  unavailable: boolean;
}> {
  try {
    const out = await controllerRequest("GET", "agents");
    const data = out as
      | unknown[]
      | { items?: unknown[]; agents?: unknown[] }
      | null
      | undefined;
    let raw: unknown[] | null = null;
    if (Array.isArray(data)) raw = data;
    else if (data && Array.isArray(data.items)) raw = data.items;
    else if (data && Array.isArray(data.agents)) raw = data.agents;
    if (!raw) return { items: [], unavailable: true };
    const items: ExternalAgentInfo[] = [];
    for (const entry of raw) {
      if (!entry || typeof entry !== "object") continue;
      const row = entry as Record<string, unknown>;
      const id = String(row.id || row.name || "");
      if (!id) continue;
      items.push({ ...(row as unknown as ExternalAgentInfo), id });
    }
    return { items, unavailable: false };
  } catch (err) {
    const status = httpErrorStatus(err);
    if (status === 404 || status === 405) {
      return { items: [], unavailable: true };
    }
    throw err;
  }
}

/** 本机绑定态（join 域端点；本地无绑定凭证 → bound=false 不抛）。 */
export async function fetchJoinStatus(): Promise<JoinStatus> {
  const out = (await requestJson(
    "/agentteams-proxy/join/status",
    undefined,
    30000,
  )) as JoinStatus;
  return out || { bound: false };
}

/** C-4 兑换（前端 token 输入/一键入群用；响应含一次性秘密，调用方不得渲染）。 */
export async function exchangeJoinCode(
  code: string,
  agentId?: string,
): Promise<unknown> {
  const body: Record<string, unknown> = { code };
  if (agentId) body.agentId = agentId;
  return await requestJson(
    "/agentteams-proxy/join/exchange",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    30000,
  );
}

/** C-6 本机自助撤销（成功后插件清本地凭证与本机 Matrix 频道身份）。 */
export async function revokeJoinBinding(
  reason?: string,
): Promise<Record<string, unknown>> {
  const body = reason ? { reason } : {};
  const out = await requestJson(
    "/agentteams-proxy/join/revoke",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    30000,
  );
  return (out || {}) as Record<string, unknown>;
}

/** 统一错误文案（Controller 4xx detail / 插件 502 detail）。 */
export function externalAgentErrorText(err: unknown): string {
  const detail = httpErrorDetail(err);
  return detail || translate("请求失败");
}
