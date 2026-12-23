// WorkbenchPage 拆分模块——配置/房间/工作流取数与轮询。
// 自 WorkbenchPage 单体原样搬移（技术债批次 D3b）；逻辑零改动，
// 壳持有的 React state 经 ctx 传入，标识符保持原名。

import {
  controllerTokenConfigured,
  fetchAdminData,
  fetchL2AdminData,
  enrichWorkflowRoomNames,
  fetchTeamsStructure,
  fetchTeamsSync,
  fetchWorkflowEvents,
  fetchWorkflowProjects,
  fetchWorkerSpawns,
  getCachedRooms,
  requestJson,
  setCachedRooms,
  fetchAuthStatus,
  fetchControllerAuth,
  fetchAttention,
  fetchRoomApprovalsPage,
  fetchProjectServiceTasks,
  probeControllerCapabilities,
  resolveAttentionRoom,
  type AdminData,
  type AttentionAnsweredRecord,
  type AttentionPayload,
  type ControllerAuthStatus,
  type RoomMessage,
  type SpawnNode,
  type TeamRoom,
  type InviteRoom,
  type WorkbenchConfig,
  type WorkerTreeTeam,
  type WorkflowEvent,
  type AuthStatus,
} from "./api";
import { useT } from "./i18n";
import { usePoller } from "./usePoller";
import { sameSnapshot, useCachedPolling } from "./hooks/useCachedPolling";
import { usePendingStore } from "./pending/store";
import { attentionPendingKind, detectMultiSelect } from "./pending/parse";
import { LEGACY_APPROVAL_ID_PREFIX } from "./pending/approvalIds";
import { legacyApprovalPendingItem } from "./pending/legacyApproval";
import type { PendingItem } from "./pending/types";
import { taskAssignees } from "./workerActivity";
import {
  mergeControllerCapabilityProbe,
  shouldProbeControllerCapabilities,
  UNKNOWN_CONTROLLER_CAPABILITIES,
  controllerCapabilityCacheKey,
  type ControllerCapabilities,
} from "./lib/controllerCapabilities";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;
const { message } = antd;

export interface WorkbenchPageDataCtx {
  activeRoom: TeamRoom | null;
  config: WorkbenchConfig | null;
  setConfig: React.Dispatch<React.SetStateAction<WorkbenchConfig | null>>;
  configRef: React.MutableRefObject<WorkbenchConfig | null>;
  configLoadState: "loading" | "ready" | "failed";
  setConfigLoadState: (v: "loading" | "ready" | "failed") => void;
  setAuthStatus: React.Dispatch<React.SetStateAction<AuthStatus | null>>;
  setMatrixNoneDismissed: (v: boolean) => void;
  setRooms: React.Dispatch<React.SetStateAction<TeamRoom[]>>;
  setRoomsLoading: (v: boolean) => void;
  setInvites: React.Dispatch<React.SetStateAction<InviteRoom[]>>;
  setMutedRooms: React.Dispatch<React.SetStateAction<string[]>>;
  setActiveRoom: React.Dispatch<React.SetStateAction<TeamRoom | null>>;
  initialUi: React.MutableRefObject<{ tab?: string; roomId?: string; wfView?: string; wfTopo?: string } | null>;
  refreshMessages: (room: TeamRoom, silent?: boolean) => Promise<void>;
  /** 开房间前同步预置跨房守卫镜像（恢复上次房间也必须走）。 */
  presetDisplayedRoom: (roomId: string) => void;
  setWorkerTree: React.Dispatch<React.SetStateAction<WorkerTreeTeam[]>>;
  setTreeSource: (v: string) => void;
  setSpawnLoading: (v: boolean) => void;
  tab: string;
  messages: RoomMessage[];
  setWorkflowEvents: React.Dispatch<React.SetStateAction<WorkflowEvent[]>>;
  setWorkflowLoading: (v: boolean) => void;
  setWorkflowSource: (v: "controller" | "rooms") => void;
  setWorkflowFailReason: (v: "auth" | "not_deployed" | "error") => void;
  setWorkflowFailDetail: (v: string) => void;
  setAdminData: React.Dispatch<React.SetStateAction<AdminData | null>>;
  setAdminLoading: (v: boolean) => void;
  setAdminFailCount: React.Dispatch<React.SetStateAction<number>>;
  setSelectedRunId: (v: string) => void;
  setTabState: React.Dispatch<React.SetStateAction<string>>;
  writeUiState: (tab: string, roomId: string | null) => void;
  tr: ReturnType<typeof useT>;
}

