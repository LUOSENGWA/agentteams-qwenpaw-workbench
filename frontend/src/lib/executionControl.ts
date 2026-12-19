// AgentTeams 执行控制协议（AT 1.3.0，对齐 Dashboard
// src/lib/direct-execution.ts / group-execution.ts）：
// - Agent 在 m.room.message 的 content["com.agentteams.execution"] 上公布
//   run_id / status / capabilities / controllers；
// - 用户在同一房间发消息时附带 content["com.agentteams.control"]（1:1）或
//   content["com.agentteams.group_control"]（群聊）来 steer/stop 单个 run。
// 这里只做事件解析与目标选择（纯函数，node 测试直接 import）；发送与 UI 在
// RoomChatCore / RoomChatComposer。
export const EXECUTION_KEY = "com.agentteams.execution";
export const CONTROL_KEY = "com.agentteams.control";
export const GROUP_CONTROL_EVENT = "com.agentteams.group_control";

export type ExecutionStatus =
  | "running"
  | "stopping"
  | "stopped"
  | "completed"
  | "failed"
  | "unavailable";

const PHASES: Record<ExecutionStatus, number> = {
  running: 0,
  stopping: 1,
  stopped: 2,
  completed: 2,
  failed: 2,
  unavailable: 2,
};
const TERMINAL = new Set<ExecutionStatus>([
  "stopping",
  "stopped",
  "completed",
  "failed",
  "unavailable",
]);

export interface AgentExecutionSignal {
  runId: string;
  messageRunId?: string;
  status: ExecutionStatus;
  capabilities: string[];
  controllers?: string[];
  steeringMode?: string;
  messageId?: string;
}

/** 解析 content["com.agentteams.execution"]（未知 status/缺 run_id → 忽略）。 */
export function parseAgentExecution(content: unknown): AgentExecutionSignal | undefined {
  if (!content || typeof content !== "object") return undefined;
  const raw = (content as Record<string, unknown>)[EXECUTION_KEY];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const data = raw as Record<string, unknown>;
  const runId = typeof data.run_id === "string" ? data.run_id : "";
  const status =
    typeof data.status === "string" && Object.prototype.hasOwnProperty.call(PHASES, data.status)
      ? (data.status as ExecutionStatus)
      : undefined;
  if (!runId || !status) return undefined;
  const capabilities = Array.isArray(data.capabilities)
    ? data.capabilities.filter((item): item is string => typeof item === "string")
    : [];
  const controllers = Array.isArray(data.controllers)
    ? data.controllers.filter((item): item is string => typeof item === "string")
    : undefined;
  return {
    runId,
    status,
    capabilities,
    ...(typeof data.message_run_id === "string" && data.message_run_id
      ? { messageRunId: data.message_run_id }
      : {}),
    ...(controllers ? { controllers } : {}),
    ...(typeof data.steering_mode === "string" && data.steering_mode
      ? { steeringMode: data.steering_mode }
      : {}),
    ...(typeof data.message_id === "string" && data.message_id
      ? { messageId: data.message_id }
      : {}),
  };
}

export interface ExecutionMessageLike {
  event_id?: string;
  sender: string;
  origin_server_ts?: number;
  execution?: AgentExecutionSignal;
}

export interface DirectExecution {
  runId: string;
  agentId: string;
  status: ExecutionStatus;
  steerMedia?: boolean;
}

export interface DirectControl {
  action: "stop" | "steer";
  run_id: string;
  agent_id: string;
}

/** 只有已验证的两人房间（当前用户 + 一个已知 Agent）才能公布直聊控制。 */
export function getDirectExecution(
  messages: ExecutionMessageLike[],
  userId: string | null,
  memberIds: string[],
  agentIds: string[] = [],
): DirectExecution | null {
  const members = new Set(memberIds);
  if (!userId || members.size !== 2 || !members.has(userId)) return null;
  const agentId = agentIds.find((id) => id !== userId && members.has(id));
  if (!agentId) return null;
  const updates = messages.flatMap((message) => {
    if (message.sender !== agentId) return [];
    const execution = message.execution;
    if (!execution) return [];
    if (
      !execution.runId ||
      !Object.prototype.hasOwnProperty.call(PHASES, execution.status) ||
      !execution.capabilities.includes("stop") ||
      !execution.capabilities.includes("steer")
    ) {
      return [];
    }
    return [
      {
        runId: execution.runId,
        status: execution.status,
        ts: message.origin_server_ts ?? 0,
        steerMedia: execution.capabilities.includes("steer_media"),
      },
    ];
  });
  // 迟到的旧 run 终态不能替换更新的 run。
  const starts = updates.filter((update) => update.status === "running");
  const latest = (starts.length ? starts : updates).reduce<
    (typeof updates)[number] | null
  >((current, update) => (!current || update.ts > current.ts ? update : current), null);
  if (!latest) return null;
  const state = updates
    .filter((update) => update.runId === latest.runId)
    .reduce(
      (current, update) =>
        PHASES[update.status] > PHASES[current.status] ? update : current,
      latest,
    );
  return {
    runId: state.runId,
    status: state.status,
    agentId,
    ...(state.steerMedia ? { steerMedia: true } : {}),
  };
}

