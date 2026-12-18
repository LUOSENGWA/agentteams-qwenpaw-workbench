// 任务看板域类型 + 状态列配置（移植 dashboard tasks-section 的数据契约）。
//
// 为什么单独建域而不直接复用 workflowboard/helpers 的 BoardTask：
// dashboard 的 BoardTask 是「任务中心」模型（parentTaskId/dependsOn/outcome/
// executionRoomId——主任务-子任务树 + 依赖边 + 验收结果），helpers 的 BoardTask
// 是「节点投影」模型（node + col）。看板页要渲染 dashboard 全套交互（子任务
// 进度、依赖徽标、验收结果、协作房间入口），数据面必须升到任务中心模型——
// 两模型形状不同，混用会把节点字段当任务字段读。helpers 的 BoardTask 保留
// 给右栏 workflow rail 原样用（行为零变）。

/** 任务状态（dashboard TASK_STATUS_COLUMNS 九态 + workbench 独立 cancelled
 * 列——helpers.workflowStatusToTaskStatus 已逐条对齐，此处只声明枚举）。 */
export type TaskStatus =
  | "pending"
  | "assigned"
  | "in_progress"
  | "submitted"
  | "revision"
  | "completed"
  | "failed"
  | "blocked"
  | "cancelled"
  | "unknown";

/** 项目状态（dashboard PROJECT_STATUS_LABEL 五态；controller projectSummary
 * 只有 status 字段，无时间戳——时间排序走 model.projectActivityTs 多源兜底）。 */
export type ProjectStatus =
  | "planning"
  | "active"
  | "paused"
  | "completed"
  | "unknown";

/** 验收结果（controller resultStatus 枚举；dashboard OUTCOME_LABEL 同款）。 */
export type TaskOutcome =
  | "SUCCESS"
  | "SUCCESS_WITH_NOTES"
  | "REVISION_NEEDED"
  | "BLOCKED";

/** 任务中心模型（dashboard BoardTask 形状——看板页所有卡/预览/详情消费它）。 */
export interface BoardTask {
  runId: string;
  /** 父任务（主任务索引/任务树；缺 = 自己是根）。 */
  parentTaskId?: string;
  /** Controller task kind（main/execution）；失败首轮 handoff 恢复只适用于 main。 */
  taskKind?: string;
  /** 子任务指向主任务；主任务无值。 */
  mainTaskId?: string;
  title: string;
  status: TaskStatus;
  /** 负责人（worker 矩阵 id 或短名）。 */
  assignedTo: string;
  projectId?: string;
  teamId?: string;
  /** 来源会话（发起任务聊的房间）。 */
  roomId: string;
  /** 执行协作房间（任务派发后创建；未派发 = 空）。 */
  executionRoomId: string;
  /** 前置依赖任务 id（workflow edges 反推：edge source → target 依赖 source）。 */
  dependsOn: string[];
  /** epoch ms（controller 无逐任务时间戳时 = 0，卡片不渲染时间行）。 */
  createdAt: number;
  completedAt?: number;
  outcome: TaskOutcome | null;
  /** 任务说明（tasks_detail.summary/spec）。 */
  spec?: string;
  /** 数据轨（api = controller 正源；live = Matrix 事件聚合降级轨）。 */
  source: "api" | "live";
}

/** plan.md 计划条目（dashboard PlanItem；marker = [ ]/[x]/[~]/[!]/[→] 内字符）。 */
export interface PlanItem {
  marker: string;
  text: string;
  owner?: string;
  taskId?: string;
  done: boolean;
  inProgress: boolean;
  blocked: boolean;
}

/** plan.md 计划阶段（dashboard PhasePlan）。 */
export interface PhasePlan {
  heading: string;
  items: PlanItem[];
}

/** 项目（dashboard BoardProject 形状；phases 在 API 正源轨恒空——
 * plan.md 是 MinIO 专属数据面，controller workflow 响应无 plan 字段）。 */
export interface BoardProject {
  runId: string;
  name: string;
  status: ProjectStatus;
  roomId: string;
  teamId?: string;
  /** 发起者（controller workflowResponse.requester）。 */
  leader?: string;
  /** 团队成员短名列表（controller projectSummary workers）。 */
  workers: string[];
  phases: PhasePlan[];
  createdAt: number;
  completedAt?: number;
  source: "api" | "live";
}

/** 任务 meta 明细（controller GET /api/v1/tasks/{id}/meta——dashboard
 * TaskMetaDetail 形状；TaskPreview/TaskDetailSheet 消费）。 */
export interface TaskMetaDetail {
  room_id?: string;
  created_at?: string;
  description?: string;
  summary?: string;
  result_summary?: string;
  result_path?: string;
  deliverables?: unknown[];
  history?: Array<{
    ts?: string;
    action?: string;
    actor?: string;
    note?: string;
  }>;
}

