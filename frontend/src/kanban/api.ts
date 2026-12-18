// 看板数据面——沿用 dashboard 现有端点，零新增 HTTP 面：
//   GET /agentteams-proxy/controller/api/v1/projects              （项目列表）
//   GET /agentteams-proxy/controller/api/v1/projects/{id}/workflow?includeTasks=true
//   GET /agentteams-proxy/controller/api/v1/tasks/{runId}/meta?team=  （任务明细）
// 前两个经 workbench 既有的 fetchWorkflowProjects 双轨取数（controller 正源
// 聚合 /projects-workflow + Matrix 事件降级轨）与 fetchProjectSummaries 拿到——
// 与右栏 workflow rail 同一真相源、同一缓存层（cachedRequest 30s），看板页
// 不另开请求通道。meta 端点走连接器透明转发（router.py 的
// {METHOD}/agentteams-proxy/controller/{path} 原样透传），等价于 dashboard
// Next proxy 的 /api/agentteams/tasks/[id]/meta。

import {
  fetchProjectSummaries,
  fetchWorkflowProjects,
  requestJson,
} from "../api";
import { eventsToBoard } from "./model";
import type { BoardProject, BoardTask, TaskMetaDetail } from "./types";
import { usePoller } from "../usePoller";

const host = window.QwenPaw.host;
const React = host.React;

export interface KanbanBoard {
  tasks: BoardTask[];
  projects: BoardProject[];
  events: Awaited<ReturnType<typeof fetchWorkflowProjects>>["events"];
  apiOk: boolean;
  failReason?: "auth" | "not_deployed" | "error";
  failDetail?: string;
  degraded: boolean;
  degradedReason?: string;
}

export async function fetchKanbanBoard(
  force = false,
): Promise<KanbanBoard> {
  const [wf, summaries] = await Promise.all([
    fetchWorkflowProjects(force),
    fetchProjectSummaries(),
  ]);
  const { tasks, projects } = eventsToBoard(wf.events, summaries);
  const degraded = !wf.apiOk;
  return {
    tasks,
    projects,
    events: wf.events,
    apiOk: wf.apiOk,
    failReason: wf.failReason,
    failDetail: wf.failDetail,
    degraded,
    degradedReason: degraded
      ? wf.failReason === "auth"
        ? "Controller 未认证（token 未配置或无效）"
        : wf.failReason === "not_deployed"
          ? "Controller 未部署（端点 404）"
          : "Controller 不可用（网络或上游错误）"
      : undefined,
  };
}

export async function fetchTaskMeta(
  runId: string,
  teamId?: string,
): Promise<TaskMetaDetail | null> {
  const teamQ = teamId ? `&team=${encodeURIComponent(teamId)}` : "";
  try {
    return (await requestJson(
      `/agentteams-proxy/controller/api/v1/tasks/${encodeURIComponent(runId)}/meta${teamQ}`,
    )) as TaskMetaDetail;
  } catch (e) {
    if (
      typeof e === "object" &&
      e !== null &&
      "message" in e &&
      typeof (e as { message: unknown }).message === "string" &&
      (e as { message: string }).message.startsWith("HTTP 404")
    ) {
      return null;
    }
    throw e;
  }
}

export function useKanbanBoard(): {
  board: KanbanBoard | null;
  loading: boolean;
  error: string | null;
  refreshing: boolean;
  refresh: () => void;
} {
  const [board, setBoard] = React.useState<KanbanBoard | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);

  const load = React.useCallback(async (force: boolean) => {
    try {
      const b = await fetchKanbanBoard(force);
      setBoard(b);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "看板数据加载失败");
    }
  }, []);

  const pollFnRef = React.useRef<() => Promise<void>>(async () => {
    await load(false);
  });
  pollFnRef.current = async () => {
    await load(false);
  };

  usePoller({
    fn: () => pollFnRef.current(),
    intervalMs: 5000,
    active: true,
  });

  const refresh = React.useCallback(() => {
    setRefreshing(true);
    void load(true).finally(() => setRefreshing(false));
  }, [load]);

  return {
    board,
    loading: board === null && error === null,
    error,
    refreshing,
    refresh,
  };
}

export function useTaskMeta(
  runId: string | null,
  teamId?: string,
): { meta: TaskMetaDetail | null; loading: boolean; error: string | null } {
  const [meta, setMeta] = React.useState<TaskMetaDetail | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const fetchedAtRef = React.useRef(0);
  const fetchedForRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!runId) {
      setMeta(null);
      return;
    }
    if (
      fetchedForRef.current === runId &&
      Date.now() - fetchedAtRef.current < 15000
    ) {
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    fetchTaskMeta(runId, teamId)
      .then((m) => {
        if (!alive) return;
        fetchedAtRef.current = Date.now();
        fetchedForRef.current = runId;
        setMeta(m);
        setLoading(false);
      })
      .catch((e) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "任务明细加载失败");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [runId, teamId]);

  return { meta, loading, error };
}

/** 任务文件清单（GET /api/v1/tasks/{id}/files；Controller 1.2.9+）。
 * 失败/旧 Controller → null（调用方显示「暂无任务文件」）。 */
export interface TaskFileEntry {
  name: string;
  kind?: string;
  version?: string;
  size?: number;
  sha256?: string;
  sensitive?: boolean;
  artifactId?: string;
}

export async function fetchTaskFiles(
  runId: string,
  teamId?: string,
): Promise<TaskFileEntry[] | null> {
  const teamQ = teamId ? `?team=${encodeURIComponent(teamId)}` : "";
  try {
    const r = (await requestJson(
      `/agentteams-proxy/controller/api/v1/tasks/${encodeURIComponent(runId)}/files${teamQ}`,
    )) as { files?: TaskFileEntry[] };
    return Array.isArray(r?.files) ? r.files : [];
  } catch {
    return null;
  }
}

/** 任务链路 Trace 摘要（GET /api/v1/tasks/{id}/traces；主任务才有）。
 * 不可用（503 未配置 Langfuse / 400 非主任务 / 旧 Controller）→ null。 */
export interface TaskTracesSummary {
  taskId: string;
  teamId?: string;
  complete?: boolean;
  traces: number;
  evidence: number;
  links: number;
  gaps: string[];
}

export async function fetchTaskTraces(
  runId: string,
  teamId?: string,
): Promise<TaskTracesSummary | null> {
  const teamQ = teamId ? `?team=${encodeURIComponent(teamId)}` : "";
  try {
    const r = (await requestJson(
      `/agentteams-proxy/controller/api/v1/tasks/${encodeURIComponent(runId)}/traces${teamQ}`,
    )) as {
      task_id?: string;
      team_id?: string;
      retrieval_complete?: boolean;
      traces?: unknown[];
      evidence?: unknown[];
      causal_links?: unknown[];
      gaps?: unknown[];
    };
    return {
      taskId: String(r?.task_id || runId),
      teamId: r?.team_id,
      complete: Boolean(r?.retrieval_complete),
      traces: Array.isArray(r?.traces) ? r.traces.length : 0,
      evidence: Array.isArray(r?.evidence) ? r.evidence.length : 0,
      links: Array.isArray(r?.causal_links) ? r.causal_links.length : 0,
      gaps: Array.isArray(r?.gaps) ? r.gaps.map((g) => String(g)) : [],
    };
  } catch {
    return null;
  }
}