export function executionControl(
  execution: DirectExecution,
  action: DirectControl["action"],
): DirectControl {
  return { action, run_id: execution.runId, agent_id: execution.agentId };
}

export interface GroupTarget {
  agent_id: string;
  run_id: string;
}

export interface GroupControl {
  version: 1;
  action: "steer" | "stop";
  targets: GroupTarget[];
  transaction_id: string;
}

export interface GroupExecution extends GroupTarget {
  messageRunId: string;
  steer: boolean;
  stop: boolean;
  steerMedia?: boolean;
  ts: number;
}

/** 群聊：只接受 controllers 含当前用户、且声明 group_steer/group_stop 的执行。 */
export function getGroupExecutions(
  messages: ExecutionMessageLike[],
  userId: string | null,
  agentIds: string[] = [],
): Map<string, GroupExecution> {
  const agents = new Set(agentIds);
  const active = new Map<string, GroupExecution>();
  const ended = new Map<string, Set<string>>();
  if (!userId) return active;
  for (const message of messages) {
    if (!message.sender || !agents.has(message.sender)) continue;
    const execution = message.execution;
    if (
      !execution ||
      !execution.messageRunId ||
      !execution.controllers?.includes(userId)
    ) {
      continue;
    }
    const steer = execution.capabilities.includes("group_steer");
    const stop = execution.capabilities.includes("group_stop");
    if (!steer && !stop) continue;
    if (TERMINAL.has(execution.status)) {
      const runs = ended.get(message.sender) ?? new Set<string>();
      runs.add(execution.runId);
      ended.set(message.sender, runs);
      continue;
    }
    const ts = message.origin_server_ts ?? 0;
    if (
      execution.status === "running" &&
      (active.get(message.sender)?.ts ?? -1) <= ts
    ) {
      active.set(message.sender, {
        agent_id: message.sender,
        run_id: execution.runId,
        messageRunId: execution.messageRunId,
        steer,
        stop,
        ts,
        ...(execution.capabilities.includes("group_steer_media")
          ? { steerMedia: true }
          : {}),
      });
    }
  }
  for (const [agent, turn] of active) {
    if (ended.get(agent)?.has(turn.run_id)) active.delete(agent);
  }
  return active;
}

/** Implicit group steer target when the room is a task room (or has one
 * worker): only a single active execution may be steered without an @mention. */
export function implicitGroupSteerTargets(
  groupExecutions: Map<string, GroupExecution>,
  mentions: string[],
  singleExecutionRoom: boolean,
): string[] {
  if (!singleExecutionRoom || mentions.length > 0) return [];
  return groupExecutions.size === 1 ? Array.from(groupExecutions.keys()) : [];
}

export function groupSteerTargets(
  active: Map<string, GroupExecution>,
  mentions: string[],
): GroupTarget[] | undefined {
  const targets: GroupTarget[] = [];
  for (const agent of new Set(mentions)) {
    const run = active.get(agent);
    if (!run?.steer) return undefined;
    targets.push({ agent_id: agent, run_id: run.run_id });
  }
  return targets.length ? targets : undefined;
}

/** File/image steering is a narrower capability than text steering. */
export function groupMediaSteerTargets(
  active: Map<string, GroupExecution>,
  mentions: string[],
): GroupTarget[] | undefined {
  const targets: GroupTarget[] = [];
  for (const agent of new Set(mentions)) {
    const run = active.get(agent);
    if (!run?.steer || !run.steerMedia) return undefined;
    targets.push({ agent_id: agent, run_id: run.run_id });
  }
  return targets.length ? targets : undefined;
}

/** A replied message can steer media only when it belongs to the active run. */
export function groupReplyMediaTarget(
  active: Map<string, GroupExecution>,
  messages: ExecutionMessageLike[],
  reply: { event_id: string; sender: string } | undefined,
): GroupTarget | undefined {
  if (!reply) return undefined;
  const run = active.get(reply.sender);
  if (!run?.steer || !run.steerMedia) return undefined;
  const source = messages.find((message) => message.event_id === reply.event_id);
  if (!source) return undefined;
  const candidates = [
    reply.event_id,
    source.event_id,
    source.execution?.runId,
    source.execution?.messageRunId,
  ].filter((value): value is string => Boolean(value));
  if (!candidates.includes(run.messageRunId)) return undefined;
  return { agent_id: run.agent_id, run_id: run.run_id };
}

export function groupStopTarget(
  active: Map<string, GroupExecution>,
  agentId: string,
): GroupTarget | undefined {
  const run = active.get(agentId);
  if (!run?.stop) return undefined;
  return { agent_id: run.agent_id, run_id: run.run_id };
}

export function newTransactionId(): string {
  const bytes = new Uint8Array(16);
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.getRandomValues) {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (part) => part.toString(16).padStart(2, "0")).join("");
}

export function groupControl(
  action: GroupControl["action"],
  targets: GroupTarget[],
): GroupControl {
  return { version: 1, action, targets, transaction_id: newTransactionId() };
}

export function directExecutionActive(execution: DirectExecution | null): boolean {
  return execution?.status === "running" || execution?.status === "stopping";
}
