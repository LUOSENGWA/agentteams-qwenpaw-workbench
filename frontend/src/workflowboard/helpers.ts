// WorkflowBoard 巨石拆分 · 纯叶子 helpers：状态配色 / 时间 / 节点短名 /
// 看板列映射 / replan 种子——纯函数与常量，零 React 运行时依赖。
// 函数体逐字自 components/WorkflowBoard.tsx 搬移。

import type * as ReactNS from "react";
import type { WorkflowEvent, WorkflowNode } from "../api";
import type { ThemeColors } from "../theme";
import type { DagNodeColor } from "../components/WorkflowDag";
// 显式 .ts 扩展名：Vite 两种写法等价，但 node --test 原生 ESM 不补扩展名
//（beta9.19 F3 relativeTime/shortId 单测直接 load 本模块）。
import { translate } from "../i18n.ts";
import { workflowTaskEntries } from "../lib/workflowTasks.ts";
import { KANBAN_COLUMNS, TASK_STATUS_LABEL } from "../kanban/types.ts";

export const PRIMARY = "var(--app-accent, #FF7F16)";

export const STATUS_COLOR: Record<string, string> = {
  running: "#1677ff",
  in_progress: "#1677ff",
  "in-progress": "#1677ff",
  completed: "#52c41a",
  done: "#52c41a",
  failed: "#ff4d4f",
  error: "#ff4d4f",
  blocked: "#fa8c16",
 // （报告顺带缺陷：cancelled 显示成
  // blocked）：cancelled 独立态——深红 #cf1322（与 failed #ff4d4f 区分：
  // 失败=执行出错，取消=人为终止，语义不同不同色）。
  cancelled: "#cf1322",
  canceled: "#cf1322",
  pending: "#999",
  merging: "#722ed1",
  created: "#999",
};

const STATUS_LABEL: Record<string, string> = {
  planned: "计划",
  prepared: "已准备",
  assigned: "已分配",
  running: "执行中",
  active: "进行中",
  completed: "完成",
  done: "完成",
  failed: "失败",
  blocked: "阻塞",
  cancelled: "已取消",
  canceled: "已取消",
  planning: "规划中",
  paused: "已暂停",
};

const KANBAN_COLOR: Record<string, string> = Object.fromEntries(
  KANBAN_COLUMNS.map((c) => [String(c.key), c.color]),
);

/** Task lifecycle synonyms → canonical board status (single vocabulary for
 * cards, details, history and other task surfaces). */
const TASK_STATUS_ALIAS: Record<string, string> = {
  planned: "pending",
  pending: "pending",
  prepared: "prepared",
  assigned: "assigned",
  delegated: "assigned",
  running: "in_progress",
  active: "in_progress",
  "in-progress": "in_progress",
  in_progress: "in_progress",
  submitted: "submitted",
  revision: "revision",
  completed: "completed",
  done: "completed",
  failed: "failed",
  error: "failed",
  blocked: "blocked",
  cancelled: "cancelled",
  canceled: "cancelled",
  unknown: "unknown",
};

export function canonicalTaskStatus(status?: string): string | null {
  const s = (status || "").trim().toLowerCase();
  if (!s) return null;
  if (s === "active" || s === "planning" || s === "paused") return null;
  return TASK_STATUS_ALIAS[s] || null;
}

/** One status resolver for topology cards, task inspection and history.
 * Canonical task states use the same labels/colors as the task board; project
 * lifecycle states (active/planning/paused) keep their own labels. */
export function statusMeta(status: string): { label: string; color: string } {
  const s = status || "";
  const key = canonicalTaskStatus(s);
  if (key === "prepared") {
    return { label: translate("已准备"), color: "#8c8c8c" };
  }
  if (key) {
    const label = TASK_STATUS_LABEL[key];
    return {
      label: label ? translate(label) : s,
      color: KANBAN_COLOR[key] || STATUS_COLOR[s] || "#8c8c8c",
    };
  }
  return {
    label: STATUS_LABEL[s] ? translate(STATUS_LABEL[s]) : s || "?",
    color: STATUS_COLOR[s] || KANBAN_COLOR[s] || "#8c8c8c",
  };
}

