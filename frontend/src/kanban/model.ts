// 看板纯模型层（无 React/无 IO——node 可单测）。
// 移植 dashboard task-hierarchy / task-selectors / use-projects 映射逻辑，
// 数据源换成 workbench 的 WorkflowEvent[]（双轨取数正源）：
// dashboard 从 controller projects+workflows 映射，workbench 的
// fetchWorkflowProjects 已做同一聚合（连接器 /projects-workflow），
// 此处只做「事件 → 任务中心模型」的形状转换，HTTP 面零新增。

import {
  projectActivityTs,
  type TaskDetail,
  type WorkflowEvent,
} from "../api";
import { workflowStatusToTaskStatus } from "../workflowboard/helpers";
import { translate } from "../i18n";
import type {
  BoardProject,
  BoardTask,
  ProjectStatus,
  TaskOutcome,
  TaskStatus,
} from "./types";

export { workflowStatusToTaskStatus };

/** 验收结果映射（dashboard resultStatusToOutcome 同款；未知值不给结果，
 * 不给 null 之外的假值——outcome 徽标只在真值时渲染）。 */
export function resultStatusToOutcome(
  resultStatus?: string,
): TaskOutcome | null {
  switch (resultStatus) {
    case "SUCCESS":
      return "SUCCESS";
    case "SUCCESS_WITH_NOTES":
      return "SUCCESS_WITH_NOTES";
    case "REVISION_NEEDED":
      return "REVISION_NEEDED";
    case "BLOCKED":
      return "BLOCKED";
    default:
      return null;
  }
}

/** 剥 room: 前缀（controller room_id 带前缀；Matrix roomId 裸值——
 * 看板房间寻址统一裸值）。 */
export function stripRoomPrefix(id?: string): string {
  return (id || "").replace(/^room:/, "");
}

function projectStatusOf(
  proj: Record<string, unknown> | undefined,
  ev: WorkflowEvent,
): ProjectStatus {
  if (typeof proj?.status === "string") return proj.status as ProjectStatus;
  switch (ev.status) {
    case "planning":
      return "planning";
    case "active":
      return "active";
    case "paused":
      return "paused";
    case "completed":
      return "completed";
    default:
      return "unknown";
  }
}

/** WorkflowEvent[] + 项目摘要 → 看板模型（dashboard workflowToBoard 同构，
 * 字段名换成 workbench 契约：node.subagent=assignee、ev.team_id、
 * taskDetails=workflow tasks_detail 强类型副本）。
 *
 * 单项目失败不拖垮全表（dashboard 同款防御：workflow 缺失的项目仍进
 * projects 列表、只是无任务）。 */
