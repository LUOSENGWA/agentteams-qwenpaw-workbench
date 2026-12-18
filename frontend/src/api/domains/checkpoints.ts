// 检查点域（controller /projects/*/history、/workers/*/checkpoints/*）：项目干预时间线 + Worker 检查点。

import { httpErrorStatus, requestJson, requestJsonFull } from "../shared";
import { cachedRequest } from "../../requestCache";

// ── 项目干预时间线 + Worker 检查点（端点，合并部署后生效）──────────

export interface ProjectHistorySnapshot {
  /** legacy 快照 = unixNano 文件名；字符串——19 位纳秒超出 JS 安全整数。 */
  timestamp?: string;
  /** service 快照 = project_history_snapshots 行（迁移 0061 起）。 */
  snapshotId?: number;
  eventType?: string;
  actorType?: string;
  actorId?: string;
  /** ISO-8601 created_at。 */
  createdAt?: string;
  /** 服务域快照的状态载荷（项目行 JSON）。 */
  state?: Record<string, unknown>;
}

interface ProjectHistoryResponse {
  project_id: string;
  snapshots: ProjectHistorySnapshot[];
}

interface CheckpointNode {
  ref: string;
  kind: string; // auto | snap | pre-restore | sha
  session_key: string;
  name: string;
  commit: string;
  sha: string;
  timestamp_ms: number;
  subject: string;
  query: string | null;
  channel: string;
  is_head: boolean;
  user_id: string;
  session_title?: string;
}

export interface CheckpointGraphResponse {
  nodes: CheckpointNode[];
  sessions: unknown[];
  summary: {
    total: number;
    auto: number;
    snapshots: number;
    safety: number;
    heads: number;
  };
  truncated: boolean;
}

export interface CheckpointStatusResponse {
  auto_enabled: boolean;
  has_checkpoints: boolean;
  workspace_dir: string;
}

/** Worker 运行 QwenPaw < 2.1（Controller 502 降级）——调用方渲染占位而非错误。 */
export class CheckpointUnavailableError extends Error {}

/** 控制器无 checkpoints/{graph,status} 路由（请求 404/405——旧版控制器，
 * 早于 #1186 检查点只读代理合并）——能力缺口而非错误；调用方隐藏入口并
 * 显示「该控制器不支持检查点图」。 */
export class CheckpointNotSupportedError extends Error {}

/** 能力探测（纯函数）：请求错误携带 HTTP 404/405 = 控制器无对应路由
 * （Go ServeMux 的 404 "404 page not found" / 405 Method Not Allowed）。
 * 502（QwenPaw<2.1）、网络错误等不算路由缺失。 */
export function checkpointRouteMissing(e: unknown): boolean {
  const status = httpErrorStatus(e);
  return status === 404 || status === 405;
}

/** SPA catch-all 识别（pre-#1186 旧控制器）：console 静态兜底对未知
 * /api/v1 路径返回 HTTP 200 + Content-Type text/html（而非 Go 的
 * 404/405 纯文本）。requestJson 对 JSON 解析失败静默返回 payload=null
 * （shared.ts），「路由缺失」与「空对象」在 payload 层不可区分——
 * 故必须在 shape 回退之前按 content-type 识别能力缺口。 */
export function checkpointHtmlResponse(response: Response | null): boolean {
  if (!response || response.status !== 200) return false;
  const ct = response.headers.get("content-type") || "";
  return ct.toLowerCase().includes("text/html");
}

/** 30s 缓存（列表类；key 含 projectId+teamId）。
 *
 * 契约边界（与 Controller 实现一致）：
 * - 端点只返回快照时间戳（后端 projectSnapshot 仅 timestamp 字段），不携带
 *   摘要；摘要需点开单快照端点读取 meta JSON 后抽取。
 * - 快照存放在对象存储的项目 meta 目录旁（history/{unixNano}.json），只覆盖
 *   带对象存储元数据的旧代际项目。服务域托管的项目没有 meta，列表端点返回
 *   404 {"message":"project not found"}（路由存在、项目不在该存储），与旧版
 *   Controller 的纯文本 404（路由缺失）语义不同——调用方按错误消息区分
 *   （分类纯函数见 lib/projectHistory.ts classifyProjectHistoryError）。 */
export function fetchProjectHistory(
  projectId: string,
  teamId?: string,
  force = false,
): Promise<ProjectHistoryResponse> {
  // teamId 可选：跨团队重名项目不带 = 409 ambiguous（同 /workflow 契约）。
  const teamQ = teamId ? `?team=${encodeURIComponent(teamId)}` : "";
  return cachedRequest(
    `project-history:${projectId}:${teamId ?? ""}`,
    30_000,
    async () => {
      const raw = (await requestJson(
        `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/history${teamQ}`,
      )) as unknown;
      const obj = (raw ?? {}) as Record<string, unknown>;
      const list = Array.isArray(obj.snapshots) ? obj.snapshots : [];
      return {
        project_id:
          typeof obj.project_id === "string"
            ? obj.project_id
            : typeof obj.project_uid === "string"
              ? obj.project_uid
              : projectId,
        // 两代契约并存：legacy 条目只带 timestamp；service 条目带
        // snapshot_id/event_type/created_at/state（controller fixb8 起服务面优先）。
        snapshots: list
          .map((s): ProjectHistorySnapshot | null => {
            const o = (s ?? {}) as Record<string, unknown>;
            if (typeof o.timestamp === "string") return { timestamp: o.timestamp };
            const snapshotId = typeof o.snapshot_id === "number" ? o.snapshot_id : undefined;
            const eventType = typeof o.event_type === "string" ? o.event_type : undefined;
            if (snapshotId === undefined && eventType === undefined) return null;
            return {
              snapshotId,
              eventType,
              actorType: typeof o.actor_type === "string" ? o.actor_type : undefined,
              actorId: typeof o.actor_id === "string" ? o.actor_id : undefined,
              createdAt: typeof o.created_at === "string" ? o.created_at : undefined,
              state:
                o.state && typeof o.state === "object"
                  ? (o.state as Record<string, unknown>)
                  : undefined,
            };
          })
          .filter((s): s is ProjectHistorySnapshot => s !== null),
      };
    },
    { tags: ["checkpoints"], force },
  );
}

