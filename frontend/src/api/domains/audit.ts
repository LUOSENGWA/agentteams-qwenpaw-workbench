// 审计事件域（controller /api/v1/audit）。

import { requestJson } from "../shared";
import { cachedRequest } from "../../requestCache";
import type { HitlAuditWrite } from "../../lib/hitlAudit";

// ── 审计事件（A7；上游 #1270 GET /api/v1/audit，Controller 持久审计存储
// 读侧，MinIO JSONL 追加式，覆盖全部入口：dashboard / CLI / API）──────
// 作用域（与 worker/team 读 API 一致）：
//   L1（admin/manager，无 ?team=）= 全部事件（含无团队的全局事件）；
//   L2（team leader / L2 human）= ?team= 必填（400），跨团队读=404 反探测；
//   worker 身份 = 403 默认拒绝（插件以 human 身份运行，不会命中）。
export interface AuditEvent {
  id?: string;
  source?: string;
  ts: string;
  kind: string; // capability | approval_level | channel | source | <action>
  actor: string;
  target: string;
  targetTeam?: string;
  action: string;
  capability?: string;
  before?: string[];
  after?: string[];
  detail?: string;
}

export interface LocalHitlAuditPage {
  source: string;
  events: AuditEvent[];
}

interface AuditPage {
  events: AuditEvent[];
  /** 仅当页满（可能还有后续）时存在。keyset 分页（timestamp,seq）。 */
  cursor?: string;
}

interface AuditQuery {
  team?: string;
  kind?: string;
  from?: string; // RFC3339
  to?: string; // RFC3339
  cursor?: string;
  limit?: number; // 默认 50，上限 200
}

/** 30s 缓存（与 AuditLog 30s 轮询同节奏；key 含
 * team/kind/from/to/cursor/limit 全参数——翻页各页独立条目）。 */
export function fetchAuditEvents(
  params: AuditQuery = {},
): Promise<AuditPage> {
  const q = new URLSearchParams();
  if (params.team) q.set("team", params.team);
  if (params.kind) q.set("kind", params.kind);
  if (params.from) q.set("from", params.from);
  if (params.to) q.set("to", params.to);
  if (params.cursor) q.set("cursor", params.cursor);
  q.set("limit", String(params.limit ?? 50));
  const key = `audit:${params.team ?? ""}:${params.kind ?? ""}:${params.from ?? ""}:${params.to ?? ""}:${params.cursor ?? ""}:${params.limit ?? 50}`;
  return cachedRequest(
    key,
    30_000,
    () =>
      requestJson(
        `/agentteams-proxy/controller/api/v1/audit?${q.toString()}`,
        undefined,
        30000,
      ) as Promise<AuditPage>,
    { tags: ["audit"] },
  );
}

/** 工作台 connector 本地 HITL 审计（按当前 Matrix 账号隔离；非 controller 治理审计）。 */
export async function fetchLocalHitlAudit(params: {
  from?: string;
  to?: string;
  kind?: string;
  limit?: number;
} = {}): Promise<LocalHitlAuditPage> {
  const q = new URLSearchParams();
  if (params.from) q.set("from", params.from);
  if (params.to) q.set("to", params.to);
  if (params.kind) q.set("kind", params.kind);
  q.set("limit", String(params.limit ?? 200));
  return (await requestJson(
    `/agentteams-proxy/hitl/audit?${q.toString()}`,
  )) as LocalHitlAuditPage;
}

/** 记录工作台本地 HITL 观测事件（actor 由 connector 从当前 Matrix 账号派生）。 */
export async function recordHitlAudit(input: HitlAuditWrite): Promise<boolean> {
  try {
    await requestJson("/agentteams-proxy/hitl/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return true;
  } catch {
    return false;
  }
}
