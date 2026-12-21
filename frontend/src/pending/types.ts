// P0 人工介入闭环 — 待处理（pending）数据契约（任务书 §2）。
// 纯类型，零依赖（node 可直测）。

export type PendingSource = "attention" | "interrupt" | "room_message";
export type PendingKind = "intervention" | "approval" | "interrupt" | "mention";

export interface PendingOption {
  id: string;
  label: string;
  recommended?: boolean;
}

export interface PendingItem {
  /** 去重键：attention/interrupt = `${taskId}:${kind}:${attempt}`；
   * room = `${roomId}:${eventId}`；runtime approval 使用
   * `runtime:room:sender:request:context`（见 pending/runtimeApproval.ts）。 */
  id: string;
  source: PendingSource;
  kind: PendingKind;
  roomId?: string;
  eventId?: string;
  projectId?: string;
  taskId?: string;
  question?: string;
  /** 项目标题（interrupt/attention 的所属项目名，卡片标题用）。 */
  projectTitle?: string;
  /** 任务标题（interrupt 对应的任务 summary，说明"处理哪个任务"）。 */
  taskTitle?: string;
  options?: PendingOption[];
  multiSelect?: boolean;
  expiresAt?: number;
  sender?: string;
  /** 运行时工具审批名称（仅 runtime approval；不保存 parameters）。 */
  toolName?: string;
  /** 运行时风险等级（CRITICAL/HIGH/MEDIUM/LOW/INFO）。 */
  severity?: string;
  /** 运行时请求/上下文绑定，用于终态回执精确去重。 */
  requestId?: string;
  contextId?: string;
  /** 任务交付人工审批绑定的提交（只能走任务房审批卡）。 */
  submissionId?: string;
  createdAt: number;
  raw?: string;
}

export interface PendingResolution {
  id: string;
  /** sent = 已发送到房间、等 Leader/Worker 处理（**不等于已处理**）；
   * answered = 用户确认处理完；expired = 来自 Controller 的消失/超时。 */
  status: "sent" | "answered" | "expired";
  actor?: string;
  answer?: string;
  at: number;
}
