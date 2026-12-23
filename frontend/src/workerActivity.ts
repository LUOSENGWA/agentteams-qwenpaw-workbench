// Worker activity 派生（ATHP-ACTIVITY 契约落点）：纯函数、无 React/host/window 依赖。
// 心跳优先（agentStatus / runningTaskCount = 任务级真相，无时间上限；lastFinishAt
// 10min 衰减）+ session 级 chatRunning + typing 回退 + per-sender 回退 + 容器 phase
// 非活跃覆盖 + HITL 待确认（waiting_user，ATHP-ACTIVITY C6）。
// dashboard worker-session-state.ts 同规则（两端测试同向量）。
// 状态机（蓝=运行中(呼吸)/琥珀=HITL待确认(常亮)/绿=运行完成/灰=无任务）：
//   idle（phase ∈ INACTIVE_PHASES，最高优先）→
//   waiting_user（waitingUser 输入 / agentStatus === "waiting_user"）→
//   running（心跳 / session / typing）→
//   done（lastFinishAt 或该 Worker 自己最后消息 ≤10min）→ idle
export type WorkerSessionState =
  | "running"
  | "waiting_user"
  | "done"
  | "idle";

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
 * Per-Worker 四态派生（v2 心跳优先，与 dashboard worker-session-state.ts
 * 逐句同源——单一事实源语义，两端独立维护但逻辑锁定一致）：
 * 0) 容器非活跃 phase 强制 idle（最高优先）
 * 1) HITL 待确认（waitingUser 输入 / agentStatus === "waiting_user"，C6）
 * 2) 任务级真相（心跳，无时间上限）
 * 3) 实时 typing（回退）
 * 4) 最近完成（lastFinishAt 或最后活动，10min 衰减）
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
  /** HITL 待确认（ATHP-ACTIVITY C6）：该 Worker 名下存在未解决且未过期的
   * 人工确认待办（attention/interrupt/审批）。优先级 = dashboard 同序：
   * 低于 inactive-phase 覆盖、高于 running——被人工卡住的 Worker 对
   * 观察者而言不是「运行中」。 */
  waitingUser?: boolean;
}): WorkerSessionState {
  const { heartbeat, isTyping, chatRunning, lastActivityTs, now = Date.now(), phase, waitingUser } =
    opts;
  // 容器已不在跑：任何滞留的 typing / 心跳 / done 衰减都不得再亮灯
  // （含 HITL 待办——容器都停了，灯也不该亮）。
  if (phase && INACTIVE_PHASES.has(phase)) return "idle";
  // HITL 待确认优先于 running：等待人工回答的 Worker 不显示「运行中」。
  if (waitingUser || heartbeat?.agentStatus === "waiting_user") {
    return "waiting_user";
  }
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

/** Per-Worker 四态：按 Worker MXID 跨全部房间派生（心跳优先，v2；
 * 加 session 级 chatRunning 正源；waitingUser = HITL 待确认，C6）。 */
export function workerSessionState(
  mxid: string | undefined,
  rooms: readonly SessionRoomLike[],
  heartbeat?: WorkerHeartbeatInfo | null,
  now: number = Date.now(),
  chatRunning?: boolean,
  phase?: string,
  waitingUser?: boolean,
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
    waitingUser,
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

// ── HITL 待确认 → Worker 映射（ATHP-ACTIVITY C6 工作台数据源）─────────────
//
// controller attention 行（项目视角 item / 团队视角 row）**没有 worker 字段**
// （LIVE 2026-12-23 实测：Go payload 结构体无此字段、聚合端点亦然）——
// 「谁在等人回答」= 执行该任务的任务行执行人（assignee_id /
// metadata_json.assigned_to，LIVE 实测两形态：纯名或 MXID）。
// 下面两个纯函数是该 join 的两半：任务行 → 执行人映射；
// 待办项（含已回填的 sender）→ Worker 标识集合。调用方传既有数据，
// 本模块不发请求。

/** MXID → localpart（`@name:domain[:port]` → `name`）；非 MXID 原样返回。
 * 语义与 api/domains/workflow.ts normalizeMatrixHandle 一致（本模块
 * 保持零依赖，独立实现）。 */
export function mxidLocalPart(value: string | null | undefined): string {
  let v = (value || "").trim();
  if (v.startsWith("@")) v = v.slice(1);
  const idx = v.indexOf(":");
  if (idx > 0) v = v.slice(0, idx);
  return v;
}

/** 待办项最小形状（pending/types.ts PendingItem 子集；测试可传瘦对象）。 */
export interface PendingItemLike {
  resolved?: boolean;
  /** epoch ms（undefined/null = 无过期）。 */
  expiresAt?: number | null;
  /** 待确认归属的 Worker（纯名或 MXID；缺 = 无法映射，灯不亮）。 */
  sender?: string | null;
}

/**
 * HITL 待确认 → Worker 标识集合：未过期、带 sender 的待办项，
 * 同时收原始 sender 与 MXID localpart（调用方按 worker_name / mxid /
 * localpart 三键匹配）。resolved / 已过期 / 无 sender 的项不参与。
 */
export function waitingWorkerIdsFromPending(
  items: readonly PendingItemLike[],
  now: number = Date.now(),
): Set<string> {
  const out = new Set<string>();
  for (const it of items || []) {
    if (it.resolved) continue;
    if (
      typeof it.expiresAt === "number" &&
      it.expiresAt > 0 &&
      it.expiresAt <= now
    ) {
      continue;
    }
    const s = (it.sender || "").trim();
    if (!s) continue;
    out.add(s);
    const lp = mxidLocalPart(s);
    if (lp && lp !== s) out.add(lp);
  }
  return out;
}

/** 服务域任务行最小形状（ServiceTaskRow 子集；测试可传瘦对象）。 */
export interface WaitingTaskRowLike {
  id?: string | null;
  task_id?: string | null;
  /** 顶层执行人（LIVE 实测：主任务行 = MXID 形态，execution 行 = 纯名形态）。 */
  assignee_id?: string | null;
  /** 契约缺口 G1 回退：顶层缺时 metadata_json.assigned_to 是真实指派
   * （JSON 字符串或对象，两代际兼容）。 */
  metadata_json?: unknown;
}

/**
 * 任务 id → 执行人（assignee_id 优先；顶层缺时回退
 * metadata_json.assigned_to，防御解析）。同一任务 id 首见为准。
 */
export function taskAssignees(
  tasks: readonly WaitingTaskRowLike[],
): Map<string, string> {
  const out = new Map<string, string>();
  for (const t of tasks || []) {
    const id = (t.id || t.task_id || "").trim();
    if (!id) continue;
    let assignee = (t.assignee_id || "").trim();
    if (!assignee) {
      const meta = t.metadata_json;
      let m: Record<string, unknown> = {};
      if (meta && typeof meta === "object") m = meta as Record<string, unknown>;
      else if (typeof meta === "string" && meta.trim()) {
        try {
          const o = JSON.parse(meta) as unknown;
          if (o && typeof o === "object") m = o as Record<string, unknown>;
        } catch {
          m = {};
        }
      }
      assignee =
        typeof m.assigned_to === "string" ? (m.assigned_to as string).trim() : "";
    }
    if (assignee && !out.has(id)) out.set(id, assignee);
  }
  return out;
}
