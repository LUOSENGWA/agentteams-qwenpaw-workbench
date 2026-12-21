// 运行时 HITL 协议（Dashboard v1.4.5 对齐）：结构化工具审批 / Ask User 答复 /
// secure-input 标记。仅纯函数与类型，无 UI / 网络依赖；chat 解析层与卡片共用。

export const RUNTIME_APPROVAL_KEY = "org.agentteams.approval";
export const ANSWER_CONTENT_KEY = "com.agentteams.answer";

export type RuntimeApprovalStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | "expired";

export type RuntimeName =
  | "openclaw"
  | "qwenpaw"
  | "hermes"
  | "deepseek-harness"
  | "openhuman"
  | "codex";

export interface RuntimeApproval {
  version: 1;
  runtime: string;
  request_id: string;
  task_id?: string;
  context_id?: string;
  reply_format?: "com.agentteams.answer" | "task_review";
  status: RuntimeApprovalStatus;
  tool_name?: string;
  parameters?: string;
  severity?: string;
  risk_details?: string;
  expires_at?: number;
}

export interface RuntimeConfirmationOption {
  id: string;
  label: string;
  description?: string;
  recommended?: boolean;
}

export interface RuntimeConfirmationQuestion {
  id?: string;
  question: string;
  options?: RuntimeConfirmationOption[];
  multi_select?: boolean;
}

export interface ConfirmationAnswerField {
  kind?: "ask_user" | "tool_approval";
  context_id?: string;
  agent_id?: string;
  confirmation_id: string;
  answer: string;
  actor?: string;
  tool_name?: string;
  responses?: Array<{ id: string; selected: string[]; custom?: string }>;
}

const RUNTIME_APPROVAL_STATUSES: RuntimeApprovalStatus[] = [
  "pending",
  "approved",
  "rejected",
  "cancelled",
  "expired",
];