/** 不缓存：一次性打开的单快照详情（大载荷 + 无轮询消费方）。 */
export async function fetchProjectHistorySnapshot(
  projectId: string,
  timestamp: string,
  teamId?: string,
): Promise<Record<string, unknown>> {
  const teamQ = teamId ? `?team=${encodeURIComponent(teamId)}` : "";
  return (await requestJson(
    `/agentteams-proxy/controller/api/v1/projects/${encodeURIComponent(projectId)}/history/${timestamp}${teamQ}`,
  )) as Record<string, unknown>;
}

/** 30s 缓存（key=worker+limit；错误路径（含 CheckpointUnavailableError /
 * CheckpointNotSupportedError）不写缓存，与原语义一致）。 */
export function fetchWorkerCheckpointGraph(
  workerName: string,
  limit = 100,
): Promise<CheckpointGraphResponse> {
  return cachedRequest(
    `worker-checkpoints:${workerName}:${limit}`,
    30_000,
    async () => {
      try {
        const { payload: raw, response } = await requestJsonFull(
          `/agentteams-proxy/controller/api/v1/workers/${encodeURIComponent(workerName)}/checkpoints/graph?limit=${limit}`,
        );
        // 200 + text/html = 旧控制器 SPA catch-all（路由缺失的另一种皮）。
        if (checkpointHtmlResponse(response)) {
          throw new CheckpointNotSupportedError("checkpoint route missing (SPA catch-all)");
        }
        const obj = (raw ?? {}) as Record<string, unknown>;
        const nodes = (Array.isArray(obj.nodes) ? obj.nodes : []) as Record<
          string,
          unknown
        >[];
        const summary = (obj.summary ?? {}) as Record<string, unknown>;
        return {
          nodes: nodes.map((n) => ({
            ref: String(n.ref || ""),
            kind: String(n.kind || ""),
            session_key: String(n.session_key || ""),
            name: String(n.name || ""),
            commit: String(n.commit || ""),
            sha: String(n.sha || ""),
            timestamp_ms: typeof n.timestamp_ms === "number" ? n.timestamp_ms : 0,
            subject: String(n.subject || ""),
            query: typeof n.query === "string" ? n.query : null,
            channel: String(n.channel || ""),
            is_head: Boolean(n.is_head),
            user_id: String(n.user_id || ""),
            ...(typeof n.session_title === "string"
              ? { session_title: n.session_title }
              : {}),
          })),
          sessions: Array.isArray(obj.sessions) ? obj.sessions : [],
          summary: {
            total: typeof summary.total === "number" ? summary.total : 0,
            auto: typeof summary.auto === "number" ? summary.auto : 0,
            snapshots:
              typeof summary.snapshots === "number" ? summary.snapshots : 0,
            safety: typeof summary.safety === "number" ? summary.safety : 0,
            heads: typeof summary.heads === "number" ? summary.heads : 0,
          },
          truncated: Boolean(obj.truncated),
        };
      } catch (e) {
        // 404/405 = 控制器无对应路由（旧版）→ 能力缺口，不是错误。
        if (checkpointRouteMissing(e)) {
          throw new CheckpointNotSupportedError("checkpoint route missing");
        }
        if (e instanceof Error && e.message.includes("requires QwenPaw 2.1")) {
          throw new CheckpointUnavailableError(e.message);
        }
        throw e;
      }
    },
    { tags: ["checkpoints"] },
  );
}

/** 30s 缓存（key=worker；错误路径（含 CheckpointNotSupportedError）不写
 * 缓存，与原语义一致）。 */
export function fetchWorkerCheckpointStatus(
  workerName: string,
): Promise<CheckpointStatusResponse> {
  return cachedRequest(
    `worker-checkpoint-status:${workerName}`,
    30_000,
    async () => {
      try {
        const { payload: raw, response } = await requestJsonFull(
          `/agentteams-proxy/controller/api/v1/workers/${encodeURIComponent(workerName)}/checkpoints/status`,
        );
        // 200 + text/html = 旧控制器 SPA catch-all（路由缺失的另一种皮）。
        if (checkpointHtmlResponse(response)) {
          throw new CheckpointNotSupportedError("checkpoint route missing (SPA catch-all)");
        }
        const obj = (raw ?? {}) as Record<string, unknown>;
        return {
          auto_enabled: Boolean(obj.auto_enabled),
          has_checkpoints: Boolean(obj.has_checkpoints),
          workspace_dir: String(obj.workspace_dir || ""),
        };
      } catch (e) {
        // 404/405 = 控制器无对应路由（旧版）→ 能力缺口，不是错误。
        if (checkpointRouteMissing(e)) {
          throw new CheckpointNotSupportedError("checkpoint route missing");
        }
        if (e instanceof Error && e.message.includes("requires QwenPaw 2.1")) {
          throw new CheckpointUnavailableError(e.message);
        }
        throw e;
      }
    },
    { tags: ["checkpoints"] },
  );
}
