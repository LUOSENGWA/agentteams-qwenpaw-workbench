// Worker activity 派生（ATHP-ACTIVITY 契约落点）：纯函数、无 React/host/window 依赖。
// 心跳优先（agentStatus / runningTaskCount = 任务级真相，无时间上限；lastFinishAt
// 10min 衰减）+ session 级 chatRunning + typing 回退 + per-sender 回退 + 容器 phase
// 非活跃覆盖。dashboard worker-session-state.ts 同规则（两端测试同向量）。
// 状态机（蓝=运行中(呼吸)/绿=运行完成/灰=无任务）：
//   idle（phase ∈ INACTIVE_PHASES）→ running（心跳 / session / typing）→
//   done（lastFinishAt 或该 Worker 自己最后消息 ≤10min）→ idle
export type WorkerSessionState = "running" | "done" | "idle";

/** 容器/进程已不活跃的 phase：这些阶段没有任何实时信号可信，会话灯强制 idle
 * （与 dashboard INACTIVE_PHASES 一致；避免容器已停但 typing keep-alive /
 * lastFinishAt 衰减仍显示蓝或绿）。 */
export const INACTIVE_PHASES = new Set<string>(["Stopped", "Failed", "Sleeping", "Pending"]);

/** done 窗口：最后活动距今 ≤10min 视为「刚完成」。 */
const DONE_WINDOW_MS = 10 * 60 * 1000;
/** 老化 tick：15s 重派生一次（done→idle 边界翻转不依赖新消息；
 * beta.13.2 从 60s 收紧，对齐 dashboard useSessionTick 方向，纯派生零成本）。 */
export const TICK_MS = 15 * 1000;

/** 派生所需的最小房间形状（TeamRoom 满足；测试可传瘦对象）。 */
interface SessionRoomLike {
  typing?: string[];
  last_ts?: number;
  /** 最后一条消息的发送者 MXID（teams/sync 线格式
 * snake_case，与 last_ts 同族；TeamRoom 同名字段）。 */
  last_sender?: string;
  members?: Record<string, unknown>;
}

/** Worker 心跳 agent 状态子集（WorkerInfo 同形状；测试可传瘦对象）。 */
export interface WorkerHeartbeatInfo {
  agentStatus?: string;
  runningTaskCount?: number;
  lastRunAt?: string;
  lastFinishAt?: string;
  /** Worker CR phase（容器生命周期）——用于 INACTIVE_PHASES 覆盖。 */
  phase?: string;
}

/**
 * Per-Worker 三态派生（v2 心跳优先，与 dashboard worker-session-state.ts
 * 逐句同源——单一事实源语义，两端独立维护但逻辑锁定一致）：
 * 1) 任务级真相（心跳，无时间上限）
 * 2) 实时 typing（回退）
 * 3) 最近完成（lastFinishAt 或最后活动，10min 衰减）
 */
export function deriveWorkerSessionState(opts: {
  heartbeat?: WorkerHeartbeatInfo | null;
  isTyping: boolean;
  /** session 级正源（chats 任一 session status=running，
 * qwenpaw app 自维护）——优先级：心跳（若有）> chat.running > typing。
 * 任务执行中但 Worker 未发言时（无 typing/消息）也正确显示蓝。 */
  chatRunning?: boolean;
  /** 该 Worker 自己最后一条消息的 epoch ms（0/undefined = 无）。
 * 房间级活动（他人消息）不得传入——那是 roomWorkerState 的语义。 */
  lastActivityTs?: number;
  now?: number;
  phase?: string;
}): WorkerSessionState {
  const { heartbeat, isTyping, chatRunning, lastActivityTs, now = Date.now(), phase } =
    opts;
  // 容器已不在跑：任何滞留的 typing / 心跳 / done 衰减都不得再亮灯。
  if (phase && INACTIVE_PHASES.has(phase)) return "idle";
  if (
    heartbeat?.agentStatus === "running" ||
    (heartbeat?.runningTaskCount ?? 0) > 0
  ) {
    return "running";
  }
  if (chatRunning) return "running";
  if (isTyping) return "running";
  const finishTs = heartbeat?.lastFinishAt
    ? Date.parse(heartbeat.lastFinishAt)
    : Number.NaN;
  const recentTs =
    Number.isFinite(finishTs) && finishTs > 0
      ? finishTs
      : (lastActivityTs ?? 0);
  if (recentTs > 0 && now - recentTs <= DONE_WINDOW_MS) return "done";
  return "idle";
}

/** Per-Worker 三态：按 Worker MXID 跨全部房间派生（心跳优先，v2；
 * 加 session 级 chatRunning 正源）。 */
export function workerSessionState(
  mxid: string | undefined,
  rooms: readonly SessionRoomLike[],
  heartbeat?: WorkerHeartbeatInfo | null,
  now: number = Date.now(),
  chatRunning?: boolean,
  phase?: string,
): WorkerSessionState {
  if (!mxid) return "idle";
  let isTyping = false;
  let lastOwnTs = 0;
  for (const r of rooms) {
    if ((r.typing || []).includes(mxid)) isTyping = true;
    // per-sender 门：只认该 Worker 自己发的最后一条消息。
    // 旧逻辑（房间级 last_ts + 成员门）下，用户自己在房间里发消息就会点绿
    // 房间所有 Worker——「灯一直绿」根因，已废。
    if (r.last_sender === mxid && r.last_ts && r.last_ts > lastOwnTs) {
      lastOwnTs = r.last_ts;
    }
  }
  return deriveWorkerSessionState({
    heartbeat,
    isTyping,
    chatRunning,
    lastActivityTs: lastOwnTs,
    now,
    phase: phase ?? heartbeat?.phase,
  });
}

/**
 * 团队房间 running 判定：任一 Worker 派生为 running（心跳 / session / typing
 * 任一来源）即 running，与 per-Worker 灯同源。workerSessionByMxid 缺省时
 * 回退到 room.typing（旧行为）。
 */
export function workerMxidSetRunning(
  workerMxids: ReadonlySet<string> | undefined,
  workerSessionByMxid: Record<string, WorkerSessionState> | undefined,
  typing: readonly string[] | undefined,
): boolean {
  if (!workerMxids || workerMxids.size === 0) return false;
  for (const mxid of workerMxids) {
    if (workerSessionByMxid?.[mxid] === "running") return true;
  }
  return (typing || []).some((m) => workerMxids.has(m));
}