/** Short human actor name: "@bot:server" → "bot"; ordinary names unchanged. */
export function shortActor(actor?: string): string {
  const s = (actor || "").trim();
  if (!s) return "";
  if (!s.startsWith("@")) return s;
  const at = s.indexOf(":", 1);
  return at > 0 ? s.slice(1, at) : s.slice(1);
}

const ACTION_LABEL: Record<string, string> = {
  prepare_task: "准备任务",
  prepare: "准备任务",
  assign_task: "派发任务",
  assign: "派发任务",
  dispatch: "派发任务",
  start_task: "开始任务",
  start: "开始任务",
  submit_task: "提交任务",
  submit: "提交任务",
  review_task: "验收任务",
  review: "验收任务",
  accept_task: "验收通过",
  accept: "验收通过",
  reject_task: "验收退回",
  reject: "验收退回",
  request_rework: "退回返工",
  rework_task: "退回返工",
  rework: "退回返工",
  cancel_task: "取消任务",
  cancel: "取消任务",
  complete_task: "完成任务",
  complete: "完成任务",
  renew_lease: "续租",
  renew: "续租",
  lease_expired: "租约到期",
};

/** Human action label for task history; falls back to a readable form of an
 * unknown server action instead of showing an opaque enum. */
export function taskActionLabel(action?: string): string {
  const a = (action || "").trim();
  if (!a) return "";
  const mapped = ACTION_LABEL[a] || ACTION_LABEL[a.toLowerCase()];
  if (mapped) return translate(mapped);
  return a.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

/** Human label for a task kind; TaskDetail.task_kind is "main"|"execution". */
export function taskKindLabel(kind?: string): string {
  const k = (kind || "").trim().toLowerCase();
  if (!k) return "";
  if (k === "main") return translate("主任务节点");
  if (k === "execution" || k === "exec") return translate("子任务节点");
  return k;
}

export function fmtTime(ts: number): string {
  if (!ts) return "";
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return translate("{m}月{d}日 {hh}:{mm}", { m: d.getMonth() + 1, d: d.getDate(), hh, mm });
}

/** beta9.19 F3 · runId 短码（dashboard tasks-section.tsx L102-105 shortId 语义：
 * 不超 head 原样返回；超出 = 前 head 字符 + 省略号）。卡角落/详情行 monospace 小字。 */
export function shortId(id: string, head = 14): string {
  if (id.length <= head) return id;
  return `${id.slice(0, head)}…`;
}

/** beta9.19 F3 · 相对时间行（dashboard tasks-section.tsx L107-116 displayTime 语义：
 * 刚刚 / N 分钟前 / N 小时前 / MM-DD 本地日期；零 ts = 破折号）。
 * nowMs 可注入 = 单测固定「现在」（等效固定 Date.now）；缺省调用时刻。 */
export function relativeTime(ts: number, nowMs?: number): string {
  if (!ts) return "—";
  const diff = (nowMs ?? Date.now()) - ts;
  if (diff < 60_000) return translate("刚刚");
  if (diff < 3_600_000) return translate("{n} 分钟前", { n: Math.floor(diff / 60_000) });
  if (diff < 86_400_000) return translate("{n} 小时前", { n: Math.floor(diff / 3_600_000) });
  const d = new Date(ts);
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** DAG 节点配色（主题感知；stroke 与 STATUS_COLOR 同源——看板/DAG 一致）。 */
export function dagNodeColors(t: ThemeColors): Record<string, DagNodeColor> {
  return {
    pending: { fill: "rgba(153,153,153,0.12)", stroke: "#999", text: t.text },
    assigned: { fill: "rgba(22,119,255,0.10)", stroke: "#1677ff", text: t.text },
    in_progress: { fill: "rgba(114,46,209,0.10)", stroke: "#722ed1", text: t.text },
    revision: { fill: "rgba(250,140,22,0.10)", stroke: "#fa8c16", text: t.text },
    completed: { fill: "rgba(82,196,26,0.12)", stroke: "#52c41a", text: t.text },
    failed: { fill: "rgba(255,77,79,0.12)", stroke: "#ff4d4f", text: t.text },
    blocked: { fill: "rgba(250,140,22,0.10)", stroke: "#fa8c16", text: t.text },
    cancelled: { fill: "rgba(207,19,34,0.10)", stroke: "#cf1322", text: t.text },
    unknown: { fill: "rgba(140,140,140,0.08)", stroke: "#8c8c8c", text: t.text },
  };
}

/** P2：详情区 section 标题样式（三区统一）。 */
export function secTitleStyle(t: ThemeColors): ReactNS.CSSProperties {
  return {
    margin: "0 0 6px",
    fontSize: 11,
    fontWeight: 600,
    color: t.textSecondary,
  };
}

/** MXID → 显示短名（命名约定：UI 正文用名字，完整 MXID 走 title 悬停）。
 `@tech-writer:example.org` → `tech-writer`。
 只认 @开头且含 : 的串（真 MXID 形态）——普通任务名不误伤。 */
export function mxidShort(s: string): string {
  const t = s.trim();
  if (!t.startsWith("@")) return t;
  const at = t.indexOf(":", 1);
  return at > 0 ? t.slice(1, at) : t.slice(1);
}

export function nodeLabel(n: WorkflowNode): string {
  const task = typeof n.task === "string" ? n.task.trim() : "";
  if (task) return task;
  const sub = typeof n.subagent === "string" ? n.subagent.trim() : "";
  if (sub) return sub;
  const name = typeof n.name === "string" ? n.name.trim() : "";
  if (name) return name;
  // 空串 id 兜底（15.14 真盘：节点 id 为空时旧逻辑返回 ""→ 卡标题行
  // 塌 0 高的诱因之一）——恒返回非空显示值。
  return typeof n.id === "string" && n.id.trim() ? n.id : translate("节点");
}

export function nodeLabelUi(n: WorkflowNode): string {
  return mxidShort(nodeLabel(n));
}

// ── 看板视图（第四视图）──────────────────────────────
// 状态映射与 dashboard #85 workflowStatusToTaskStatus 逐条对齐
//（联合交叉验证基准：SC/agentteams-dashboard src/hooks/use-projects.ts）。

export type BoardCol =
  | "pending"
  | "assigned"
  | "in_progress"
  // 0.5.2-beta7.1 缺陷5：待验收/需修订独立列（对齐 dashboard v1.4.x
  // TASK_STATUS_COLUMNS——此前 submitted 折入 in_progress、revision 折入
  // blocked，生命周期状态被吞掉）。
  | "submitted"
  | "revision"
  | "completed"
  | "failed"
  | "blocked"
  | "cancelled"
  | "unknown";

export function workflowStatusToTaskStatus(status?: string): BoardCol {
  switch (status) {
    case "pending":
    case "planned":
    case "":
      return "pending";
    case "delegated":
    case "assigned":
      return "assigned";
    case "in-progress":
    case "in_progress":
      return "in_progress";
    case "submitted":
      return "submitted";
    case "completed":
      return "completed";
    case "failed":
    case "error":
      return "failed";
    case "blocked":
      return "blocked";
    case "revision":
      return "revision";
    // cancelled 独立列（不再折入 blocked——状态映射
 // 不一致缺陷，报告）。
    case "cancelled":
    case "canceled":
      return "cancelled";
    default:
      return "unknown";
  }
}

/** 列配置（顺序/语义同 dashboard v1.4.x TASK_STATUS_COLUMNS + 已取消列；
 * 缺陷5：submitted/revision 升为独立列——dashboard 九列语义全量对齐，
 * 另保留 workbench 独立的 cancelled 列）。 */
export const BOARD_COLUMNS: Array<{ key: BoardCol; zh: string; color: string }> = [
  { key: "pending", zh: "待办", color: "#64748b" },
  { key: "assigned", zh: "已派发", color: "#1677ff" },
  { key: "in_progress", zh: "进行中", color: "#722ed1" },
  { key: "submitted", zh: "待验收", color: "#d48806" },
  { key: "completed", zh: "已完成", color: "#52c41a" },
  { key: "blocked", zh: "阻塞", color: "#fa8c16" },
  { key: "revision", zh: "需修订", color: "#faad14" },
  { key: "failed", zh: "失败", color: "#ff4d4f" },
  { key: "cancelled", zh: "已取消", color: "#cf1322" },
  { key: "unknown", zh: "未知", color: "#8c8c8c" },
];

/** 0.5.2-beta7.1 缺陷5：两行分组（对齐 dashboard v1.4.x 任务看板版式：
 * 「任务流程」行=正向生命周期五列；「需要关注」行=异常/等待列——
 * unknown 仅非空时显示，与 dashboard 一致）。 */
export const BOARD_COLUMN_GROUPS: Array<{ zh: string; keys: BoardCol[] }> = [
  {
    zh: "任务流程",
    keys: ["pending", "assigned", "in_progress", "submitted", "completed"],
  },
  {
    zh: "需要关注",
    keys: ["blocked", "revision", "failed", "cancelled", "unknown"],
  },
];

export function filterBoardTasks(tasks: BoardTask[], q: string): BoardTask[] {
  const s = q.trim().toLowerCase();
  if (!s) return tasks;
  return tasks.filter((tk) => {
    const n = tk.node;
    const assignee =
      (typeof n.assignee === "string" && n.assignee) ||
      (typeof n.subagent === "string" && n.subagent) ||
      "";
    const hay = [
      nodeLabel(n),
      typeof n.id === "string" ? n.id : "",
      assignee,
      tk.projectTitle,
      tk.runId,
    ]
      .join("\u0000")
      .toLowerCase();
    return hay.includes(s);
  });
}

// ── beta9.19 F3 · dashboard 卡体富信息（SC/agentteams-dashboard tasks-section.tsx TaskCard
// port：OutcomeBadge / SubtaskProgress / 来源会话行 / 相对时间行 / runId 短码）──
// 字段全部派生自 WorkflowEvent/taskDetails 既有字段（零新增 API）；
// 规格见 state/r1-2/WB-BETA9.19-SPEC-20261124.md F3。

/** dashboard TaskOutcome 语义（use-task-board.ts L37 + task-detail-sheet.tsx OUTCOME_LABEL）：
 * result_status 只存在这四个真值；未知/缺失 = 未终态，角标不显示。 */
export type BoardOutcome =
  | "SUCCESS"
  | "SUCCESS_WITH_NOTES"
  | "REVISION_NEEDED"
  | "BLOCKED";

/** dashboard resultStatusToOutcome 同款（与 kanban/model.ts L26-41 同一映射）：
 * 只认四真值，未知值不产假 outcome（badge 只在真值时渲染）。 */
export function resultStatusToOutcome(
  resultStatus?: string,
): BoardOutcome | undefined {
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
      return undefined;
  }
}

/** OutcomeBadge 角标语义（task-detail-sheet.tsx OUTCOME_LABEL + status-colors.ts
 * OUTCOME_COLOR token 映射：SUCCESS=done 绿、SUCCESS_WITH_NOTES=绿描边（「附注」
 * 提示）、REVISION_NEEDED=waiting 橙、BLOCKED=红）。
 * 徽章 = 淡染底 + 同色描边 + 文本（dashboard statusBadgeClass 公式：底=色 10-15%
 * tint、边=本色）；色值跟随本文件 STATUS_COLOR / dagNodeColors 的 antd 谱系。
 * label = i18n 字面量 key（组件层 tr() 求值；「成功/需修订/阻塞」复用既有字典键）。 */
export const OUTCOME_META: Record<
  BoardOutcome,
  { label: string; color: string; bg: string; outline: boolean }
> = {
  SUCCESS: { label: "成功", color: "#52c41a", bg: "rgba(82,196,26,0.10)", outline: false },
  SUCCESS_WITH_NOTES: { label: "成功 (附注)", color: "#52c41a", bg: "transparent", outline: true },
  REVISION_NEEDED: { label: "需修订", color: "#fa8c16", bg: "rgba(250,140,22,0.10)", outline: false },
  BLOCKED: { label: "阻塞", color: "#ff4d4f", bg: "rgba(255,77,79,0.10)", outline: false },
};

/** SubtaskProgress 反向推导（task-detail-sheet.tsx SubtaskProgress 语义，卡版）：
 * workbench 看板卡无 parentTaskId（workflowboard/BoardTask）——数据里已存在的
 * 唯一子任务关系 = 同一事件任务图内 dependsOn 反向（「依赖我」= dependsOn 含
 * 该节点 id 的其他节点）= 下游任务（spec F3 第 2 条：取已存在字段，不发明新关联）。
 * 节点无 id = 无法被引用 → 空集。 */
export function downstreamTasksOf(
  node: WorkflowNode,
  nodes: WorkflowNode[],
): WorkflowNode[] {
  const id = typeof node.id === "string" ? node.id : "";
  if (!id) return [];
  const out: WorkflowNode[] = [];
  for (const n of nodes) {
    if (n === node) continue;
    const deps = Array.isArray(n.dependsOn) ? n.dependsOn : [];
    if (deps.includes(id)) out.push(n);
  }
  return out;
}

/** 下游任务完成度（dashboard subtaskProgress 语义：completed = 归一化状态
 * completed——与 BoardTask.col 同一归一化口径）。 */
export function subtaskProgressOf(
  node: WorkflowNode,
  nodes: WorkflowNode[],
): { completed: number; total: number; percent: number } {
  const ds = downstreamTasksOf(node, nodes);
  const completed = ds.filter(
    (n) =>
      workflowStatusToTaskStatus(
        typeof n.status === "string" ? n.status : undefined,
      ) === "completed",
  ).length;
  return {
    total: ds.length,
    completed,
    percent: ds.length ? Math.round((completed / ds.length) * 100) : 0,
  };
}

export interface BoardTask {
  runId: string;
  projectTitle: string;
  projectStatus: string;
  node: WorkflowNode;
  col: BoardCol;
  /** 原节点序（列内时间排序的同项目保序键）。 */
  __seq?: number;
  // ── beta9.19 F3 · dashboard 卡体富信息（全部派生自事件/taskDetails 既有字段）──
  /** 验收结果角标（taskDetails[i].result_status 归一化；dashboard OutcomeBadge 语义，
   * 未终态 = undefined → 不显示）。 */
  outcome?: BoardOutcome;
  /** 下游任务进度（dependsOn 反向「依赖我」集合；dashboard SubtaskProgress 语义——
   * total>0 才填，否则 undefined → 不显示该行）。 */
  subtasks?: { completed: number; total: number; percent: number };
  /** 来源会话名（WorkflowEvent.room_name，enrichWorkflowRoomNames 已填；
   * 空 = 不显示该行）。 */
  sourceRoomName?: string;
  /** 项目所属团队（WorkflowEvent.team_id；dashboard 卡负责人行下方的 team 行）。 */
  teamId?: string;
  /** 事件时间戳 ms（dashboard displayTime 相对化；enrichWorkflowRoomNames
   * 多源富化后的值）。 */
  ts?: number;
}

export function boardTasksFromEvents(events: WorkflowEvent[]): BoardTask[] {
  const out: BoardTask[] = [];
  for (const ev of events) {
    const nodes = ev.nodes || [];
    // beta9.19 F3：事件级共享字段（来源会话名 / 事件 ts）一次求出，节点行与
    // 回退行同源——空值 = 卡上不显示该行（诚实降级，与 dashboard 一致）。
    const roomName =
      typeof ev.room_name === "string" && ev.room_name.trim()
        ? ev.room_name
        : undefined;
    const evTs = typeof ev.ts === "number" && ev.ts > 0 ? ev.ts : undefined;
    for (const entry of workflowTaskEntries(ev)) {
      const detail = entry.task;
      const node = entry.node;
      if (node) {
        // dependsOn 反向「依赖我」= 下游任务集（SubtaskProgress 数据源）。
        const progress = subtaskProgressOf(node, nodes);
        out.push({
          runId: ev.runId,
          projectTitle: ev.title || ev.runId,
          projectStatus: ev.status || "",
          node,
          col: workflowStatusToTaskStatus(
            typeof node.status === "string" ? node.status : undefined,
          ),
          outcome: resultStatusToOutcome(detail.result_status),
          ...(typeof ev.team_id === "string" && ev.team_id ? { teamId: ev.team_id } : {}),
          ...(progress.total > 0 ? { subtasks: progress } : {}),
          sourceRoomName: roomName,
          ts: evTs,
        });
        continue;
      }
      out.push({
        runId: ev.runId,
        projectTitle: ev.title || ev.runId,
        projectStatus: ev.status || "",
        node: {
          id: detail.task_id,
          name:
            (typeof detail.title === "string" && detail.title.trim()) ||
            detail.summary ||
            detail.task_id,
          status: detail.status,
          assignee: detail.assigned_to,
        },
        col: workflowStatusToTaskStatus(detail.status),
        outcome: resultStatusToOutcome(detail.result_status),
        sourceRoomName: roomName,
        ts: evTs,
      });
    }
  }
  return out;
}

/** 终态任务判定（上游归一化状态：completed/revision/blocked/cancelled）。
 * 上移——任务巡检 Drawer 的门控也要用。
 * cancelled 升为独立终态（不再藏进 blocked）。 */
export const TERMINAL_NODE_STATUSES = ["completed", "revision", "blocked", "cancelled"];


/** replan 种子：当前 DAG 节点 → 任务数组（taskId/title/assignedTo/dependsOn，
 * 省略 status——上游 normalizeReplanTasks 对已存在 taskId 继承旧状态）。
 * 仅带非空键，保持 JSON 紧凑。
 * 0.5.2-beta7.1 缺陷5：拆出纯函数 replanSeedTasks（excludeTaskId 供看板
 * 「移出」构造剔除目标后的种子）；replanSeedJson 保持既有签名。 */
export function replanSeedTasks(
  ev: WorkflowEvent,
  excludeTaskId?: string,
): Record<string, unknown>[] {
  const tasks: Record<string, unknown>[] = [];
  for (const n of ev.nodes || []) {
    const t: Record<string, unknown> = {};
    const id = typeof n.id === "string" ? n.id.trim() : "";
    if (!id) continue;
    if (excludeTaskId && id === excludeTaskId) continue;
    t.taskId = id;
    if (typeof n.name === "string" && n.name.trim()) t.title = n.name;
    const who =
      (typeof n.assignee === "string" && n.assignee) ||
      (typeof n.subagent === "string" && n.subagent) ||
      "";
    if (who) t.assignedTo = who;
    if (Array.isArray(n.dependsOn) && n.dependsOn.length > 0) {
      t.dependsOn = n.dependsOn;
    }
    tasks.push(t);
  }
  return tasks;
}

export function replanSeedJson(ev: WorkflowEvent): string {
  return JSON.stringify(replanSeedTasks(ev), null, 2);
}