export function eventsToBoard(
  events: WorkflowEvent[],
  summaries: Array<Record<string, unknown>>,
): { tasks: BoardTask[]; projects: BoardProject[] } {
  const sumByRunId = new Map<string, Record<string, unknown>>();
  for (const s of summaries) {
    const pid = String(s.project_id || s.project_uid || "");
    if (pid && !sumByRunId.has(pid)) sumByRunId.set(pid, s);
  }
  const tasks: BoardTask[] = [];
  const projects: BoardProject[] = [];
  for (const ev of events) {
    const proj = sumByRunId.get(ev.runId);
    projects.push({
      runId: ev.runId,
      name: ev.title || ev.runId,
      status: projectStatusOf(proj, ev),
      roomId: stripRoomPrefix(ev.projectRoomId || ev.room_id),
      teamId: ev.team_id,
      leader: typeof proj?.leader === "string" ? proj.leader : undefined,
      workers: Array.isArray(proj?.workers)
        ? (proj.workers as unknown[]).filter(
            (w): w is string => typeof w === "string" && w !== "",
          )
        : [],
      // API 正源轨无 plan.md（MinIO 专属数据面）——空 phases，plan 预览渲染
      // 「暂无计划阶段」诚实空态（dashboard 同款：phases: []）。
      phases: [],
      // 时间多源兜底走 workbench projectActivityTs（realTs=ev.ts、项目群最后
      // 消息、project_id 内嵌日期）——与右栏 workflow rail 同一真相源。
      createdAt: projectActivityTs(
        typeof ev.ts === "number" ? ev.ts : 0,
        stripRoomPrefix(ev.projectRoomId || ev.room_id),
        ev.runId,
      ),
      completedAt: undefined,
      source: "api",
    });
    const nodes = ev.nodes || [];
    const details = ev.taskDetails || [];
    // beta9.10（「工作流接口没修 / 看板没有重构」根因）：planning 态项目
    // nodes/edges 全空但 tasks_detail 有已登记任务（Controller 任务面数据，
    // S8A3/U4-3 实测各 1 条 completed）——此前 nodes 空即 continue
    // 跳过 = 独立看板页 + Workflows rail 看板视图 10 列全空（用户看到
    // 空板 = 「没重构」）。回退 = tasks_detail 无节点背书的条目合成任务行
    //（字段与节点行同构；dependsOn 空 = 无 DAG 依赖信息，诚实缺省）。
    if (nodes.length === 0 && details.length === 0) continue;
    const detailById = new Map<string, TaskDetail>();
    for (const d of details) {
      if (typeof d.task_id === "string" && d.task_id) {
        detailById.set(d.task_id, d);
      }
    }
    for (const n of nodes) {
      const detail = detailById.get(String(n.id));
      // 有节点背书的 detail 不进回退循环（防重复合成）。
      detailById.delete(String(n.id));
      tasks.push({
        runId: String(n.id),
        parentTaskId: undefined,
        taskKind: detail?.task_kind,
        mainTaskId: detail?.main_task_id,
        title: typeof n.name === "string" && n.name ? n.name : String(n.id),
        // dashboard 同款：completed 节点保留节点态（Worker 元数据在 Leader
        // 验收后仍是 submitted——以节点态为准）。
        status: workflowStatusToTaskStatus(
          String(n.status) === "completed"
            ? String(n.status)
            : (detail?.status ?? String(n.status)),
        ),
        assignedTo:
          (typeof n.subagent === "string" && n.subagent) ||
          (detail?.assigned_to ?? ""),
        projectId: ev.runId,
        teamId: ev.team_id,
        roomId: stripRoomPrefix(ev.room_id),
        executionRoomId: stripRoomPrefix(detail?.room_id),
        dependsOn: n.dependsOn || [],
        createdAt: 0,
        outcome: resultStatusToOutcome(detail?.result_status),
        spec: detail?.summary || undefined,
        source: "api",
      });
    }
    // planning 态回退：tasks_detail-only 条目（无 DAG 节点背书）。
    for (const d of details) {
      if (detailById.get(d.task_id) !== d) continue;
      if (typeof d.task_id !== "string" || !d.task_id) continue;
      tasks.push({
        runId: d.task_id,
        parentTaskId: undefined,
        taskKind: d.task_kind,
        mainTaskId: d.main_task_id,
        title:
          (typeof d.title === "string" && d.title.trim()) ||
          d.summary ||
          d.task_id,
        status: workflowStatusToTaskStatus(d.status),
        assignedTo: d.assigned_to ?? "",
        projectId: ev.runId,
        teamId: ev.team_id,
        roomId: stripRoomPrefix(ev.room_id),
        executionRoomId: stripRoomPrefix(d.room_id),
        dependsOn: [],
        createdAt: 0,
        outcome: resultStatusToOutcome(d.result_status),
        spec: d.summary || undefined,
        source: "api",
      });
    }
  }
  return { tasks, projects };
}

// ── 任务层级（dashboard task-hierarchy 移植：同 scope = 同项目同团队）──

function sameScope(a: BoardTask, b: BoardTask): boolean {
  return a.projectId === b.projectId && a.teamId === b.teamId;
}

export function mainTasks(tasks: BoardTask[]): BoardTask[] {
  return tasks.filter(
    (t) =>
      !t.parentTaskId ||
      !tasks.some((p) => sameScope(p, t) && p.runId === t.parentTaskId),
  );
}

/** 后代任务（递归；visited 防环——上游数据异常时不死循环）。 */
export function subtasksOf(parent: BoardTask, tasks: BoardTask[]): BoardTask[] {
  const descendants: BoardTask[] = [];
  const visited = new Set([parent.runId]);
  const collect = (id: string) => {
    for (const t of tasks) {
      if (
        !sameScope(parent, t) ||
        t.parentTaskId !== id ||
        visited.has(t.runId)
      ) {
        continue;
      }
      visited.add(t.runId);
      descendants.push(t);
      collect(t.runId);
    }
  };
  collect(parent.runId);
  return descendants;
}

