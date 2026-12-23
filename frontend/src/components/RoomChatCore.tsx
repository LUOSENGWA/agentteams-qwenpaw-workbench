import type * as ReactNS from "react";
import {
  fetchRoomApprovals,
  type RoomMessage,
  type TeamMember,
  fetchRoomPowerInfo,
  type RoomPowerInfo,
  fetchWorkerLoopStatusBySession,
  type WorkerLoopStatus,
} from "../api";
import { type FileRef } from "../lib/file-refs";
import { type WorkflowEvent } from "../api";
import {
  groupThreads,
  applyWindow,
  inlineWorkerRuns,
} from "../threadWindow";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import { detectMentions } from "../WorkbenchPageShared";
import {
  CONTROL_KEY,
  GROUP_CONTROL_EVENT,
  directExecutionActive,
  executionControl,
  getDirectExecution,
  getGroupExecutions,
  groupControl,
  groupMediaSteerTargets,
  groupReplyMediaTarget,
  implicitGroupSteerTargets,
  groupSteerTargets,
  groupStopTarget,
} from "../lib/executionControl";
import { useTabActive } from "../tabActivity";
import { useWbViewport } from "../WbViewportContext";
import { usePoller } from "../usePoller";
import {
  WrenchIcon,
  FolderIcon,
  SearchIcon,
  TodoIcon,
  InfoIcon,
} from "./icons";
import { useStickToBottom } from "./useStickToBottom";
import { newMessagesAfterTail } from "../lib/chatNewMessages";
import {
  MSG_WINDOW_LIMIT,
  CARD_RADIUS,
  isToolMessage,
  mergeWorkerMxids,
  parseApproval,
  sameLoopStatus,
} from "./RoomChatShared";
import {ThreadPanelView } from "./RoomChatThread";
import { ChatSwitcher } from "./ChatSwitcher";
import type {RoomChatProps } from "./RoomChat";
import { usePendingStore } from "../pending/store";
import {
  attentionPendingKind,
  parseAttentionMessage,
  resolveRoomReplyTarget,
} from "../pending/parse";
import { selectCompanionIds } from "../pending/tally";
import { notifyPending } from "../pending/notify";
import { applyRuntimeApprovalEvent } from "../pending/runtimeApproval";
import type { PendingItem } from "../pending/types";
import {
  buildHitlTimelineState,
  type HitlTimelineEvent,
} from "../lib/runtimeHitl";
import type { DraftAttachment } from "./RoomChatDraftAttachments";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;
export function useRoomChatCore(props: RoomChatProps) {
  const {
    room,
    messages,
    loading,
    sending,
    hasMore,
    loadingMore = false,
    user_id,
    canSend = true,
    onSend,
    onSendFiles,
    onSendApproval,
    onSendAddressed,
    secureInputEnabled,
    onSendEdit,
    onRedact,
    onRetryFailed,
    onRemoveFailed,
    onReact,
    onDm,
    onBack,
    headerPrefix,
    onOpenWorkerChats,
    onNewTask,
    onLoadMore,
    onPoll,
    errorNote,
    jumpToEventId,
    onJumpHandled,
    liveWorkflows,
    activityProject,
    onThreadPanelLayout,
    memberRoles,
    memberWorkerNames,
    memberManagerNames,
    workerRuntimeByMxid,
    workerBadge,
    sessionState,
    workerMxids,
    taskRoom,
    workerSessionByMxid,
    onOpenProject,
    onWorkflowIntervened,
    onOpenProjectFiles,
    onLoadOriginal,
    pendingOriginal,
    minWindowTops,
    rooms,
    teams,
    onSwitchRoom,
  } = props;
 // 头像点击 → Worker 会话抽屉（只读，
  // #1295 端点；404 版本门占位）。团队管理不再挂会话 tab。

  // runId → live 工作流事件（controller 正源
  // 双轨，WorkbenchPage 15s 轮询；聊天 tab 含 workflow 卡片时保持活跃）。
  const liveByRunId = React.useMemo(() => {
    const m = new Map<string, WorkflowEvent>();
    (liveWorkflows ?? []).forEach((ev) => m.set(ev.runId, ev));
    return m;
  }, [liveWorkflows]);
  // 结构化 HITL 时间线（审批终态 / 提交证明 / 问题回执）：按 room messages
  // 归并；卡片只渲染状态，不在发送成功时假装 Agent 已接受。
  const hitlState = React.useMemo(() => {
    const events: HitlTimelineEvent[] = messages.map((m) => ({
      origin_server_ts: m.origin_server_ts,
      runtimeApproval: m.runtimeApproval,
      answerContent: m.answerContent,
      confirmationReceipts: (m.runBlocks ?? [])
        .filter(
          (b): b is Extract<typeof b, { type: "confirmation" }> =>
            b.type === "confirmation" &&
            (b.status === "answered" ||
              b.status === "cancelled" ||
              b.status === "expired"),
        )
        .map((b) => ({
          confirmation_id: b.confirmation_id,
          status: b.status as "answered" | "cancelled" | "expired",
        })),
    }));
    return buildHitlTimelineState(events);
  }, [messages]);

  const [draft, setDraft] = React.useState("");
  // #87 团队共享文件引用——team 名从房间名推导（Controller 建团队房间
  // 命名 "Team: <name>"，provisioner 实锤）；推不出=非团队房间→
  // 引用按钮隐藏、chip 不渲染。
  const teamName = React.useMemo(() => {
    const m = /^Team:\s*(.+)$/.exec(room?.name || "");
    const n = m ? m[1].trim() : "";
    return n || null;
  }, [room?.name]);
  const [fileRefs, setFileRefs] = React.useState<FileRef[]>([]);
  const [refPickerOpen, setRefPickerOpen] = React.useState(false);
  const [draftAttachments, setDraftAttachments] = React.useState<DraftAttachment[]>([]);
  const draftAttachmentSeq = React.useRef(0);
  const sendInFlight = React.useRef(false);
  // 编辑模式（Element 同款——banner「正在编辑此消息」+
  // 输入框预填原文；发送=m.replace 替换，Esc/✕ 取消）。
  const [editing, setEditing] = React.useState<{
    event_id: string;
    sender: string;
    body: string;
  } | null>(null);
  const addDraftAttachments = React.useCallback((files: File[]) => {
    if (!files.length || editing || !onSendFiles || !canSend || sendInFlight.current) return;
    setDraftAttachments((prev) => [
      ...prev,
      ...files.map((file) => ({
        id: `draft-${Date.now()}-${++draftAttachmentSeq.current}`,
        file,
      })),
    ]);
  }, [editing, onSendFiles, canSend]);
  const removeDraftAttachment = React.useCallback((id: string) => {
    setDraftAttachments((prev) => prev.filter((item) => item.id !== id));
  }, []);
  React.useEffect(() => {
    if (editing) setDraftAttachments([]);
  }, [editing]);
  // 重命名（Element 同款）+ 权限诊断。
  const [renameOpen, setRenameOpen] = React.useState(false);
  const [renameValue, setRenameValue] = React.useState("");
  const [powerInfo, setPowerInfo] = React.useState<RoomPowerInfo | null>(null);
  const [powerLoading, setPowerLoading] = React.useState(false);
  const openRename = React.useCallback(() => {
    if (!room) return;
    setRenameValue(room.name);
    setPowerInfo(null);
    setRenameOpen(true);
    if (user_id) {
      setPowerLoading(true);
      fetchRoomPowerInfo(room.room_id, user_id)
        .then(setPowerInfo)
        .catch(() => setPowerInfo(null))
        .finally(() => setPowerLoading(false));
    }
  }, [room, user_id]);
  const composerRef = React.useRef<HTMLTextAreaElement | null>(null);
  // 拖拽文件悬停标记（drop zone 高亮，Element 同款）。
  const [dragOver, setDragOver] = React.useState(false);
  // 输入框容器 ref（autoSize TextArea 所在）。高度拖拽手柄已删——
  // 改 autoSize 随内容自动增高（1~5 行封顶），无需手动拖/持久化。
  const composerBoxRef = React.useRef<HTMLDivElement>(null);
  const [hoveredId, setHoveredId] = React.useState<string | null>(null);
  // 审批已处理记录：event_id → approve/deny（本地标记，防重复点击）。
  const [resolvedApprovals, setResolvedApprovals] = React.useState<
    Record<string, "approve" | "deny">
  >({});
  // @mention 弹层：null=关闭；否则为当前 @ 后的查询词。
  const [mentionQuery, setMentionQuery] = React.useState<string | null>(null);
  const [mentionIndex, setMentionIndex] = React.useState(0);
  // 未读线：打开房间时最新消息 ts，此后的新消息显示在线下方。
  const [readTs, setReadTs] = React.useState(0);
  // 消息搜索面板。
  const [searchOpen, setSearchOpen] = React.useState(false);
  // 成员详情卡：选中成员的 MXID，null=关闭。
  const [detailMxid, setDetailMxid] = React.useState<string | null>(null);
  // 工具消息过滤开关（🔧 read_file 之类；默认折叠显示一行，可完全隐藏）。
  // 手机默认隐藏工具调用，避免 20+ 思考/工具行吞掉消息区；⋯ 菜单可恢复。
  const [hideTools, setHideTools] = React.useState(() => {
    try {
      return window.innerWidth <= 600;
    } catch {
      return false;
    }
  });
  // 打开的线程：activeThread = 线程面板/抽屉中展示的 root event_id
  // （Element ThreadView 同款：宽屏右侧固定面板，窄屏 antd.Drawer 弹出）。
  // 状态记忆：thread + 面板宽度持久化，重开插件恢复上次展开的话题。
  // 17.6：thread 持久化 room-scoped——存储值补 room_id 维度，仅同 room
  // 恢复 thread（防跨房残留/切回自动复活）；width 是面板偏好，跨房共享
  // 照旧恢复。旧格式值（无 room_id）= room 未知 → thread 不恢复。
  const THREAD_STATE_KEY = "agentteams-qwenpaw-workbench:thread-state";
  const readThreadState = (): {
    room_id?: string;
    thread?: string;
    width?: number;
  } => {
    try {
      const raw = window.localStorage.getItem(THREAD_STATE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as {
        room_id?: string;
        thread?: string;
        width?: number;
      };
      return typeof parsed === "object" && parsed ? parsed : {};
    } catch {
      return {};
    }
  };
  const initialThreadState = React.useRef<{
    room_id?: string;
    thread?: string;
    width?: number;
  } | null>(null);
  if (initialThreadState.current === null) {
    initialThreadState.current = readThreadState();
  }
  // 话题面板宽度（拖拽调宽）：默认 340，范围 280-560；状态记忆恢复上次宽度。
  const [panelWidth, setPanelWidthState] = React.useState(
    () =>
      Math.min(
        560,
        Math.max(280, initialThreadState.current?.width || 340),
      ),
  );
  // 17.6：仅存储 room_id 与当前房一致才恢复 thread（mount 只恢复一次——
  // 初始化器只在首次渲染执行；room 取当前 room_id 原始值比对）。
  const [activeThread, setActiveThreadState] = React.useState<string | null>(
    () => {
      const s = initialThreadState.current;
      if (!s?.thread) return null;
      if (!s.room_id || s.room_id !== (room?.room_id || "")) return null;
      return s.thread;
    },
  );
  // 15.14：窄屏话题=antd.Drawer（portal 覆盖层）。isWide 随窗口收窄
  // true→false 时，宽屏内联面板的话题会「自动转成 Drawer 弹出」——叠加
  // localStorage 持久化（切 tab 不卸载 + 重开恢复）→ 切 tab / 拖窄 / 重开
  // 即出现「话题窗鬼影弹出」（真机反馈）。
  // 修法：记住「该话题是用户在窄屏下显式打开的」——只有此种情况才允许
  // Drawer 自动开；宽屏打开/持久化恢复的话题，收窄窗口时不弹 Drawer
  // （状态保留，点消息上的话题图标可重新打开）。
  const threadOpenedInNarrowRef = React.useRef(false);
  const setActiveThread = React.useCallback(
    (next: string | null) => {
      setActiveThreadState(next);
      // 用户显式打开话题（next 非空，唯一来源=消息话题图标点击）→
      // 记录此刻是否窄屏；关闭（null）→ 复位。持久化恢复不走此函数，
      // ref 保持初始 false（恢复的话题不自动弹 Drawer）。
      threadOpenedInNarrowRef.current =
        next != null &&
        (typeof window === "undefined" ? false : window.innerWidth < 900);
      try {
        window.localStorage.setItem(
          THREAD_STATE_KEY,
          JSON.stringify({
            // 17.6：room_id 维度（room 经 props 稳定引用——activeRoom 是
            // 父侧 useState，换房才换引用；换房即 remount，闭包随房重建）。
            room_id: room?.room_id || "",
            thread: next || "",
            width: panelWidth,
          }),
        );
      } catch {
        /* storage 不可用则跳过 */
      }
    },
    [panelWidth, room?.room_id],
  );
  // 宽屏判定（≥900px 右侧面板；否则钉钉式 Drawer 弹出）。
  const [isWide, setIsWide] = React.useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 900 : true,
  );
  // 15.14：离开聊天 tab → 关话题（含 Drawer）。窄屏 Drawer 是 portal
  // 覆盖层，不关会「浮在别的 tab 之上」；宽屏内联面板隐藏于非激活 tab
  // 无副作用，但统一关闭更干净（重开 chat tab 点消息可再开，thread 仍在
  // localStorage，重开插件宽屏侧栏可恢复）。
  const chatTabActive1514 = useTabActive("projects");
  React.useEffect(() => {
    if (chatTabActive1514) return;
    if (activeThread) setActiveThread(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatTabActive1514, activeThread, setActiveThread]);
  React.useEffect(() => {
    const onResize = () => setIsWide(window.innerWidth >= 900);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const setPanelWidth = React.useCallback(
    (next: number | ((prev: number) => number)) => {
      setPanelWidthState((prev) => {
        const value = typeof next === "function" ? next(prev) : next;
        try {
          const cur = readThreadState();
          window.localStorage.setItem(
            THREAD_STATE_KEY,
            JSON.stringify({ ...cur, width: value }),
          );
        } catch {
          /* ignore */
        }
        return value;
      });
    },
    [],
  );
  const [dragging, setDragging] = React.useState(false);
  const dragStartXRef = React.useRef(0);
  const dragStartWRef = React.useRef(340);

  // 拖拽手柄：pointerdown 记录起点 → pointermove 调宽 → pointerup 结束。
  const onPanelHandleDown = React.useCallback(
    (e: ReactNS.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      dragStartXRef.current = e.clientX;
      dragStartWRef.current = panelWidth;
      setDragging(true);
      const handle = e.currentTarget;
      handle.setPointerCapture(e.pointerId);
      const onMove = (ev: PointerEvent) => {
        const delta = dragStartXRef.current - ev.clientX; // 左拖 = 加宽
        const next = Math.min(
          560,
          Math.max(280, Math.round(dragStartWRef.current + delta)),
        );
        setPanelWidth(next);
      };
      const onUp = () => {
        setDragging(false);
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onUp);
        handle.removeEventListener("pointercancel", onUp);
      };
      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onUp);
      handle.addEventListener("pointercancel", onUp);
    },
    [panelWidth],
  );
  // 成员面板（Element MemberList 交互：点击成员数打开）。
  const [memberPanelOpen, setMemberPanelOpen] = React.useState(false);
  // 房间详情 Drawer（Element 同款：房间 ID/主题/成员角色/设置）。
  const [roomInfoOpen, setRoomInfoOpen] = React.useState(false);
  // 引用回复目标（ReplyPreview 输入框上方回复条）。
  const [replyTo, setReplyTo] = React.useState<{
    event_id: string;
    sender: string;
    body: string;
  } | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const hoverTimerRef = React.useRef<number | null>(null);
  // unmount 清理（任务 D §2.2）：悬停计时器是唯一无清理的 setTimeout——
  // 卸载后到点仍会 setHoveredId（React 18 下为静默 no-op，但属泄漏路径）。
  React.useEffect(
    () => () => {
      if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    },
    [],
  );

  // 顶部预加载余量——旧版 40px 只在贴顶瞬间触发（贴顶才拉、拉完要滚回顶
  // 再触发一次），体感「没有预加载」。现 = 视口比例余量：接近顶部即开始拉，
  // 锚恢复后继续上翻自然接力（连续分段预载）。
  // 余量 0.25→**0.6 视口（下限 400px）**——配合父侧预取管线（下一页后台
  // 常驻预取）：触发点提前 + 落地零等待，加载跟着窗口走而非被触发才追。
  const nearTop = React.useCallback((el: HTMLElement) => {
    return el.scrollTop < Math.max(400, el.clientHeight * 0.6);
  }, []);
  // 消息窗口封顶（见 threadGroups 注释）：初始渲染窗 + 揭示步长同值。
  const [windowLimit, setWindowLimit] = React.useState(MSG_WINDOW_LIMIT);
  const revealWindow = React.useCallback(() => {
    setWindowLimit((w) => w + MSG_WINDOW_LIMIT);
  }, []);
  // R2 显式跳转：渲染窗口下界（单向棘轮）——「加载原消息」命中深层目标后
  // 父侧抬升（= 目标到最新之间的顶层条数，含目标）；pendingOriginal 旁路
  // 在 onJumpHandled 时释放，窗口恢复裁切时必须仍罩住目标，否则定位视图
  // 被拽走。只升不降（降由换房重置统一负责）。
  React.useLayoutEffect(() => {
    const m = minWindowTops ?? 0;
    if (m > windowLimit) setWindowLimit(m);
  }, [minWindowTops, windowLimit]);
  // 被窗口藏起的顶层消息数（每渲染同步；kickLoadMore 声明早于
  // threadGroups，经 ref 桥接避免声明顺序依赖）。
  const hiddenCountRef = React.useRef(0);
  // 触碰式拉取统一入口：同步防重（autoLoadRef）+ 6s 兜底复位（成功路径
  // 由 stick hook 的 onPrepend 与「数据推进即解锁」layout effect 更快复位）。
  // 滚动/按钮/驻顶接力共用。
  // 窗口化：有被藏起消息时优先本地揭示（无网络往返、不占防重锁）；
  // 揭示干净后才真正拉更早页。
  const autoLoadRef = React.useRef(false);
  const kickLoadMore = React.useCallback(() => {
    if (hiddenCountRef.current > 0) {
      revealWindow();
      return;
    }
    if (autoLoadRef.current) return;
    autoLoadRef.current = true;
    window.setTimeout(() => {
      autoLoadRef.current = false;
    }, 6000);
    void onLoadMore?.();
  }, [revealWindow, onLoadMore]);

  // 过滤无正文无附件的行（Tuwunel 历史偶见空 body 的 m.text 事件）。
  // memo——此前每次渲染（含 hover/chatsTick 等非数据渲染）都重建数组 →
  // threadGroups useMemo 缓存失效（每渲染 O(n²) 重跑）。messages 不变复用引用。
  const visibleMessages = React.useMemo(
    () =>
      messages.filter((m) => {
        if (!(m.body || m.url) && m.msgtype === "m.text") return false;
        if (hideTools && m.msgtype === "m.text" && isToolMessage(m.body || "")) {
          return false;
        }
        return true;
      }),
    [messages, hideTools],
  );

  // worker 判定（§4.2 worker-run 内联门控）：成员名表 ∪ 会话状态表 ∪
  // runtime 表 ∪ 房间 worker 集合——四表并集，任一表命中即 worker。
  const isWorkerMxid = React.useCallback(
    (mxid: string) =>
      (memberWorkerNames && mxid in memberWorkerNames) ||
      (workerSessionByMxid && mxid in workerSessionByMxid) ||
      (workerRuntimeByMxid && mxid in workerRuntimeByMxid) ||
      (workerMxids ? workerMxids.has(mxid) : false),
    [memberWorkerNames, workerSessionByMxid, workerRuntimeByMxid, workerMxids],
  );

  // 线程分组（Element/Discord 式）：回复消息折叠进所回复的
  // 消息线程，不再在顶层重复出现——「谁回复了谁的哪条」一目了然。
  //
  // 窗口上限（DOM 兜底）：只渲染最近 MSG_WINDOW_LIMIT 条顶层消息，
  // 更早的经顶部「显示更早」入口（手动）/ 驻顶接力（滚近顶自动揭示）
  // 逐段揭示——长房间 / 长滚动会话的每帧重渲染成本不再随房龄无界增长。
  // pendingOriginal（「加载原消息」定位中）旁路——目标消息必须恒在 DOM。
  // 目标消息被窗口藏起的回复降级为顶层、置于渲染窗首（消息序连续，
  // 与「target 不在已载窗口」的既有行为一致）。
  //
  // worker-run 内联（§4.2）：窗口先于内联——纯 worker 线程（root+回复
  // 全是 worker）=「一次运行」，root+全部回复内联进主时间线（块锚定
  // root 修订键，最终编辑根按 editedAt 落位），不再占话题分组；
  // 人类/混合线程原样保留话题分组。被窗口藏起 root 的孤儿回复保持
  // applyWindow 既有降级行为（不内联，独立成行）。
  const threadGroups = React.useMemo(() => {
    const g = groupThreads(visibleMessages);
    const w = applyWindow(g.tops, g.repliesOf, windowLimit, pendingOriginal);
    const inl = inlineWorkerRuns(w.tops, w.repliesOf, isWorkerMxid);
    return {
      tops: inl.tops,
      repliesOf: inl.repliesOf,
      hiddenCount: w.hiddenCount,
    };
  }, [visibleMessages, windowLimit, pendingOriginal, isWorkerMxid]);
  hiddenCountRef.current = threadGroups.hiddenCount;

  // 贴底跟随（useStickToBottom：显式 following + rAF 批量 instant 贴底 +
  // 未读计数 +「回到最新 N」悬浮钮，显隐 = !following && unread > 0）。
  // 13.11「置底按钮点了不置底」根因（旧模型 nearBottom 每次 effect 现算，
  // smooth 动画中途新消息到达 → 按钮重弹）= 显式状态 + 动画方向哨兵，
  // 已随 hook 迁移。
  const stick = useStickToBottom({
    roomKey: room?.room_id || "",
    firstId: threadGroups.tops[0]?.event_id || "",
    contentSignal: threadGroups,
    onScroll: (el) => {
      // 接近顶部 → 预加载更早历史（Element 式无限滚动；保留顶部按钮作显式入口）。
      if (hasMore && nearTop(el)) kickLoadMore();
    },
    onPrepend: () => {
      autoLoadRef.current = false; // 预载完成（新数据到位）
    },
  });
  const listRef = stick.listRef;
  const t = useThemeColors();
  const tr = useT();

  // 引用跳转：滚动定位原消息 + 高亮闪烁（Element 同款 permalink 行为）。
  // data-jump-target 供验收/测试与滚动锚点观测（高亮 ~2s 后撤除）。
  const jumpToMessage = React.useCallback((eventId: string) => {
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-event-id="${eventId}"]`,
    );
    if (!el) return;
    stick.releaseFollowing();
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.setAttribute("data-jump-target", "1");
    el.style.transition = "background 0.4s";
 el.style.background = "color-mix(in srgb, var(--app-accent, #FF7F16) 18%, transparent)";
    window.setTimeout(() => {
      el.style.background = "transparent";
      el.removeAttribute("data-jump-target");
    }, 2000);
  }, []);

  // 搜索跳转：目标事件不在已加载窗口（搜索结果多为旧消息）时，走父侧
  // 「加载原消息」同一路径——本地缓存 / /context 片段直接注入正常时间线
  // （内联定位），不再渲染独立的「搜索定位」折叠块。
  const handleSearchJump = React.useCallback(
    async (eventId: string) => {
      // 1. 已在消息流中 → 直接滚动定位 + 高亮。
      const el = listRef.current?.querySelector<HTMLElement>(
        `[data-event-id="${eventId}"]`,
      );
      if (el) {
        jumpToMessage(eventId);
        return;
      }
      // 2. 未加载 → 父侧注入（缓存 → /context → 分页回退）。
      if (!onLoadOriginal) {
        antd.message.warning(tr("定位失败——原消息上下文拉取出错，可手动加载更早消息后重试"));
        return;
      }
      const r = await onLoadOriginal(eventId);
      if (r === "exhausted") {
        antd.message.warning(tr("未找到该消息的上下文——可手动加载更早消息后重试"));
      }
    },
    [stick, jumpToMessage, onLoadOriginal, tr],
  );

  // 跨房间搜索跳转：jumpToEventId 变化后轮询定位——切房时消息列表
  // 异步加载，目标事件可能要等几轮才进 DOM；约 2.4s 仍无则由父侧
  // 缓存/上下文注入（内联在时间线里），避免"点了没反应"。
  React.useEffect(() => {
    if (!jumpToEventId) return;
    let cancelled = false;
    let attempts = 0;
    const tryJump = () => {
      if (cancelled) return;
      const el = listRef.current?.querySelector<HTMLElement>(
        `[data-event-id="${jumpToEventId}"]`,
      );
      if (el) {
        jumpToMessage(jumpToEventId);
        onJumpHandled?.();
        return;
      }
      attempts += 1;
      if (attempts >= 8) {
        // 注入完成后再释放 pendingOriginal（父侧已抬升渲染窗口下界）。
        void handleSearchJump(jumpToEventId).finally(() => onJumpHandled?.());
        return;
      }
      window.setTimeout(tryJump, 300);
    };
    tryJump();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpToEventId, messages, onJumpHandled]);

  const draftKey = room ? `agentteams-qwenpaw-workbench:room-draft:${room.room_id}` : "";

  // 草稿持久化：切换房间时恢复 localStorage 草稿。
  React.useEffect(() => {
    if (!draftKey) {
      setDraft("");
      return;
    }
    try {
      const saved = window.localStorage.getItem(draftKey);
      setDraft(saved || "");
    } catch {
      setDraft("");
    }
  }, [draftKey]);

  // 草稿写入（输入变化即存，发送成功清除）。
  React.useEffect(() => {
    if (!draftKey) return;
    try {
      if (draft) window.localStorage.setItem(draftKey, draft);
      else window.localStorage.removeItem(draftKey);
    } catch {
      /* storage 不可用则跳过 */
    }
  }, [draft, draftKey]);

  // #87：切房间即清已选引用与选择器——引用键是 team 作用域，
  // 跨房间（跨 team）带着走会挂到错误的 team-file 端点上。
  React.useEffect(() => {
    setFileRefs([]);
    setRefPickerOpen(false);
    setDraftAttachments([]);
  }, [room?.room_id]);

  // AT 1.3.0 执行控制：1:1 直聊（com.agentteams.control）与群聊
  // （com.agentteams.group_control）。只解析已加载消息里的 execution 信号；
  // 发送时由 handleSend 把控制并入 content，停止按钮走独立回调（不重复 steer）。
  const executionAgentIds = React.useMemo(
    () => Array.from(workerMxids || []),
    [workerMxids],
  );
  const directExecution = React.useMemo(
    () =>
      getDirectExecution(
        messages,
        user_id || null,
        room ? Object.keys(room.members || {}) : [],
        executionAgentIds,
      ),
    [messages, room, user_id, executionAgentIds],
  );
  const groupExecutions = React.useMemo(
    () => getGroupExecutions(messages, user_id || null, executionAgentIds),
    [messages, user_id, executionAgentIds],
  );
  const singleExecutionRoom =
    Boolean(taskRoom) || workerMxids?.size === 1;

  const handleSend = React.useCallback(async () => {
    const text = draft.trim();
    const attachments = draftAttachments;
    // #87：纯引用/纯附件也可发——文本、引用、附件都空才拦截。
    if (!text && fileRefs.length === 0 && attachments.length === 0) return;
    if (sendInFlight.current) return;
    const hasMessage = !!text || fileRefs.length > 0;
    const sendMessage = onSend;
    const sendFiles = onSendFiles;
    if (hasMessage && !sendMessage) return;
    if (attachments.length > 0 && !sendFiles) return;
    // 编辑模式优先（发送=m.replace 替换，不走新消息链）。
    if (editing) {
      if (!onSendEdit) return;
      sendInFlight.current = true;
      try {
        await onSendEdit(editing.event_id, text);
        setDraft((prev) => (prev.trim() === text ? "" : prev));
        setEditing(null);
      } catch {
        /* 编辑失败保留草稿和编辑态 */
      } finally {
        sendInFlight.current = false;
      }
      return;
    }
    sendInFlight.current = true;
    try {
      if (attachments.length > 0 && sendFiles) {
        let mediaExtra:
          | Record<string, unknown>
          | (() => Record<string, unknown> | undefined)
          | undefined;
        if (directExecution && directExecutionActive(directExecution)) {
          if (directExecution.steerMedia) {
            mediaExtra = {
              [CONTROL_KEY]: executionControl(directExecution, "steer"),
            };
          }
        } else if (groupExecutions.size > 0 && room) {
          let targets;
          if (replyTo) {
            const replyTarget = groupReplyMediaTarget(
              groupExecutions,
              messages,
              replyTo,
            );
            targets = replyTarget ? [replyTarget] : undefined;
          } else {
            const implicit = implicitGroupSteerTargets(
              groupExecutions,
              [],
              singleExecutionRoom,
            );
            if (implicit.length) {
              targets = groupMediaSteerTargets(groupExecutions, implicit);
            }
          }
          if (targets) {
            mediaExtra = () => ({
              [GROUP_CONTROL_EVENT]: groupControl("steer", targets),
            });
          }
        }
        let result;
        try {
          result = await sendFiles(
            attachments.map((item) => item.file),
            mediaExtra,
          );
        } catch {
          return;
        }
        if (result === false) return;
        const sentFiles =
          result && typeof result === "object"
            ? result.sentFiles
            : attachments.map((item) => item.file);
        const sentSet = new Set(sentFiles);
        setDraftAttachments((prev) =>
          prev.filter((item) => !sentSet.has(item.file)),
        );
      }
      if (!hasMessage) {
        setReplyTo(null);
        setReadTs(Date.now());
        stick.pinToBottom();
        return;
      }
      if (!sendMessage) return;
      const replying = replyTo;
      const refs = fileRefs.length ? fileRefs : undefined;
      // steer：/ 开头 = 普通命令/斜杠命令，不抢占执行；1:1 房间优先直控；
      // 群聊仅在 @ 到可 steer 的活跃 Agent（或房间只有唯一 Agent）时附带。
      let controlExtra: Record<string, unknown> | undefined;
      if (text && !text.startsWith("/")) {
        if (directExecution && directExecutionActive(directExecution)) {
          controlExtra = {
            [CONTROL_KEY]: executionControl(directExecution, "steer"),
          };
        } else if (groupExecutions.size > 0 && room) {
          const mentions = detectMentions(text, room.members);
          const singleTarget = implicitGroupSteerTargets(
            groupExecutions,
            mentions,
            singleExecutionRoom,
          );
          const targets = groupSteerTargets(
            groupExecutions,
            mentions.length ? mentions : singleTarget,
          );
          if (targets) {
            controlExtra = {
              [GROUP_CONTROL_EVENT]: groupControl("steer", targets),
            };
          }
        }
      }
      try {
        await sendMessage(
          text,
          replying || undefined,
          undefined,
          refs,
          controlExtra,
        );
        setDraft((prev) => (prev.trim() === text ? "" : prev));
        setReplyTo(null);
        setFileRefs([]);
        // 自己发的消息不算"新消息"——未读线随发送下移。
        setReadTs(Date.now());
        // 滚动到底部（instant；其后 DOM 增高的收敛由 stick hook 跟随）。
        stick.pinToBottom();
      } catch {
        /* {tr("发送失败")}保留草稿与已选引用 */
      }
    } finally {
      sendInFlight.current = false;
    }
  }, [
    draft,
    fileRefs,
    draftAttachments,
    onSend,
    onSendFiles,
    onSendEdit,
    replyTo,
    editing,
    directExecution,
    groupExecutions,
    room,
    messages,
    workerMxids,
    taskRoom,
    singleExecutionRoom,
  ]);

  // 停止当前执行：body 仅作人类可读回执；真正控制走 content 的
  // com.agentteams.control / group_control（AT 1.3.0）。停止消息不重复
  // 自动 steer（直调 onSend，不进 handleSend 的 controlExtra 分支）。
  const handleStopDirect = React.useCallback(async () => {
    if (!onSend || !directExecution || !directExecutionActive(directExecution)) {
      return;
    }
    try {
      await onSend("停止当前执行", undefined, undefined, undefined, {
        [CONTROL_KEY]: executionControl(directExecution, "stop"),
      });
    } catch {
      /* 失败保留原状态，可重试 */
    }
  }, [onSend, directExecution]);
  const handleStopGroup = React.useCallback(
    async (agentId: string) => {
      if (!onSend) return;
      const target = groupStopTarget(groupExecutions, agentId);
      if (!target) return;
      try {
        await onSend("终止本轮执行", undefined, undefined, undefined, {
          [GROUP_CONTROL_EVENT]: groupControl("stop", [target]),
        });
      } catch {
        /* 失败保留原状态，可重试 */
      }
    },
    [onSend, groupExecutions],
  );

  // 审批动作：发带 @Worker 的审批命令 + 本地标记已处理。
  // 此前裸发 /approval approve（无 @）——群房间
  // _require_mention=True 时 Worker 不消费（真机验证「点允许只是发送」）。
  const handleApprovalAction = React.useCallback(
    async (msg: RoomMessage, action: "approve" | "deny") => {
      if (!onSendApproval) return;
      const appr = parseApproval(msg.body || "");
      if (!appr) return;
      try {
        await onSendApproval(
          msg.sender,
          action === "approve" ? appr.approveCmd : appr.denyCmd,
          {
            event_id: msg.event_id,
            sender: msg.sender,
            body: (msg.body || "").slice(0, 200),
          },
        );
        setResolvedApprovals((prev) => ({ ...prev, [msg.event_id]: action }));
      } catch {
        /* 命令发送失败不标记，用户可重试 */
      }
    },
    [onSendApproval],
  );

  // 产物验收（Phase 4）：接受 → 发确认消息；修改意见 → 发意见消息。
  // Agent 侧 SOUL「交付 → 等验收」流程识别这些回复。
  const handleDeliverable = React.useCallback(
    (msg: RoomMessage, action: "accept" | "revise", text?: string) => {
      if (!onSend) return;
      const name = msg.filename || msg.body || tr("附件");
      const line =
        action === "accept"
          ? `✅ 已验收「${name}」，交付通过，可以收尾。`
          : `📝 「${name}」修改意见：${text || "请重新交付"}`;
      void onSend(line);
    },
    [onSend, tr],
  );

  // R4（16.23）：12s 消息兜底轮询退役——room_message 已有 SSE 主路
  // （watcher → room_message → 活跃房直合 / 非活动房缓存追加），steady-state
  // 不再轮询；SSE 断连期的兜底由 WorkbenchPage 的 60s bootFallback 统一
  // 承担（断连才启动，在线零轮询）。onPoll 仍保留在 props 面（调用方
  // 传参与 memo deps 零改动）。

  // 桌面通知：新审批消息到达 → 浏览器 Notification（宿主 2.1 无 paw.notify；
  // 集群审批接宿主通知中心需上游插件审批源 PR，本版用浏览器通知兜底）。
 // 双保险——
  // ① 挂载首批（历史消息）只登记不通知：重开插件打开聊天页不再对历史
  // 审批（多半已批完/超时）弹浏览器通知；
  // ② 真正新到达的审批消息，弹前查 /room-approvals pending 集（event_id
  // 在列才弹）——已审批/已超时的即使刚进消息流也不弹；查询失败=抑制
  // （宁可漏弹不弹陈旧；页内审批卡 + 通知中心不受影响）。
  const seenApprovalsRef = React.useRef<Set<string>>(new Set());
  const approvalsSeededRef = React.useRef(false);
  const pendingCacheRef = React.useRef<{ ts: number; ids: Set<string> } | null>(null);
 // approval 解析缓存（event_id→boolean）——
  // 每次 messages 变化旧代码对**全部**消息重跑 parseApproval 正则（消息体
  // 可达数百行），流式期 O(n) 次白扫。Matrix 消息不可变（编辑走 m.replace
  // 新事件，不改旧 event_id 的 body），event_id 键安全；换房间时随
  // seenApprovalsRef 一起清。
  const approvalParseCacheRef = React.useRef(new Map<string, boolean>());
  React.useEffect(() => {
    // event_id 级缓存：只对新落地的消息跑正则（）。
    const parseCache = approvalParseCacheRef.current;
    const apprs = messages.filter((m) => {
      if (m.msgtype !== "m.text" || !m.body) return false;
      let hit = parseCache.get(m.event_id);
      if (hit === undefined) {
        hit = !!parseApproval(m.body);
        parseCache.set(m.event_id, hit);
      }
      return hit;
    });
    if (apprs.length === 0) return;
    if (!approvalsSeededRef.current) {
      // 首批 = 打开房间时已加载的历史（含旧审批）：只登记，不弹。
      for (const m of apprs) seenApprovalsRef.current.add(m.event_id);
      approvalsSeededRef.current = true;
      return;
    }
    const fresh = apprs.filter(
      (m) => !seenApprovalsRef.current.has(m.event_id),
    );
    if (fresh.length === 0) return;
    for (const m of fresh) seenApprovalsRef.current.add(m.event_id);
    if (typeof window.Notification === "undefined") return;
    if (window.Notification.permission === "default") {
      // 静默请求一次；拒绝后不再打扰（权限面板可手动改）。
      void window.Notification.requestPermission().catch(() => undefined);
    }
    if (window.Notification.permission !== "granted") return;
    void (async () => {
      let pendingIds: Set<string> | null = null;
      const cache = pendingCacheRef.current;
      if (cache && Date.now() - cache.ts < 5000) {
        pendingIds = cache.ids;
      } else {
        try {
          const list = await fetchRoomApprovals(50);
          pendingIds = new Set(
            list.map((a) => String(a.event_id || "")).filter(Boolean),
          );
          pendingCacheRef.current = { ts: Date.now(), ids: pendingIds };
        } catch {
          pendingIds = null; // 查询失败 → 抑制（宁漏弹不弹陈旧）
        }
      }
      if (!pendingIds) return;
      for (const m of fresh) {
        if (!pendingIds.has(m.event_id)) continue;
        try {
          new window.Notification(`🛡️ ${tr("工具调用需要审批")}`, {
            body: (m.body || "").replace(/\*\*/g, "").slice(0, 160),
          });
        } catch {
          /* WebView 不支持时静默 */
        }
      }
    })();
  }, [messages]);

  // P0 人工介入闭环（消息摄取侧，活动房间全量路径）：
  // ① 本人新消息 → 自解决——resolveRoomReplyTarget 只认
  //    m.in_reply_to / m.reference 作为答复关联证据（§5 禁令：不用
  //    m.thread）；无引用时按 in-room 推断（干预型=有 question 的
  //    最旧项；裁决型=APPROVE/REJECT 关键词命中）。答一条，同
  //    taskId 的跨源同伴（attention feed 项）一并清。
  // ② 他人 ATTENTION 请求 → 建 room_message 待办 + 系统通知；
  //    跨源去重：attention feed 已承载同 taskId 时让正源项持有。
  // ③ 他人 @我 → mention 待办（房间级口径；过期由 WorkbenchPage
  //    按房间 unread_highlight 清零处理）。
  // 首批=只登记不建项（重开插件打开聊天页不为历史 ATTENTION 重挂
  // 待办——与审批 effect 同语义）。本 effect 不发消息（自解决只
  // 观察本人已发出的消息）。
  const pending = usePendingStore();
  const pendingRef = React.useRef(pending);
  pendingRef.current = pending;
  const pendingSeededRef = React.useRef(false);
  const seenPendingRef = React.useRef<Set<string>>(new Set());
  React.useEffect(() => {
    const roomId = room?.room_id;
    if (!roomId) return;
    const store = pendingRef.current;
    const fresh: RoomMessage[] = [];
    for (const m of messages) {
      if (m.msgtype !== "m.text" || !m.body) continue;
      if (seenPendingRef.current.has(m.event_id)) continue;
      seenPendingRef.current.add(m.event_id);
      fresh.push(m);
    }
    if (fresh.length === 0) return;
    if (!pendingSeededRef.current) {
      pendingSeededRef.current = true;
      return;
    }
    const myId = user_id || "";
    for (const m of fresh) {
      if (myId && m.sender === myId) {
        const targetId = resolveRoomReplyTarget(
          store.items,
          roomId,
          m.body,
          m.in_reply_to || m.reference,
        );
        if (targetId) {
          const target = store.items.find((it) => it.id === targetId);
          store.resolve(targetId, {
            status: "answered",
            actor: myId,
            answer: (m.body || "").slice(0, 200),
          });
          if (target) {
            for (const cid of selectCompanionIds(store.items, target)) {
              store.resolve(cid, { status: "answered", actor: myId });
            }
          }
        }
        continue;
      }
      // 带结构化 confirmation 的新 attention 走 com.agentteams.answer，
      // 不再创建旧 body 启发式 pending（避免双卡/双计数）。
      if (
        m.runBlocks?.some(
          (b) =>
            b.type === "confirmation" &&
            (b.reply_format === "com.agentteams.answer" ||
              !!b.question ||
              !!b.questions?.length),
        )
      ) {
        continue;
      }
      const ap = parseAttentionMessage(m.body);
      if (ap) {
        const dup = store.items.some(
          (it) => it.source === "attention" && it.taskId === ap.taskId,
        );
        if (!dup) {
          const pitem: PendingItem = {
            id: `${roomId}:${m.event_id}`,
            source: "room_message",
            kind: attentionPendingKind(ap.question),
            roomId,
            eventId: m.event_id,
            taskId: ap.taskId,
            question: ap.question || undefined,
            sender: m.sender || undefined,
            createdAt: m.origin_server_ts || Date.now(),
            raw: (m.body || "").slice(0, 500),
          };
          store.upsert(pitem);
          notifyPending(pitem);
        }
        continue;
      }
      // @我 的全局待办由 WorkbenchPage 按未读房间统一生成（一房一条）；
      // 这里不再按活动房间的时间线逐消息写入，否则未打开房间会缺项、
      // 打开后又会多行，与顶栏“rooms @you”口径不一致。
    }
  }, [messages, room?.room_id, user_id]);

  // 结构化运行时工具审批 → 全局待处理池（活动房间路径）。时间线里可能
  // 同时有 pending 请求和终态事件：按时间顺序 upsert/resolve，同一 id
  // 重复处理幂等；不保存 parameters，pending store 只留摘要。
  React.useEffect(() => {
    const roomId = room?.room_id;
    if (!roomId) return;
    const store = pendingRef.current;
    const ordered = [...messages].sort(
      (a, b) => (a.origin_server_ts || 0) - (b.origin_server_ts || 0),
    );
    for (const m of ordered) {
      const approval = m.runtimeApproval;
      if (!approval || !m.event_id) continue;
      if (user_id && m.sender === user_id) continue;
      applyRuntimeApprovalEvent(
        store,
        roomId,
        m.event_id,
        m.sender || "",
        m.origin_server_ts || 0,
        approval,
        Date.now(),
        notifyPending,
      );
    }
  }, [messages, room?.room_id, user_id]);

  // 新消息到达 → stick.onNewMessages（following → rAF 批量贴底 + 清零；
  // 否则非本人消息 unread + 1 →「回到最新 N」悬浮钮）。
  // grew 判定改「末条 id 变化」——旧版用 length 增长，
  // loadMore 前插 50 条也触发 grew → 上翻加载历史被误计「1 条新消息」。
  const lastMsgIdRef = React.useRef("");
  React.useEffect(() => {
    const lastId = messages[messages.length - 1]?.event_id || "";
    const prevTailId = lastMsgIdRef.current;
    const grew = lastId !== "" && lastId !== prevTailId;
    lastMsgIdRef.current = lastId;
    if (!grew) return;
    const last = messages[messages.length - 1];
    const appended = newMessagesAfterTail(messages, prevTailId);
    if (appended.length > 0) {
      // A poll/batch can append several messages. Count each visible non-self
      // message; execution progress-only frames are data plane (controls), not
      // chat content, so they must not inflate the unread badge.
      for (const m of appended) {
        if (m.progressOnly) continue;
        stick.onNewMessages(!!user_id && m.sender === user_id);
      }
    } else if (!last?.progressOnly) {
      // Old tail disappeared (server replaced the loaded window): stay
      // conservative and process the tail once.
      stick.onNewMessages(!!user_id && !!last && last.sender === user_id);
    }
  }, [messages, user_id, stick.onNewMessages]);

  // 数据推进即解锁——messages 引用变化（前插/轮询追加）
  // 说明上一轮加载已落地 → 立刻允许下一次触碰（旧版只在「前插检测」时解锁，
  // 空页/边界重叠会把接力锁死 6s）；6s 定时器保留为失败路径兜底。
  React.useLayoutEffect(() => {
    autoLoadRef.current = false;
  }, [messages]);

 // 驻顶接力——
  // 每次渲染后（每页落地 / 加载态变化 / 滚动 state 变化）重查顶部位置：
  // 仍在预载余量内且还有历史 → 续拉下一页；滚离即停（节奏=用户滚动节奏，
  // 滚动事件路径由 handleListScroll 覆盖，本 effect 覆盖「驻顶等历史」路径）。
  // R2：「加载原消息」不再走本接力——改父侧显式循环串行翻页直到目标进窗口
  // （限页上限 + 定位），本 effect 只管用户「驻顶浏览历史」场景。
  // 声明在锚 effect 之后：读到的是锚恢复后的
  // scrollTop（前插后位置被推离顶部 → 自然暂停，用户再上翻时接力）。
  React.useLayoutEffect(() => {
    const el = listRef.current;
    if (!el || !hasMore || !onLoadMore) return;
    if (nearTop(el)) kickLoadMore();
 // deps 化——续拉的判据只依赖
    // 「页落地（messages）/ 可载性」，hover 等非数据渲染
    // 不再重复读布局；滚动路径仍由 handleListScroll 覆盖（kickLoadMore
    // 内有 autoLoadRef 防重）。
  }, [messages, hasMore, onLoadMore, nearTop, kickLoadMore]);

  // per-room 隔离由父侧 key={room_id} remount 承担（17.6），房内状态 mount
  // 即初值——原换房重置 effect 逐项核对初值一致后删除（lastMsgIdRef ""/
  // approvalsSeededRef false/seenApprovalsRef 空 Set/approvalParseCacheRef
  // 空 Map/pendingCacheRef null/pendingSeededRef false/seenPendingRef 空
  // Set 均=初值；windowLimit 初值即 MSG_WINDOW_LIMIT——原 reset 的真实作用是
  // 防 remount 首渲染读到旧房 minWindowTops 被棘轮抬高（单向棘轮降不回）：
  // 子组件 layout 先于父侧 reset 落地，旧值会把新房 windowLimit 永久抬升。
  // 该泄漏改由父侧 messagesRoomId 按房打标堵住（17.6 补刀），故删除成立）。

 // ── ─────────────
 // 「会话级 loop 状态你需要查清楚应该在哪里显示」——
  // 正源=QwenPaw console 前端（LoopModeSelector，chat composer 内
  // 输入工具条）：idle 显所选模式；非 idle 换激活模式指示（图标+模式名
  // +状态词+Tooltip）。插件侧同位落地：1:1 Worker 房间输入区行左侧
  // chip，10s 轮询 /loops/status?session_id=matrix:{room_id}（matrix
  // channel resolve_session_id 实锤：房间会话 session_id=matrix:{room_id}）。
  // 404 = 旧 runtime 无路由 → 恒不显（版本无关门，同 门）。
  const roomWorkerName = React.useMemo(() => {
    if (!workerMxids || workerMxids.size !== 1) return undefined;
    const [mxid] = workerMxids;
    return memberWorkerNames?.[mxid];
  }, [workerMxids, memberWorkerNames]);
  const [roomLoop, setRoomLoop] = React.useState<WorkerLoopStatus | null>(null);
 // 旧定时器 → usePoller（15s——表规范值；
  // 原码实况 10000，按任务书实施并已在报告列明）。换房时清陈旧 chip +
  // 立即拉；roomSeqRef 防旧房迟到响应（原码 dead flag 语义）。
  const roomId = room?.room_id;
  const roomSeqRef = React.useRef(0);
  // 会话级 loop 状态的能力/退避门：非 qwenpaw runtime 返回 400（runtime-config
  // 仅支持 qwenpaw）、旧 runtime 无该路由返回 404 → 本室内不再查询；连续 3 次
  // 5xx/网络失败也暂停查询。换房/换 Worker（effect 重跑）时重新探测——避免对
  // 不支持该能力的部署持续打印失败请求。
  const loopPollOffRef = React.useRef(false);
  const loopFailRef = React.useRef(0);
  const roomTick = React.useCallback(() => {
    if (!roomWorkerName || !roomId || loopPollOffRef.current) return;
    const seq = roomSeqRef.current;
    const sid = `matrix:${roomId}`;
    void fetchWorkerLoopStatusBySession(roomWorkerName, sid)
      .then((r) => {
        if (roomSeqRef.current !== seq) return; // 旧房迟到响应丢弃
        // 非 idle 且有模式才显（QwenPaw：state != idle && activeMode）。
        const next = r && r.state !== "idle" && r.mode ? r : null;
 // 值未变 → 复用旧引用——
        // 15s 轮询每次拿**新对象**，直接 setRoomLoop 每 15s 击穿一次
        // RoomChat memo；state+mode 语义相等则保留 prev。
        loopFailRef.current = 0;
        setRoomLoop((prev) => (sameLoopStatus(prev, next) ? prev : next));
      })
      .catch((err: unknown) => {
        if (roomSeqRef.current !== seq) return;
        setRoomLoop(null);
        const msg = err instanceof Error ? err.message : "";
        // 400 = runtime 不支持（runtime-config 仅 qwenpaw）= 能力信号，本室立即停；
        // 404 = 端点/会话尚未建立（旧 controller 无端点、1:1 房 session 未建），
        // 与 5xx/网络同走失败计数（连续 3 次 ≈45s 才停），避免首次 tick 404 后
        // 用户发起 loop 也永远不显示 chip。
        if (/HTTP 400/.test(msg)) {
          loopPollOffRef.current = true;
          return;
        }
        loopFailRef.current += 1;
        if (loopFailRef.current >= 3) loopPollOffRef.current = true;
      });
  }, [roomWorkerName, roomId]);
  // 换房 → 清陈旧 chip + 立即拉（原码 effect 重跑时的 tick()）。
  React.useEffect(() => {
    roomSeqRef.current += 1;
    loopPollOffRef.current = false;
    loopFailRef.current = 0;
    setRoomLoop(null);
    void roomTick();
  }, [roomWorkerName, roomId, roomTick]);
  usePoller({
    fn: roomTick,
    intervalMs: 15000,
 // 布尔快照（非 chat 互切不重渲）。
    active:
      useTabActive("projects") && !!roomWorkerName && !!roomId,
  });

  if (!room) {
    return (
      <antd.Card style={{ borderRadius: CARD_RADIUS }}>
        <antd.Empty description={tr("尚未选择房间")} />
      </antd.Card>
    );
  }

  const myUserId = user_id || "";
  // memo（任务 D §2.3）：此前每渲染新数组 → mentionCandidates useMemo
  // 缓存恒失效（成员不变时也 O(成员数) 重算）。
  const mentionTargets = React.useMemo(
    () =>
      Object.entries(room.members || {}).filter(([mxid]) => mxid !== myUserId),
    [room.members, myUserId],
  );
  // 线程面板打开的 root 消息 + 回复列表。
  const activeThreadMsg = React.useMemo(() => {
    if (!activeThread) return null;
    return visibleMessages.find((m) => m.event_id === activeThread) || null;
  }, [activeThread, visibleMessages]);
  const activeThreadReplies = React.useMemo(() => {
    if (!activeThread) return [];
    // ① 话题分组直取（人类/混合线程：回复在 repliesOf）。
    const direct = threadGroups.repliesOf.get(activeThread);
    if (direct) return direct;
    // ② worker-run 已内联（§4.2：纯 worker 线程的回复不再占 repliesOf，
    // 已内联进 tops）→ 按 threadRoot 从全量已载消息反查全部回复——
    // 线程面板读取全量，不因内联丢回复。同法覆盖「主题根被渲染窗藏起
    // （孤儿回复降级置顶）」场景（threadRoot/reply 目标反查）。
    return visibleMessages.filter(
      (m) =>
        m.threadRoot === activeThread || m.reply?.event_id === activeThread,
    );
  }, [activeThread, threadGroups, visibleMessages]);

 // useCallback——行内 SenderAvatar
  // memo 依赖其引用稳定（普通函数每渲染新引用 → memo 全击穿）。
  const insertMention = React.useCallback(
    (mxid: string) => {
      const member = room.members?.[mxid];
      const name =
        member?.display_name?.trim() ||
        (mxid.split(":")[0] || mxid).replace(/^@/, "");
      setDraft((d) => (d ? `${d}@${name} ` : `@${name} `));
      setMentionQuery(null);
    },
    [room],
  );
 // 头像行两个内联闭包 → 稳定引用
  // （SenderAvatar memo 的另一半）。
  const openDetailMxid = React.useCallback(
    (m: string) => setDetailMxid(m),
    [],
  );
  // ── @mention 输入弹层（Element 同款交互：@ 触发 / 子串匹配 / ↑↓ Enter Esc）──
  const mentionCandidates = React.useMemo(() => {
    if (mentionQuery === null) return [];
    // 单个 @（空查询）→ 显示全部成员（Element 是输入字符才搜；空查询列全员更友好）。
    const q = mentionQuery.toLowerCase();
    if (q === "") {
      return mentionTargets
        .map(([mxid, member]) => ({ mxid, member, pos: 0, field: "disp" as const }))
        .slice(0, 20);
    }
    return mentionTargets
      .map(([mxid, member]) => {
        const disp = (member?.display_name || "").trim().toLowerCase();
        const local = (mxid.split(":")[0] || mxid).replace(/^@/, "").toLowerCase();
        let pos = disp.indexOf(q);
        let field: "disp" | "local" | null = pos >= 0 ? "disp" : null;
        if (field === null) {
          pos = local.indexOf(q);
          field = pos >= 0 ? "local" : null;
        }
        return { mxid, member, pos, field };
      })
      .filter((c) => c.field !== null)
      .sort(
        (a, b) =>
          (a.pos ?? 0) - (b.pos ?? 0) ||
          (a.field === "disp" ? -1 : 1),
      )
      .slice(0, 20);
  }, [mentionQuery, mentionTargets]);

  const confirmMention = React.useCallback(
    (c: { mxid: string; member?: TeamMember }) => {
      const name =
        c.member?.display_name?.trim() ||
        (c.mxid.split(":")[0] || c.mxid).replace(/^@/, "");
      // 替换输入框末尾的 @query 为 @名字（空格结束）。
      setDraft((d) => d.replace(/@[^@\s]*$/, `@${name} `));
      setMentionQuery(null);
      setMentionIndex(0);
    },
    [],
  );

  const handleDraftChange = React.useCallback(
    (e: ReactNS.ChangeEvent<HTMLTextAreaElement>) => {
      const v = e.target.value;
      setDraft(v);
      const m = /@([^@\s]*)$/.exec(v);
      setMentionQuery(m ? m[1] : null);
      setMentionIndex(0);
    },
    [],
  );

  const handleKeyDown = React.useCallback(
    (e: ReactNS.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing) return;
      // @mention 弹层开启时：键盘优先给弹层（↑↓ 循环 / Enter·Tab 确认 / Esc 关闭）。
      if (mentionQuery !== null && mentionCandidates.length > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setMentionIndex((i) => (i + 1) % mentionCandidates.length);
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setMentionIndex(
            (i) => (i - 1 + mentionCandidates.length) % mentionCandidates.length,
          );
          return;
        }
        if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") {
          e.preventDefault();
          confirmMention(mentionCandidates[mentionIndex]);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setMentionQuery(null);
          return;
        }
      }
      if (e.key === "Escape" && replyTo) {
        e.preventDefault();
        setReplyTo(null);
        return;
      }
      // Esc 取消编辑（同 Element 语义）。
      if (e.key === "Escape" && editing) {
        e.preventDefault();
        setEditing(null);
        setDraft("");
        return;
      }
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void handleSend();
      }
    },
    [
      handleSend,
      mentionQuery,
      mentionCandidates,
      mentionIndex,
      confirmMention,
      replyTo,
      editing,
    ],
  );

  // 未读线：进入房间时记录当前最新消息 ts。
  React.useEffect(() => {
    const last = messages[messages.length - 1];
    setReadTs(last ? last.origin_server_ts : Date.now());
    setMentionQuery(null);
    // 换房关房间详情 Drawer（数据按 roomId 绑定，避免显示旧房信息）。
    setRoomInfoOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.room_id]);

  // worker 判定表（四集合并——RoomChatMessages 同口径，面板 turn 拆分
  // 复用 splitTurn/isThinkingNotice/isWorkerPlaceholder）。
  const workerMxidsTable = React.useMemo(
    () =>
      mergeWorkerMxids(
        memberWorkerNames,
        workerSessionByMxid,
        workerRuntimeByMxid,
        workerMxids,
      ),
    [memberWorkerNames, workerSessionByMxid, workerRuntimeByMxid, workerMxids],
  );

  // 线程面板内容：宽屏右侧固定面板，窄屏 antd.Drawer。
  // §4.4：面板正文 = 主列表 turn 管线（TurnHeader/过程条/审批卡/回答行/
  // 错误条全复用）——handler 与主列表行同源（审批/交付/工作流/灯箱）。
  const threadPanelBody = React.useMemo(() => {
    if (!activeThreadMsg) return null;
    return (
      <ThreadPanelView
        root={activeThreadMsg}
        replies={activeThreadReplies}
        room={room}
        myUserId={myUserId}
        onSendThread={async (text) => {
          if (onSend) await onSend(text, undefined, activeThreadMsg.event_id);
        }}
        onClose={() => setActiveThread(null)}
        onReact={onReact}
        // 主题根/引用原消息可能不在已加载窗口 → handleSearchJump 兜底 /context。
        onJump={(eventId) => void handleSearchJump(eventId)}
        workerSessionByMxid={workerSessionByMxid}
        memberWorkerNames={memberWorkerNames}
        memberManagerNames={memberManagerNames}
        workerRuntimeByMxid={workerRuntimeByMxid}
        workerMxids={workerMxidsTable}
        liveByRunId={liveByRunId}
        teamName={teamName}
        resolvedApprovals={resolvedApprovals}
        hitlState={hitlState}
        onSendAddressed={onSendAddressed}
        secureInputEnabled={secureInputEnabled}
        onApprovalAction={handleApprovalAction}
        onDeliverable={handleDeliverable}
        onOpenProject={onOpenProject}
        onWorkflowIntervened={onWorkflowIntervened}
        onOpenProjectFiles={onOpenProjectFiles}
        openDetailMxid={openDetailMxid}
        onDm={onDm}
        onOpenWorkerChats={onOpenWorkerChats}
      />
    );
  }, [
    activeThreadMsg,
    activeThreadReplies,
    room,
    handleSearchJump,
    myUserId,
    onSend,
    onReact,
    jumpToMessage,
    workerSessionByMxid,
    memberWorkerNames,
    workerRuntimeByMxid,
    workerMxidsTable,
    liveByRunId,
    teamName,
    resolvedApprovals,
    hitlState,
    onSendAddressed,
    secureInputEnabled,
    handleApprovalAction,
    handleDeliverable,
    onOpenProject,
    onWorkflowIntervened,
    onOpenProjectFiles,
    openDetailMxid,
    onDm,
    onOpenWorkerChats,
  ]);

 // 话题面板占宽上报（打开/关闭/调宽/宽窄态变化
  // 均触发）→ 父组件重测分栏。inline 面板（isWide）才吃宽；drawer 模式
  // 是覆盖层不占布局宽，不上报。卸载时清报（17.6：换房即 remount——
  // 无清理则父侧 threadPanelRef 停在旧房带面板的值，分栏宽算错；
  // deps 变化时的中间清报无害——父侧 rAF 批内读最终值）。
  React.useEffect(() => {
    if (!onThreadPanelLayout) return;
    const open = isWide && threadPanelBody !== null;
    onThreadPanelLayout(open, open ? panelWidth : 0);
    return () => {
      onThreadPanelLayout?.(false, 0);
    };
  }, [isWide, threadPanelBody, panelWidth, onThreadPanelLayout]);

  // 竖屏紧凑头（narrow=容器<800，单一判定与聊天单栏同源同步）：宽屏头部的
  // 6+ 内联控件（成员/项目文件/搜索/⋯菜单/工具开关/成员条/发起任务）全部收进
  // ⋯ 菜单，头部压成 1 行「[返回]|房间名(ellipsis)|阶段|⋯」，把换行吃掉的
  // 垂直空间还给消息区。宽屏（桌面）走原完整头部，零改动。
  const { narrow } = useWbViewport();
  const compactMenuItems = [
    {
      key: "members",
      label: tr("查看成员") + "（" + room.member_count + " " + tr("人") + "）",
    },
    ...(onOpenProjectFiles
      ? [
          {
            key: "project",
            label:
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><FolderIcon size={13} /> {tr("项目文件")}</span>,
          },
        ]
      : []),
    {
      key: "search",
      label:
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><SearchIcon size={13} /> {tr("搜索")}</span>,
    },
    {
      key: "info",
      label:
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><InfoIcon size={13} /> {tr("房间详情")}</span>,
    },
    {
      key: "tools",
      label:
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><WrenchIcon size={13} /> {hideTools ? tr("显示工具") : tr("隐藏工具")}</span>,
    },
    ...(onNewTask && room.member_count <= 2
      ? [
          {
            key: "newtask",
            label:
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><TodoIcon size={13} /> {tr("发起任务")}</span>,
          },
        ]
      : []),
  ];
  // 房间操作（重命名/静音/退出）已收口到「房间详情」Drawer；
  // 窄屏 ⋯ 只保留导航项（成员/项目文件/搜索/房间详情/工具/发起任务）。
  const compactMenuClick = ({ key }: { key: string }) => {
    if (key === "members") setMemberPanelOpen(true);
    else if (key === "info") setRoomInfoOpen(true);
    else if (key === "project") onOpenProjectFiles?.(room);
    else if (key === "search") setSearchOpen(true);
    else if (key === "tools") setHideTools(!hideTools);
    else if (key === "newtask") onNewTask?.();
  };
  const compactHeader = (
    <div
      style={{
        display: "flex",
        // 内容纵向居中（返回钮 vs 多行群名，对最高者垂直居中）。
        alignItems: "center",
        gap: 6,
        // 竖屏紧凑头收窄：padding 4/10→2/8（左右更贴、上下留白更少），高度由返回钮触区决定。
        padding: "2px 8px",
        borderBottom: `1px solid ${t.border}`,
        flexWrap: "nowrap",
      }}
    >
      {headerPrefix}
      {onBack ? (
        // 返回钮放大适配触屏（size large≈40px 触区，替代 small 24px 难点）。
        <antd.Button
          size="large"
          onClick={onBack}
          aria-label={tr("返回")}
          title={tr("返回")}
          style={{ flexShrink: 0 }}
        >
          <span aria-hidden>←</span>
        </antd.Button>
      ) : null}
      <div style={{ flex: 1, minWidth: 0, overflow: "hidden", display: "flex", alignItems: "center" }}>
        <antd.Typography.Title
          level={5}
          style={{
            margin: 0,
            fontSize: 14,
            lineHeight: 1.2,
            // 长房间名最多两行；再多会挤压消息/输入区。
            whiteSpace: "normal",
            wordBreak: "break-word",
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 2,
            overflow: "hidden",
          }}
        >
          {room.name}
        </antd.Typography.Title>
      </div>
      {/* R15：窄屏折叠切换（按钮 + Popover，头部仍保持单行）。 */}
      {rooms && teams && onSwitchRoom ? (
        <ChatSwitcher
          rooms={rooms}
          teams={teams}
          activeRoom={room}
          onSwitchRoom={onSwitchRoom}
          narrow
        />
      ) : null}
      {workerBadge?.phase ? (
        <antd.Tag
          color={
            workerBadge.phase === "Running"
              ? "green"
              : workerBadge.phase === "Sleeping" ||
                  workerBadge.phase === "Stopped"
                ? "orange"
                : "default"
          }
          style={{ margin: 0, flexShrink: 0 }}
        >
          {workerBadge.phase}
        </antd.Tag>
      ) : null}
      <antd.Dropdown
        trigger={["click"]}
        menu={{ items: compactMenuItems, onClick: compactMenuClick }}
      >
        <antd.Button size="small" type="text" aria-label={tr("更多")} className="wb-compact-more">
          ⋯
        </antd.Button>
      </antd.Dropdown>
    </div>
  );

  // 竖屏 composer：发送/附件/表情按钮提取为 const——窄屏与输入框同 row（发送贴输入框旁，
  // size small 高度别太高），宽屏原操作行复用同款按钮（行为不变）。
  return {
    room,
    messages,
    loading,
    sending,
    hasMore,
    loadingMore,
    user_id,
    canSend,
    onSend,
    onSendFiles,
    onSendApproval,
    onSendAddressed,
    secureInputEnabled,
    hitlState,
    onSendEdit,
    onRedact,
    onRetryFailed,
    onRemoveFailed,
    onReact,
    onDm,
    onBack,
    headerPrefix,
    onOpenWorkerChats,
    onNewTask,
    onLoadMore,
    onPoll,
    errorNote,
    jumpToEventId,
    onJumpHandled,
    liveWorkflows,
    activityProject,
    onThreadPanelLayout,
    memberRoles,
    memberWorkerNames,
    memberManagerNames,
    workerRuntimeByMxid,
    workerBadge,
    sessionState,
    workerMxids,
    workerSessionByMxid,
    onOpenProject,
    onWorkflowIntervened,
    onOpenProjectFiles,
    onLoadOriginal,
    pendingOriginal,
    draft,
    setDraft,
    fileRefs,
    setFileRefs,
    draftAttachments,
    addDraftAttachments,
    removeDraftAttachment,
    refPickerOpen,
    setRefPickerOpen,
    editing,
    setEditing,
    renameOpen,
    setRenameOpen,
    renameValue,
    setRenameValue,
    powerInfo,
    setPowerInfo,
    powerLoading,
    setPowerLoading,
    dragOver,
    setDragOver,
    hoveredId,
    setHoveredId,
    resolvedApprovals,
    setResolvedApprovals,
    mentionQuery,
    setMentionQuery,
    mentionIndex,
    setMentionIndex,
    readTs,
    setReadTs,
    searchOpen,
    setSearchOpen,
    detailMxid,
    setDetailMxid,
    hideTools,
    setHideTools,
    panelWidth,
    setPanelWidthState,
    activeThread,
    setActiveThreadState,
    isWide,
    setIsWide,
    dragging,
    setDragging,
    memberPanelOpen,
    setMemberPanelOpen,
    roomInfoOpen,
    setRoomInfoOpen,
    replyTo,
    setReplyTo,
    stickToBottom: stick,
    roomLoop,
    setRoomLoop,
    liveByRunId,
    teamName,
    openRename,
    composerRef,
    composerBoxRef,
    THREAD_STATE_KEY,
    readThreadState,
    initialThreadState,
    threadOpenedInNarrowRef,
    setActiveThread,
    chatTabActive1514,
    setPanelWidth,
    dragStartXRef,
    dragStartWRef,
    onPanelHandleDown,
    listRef,
    fileInputRef,
    hoverTimerRef,
    nearTop,
    revealWindow,
    hiddenCountRef,
    kickLoadMore,
    t,
    tr,
    jumpToMessage,
    handleSearchJump,
    draftKey,
    handleSend,
    directExecution,
    groupExecutions,
    handleStopDirect,
    handleStopGroup,
    handleApprovalAction,
    handleDeliverable,
    seenApprovalsRef,
    approvalsSeededRef,
    pendingCacheRef,
    approvalParseCacheRef,
    roomWorkerName,
    roomId,
    roomSeqRef,
    roomTick,
    myUserId,
    mentionTargets,
    visibleMessages,
    threadGroups,
    activeThreadMsg,
    activeThreadReplies,
    insertMention,
    openDetailMxid,
    mentionCandidates,
    confirmMention,
    handleDraftChange,
    handleKeyDown,
    threadPanelBody,
    compactMenuItems,
    compactMenuClick,
    compactHeader,
    narrow,
  };
}

export type RoomChatCoreState = Exclude<
  ReturnType<typeof useRoomChatCore>,
  ReactNS.ReactElement
>;