export function useWorkbenchData(ctx: WorkbenchPageDataCtx) {
  const { activeRoom, config, setConfig, configRef, configLoadState, setConfigLoadState, setAuthStatus, setMatrixNoneDismissed, setRooms, setRoomsLoading, setInvites, setMutedRooms, setActiveRoom, initialUi, refreshMessages, presetDisplayedRoom, setWorkerTree, setTreeSource, setSpawnLoading, tab, messages, setWorkflowEvents, setWorkflowLoading, setWorkflowSource, setWorkflowFailReason, setWorkflowFailDetail, setAdminData, setAdminLoading, setAdminFailCount, setSelectedRunId, setTabState, writeUiState, tr } = ctx;

  // P0 人工介入闭环：attention / workflow 两个取数面同步喂 pending store
  // （顶栏 banner / 通知中心「待处理」/ 系统通知统一口径）。actions 走
  // 函数式 setState——ref 持最新 store，轮询闭包不抓旧值。
  const pending = usePendingStore();
  const pendingRef = React.useRef(pending);
  pendingRef.current = pending;

  // 统一待处理池的审批源补齐：/room-approvals 是 Worker Tool Guard 的
  // 真实队列（runtime 结构化事件与 legacy 文本审批都可能出现）。runtime
  // pending 由 room_message SSE/活动房间精确维护；这里负责 bootstrap 和
  // 30s 对账，所有审批共用同一 event 级 id（store 内做 runtime 优先去重）。
  const syncLegacyApprovals = React.useCallback(async () => {
    if (!configRef.current?.matrix?.access_token) return;
    try {
      // force: 该列表承担“移除已解决 legacy 影子”的职责，不能拿更早的
      // 15s 缓存页反推；后端 buffer 是实时读的，强制回源最安全。
      const page = await fetchRoomApprovalsPage(30, true);
      const store = pendingRef.current;
      const live = page.approvals
        .map((a) => legacyApprovalPendingItem(a))
        .filter((x): x is PendingItem => x !== null);
      store.upsertMany(live);
      // 截断页不能反推“消失”；只有完整页才移除 legacy 影子。用 remove
      // 而非 expire：上游短暂缺失后再次出现时仍可重新进入待办。
      if (page.count <= page.approvals.length) {
        const liveIds = new Set(live.map((x) => x.id));
        const gone = store.items
          .filter(
            (it) =>
              it.id.startsWith(LEGACY_APPROVAL_ID_PREFIX) &&
              !liveIds.has(it.id),
          )
          .map((it) => it.id);
        if (gone.length > 0) store.removeMany(gone);
      }
    } catch {
      /* 未登录 / 临时失败：保留现有待办，下一轮再对账 */
    }
  }, []);
  const hasMatrixAuth = Boolean(config?.matrix?.access_token);
  React.useEffect(() => {
    if (!hasMatrixAuth) return;
    void syncLegacyApprovals();
  }, [hasMatrixAuth, syncLegacyApprovals]);
  usePoller({
    fn: () => syncLegacyApprovals(),
    intervalMs: 30000,
    active: hasMatrixAuth,
  });

 const dismissMatrixNone = React.useCallback(() => {
    setMatrixNoneDismissed(true);
    try {
      window.localStorage.setItem(
        "agentteams-qwenpaw-workbench:matrix-none-dismissed",
        "1",
      );
    } catch {
      /* storage 不可用则跳过（横幅仍可点「登录」进入配置） */
    }
  }, []);

  // 恢复房间（rooms 加载后自动定位；找不到静默回退聊天页）。
  const restoredRoomRef = React.useRef(false);

  const handleOpenProject = React.useCallback(
    (runId: string) => {
      setSelectedRunId(runId);
      // P0-5：项目详情落「项目」页（工作流=右栏子 tab；选中 run 由右栏看板高亮）。
      setTabState("projects");
      writeUiState("projects", activeRoom?.room_id || null);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeRoom, writeUiState],
  );

  // 进行锁——退避重试链最长 15.5s，
  // 期间 poller / 切 tab / 手动重试的重入直接丢弃（避免并发链互踩 loadState）。
  const configFetchingRef = React.useRef(false);
  const refreshConfig = React.useCallback(async () => {
    if (configFetchingRef.current) return;
    configFetchingRef.current = true;
    try {
      // 失败重试 3 次（1.5/4/10s 退避）。
      // 根因（地址模式/凭据没有记忆）：插件安装重载窗口 /
      // WAN 抖动时首个 GET /config 失败被静默吞掉 → config=null 贯穿页面
      // 生命周期 → 设置页全默认态 → 用户以为「没记住」重填。回环（保存→落盘→
      // 重载→回填）本身完好（debug 插桩+回环实验实锤）。重试覆盖重载窗口
      // （实测 <30s 恢复）。
      const backoffs = [1500, 4000, 10000];
      let lastErr: unknown;
      for (let attempt = 0; attempt <= backoffs.length; attempt++) {
        try {
          const payload = await requestJson("/agentteams-proxy/config");
          if (attempt > 0) {
            // eslint-disable-next-line no-console
            console.info(
              `[workbench] config fetch recovered on retry #${attempt}`,
            );
          }
          // 首载（null→payload）走高优先立即落地——保证设置页首帧即回填；
          // 静默刷新（已有 config）仍走 transition（切 tab 数据波
          // 是可中断低优先工作，不压切换帧）。
          if (configRef.current === null) {
            setConfig(payload as WorkbenchConfig);
          } else {
            React.startTransition(() =>
              setConfig(payload as WorkbenchConfig),
            );
          }
          setConfigLoadState("ready");
          return;
        } catch (e) {
          lastErr = e;
          if (attempt < backoffs.length) {
            await new Promise((r) => setTimeout(r, backoffs[attempt]));
          }
        }
      }
      // 全部重试失败：显式置 failed（设置页出「加载失败+重试」横幅），
      // 不再静默——静默吞错 = 用户把默认态当成已保存值（本次事故根因）。
      setConfigLoadState("failed");
      // eslint-disable-next-line no-console
      console.error("[workbench] config fetch failed after retries", lastErr);
      // 重试链（15.5s）覆盖不了的安装重载长窗
      // （换容器/重载 >60s）——failed 后转低频后台自恢复（10s 间隔、
      // 至多 6 次=60s），成功即落地回填（与首载同语义）；不再依赖
      // 用户手动点「重试」。期间 poller 触发的 refreshConfig 被
      // configFetchingRef/本链互斥，不叠链。
      void (async () => {
        for (let n = 1; n <= 6; n++) {
          await new Promise((r) => setTimeout(r, 10000));
          if (configRef.current !== null) return;
          try {
            const payload = await requestJson("/agentteams-proxy/config");
            configRef.current === null
              ? setConfig(payload as WorkbenchConfig)
              : React.startTransition(() =>
                  setConfig(payload as WorkbenchConfig),
                );
            setConfigLoadState("ready");
            // eslint-disable-next-line no-console
            console.info(
              `[workbench] config recovered on background retry #${n}`,
            );
            return;
          } catch {
            /* 继续下一轮 */
          }
        }
      })();
    } finally {
      configFetchingRef.current = false;
    }
  }, []);

  const refreshRooms = React.useCallback(async (silent = false, force = false) => {
    // 静默刷新（自动/切换刷新不闪页）——保留旧数据在屏，新数据到达才换；
    // 仅手动刷新/首载显示 loading 骨架。
    // force=绕过 60s 服务端缓存（邀请接受/拒绝后立即重同步，
    // 否则缓存期邀请区/房间列表不更新）。
    if (!silent) setRoomsLoading(true);
    try {
      const payload = await fetchTeamsSync(force);
      // diff 跳过：数据无变化 → 返回原引用 → React 跳过重渲染（零闪）。
      // 数据波 setState 转 transition
      // （可中断——切换帧不再被整波落地渲染压满）。
      React.startTransition(() => {
        setRooms((prev) => (JSON.stringify(prev) === JSON.stringify(payload.rooms) ? prev : payload.rooms));
        const nextInvites = payload.invites || [];
        setInvites((prev) => (JSON.stringify(prev) === JSON.stringify(nextInvites) ? prev : nextInvites));
        const nextMuted = payload.muted_rooms || [];
        setMutedRooms((prev) => (JSON.stringify(prev) === JSON.stringify(nextMuted) ? prev : nextMuted));
        setCachedRooms(payload);
        setActiveRoom((current) =>
          current
            ? payload.rooms.find((r) => r.room_id === current.room_id) || current
            : null,
        );
      });
      // 状态记忆恢复：首次加载完成后自动打开上次房间。
      if (!restoredRoomRef.current) {
        restoredRoomRef.current = true;
        const savedRoomId = initialUi.current?.roomId || "";
        if (savedRoomId) {
          const saved = payload.rooms.find(
            (r) => r.room_id === savedRoomId,
          );
          if (saved) {
            React.startTransition(() => {
              setActiveRoom(saved);
              setCachedRooms(payload);
            });
            // 状态恢复与 openRoom 同源——旧内联取数
            // 块是第 4 条窗口建立路径（无 I2 合并 / 无 I1 窗口游标 /
            // 缓存被浅页覆盖：上会话翻过的深历史在恢复瞬间蒸发，游标
            // 回退假死家族）。refreshMessages = 缓存即时显示 + 合并 +
            // 首窗游标 + 预取起步，一条路径全语义。
            presetDisplayedRoom(saved.room_id);
            void refreshMessages(saved);
          }
        }
      }
    } catch (e) {
      if (!silent) message.error(e instanceof Error ? e.message : tr("获取房间列表失败"));
    } finally {
      if (!silent) setRoomsLoading(false);
    }
  }, []);

  // Worker 树数据源 = 真实团队结构（Team/Worker CRD）+ spawn 正源填充
  // （端点已合并；apiOk=false → spawns 保持空，UI 显示占位文案）。
  // （13.11 「团队管理 tab 刷不出完整信息，手动刷新
  // 也不行，要等 30s 自动刷新」根因）：后端 /teams/structure 有 60s TTL
  // 缓存，且**首次失败/空树也写缓存（负缓存）**——token 未就绪时首拉得
  // 空树，之后 60s 内所有手动刷新都命中空缓存；30s tick 恰在 TTL 过期后
  // miss 重拉才"活"。force 语义：用户意图（手动钮/切 tab/登录/mount）
  // 一律 force=true 绕过缓存；仅 30s 后台 tick 走缓存（silent=true 且不
  // 显式 force）保护 Controller。
  // structure 与 spawn 拆分——
  // 旧 Promise.all 让整棵树等 20 项目 spawn 扇出（冷窗每请求 +6s，最坏
  // +2min）：团队管理「一开始刷不出、手动也不行」。现 structure 一到即
  // 渲染树（携带旧 spawns 值防闪烁），spawn 异步合并（in-flight 闸防
  // 30s tick 重叠双拉）；树首帧不再被 spawn 拖累。
  // /spawns 端点在新内核（task/v1）不存在：首页每项目一拉 = 15 个 404 噪声。
  // 用户指令 11-24：暂时隐藏、功能不触发，端点语义查清后再恢复。
  const SPAWNS_ENABLED = false;
  const spawnsInFlightRef = React.useRef(false);
  const loadSpawns = React.useCallback(async () => {
    if (!SPAWNS_ENABLED) return;
    if (spawnsInFlightRef.current) return;
    spawnsInFlightRef.current = true;
    try {
      const spawns = await fetchWorkerSpawns();
      if (!spawns.apiOk) return;
      // 数据波 setState 转 transition。
      React.startTransition(() => {
        setWorkerTree((prev) => {
          if (!prev) return prev;
          const tree = prev.map((team) => ({
            ...team,
            workers: team.workers.map((w) => ({
              ...w,
              spawns: spawns.byWorker[w.worker_name] || [],
            })),
          }));
          return JSON.stringify(tree) === JSON.stringify(prev) ? prev : tree;
        });
      });
    } catch {
      /* spawn 失败 = 树保持无 spawn 占位（旧语义），不炸主流程 */
    } finally {
      spawnsInFlightRef.current = false;
    }
  }, []);

  const refreshTree = React.useCallback(
    async (silent = false, force?: boolean) => {
      const useForce = force ?? !silent;
      if (!silent) setSpawnLoading(true);
      try {
        const payload = await fetchTeamsStructure(useForce);
 // 数据波 setState 转 transition。
        React.startTransition(() => {
          setTreeSource(payload.source);
          // 结构先到先渲染；每 (team, worker) 携带旧 spawns（新扇出回来前
          // spawn chip 不闪空），无旧值（新增 Worker/首载）= 空。
          setWorkerTree((prev) => {
            const prevByName = new Map<string, { spawns?: SpawnNode[] }>();
            for (const t of prev || [])
              for (const w of t.workers) prevByName.set(w.worker_name, w);
            const tree = payload.tree.map((team) => ({
              ...team,
              workers: team.workers.map((w) => ({
                ...w,
                spawns: prevByName.get(w.worker_name)?.spawns || [],
              })),
            }));
            return sameSnapshot(tree, prev) ? prev : tree;
          });
        });
        void loadSpawns();
      } catch (e) {
        if (!silent) message.error(e instanceof Error ? e.message : tr("获取团队结构失败"));
      } finally {
        if (!silent) setSpawnLoading(false);
      }
    },
    [loadSpawns, tr],
  );

  React.useEffect(() => {
    // 缓存即时显示（页面重开不空白），后台静默刷新。
    const cached = getCachedRooms();
    if (cached) {
      setRooms(cached.rooms);
      setInvites(cached.invites || []);
      setMutedRooms(cached.muted_rooms || []);
    }
    void refreshRooms();
    void refreshTree();
    void refreshConfig();
  }, [refreshConfig, refreshRooms, refreshTree]);

  // 登录态轮询（30s）——usePoller（hidden 自动停 + 回前台 catch-up 立即
  // 刷：失效态要马上上横幅，不等 30s 节拍）+ 字段级值门：网络层每回包
  // 必新对象，登录态却几乎不变，无条件 set 会让 3400 行本组件每 30s
  // 空转重渲一次。
  const authPollerFn = React.useCallback(async () => {
    const s = await fetchAuthStatus();
    if (!s) return; // 取数失败保旧值（横幅状态不因瞬时抖动闪变）
    setAuthStatus((prev) => {
      const same =
        prev !== null &&
        prev.matrix_token === s.matrix_token &&
        prev.console_session === s.console_session &&
        prev.controller_token === s.controller_token;
      return same ? prev : s;
    });
  }, []);
  usePoller({ fn: authPollerFn, intervalMs: 30000 });

  // Workflow adapter 双轨：正源 = Controller projects/workflow API（端点已合并）；
  // apiOk=false（端点未部署/网络失败）→ 降级 Matrix agentteams.workflow 事件聚合。
  // 首页「任务进展」卡需要 workflow 数据——启动时也拉一次（定义后置，独立 effect）。
  React.useEffect(() => {
    void refreshWorkflow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 注（评估后不改）：15s 周期内的 JSON.stringify
  // 全量 diff 是**正确性门**（steps 内容变而 status/数量不变的情况只有
  // 全量比对能抓住）；双 poller 翻倍问题已由双 poller 合并修复，单 poller
  // 下数组规模（数十项）stringify 为毫秒级，指纹门方案有更新丢失风险，
  // 收益不抵风险 → 保持原样。

  // P0 人工介入闭环：workflow 面 → pending store（source=interrupt）。
  // paused/blocked 项目等人工介入；interrupt 从响应消失 → 立即 expire
  // （恢复/完成/重规划后不留 ghost pending）。取数失败不 sync——
  // 保留旧待办（网络抖动不误清）。
  const syncPendingInterrupts = React.useCallback(
    (events: WorkflowEvent[]) => {
      const store = pendingRef.current;
      const live: PendingItem[] = [];
      for (const ev of events) {
        for (const it of ev.interrupts || []) {
          const value = String(it.value || "");
          live.push({
            id: `${ev.runId}:${it.id}:${value}`,
            source: "interrupt",
            kind: "interrupt",
            projectId: ev.runId,
            roomId: ev.room_id || undefined,
            taskId: it.id || undefined,
            projectTitle: ev.title || undefined,
            taskTitle: (() => {
              const tk = (ev.taskDetails || []).find(
                (x) => String(x.task_id || "") === String(it.id || ""),
              );
              return tk ? String(tk.summary || tk.task_id || "") || undefined : undefined;
            })(),
            question: it.description || value || undefined,
            createdAt:
              typeof ev.ts === "number" && ev.ts > 0 ? ev.ts : Date.now(),
            raw: value || undefined,
          });
        }
      }
      store.upsertMany(live);
      const liveIds = new Set(live.map((p) => p.id));
      const gone = store.items
        .filter((p) => p.source === "interrupt" && !liveIds.has(p.id))
        .map((p) => p.id);
      if (gone.length > 0) store.expire(gone);
    },
    [],
  );

  const refreshWorkflow = React.useCallback(async (silent = false, force = false) => {
    // 记录拉取时间——切 tab 立即刷新用 2s 去抖（防连环拉）。
    workflowLastFetchRef.current = Date.now();
    if (!silent) setWorkflowLoading(true);
    try {
      // L1 数据面「token 已配置」判定（与下方 hasExplicitCtlToken 同一口径——
      // 已提升为工作流域共享 helper controllerTokenConfigured）：透传给取数层，
      // auth 失败分支挂上（降级横幅据此区分「token 被拒绝」与「token 未配置」）。
      // 读 configRef = 调用时刻的最新快照（回调闭包里的 config 可能是加载完成
      // 前的 null，会恒判「未配置」）。横幅侧渲染判定见 WorkflowBoard（同一
      // 判定，渲染时读 /config——failReason 状态宿主在 WorkbenchPage 壳，
      // 不在本次改动面内，故不走 state 透传）。
      const tokenConfigured = controllerTokenConfigured(configRef.current);
      const { events, apiOk, failReason, failDetail } =
        await fetchWorkflowProjects(force, { tokenConfigured });
      // 数据波 setState 转 transition。
      if (apiOk) {
        const enriched = enrichWorkflowRoomNames(events);
        React.startTransition(() => {
          setWorkflowEvents((prev) =>
            sameSnapshot(prev, enriched) ? prev : enriched
          );
          setWorkflowSource("controller");
          setWorkflowFailDetail("");
        });
        syncPendingInterrupts(enriched);
      } else {
        // 记录降级原因——横幅提示「只看已加入房间的项目」+
        // 可操作指引（此前静默降级，正源 401 时用户以为数据就是这样）。
        // 同时记录真实错误 detail（5xx 上游故障不再被通用文案掩盖）。
        React.startTransition(() => {
          setWorkflowSource("rooms");
          setWorkflowFailReason(failReason || "error");
          setWorkflowFailDetail(failDetail || "");
        });
        const payload = await fetchWorkflowEvents(true);
        React.startTransition(() => {
          setWorkflowEvents((prev) => (sameSnapshot(prev, payload.events) ? prev : payload.events));
        });
        // 降级路径只拿到 Matrix 投影，不带 interrupts；若拿它做整表
        // sync，会把全部已知 interrupt 误判为“上游消失”并永久 expire。
      }
    } catch (e) {
      if (!silent) message.error(e instanceof Error ? e.message : tr("获取工作流失败"));
    } finally {
      if (!silent) setWorkflowLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncPendingInterrupts]);

  // R4（16.23）曾退役 15s 工作流轮询，但 task_status SSE 只覆盖
  // agentteams.workflow；task/v1（TeamHarness）状态变化没有 SSE 生产者。
  // 保留一条慢对账（36s > 前端 cachedRequest 30s TTL），保证看板/项目
  // 页在没有事件时也能收敛；仍由 isActive/visible 门控，隐藏页零请求。
  // memoize——此前每次 WP 渲染 O(n) 扫全量
  // messages（最高频渲染组件 × 消息数组大）。messages 引用只在 mergeForward
  // 换数组时变（无变化复用 prev）→ 扫描只随消息到达发生。
  const chatHasWfCards = React.useMemo(
    () => tab === "projects" && messages.some((m) => m.workflow != null),
    [tab, messages],
  );

  // （13.12 「工作流一点开应先自动刷新，而不是等 15s
  // 自动刷新或手动刷新」）：切到工作流 tab（或聊天出现工作流卡）立即拉一次
  // 正源——此前只有 15s interval + 手动/登录时拉，tab 切回时看到的是最长
  // 15s 前的数据。2s 去抖防止快速切 tab 连环拉取。
  const workflowLastFetchRef = React.useRef(0);
  React.useEffect(() => {
    if (tab !== "projects" && !chatHasWfCards) return;
    const now = Date.now();
    if (now - workflowLastFetchRef.current < 2000) return;
    workflowLastFetchRef.current = now;
    void refreshWorkflow(true, true);
  }, [tab, chatHasWfCards, refreshWorkflow]);

  usePoller({
    fn: () => refreshWorkflow(true),
    intervalMs: 36000,
    active: true,
  });

  // L1 数据面可用 = 本地配置 token 或宿主 env
  // （AGENTTEAMS_CONTROLLER_TOKEN，env 不落盘——config.controller_token 为空
  // 但 controllerTokenSource="env" 时数据面同样可用，门控以此为准）。
  const hasExplicitCtlToken = Boolean(
    config?.controller_token || config?.controllerTokenSource === "env",
  );

  // Controller 双认证能力（#1573+ Matrix L1 vs 旧版管理员 token）：
  // 登录/配置就绪后各探测一次；loading 期回退旧的「显式 token」判定，
  // 避免面板先隐藏再出现（不闪 token 框也是同一原则）。
  const [controllerAuth, setControllerAuth] =
    React.useState<ControllerAuthStatus | null>(null);
  const refreshControllerAuth = React.useCallback(async () => {
    try {
      const status = await fetchControllerAuth();
      setControllerAuth(status);
      return status;
    } catch {
      // 连接器重载窗口/端点暂不可用：保旧值（不把未知当 none）。
      return null;
    }
  }, []);
  React.useEffect(() => {
    if (configLoadState !== "ready") return;
    void refreshControllerAuth();
    // config_rev 变化 = 保存/验证/登录落盘 → 能力可能翻转，重新探测。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    configLoadState,
    config?.matrix?.user_id,
    config?.config_rev,
    refreshControllerAuth,
  ]);

  // 两个概念分开：hasControllerAuth = 有任何可用 Controller 凭证（L2/L3
  // 只读也算，供 scoped 读）；isAdmin = L1 管理员（Matrix L1 或管理员 token）。
  const hasControllerAuth = controllerAuth
    ? controllerAuth.admin || controllerAuth.state === "matrix_scoped"
    : hasExplicitCtlToken;
  const isAdmin = controllerAuth ? controllerAuth.admin : hasExplicitCtlToken;

  // 新功能能力探测（知识库 service / 外部 Agent API）：只按路由存在性判定，
  // 不做版本号门；配置 + controller 认证就绪后探测，config_rev 变化（保存/
  // 验证/登录）时换缓存 key 重新探测。未知（401/403/网络）保留既有状态，
  // 不因此隐藏可能存在的功能。
  const capabilityCacheKey = controllerCapabilityCacheKey(
    config?.config_rev,
    controllerAuth,
  );
  const controllerCapabilityProbeReady = shouldProbeControllerCapabilities(
    configLoadState,
    controllerAuth,
  );
  const [controllerCapabilities, setControllerCapabilities] =
    React.useState<ControllerCapabilities>(UNKNOWN_CONTROLLER_CAPABILITIES);
  React.useEffect(() => {
    if (!controllerCapabilityProbeReady) return;
    let alive = true;
    void probeControllerCapabilities(capabilityCacheKey)
      .then((caps) => {
        if (!alive) return;
        setControllerCapabilities((prev) => mergeControllerCapabilityProbe(prev, caps));
      })
      .catch(() => {
        /* 连接器重载窗口等：保上次能力，不把未知当 unsupported */
      });
    return () => {
      alive = false;
    };
  }, [controllerCapabilityProbeReady, capabilityCacheKey]);

  // attention 决策面（读聚合）——30s 静默轮询，hasControllerAuth 门控
  // （无任何 Controller 凭证时后端恒 502，轮询无意义）。badge/全局弹窗/P2「待
  // 决策」页共用此数据源（全局数据，不绑任何 tab）。失败保旧值（网络抖动
  // 不清已渲染数据）；deployed=false（旧 controller）→ 无 badge 无入口
  // （诚实降级）。
  // P0 人工介入闭环：attention 面 → pending store（source=attention）。
  // kind 与房间消息同一口径（attentionPendingKind：有 question=干预、
  // 无=审批）——跨源去重/匹配一致。消失项：id 命中 answered_history
  // = 已答（带答案记入）；否则过期。room_message 影子（同 taskId 同
  // kind）expire——attention 项是规范源（有 options/expiresAt），
  // 同一请求不双计。
  const syncPendingAttention = React.useCallback(
    (payload: AttentionPayload) => {
      const store = pendingRef.current;
      if (!payload.deployed || !Array.isArray(payload.items)) return;
      // 聚合端点会带 partial: 项目/task 逐个失败仍返回其余 items + errors。
      // 部分读时只能 upsert，不能拿不完整集合去 expire 旧项（否则会永久
      // 丢失仍存在的 attention/interrupt 待办）。
      const partial = (payload.errors?.length ?? 0) > 0;
      const live: PendingItem[] = [];
      for (const it of payload.items) {
        if (it.resolved || it.answered_locally) continue;
        const taskId = String(it.task_id || "");
        if (!taskId) continue;
        const kind = attentionPendingKind(it.question);
        live.push({
          id: `${taskId}:${it.kind || "other"}:${it.attempt ?? 1}`,
          source: "attention",
          kind,
          taskId,
          projectId: it.project_id || undefined,
          roomId: it.room_id || resolveAttentionRoom(it) || undefined,
          question: it.question || undefined,
          options: (it.options || []).map((o) => ({ id: o.id, label: o.label })),
          multiSelect: detectMultiSelect(it.question),
          submissionId:
            typeof it.submissionId === "string" && it.submissionId
              ? it.submissionId
              : undefined,
          expiresAt: it.expires_at
            ? Date.parse(it.expires_at) || undefined
            : undefined,
          sender: it.worker || undefined,
          createdAt: Date.parse(it.requested_at) || Date.now(),
          raw: it.question || undefined,
        });
      }
      store.upsertMany(live);
      // HITL 待确认 → 执行人回填（ATHP-ACTIVITY C6 数据源）：controller
      // attention 行没有 worker 字段（LIVE 实测）——「谁在等人回答」=
      // 该 attention 项 task_id 对应服务域任务行的执行人（assignee_id /
      // metadata_json.assigned_to）。按项目一次性取数（既有端点
      // GET /api/v1/tasks?project_uid=P、30s 缓存；仅 sender 缺失时触发，
      // 常规无待办项目零请求；每轮 ≤3 项目防突发）；取数失败保 sender
      // 缺失（灯不亮、卡片照常显示问句）——诚实降级，不阻主路径。
      // fire-and-forget：回填晚于本轮 upsert 落地，靠 store.upsert 按 id
      // 更新（保留最初 createdAt，列表排序稳定）。
      const senderMissing = live.filter(
        (p) => !p.sender && p.projectId && p.taskId,
      );
      if (senderMissing.length > 0) {
        void (async () => {
          const projects = [
            ...new Set(senderMissing.map((p) => p.projectId as string)),
          ].slice(0, 3);
          const rowsByProject = new Map<
            string,
            Promise<Map<string, string>>
          >();
          for (const pid of projects) {
            rowsByProject.set(
              pid,
              fetchProjectServiceTasks(pid)
                .then((rows) => taskAssignees(rows))
                .catch(() => new Map<string, string>()),
            );
          }
          let changed = false;
          for (const p of senderMissing) {
            const rowsPromise = rowsByProject.get(p.projectId as string);
            if (!rowsPromise) continue;
            const rows = await rowsPromise;
            const assignee = rows.get(p.taskId as string);
            if (assignee) {
              p.sender = assignee;
              changed = true;
            }
          }
          if (changed) store.upsertMany(senderMissing);
        })();
      }
      if (partial) return;
      // room_message 影子去重（同一任务请求已由 attention 项承载）。
      const liveByTask = new Map<string, PendingItem["kind"]>();
      for (const p of live) if (p.taskId) liveByTask.set(p.taskId, p.kind);
      const shadows = store.items
        .filter(
          (p) =>
            p.source === "room_message" &&
            (p.kind === "intervention" || p.kind === "approval") &&
            p.taskId != null &&
            liveByTask.get(p.taskId) === p.kind,
        )
        .map((p) => p.id);
      if (shadows.length > 0) store.expire(shadows);
      // 消失的 attention 项（已答 / 过期 / 被清理）。
      const liveIds = new Set(live.map((p) => p.id));
      const history = new Map<string, AttentionAnsweredRecord>();
      for (const rec of payload.answered_history || []) history.set(rec.key, rec);
      const answeredGone: string[] = [];
      const expiredGone: string[] = [];
      for (const p of store.items) {
        if (p.source !== "attention" || liveIds.has(p.id)) continue;
        if (history.has(p.id)) answeredGone.push(p.id);
        else expiredGone.push(p.id);
      }
      for (const id of answeredGone) {
        store.resolve(id, {
          status: "answered",
          answer: history.get(id)?.answer,
          actor: "attention",
        });
      }
      if (expiredGone.length > 0) store.expire(expiredGone);
    },
    [],
  );
  // 批次 4：attention 轮询 → useCachedPolling（快照 diff 门控 → 不变则不
  // 重渲；onFetched 恒跑 → pending 同步不被 diff 门跳过；active 假→真
  // poke 覆盖旧 armed effect 的首次取数语义；inflight 门防重叠双发）。
  const {
    data: attention,
    refresh: refreshAttention,
    reset: resetAttention,
  } = useCachedPolling<AttentionPayload | null>({
    fetcher: (force) => fetchAttention(!!force),
    intervalMs: 30000,
    active: hasControllerAuth,
    minPokeMs: 15000,
    useTransition: true,
    initialData: null,
    onFetched: (payload) => { if (payload) syncPendingAttention(payload); },
  });

  // L1 admin view: only when the caller is admin (Matrix L1 or a Controller
  // admin token — the capability endpoint decides).
  // strong（#1407 写后立即读）：CRD 保存/团队设置提交后调用方传
  // (true, true)——4 腿带 ?consistency=strong + 同 key force 覆盖写，
  // 是否真强一致由 X-Consistency 响应头判定记入 tracker（普通轮询
  // 不带、不更新标记）。
  const refreshAdmin = React.useCallback(
    async (silent = false, strong = false) => {
      // L1 admin 与 L2 只读会话（matrix_scoped）都取管理数据——L2 走
      // fetchL2AdminData（controller 按 accessibleTeams 授权，只回自己可见的
      // teams/workers）。此前 L2 被 !isAdmin 短路 → adminData 恒 null → 团队
      // 设置页恒显「管理数据未就绪」、Worker 详情/独立 Worker 行全空。
      const isL2Scoped =
        !isAdmin && hasControllerAuth && controllerAuth?.state === "matrix_scoped";
      if (!isAdmin && !isL2Scoped) return;
      if (!silent) setAdminLoading(true);
      try {
        const data = await (isAdmin
          ? fetchAdminData(strong ? { strong: true } : { lru: true })
          : fetchL2AdminData());
        // 数据波 setState 转 transition。
        React.startTransition(() => {
          setAdminFailCount(0);
          setAdminData((prev) => (prev && sameSnapshot(prev, data) ? prev : data));
        });
      } catch (e) {
        setAdminFailCount((n) => n + 1);
        if (!silent) message.error(e instanceof Error ? e.message : tr("获取管理视图失败"));
      } finally {
        if (!silent) setAdminLoading(false);
      }
    },
    [isAdmin, hasControllerAuth, controllerAuth],
  );

  // isAdmin false→true 翻转（config 异步就绪/能力探测晚于挂载）触发首次
  // admin 取数。此前该翻转无任何重触发——token 未就绪窗口内所有 admin
  // 取数被 `if (!isAdmin) return` 短路，就绪后 admin 面板恒空，直到用户
  // 手动点刷新（首屏只显拓扑的根因之一）。
  const adminArmedRef = React.useRef(false);
  React.useEffect(() => {
    // L1 或 L2 只读会话（matrix_scoped）都触发首次 admin 取数——此前仅
    // isAdmin，L2 的能力探测晚于挂载后恒无重触发，管理面恒空。
    const l2Scoped =
      hasControllerAuth && controllerAuth?.state === "matrix_scoped";
    if (!isAdmin && !l2Scoped) {
      adminArmedRef.current = false;
      return;
    }
    if (adminArmedRef.current) return;
    adminArmedRef.current = true;
    void refreshAdmin(true);
  }, [isAdmin, hasControllerAuth, controllerAuth, refreshAdmin]);

  // P0-5：原「记忆 tab=models 非管理员回首页」守卫已上移 WorkbenchPage
  // （models 收进管理页临时入口行后，按 manageSection 判定并回团队域）。

  // 账号切换（登录成功）= 数据源全切——清本地旧账号数据 + 全量重取。
  // 与后端联动：/login 已同步清 60s 聚合缓存（rooms/workflow/artifacts/
  // structure）+ 重置 sync 游标；前端本地状态不清的话，切完账号屏幕还挂着
  // 上一个账号的房间/树/管理数据，要等下一轮静默刷新（真机反馈：
  // 「点刷新看起来是刷新了，但团队管理和产物没有刷新」）。
  const onLoginSuccess = React.useCallback(() => {
    setActiveRoom(null);
    setSelectedRunId("");
    setRooms([]);
    setWorkerTree([]);
    setTreeSource("");
    setAdminData(null);
    setWorkflowEvents([]);
    resetAttention();
    // 换账号：旧账号的待办/已裁决不带走（localStorage 也一并清）。
    pendingRef.current.clear();
    void refreshConfig();
    // 新 Matrix 身份 = 新的 Controller 能力（L1/L2/L3 可能翻转）——
    // 登录后立即重探，门控/弹窗据此更新。
    void refreshControllerAuth();
    void refreshRooms();
    void refreshTree();
    void refreshAdmin();
    void refreshWorkflow(true, true);
    void refreshAttention(true);
  }, [setActiveRoom, setSelectedRunId, refreshConfig, refreshControllerAuth, refreshRooms, refreshTree, refreshAdmin, refreshWorkflow, refreshAttention, resetAttention]);
  return {
    dismissMatrixNone,
    handleOpenProject,
    refreshConfig,
    refreshRooms,
    refreshTree,
    refreshWorkflow,
    controllerAuth,
    refreshControllerAuth,
    hasControllerAuth,
    isAdmin,
    controllerCapabilities,
    refreshAdmin,
    attention,
    refreshAttention,
    onLoginSuccess,
  };
}
