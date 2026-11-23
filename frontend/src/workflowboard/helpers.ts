// WorkflowBoard 巨石拆分 · 纯叶子 helpers：状态配色 / 时间 / 节点短名 /
// 看板列映射 / replan 种子——纯函数与常量，零 React 运行时依赖。
// 函数体逐字自 components/WorkflowBoard.tsx 搬移。

import type * as ReactNS from "react";
import type { TaskDetail, WorkflowEvent, WorkflowNode } from "../api";
import type { ThemeColors } from "../theme";
import type { DagNodeColor } from "../components/WorkflowDag";
import { translate } from "../i18n";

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
  cancelled: "已取消",
  canceled: "已取消",
};

export function statusMeta(status: string): { label: string; color: string } {
  const s = status || "";
  return {
    label: STATUS_LABEL[s] || s || "?",
    color: STATUS_COLOR[s] || "#999",
  };
}

export function fmtTime(ts: number): string {
  if (!ts) return "";
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return translate("{m}月{d}日 {hh}:{mm}", { m: d.getMonth() + 1, d: d.getDate(), hh, mm });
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
function mxidShort(s: string): string {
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

export interface BoardTask {
  runId: string;
  projectTitle: string;
  projectStatus: string;
  node: WorkflowNode;
  col: BoardCol;
  /** 原节点序（列内时间排序的同项目保序键）。 */
  __seq?: number;
}

export function boardTasksFromEvents(events: WorkflowEvent[]): BoardTask[] {
  const out: BoardTask[] = [];
  for (const ev of events) {
    const nodes = ev.nodes || [];
    const details = ev.taskDetails || [];
    const detailById = new Map<string, TaskDetail>();
    for (const d of details) {
      if (typeof d.task_id === "string" && d.task_id) {
        detailById.set(d.task_id, d);
      }
    }
    for (const node of nodes) {
      out.push({
        runId: ev.runId,
        projectTitle: ev.title || ev.runId,
        projectStatus: ev.status || "",
        node,
        col: workflowStatusToTaskStatus(
          typeof node.status === "string" ? node.status : undefined,
        ),
      });
      // 有节点背书的 detail 不进回退循环（防重复合成）。
      detailById.delete(String(node.id));
    }
    // beta9.10（「工作流接口没修 / 看板没有重构」根因）：planning 态项目
    // nodes 全空但 tasks_detail 有已登记任务（S8A3/U4-3 实测各 1 条
    // completed）——合成 BoardTask 使 Workflows rail 看板视图不再全空。
    // 与 kanban/model eventsToBoard 回退同构（单一事实口径）。
    for (const d of details) {
      if (detailById.get(d.task_id) !== d) continue;
      if (typeof d.task_id !== "string" || !d.task_id) continue;
      out.push({
        runId: ev.runId,
        projectTitle: ev.title || ev.runId,
        projectStatus: ev.status || "",
        node: {
          id: d.task_id,
          name:
            (typeof d.title === "string" && d.title.trim()) ||
            d.summary ||
            d.task_id,
          status: d.status,
          assignee: d.assigned_to,
        },
        col: workflowStatusToTaskStatus(d.status),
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