/** 子任务进度（看板卡片 SubtaskProgress 行用）。 */
export function subtaskProgress(
  parent: BoardTask,
  tasks: BoardTask[],
): { total: number; completed: number; percent: number } {
  const children = subtasksOf(parent, tasks);
  const completed = children.filter((t) => t.status === "completed").length;
  return {
    total: children.length,
    completed,
    percent: children.length
      ? Math.round((completed / children.length) * 100)
      : 0,
  };
}

/** 看板搜索（dashboard 同款：根任务标题/RunID/负责人/项目ID 命中，
 * 或任一下游子任务命中——子任务命中时根任务进结果，子任务本身不进列）。 */
export function filterBoardTasks(
  tasks: BoardTask[],
  q: string,
): BoardTask[] {
  const roots = mainTasks(tasks);
  const s = q.trim().toLowerCase();
  if (!s) return roots;
  return roots.filter((root) =>
    [root, ...subtasksOf(root, tasks)].some((t) =>
      [t.title, t.runId, t.assignedTo, t.projectId ?? ""]
        .join("")
        .toLowerCase()
        .includes(s),
    ),
  );
}

/** 按状态分列（dashboard tasksByStatus 同款：未知状态落 unknown 列）。 */
export function groupTasksByStatus(
  tasks: BoardTask[],
): Map<TaskStatus, BoardTask[]> {
  const m = new Map<TaskStatus, BoardTask[]>();
  for (const t of tasks) m.set(t.status, []);
  for (const t of tasks) {
    const bucket = m.get(t.status) ?? m.get("unknown")!;
    bucket.push(t);
  }
  return m;
}

/** 项目排序（dashboard sortedProjects 同款：无时间戳条目垫底、
 * 双无时间戳退名称序——「时间 新→旧」诚实降级不静默变名称序）。
 * roomTs = 项目房间最后消息 ts 兜底（第三时间源，workbench 同款语义）。 */
export function sortProjects(
  projects: BoardProject[],
  mode: "time_desc" | "time_asc" | "name",
  roomTs?: Map<string, number>,
): BoardProject[] {
  const list = [...projects];
  list.sort((a, b) => {
    if (mode === "name") return a.name.localeCompare(b.name, "zh");
    const ta = (a.completedAt ?? a.createdAt) || roomTs?.get(a.runId) || 0;
    const tb = (b.completedAt ?? b.createdAt) || roomTs?.get(b.runId) || 0;
    if (!ta && !tb) return a.name.localeCompare(b.name, "zh");
    if (!ta) return 1;
    if (!tb) return -1;
    return mode === "time_desc" ? tb - ta : ta - tb;
  });
  return list;
}

/** 持久化选中项目失效判定（dashboard isStaleProjectSelection 同款：
 * 加载中（空列表）不误清合法存储值；null = 无显式选中，无持久化可清）。 */
export function isStaleProjectSelection(
  selectedProjectId: string | null,
  projectRunIds: string[],
): boolean {
  if (selectedProjectId === null) return false;
  if (projectRunIds.length === 0) return false;
  return !projectRunIds.includes(selectedProjectId);
}

/** plan 进度（项目卡 Progress 条 + 详情行用）。 */
export function planProgress(project: BoardProject): {
  done: number;
  total: number;
  pct: number;
  inProgress: number;
  blocked: number;
} {
  const all = project.phases.flatMap((p) => p.items);
  const done = all.filter((i) => i.done).length;
  const total = all.length;
  return {
    done,
    total,
    pct: total === 0 ? 0 : Math.round((done / total) * 100),
    inProgress: all.filter((i) => i.inProgress).length,
    blocked: all.filter((i) => i.blocked).length,
  };
}

export function displayTime(epochMs: number): string {
  if (!epochMs) return "—";
  const d = new Date(epochMs);
  const diff = Date.now() - epochMs;
  if (diff < 60000) return translate("刚刚");
  if (diff < 3600000) return translate("{n} 分钟前", { n: Math.floor(diff / 60000) });
  if (diff < 86400000) return translate("{n} 小时前", { n: Math.floor(diff / 3600000) });
  return d.toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" });
}

export function shortId(id: string, head = 14): string {
  if (id.length <= head) return id;
  return id.slice(0, head) + "…";
}
