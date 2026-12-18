/**
 * Dashboard #389 对齐：把 runtime 的子智能体工具调用映射为可读标题。
 * runtime 可能给 subagent_action/subagent_target，也可能只在 tool_name
 * 与 arguments.target 上表达（如 spawn_agent）。
 */
export const SUBAGENT_LABEL_KEYS: Record<string, string> = {
  spawn_agent: "创建子智能体",
  send_input: "向子智能体发送消息",
  resume_agent: "恢复子智能体",
  wait_agent: "等待子智能体",
  close_agent: "关闭子智能体",
  subagent: "子智能体操作",
};

export interface SubagentDisplay {
  action: string;
  labelKey: string;
  target?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function resolveSubagentDisplay(
  toolName: string | undefined,
  subagentAction: string | undefined,
  subagentTarget: string | undefined,
  args: unknown,
): SubagentDisplay | undefined {
  const action = subagentAction && SUBAGENT_LABEL_KEYS[subagentAction]
    ? subagentAction
    : toolName && SUBAGENT_LABEL_KEYS[toolName]
      ? toolName
      : undefined;
  if (!action) return undefined;
  const value =
    subagentTarget ??
    (isRecord(args) && typeof args.target === "string" ? args.target : "");
  const target = value.split("\n", 1)[0].trim().slice(0, 512);
  return {
    action,
    labelKey: SUBAGENT_LABEL_KEYS[action],
    ...(target ? { target } : {}),
  };
}