const LEGACY_RUNTIMES = [
  "openclaw",
  "qwenpaw",
  "hermes",
  "deepseek-harness",
  "openhuman",
  "codex",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Matrix 任务房人工验收卡（Controller review-decision 协议的入口）。 */
export function isTaskReviewApproval(approval: RuntimeApproval): boolean {
  return approval.runtime === "task" && approval.reply_format === "task_review";
}

/** Matrix 工具审批载荷（与 Dashboard runtime-approval.ts 同校验）。 */
export function parseRuntimeApproval(
  value: unknown,
): RuntimeApproval | undefined {
  if (!isRecord(value)) return undefined;
  if (value.version !== 1) return undefined;
  if (typeof value.runtime !== "string" || !value.runtime) return undefined;
  if (value.runtime === "task" || value.reply_format === "task_review") {
    if (
      value.runtime !== "task" ||
      value.reply_format !== "task_review" ||
      typeof value.task_id !== "string" ||
      !/^[\w.:-]+$/.test(value.task_id)
    ) {
      return undefined;
    }
  } else if (
    value.reply_format !== "com.agentteams.answer" &&
    !LEGACY_RUNTIMES.includes(value.runtime)
  ) {
    return undefined;
  }
  if (
    typeof value.request_id !== "string" ||
    !/^[\w.:-]+$/.test(value.request_id)
  ) {
    return undefined;
  }
  if (!RUNTIME_APPROVAL_STATUSES.includes(value.status as RuntimeApprovalStatus)) {
    return undefined;
  }
  if (
    value.status === "pending" &&
    (typeof value.tool_name !== "string" || !value.tool_name)
  ) {
    return undefined;
  }
  if (value.reply_format === "task_review") {
    if (
      typeof value.context_id !== "string" ||
      !/^[\w.:-]+$/.test(value.context_id)
    ) {
      return undefined;
    }
    return value as unknown as RuntimeApproval;
  }
  if (value.reply_format === "com.agentteams.answer") {
    if (
      typeof value.context_id !== "string" ||
      !/^[\w.:-]+$/.test(value.context_id)
    ) {
      return undefined;
    }
    return value as unknown as RuntimeApproval;
  }
  if (
    value.runtime === "codex" &&
    (typeof value.context_id !== "string" ||
      !/^[\w.:-]+$/.test(value.context_id))
  ) {
    return undefined;
  }
  if (
    ["hermes", "deepseek-harness", "openhuman"].includes(value.runtime) &&
    (typeof value.context_id !== "string" || !/^[\w.-]+$/.test(value.context_id))
  ) {
    return undefined;
  }
  return value as unknown as RuntimeApproval;
}

/** 旧传输命令（reply_format 缺省时）；结构化请求走 com.agentteams.answer。 */
export function runtimeApprovalReplies(a: RuntimeApproval): {
  approve: string;
  reject: string;
} {
  const id = a.request_id;
  if (a.reply_format === "task_review") {
    throw new Error("task review approvals use the review-decision API");
  }
  if (a.reply_format === "com.agentteams.answer") {
    return { approve: `批准请求 ${id}`, reject: `拒绝请求 ${id}` };
  }
  if (a.runtime === "codex") {
    return {
      approve: `/approve ${id} ${a.context_id ?? ""}`.trim(),
      reject: `/reject ${id} ${a.context_id ?? ""}`.trim(),
    };
  }
  if (a.runtime === "openclaw") {
    return { approve: `/approve ${id} allow-once`, reject: `/approve ${id} deny` };
  }
  if (a.runtime === "qwenpaw") {
    return { approve: `/approval approve ${id}`, reject: `/approval deny ${id}` };
  }
  return {
    approve: `/agentteams-approval approve ${id} ${a.context_id ?? ""}`.trim(),
    reject: `/agentteams-approval deny ${id} ${a.context_id ?? ""}`.trim(),
  };
}

/** 自己的 com.agentteams.answer 事件（提交证明 + 可选本地回显）。 */
export function parseAnswerContent(
  value: unknown,
): ConfirmationAnswerField | undefined {
  if (!isRecord(value)) return undefined;
  if (
    typeof value.confirmation_id !== "string" ||
    !value.confirmation_id.trim() ||
    typeof value.answer !== "string"
  ) {
    return undefined;
  }
  if (value.kind !== undefined && value.kind !== "ask_user" && value.kind !== "tool_approval") {
    return undefined;
  }
  return value as unknown as ConfirmationAnswerField;
}

/** 供 extraContent 注入；空 confirmation_id 时拒绝伪造关联。 */
export function buildAnswerContent(
  field: ConfirmationAnswerField,
): Record<string, ConfirmationAnswerField> | undefined {
  if (!field.confirmation_id.trim()) return undefined;
  return { [ANSWER_CONTENT_KEY]: field };
}

export function secureInputId(text: string): string | undefined {
  return /^\[secure_input:([a-f0-9]{32})\]$/.exec(text.trim())?.[1];
}

/** 精确单行 marker 才识别；代码块/引用中的 marker 忽略。 */
export function secureInputMessage(
  text: string,
): { id: string; before: string; after: string } | undefined {
  const lines = text.trim().split(/\r?\n/);
  const indices = lines.flatMap((line, index) =>
    line === line.trim() && secureInputId(line) ? [index] : [],
  );
  if (indices.length !== 1) return undefined;
  const index = indices[0];
  const before = lines.slice(0, index).join("\n").trim();
  if (
    index > 0 &&
    (lines[index - 1].trim() ||
      lines[index + 1]?.trim() ||
      before.startsWith(">") ||
      /^\s*(?:```|~~~)/m.test(before))
  ) {
    return undefined;
  }
  const id = secureInputId(lines[index]);
  if (!id) return undefined;
  return {
    id,
    before,
    after: lines.slice(index + 1).join("\n").trim(),
  };
}

export type AddressedSend = (
  targetMxid: string,
  body: string,
  extraContent?: Record<string, unknown>,
  replyTo?: { event_id: string; sender: string; body: string },
) => Promise<boolean> | boolean | void;

export interface HitlTimelineEvent {
  origin_server_ts: number;
  runtimeApproval?: RuntimeApproval;
  answerContent?: ConfirmationAnswerField;
  /** 仅 run confirmation 块的接收回执（answered/cancelled/expired）。 */
  confirmationReceipts?: Array<{
    confirmation_id: string;
    status: "answered" | "cancelled" | "expired";
  }>;
}

export interface HitlTimelineState {
  /** request_id → 最新审批状态（含终态回执）。 */
  approvals: Record<string, RuntimeApprovalStatus>;
  /** confirmation_id → 已收到自身或他人的 answer 提交（等待回执）。 */
  submitted: Record<string, boolean>;
  /** confirmation_id → 终态回执。 */
  confirmationStatus: Record<string, "answered" | "cancelled" | "expired">;
}

/** 按时间归并审批 / 提交 / 回执；同 id 后到者覆盖（回执通常晚于请求）。 */
export function buildHitlTimelineState(
  events: HitlTimelineEvent[],
): HitlTimelineState {
  const approvals: Record<string, RuntimeApprovalStatus> = {};
  const submitted: Record<string, boolean> = {};
  const confirmationStatus: Record<string, "answered" | "cancelled" | "expired"> =
    {};
  const sorted = [...events].sort((a, b) => a.origin_server_ts - b.origin_server_ts);
  for (const event of sorted) {
    if (event.runtimeApproval) {
      approvals[event.runtimeApproval.request_id] = event.runtimeApproval.status;
    }
    if (event.answerContent?.confirmation_id) {
      submitted[event.answerContent.confirmation_id] = true;
    }
    for (const receipt of event.confirmationReceipts ?? []) {
      if (receipt.status) confirmationStatus[receipt.confirmation_id] = receipt.status;
    }
  }
  return { approvals, submitted, confirmationStatus };
}
