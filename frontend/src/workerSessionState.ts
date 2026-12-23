// Worker session 运行指示（A17）——hook 层：把 rooms / worker 树 / 心跳 / chat 状态
// 喂给 workerActivity.ts 的纯派生，并做 15s 老化 tick 与引用稳定化。
// 派生契约（心跳优先、phase 覆盖、per-sender 回退）见 ./workerActivity.ts。

import type { TeamRoom, WorkerTreeTeam } from "./api";
import { usePoller } from "./usePoller";
import {
  TICK_MS,
  mxidLocalPart,
  workerSessionState,
  type WorkerHeartbeatInfo,
  type WorkerSessionState,
} from "./workerActivity";

export type { WorkerSessionState } from "./workerActivity";
export { INACTIVE_PHASES, workerMxidSetRunning } from "./workerActivity";

/** 从团队树收集全部 Worker MXID（L2 / 未配 token 的 room-fallback 源同款）。 */
function collectWorkerMxids(
  workerTree?: WorkerTreeTeam[] | null,
): Set<string> {
  const out = new Set<string>();
  for (const team of workerTree || [])
    for (const w of team.workers || [])
      if (w.mxid) out.add(w.mxid);
  return out;
}

interface WorkerSessionStates {
  /** worker_name → 状态（WorkerManage 行用）。 */
  byName: Record<string, WorkerSessionState>;
  /** 房间 room_id → 状态（Worker 个人房间卡 / 1:1 聊天头用）。 */
  byRoom: Record<string, WorkerSessionState>;
 /** Worker MXID → 状态（聊天消息头像状态点用，落点）。 */
  byMxid: Record<string, WorkerSessionState>;
  /** 全部 Worker MXID（团队房间 running 判定用）。 */
  workerMxids: Set<string>;
}

/** 值相等比较（键集 + 逐值）——引用稳定化用。 */
function sameStateRecords(
  a: Record<string, WorkerSessionState>,
  b: Record<string, WorkerSessionState>,
): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
}

function sameMxidSets(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const m of a) if (!b.has(m)) return false;
  return true;
}

/**
 * 统一派生 hook：三落点共用一份状态（卡片列表 / Worker 行 / 房间头 / 消息头像）。
 * 15s tick 驱动 done→idle 老化。纯派生，无网络请求。
 *
 * workers = fetchAdminData().workers（GET /workers 透传，含心跳字段；
 * 旧版 controller 无字段 → 派生自动降级 typing+last_ts）。
 *
 * React 惰性取宿主（window.QwenPaw.host.React）——与 useAvatar.ts 同款，
 * 但放在 hook 体内而非模块顶层，保持纯函数部分可在 node 下直接验证。
 */
export function useWorkerSessionStates(
  rooms: TeamRoom[] | undefined,
  workerTree: WorkerTreeTeam[] | undefined,
  workers?:
    | readonly {
        name: string;
        matrixUserID: string;
        agentStatus?: string;
        runningTaskCount?: number;
        lastRunAt?: string;
        lastFinishAt?: string;
        phase?: string;
      }[]
    | null,
  /** worker_name → session 级聚合（useWorkerChatStatuses；
 * 未传 = 旧行为，消息级启发式兜底）。 */
  chatStatuses?: Record<string, { running: boolean; lastUpdated: number }>,
  /** HITL 待确认 → Worker 标识集合（纯名 / MXID / MXID localpart 三键；
 * ATHP-ACTIVITY C6——工作台数据源 = pending store 待办 sender，
 * 由页面层从既有 attention 轮询回填，零新请求）。未传 = 旧行为。 */
  waitingWorkerIds?: ReadonlySet<string> | null,
): WorkerSessionStates {
  const React = window.QwenPaw.host.React;
  const [tick, setTick] = React.useState(0);
  // 旧定时器 → usePoller（15s 老化 tick，
  // !document.hidden 内置——页面隐藏时暂停 tick）。
  usePoller({ fn: () => setTick((t) => t + 1), intervalMs: TICK_MS });
  // 15s tick 每轮产出**新引用**（byName/
  // byRoom/byMxid/workerMxids 全新对象）→ 下游 memo（RoomChat 等）每 15s
  // 被击穿一次——即使三态值一个都没变（空闲也全量重渲染）。值未变时复用
  // 上轮对象引用，值翻转才换新。
  const prevRef = React.useRef<WorkerSessionStates | null>(null);
  return React.useMemo(() => {
    const now = Date.now();
    const rs = rooms || [];
    const byName: Record<string, WorkerSessionState> = {};
    const byRoom: Record<string, WorkerSessionState> = {};
    const byMxid: Record<string, WorkerSessionState> = {};
    // 心跳索引（name + mxid 双键——workerTree 与 /workers 的命名可能不完全一致）。
    const hbByName = new Map<string, WorkerHeartbeatInfo>();
    const hbByMxid = new Map<string, WorkerHeartbeatInfo>();
    for (const w of workers || []) {
      const hb: WorkerHeartbeatInfo = {
        agentStatus: w.agentStatus,
        runningTaskCount: w.runningTaskCount,
        lastRunAt: w.lastRunAt,
        lastFinishAt: w.lastFinishAt,
        phase: w.phase,
      };
      if (w.name) hbByName.set(w.name, hb);
      if (w.matrixUserID) hbByMxid.set(w.matrixUserID, hb);
    }
    // HITL 待确认集合（C6）：worker_name / mxid / mxid localpart 三键匹配
    //（集合构建端 workerActivity.waitingWorkerIdsFromPending 已双写原始值+
    // localpart，这里再按 worker 侧三个键各查一次，两端命名不一致也命中）。
    const waiting = waitingWorkerIds || undefined;
    for (const team of workerTree || []) {
      for (const w of team.workers || []) {
        if (!w.worker_name) continue;
        const hb =
          hbByName.get(w.worker_name) ??
          (w.mxid ? hbByMxid.get(w.mxid) : undefined);
        // session 级正源（chats 任一 running）进 running
        // 判定，优先级 心跳 > chat.running > typing（见 derive）。
        const chatRunning = chatStatuses?.[w.worker_name]?.running;
        const waitingUser =
          waiting != null &&
          (waiting.has(w.worker_name) ||
            (w.mxid
              ? waiting.has(w.mxid) || waiting.has(mxidLocalPart(w.mxid))
              : false));
        const st = workerSessionState(
          w.mxid,
          rs,
          hb,
          now,
          chatRunning,
          hb?.phase,
          waitingUser,
        );
        byName[w.worker_name] = st;
        if (w.mxid) byMxid[w.mxid] = st;
        if (w.room_id) byRoom[w.room_id] = st;
      }
    }
    const next: WorkerSessionStates = {
      byName,
      byRoom,
      byMxid,
      workerMxids: collectWorkerMxids(workerTree),
    };
    const prev = prevRef.current;
    if (
      prev &&
      sameStateRecords(prev.byName, next.byName) &&
      sameStateRecords(prev.byRoom, next.byRoom) &&
      sameStateRecords(prev.byMxid, next.byMxid) &&
      sameMxidSets(prev.workerMxids, next.workerMxids)
    ) {
      return prev; // 值未变 → 复用引用，不击穿下游 memo
    }
    prevRef.current = next;
    return next;
  }, [rooms, workerTree, workers, chatStatuses, waitingWorkerIds, tick]);
}