/** 看板状态列配置（dashboard TASK_STATUS_COLUMNS 十列：dashboard 九列 +
 * workbench 独立 cancelled 列。色值 = helpers.BOARD_COLUMNS 同表（暗色档
 * 可读性已按 workbench 现行口径调过，不另起炉灶）。 */
export interface KanbanColumnDef {
  key: TaskStatus;
  zh: string;
  /** 列头/卡片的语义色（点、徽标描边）。 */
  color: string;
  /** 列头说明（dashboard description；aria-label 用，不渲染）。 */
  description: string;
}

export const KANBAN_COLUMNS: KanbanColumnDef[] = [
  { key: "pending", zh: "待办", color: "#64748b", description: "已交给团队 Leader，等待分析、拆分和派发" },
  { key: "assigned", zh: "已派发", color: "#1677ff", description: "Leader 已拆分并派发给 Worker，等待接单" },
  { key: "in_progress", zh: "进行中", color: "#722ed1", description: "Worker 正在执行" },
  { key: "submitted", zh: "待验收", color: "#d48806", description: "已提交结果，等待验收" },
  { key: "completed", zh: "已完成", color: "#52c41a", description: "Worker 报完成，Manager 已确认" },
  { key: "revision", zh: "需修订", color: "#faad14", description: "Manager 验收未通过，打回重做" },
  { key: "failed", zh: "失败", color: "#ff4d4f", description: "执行失败，需要人工介入" },
  { key: "blocked", zh: "阻塞", color: "#fa8c16", description: "等待依赖项完成或外部解锁" },
  { key: "cancelled", zh: "已取消", color: "#cf1322", description: "任务被取消（workbench 独立列，dashboard 无）" },
  { key: "unknown", zh: "未知", color: "#8c8c8c", description: "状态未知" },
];

/** 任务状态 → 标签文案（与 KANBAN_COLUMNS zh 同源；ProjectSidebar 任务行状态 Tag
 * 显示面用——此前 td.status 原样透出后端英文枚举值）。未知状态回退原值。 */
export const TASK_STATUS_LABEL: Record<string, string> = {
  pending: "待办",
  assigned: "已派发",
  in_progress: "进行中",
  submitted: "待验收",
  completed: "已完成",
  revision: "需修订",
  failed: "失败",
  blocked: "阻塞",
  cancelled: "已取消",
  unknown: "未知",
};

/** 两行分组（dashboard 版式：「任务流程」= 正向生命周期五列；「需要关注」=
 * 异常/等待列——unknown 仅非空时显示，与 dashboard 一致；cancelled 归关注行）。 */
export const KANBAN_COLUMN_GROUPS: Array<{ zh: string; keys: TaskStatus[] }> = [
  { zh: "任务流程", keys: ["pending", "assigned", "in_progress", "submitted", "completed"] },
  { zh: "需要关注", keys: ["blocked", "revision", "failed", "cancelled", "unknown"] },
];

/** 项目状态 → 文案（dashboard PROJECT_STATUS_LABEL 同款）。 */
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  planning: "规划中",
  active: "进行中",
  paused: "已暂停",
  completed: "已完成",
  unknown: "未知",
};

/** 项目状态 → 语义色（与 helpers.STATUS_COLOR 同源口径）。 */
export const PROJECT_STATUS_COLOR: Record<ProjectStatus, string> = {
  planning: "#1677ff",
  active: "#722ed1",
  paused: "#fa8c16",
  completed: "#52c41a",
  unknown: "#8c8c8c",
};

/** 验收结果 → 文案（dashboard OUTCOME_LABEL 同款）。 */
export const OUTCOME_LABEL: Record<TaskOutcome, string> = {
  SUCCESS: "成功",
  SUCCESS_WITH_NOTES: "成功 (附注)",
  REVISION_NEEDED: "需修订",
  BLOCKED: "阻塞",
};

/** 验收结果 → 语义色（dashboard OUTCOME_COLOR 同款：done/info/waiting/blocked）。 */
export const OUTCOME_COLOR: Record<TaskOutcome, string> = {
  SUCCESS: "#52c41a",
  SUCCESS_WITH_NOTES: "#1677ff",
  REVISION_NEEDED: "#fa8c16",
  BLOCKED: "#fa8c16",
};

/** plan.md marker 字符 → 说明（dashboard MARKER_LABEL 同款）。 */
export const MARKER_LABEL: Record<string, string> = {
  " ": "待办",
  "~": "进行中",
  x: "完成",
  "!": "阻塞",
  "→": "需修订",
};
