import {
  getCachedMessages,
  resolveAttentionRoom,
  type AttentionItem,
  type AdminData,
  type RoomMessage,
  type TeamRoom,
  type InviteRoom,
  type WorkbenchConfig,
  type WorkerTreeTeam,
  type WorkflowEvent,
  type AuthStatus,
  fetchProjectRooms,
  fetchProjectSummaries,
  type ProjectRoomsResponse,
  acceptInvite,
  fetchTeamsSync,
} from "./api";
import RoomChat from "./components/RoomChat";
import {
  AssistantTopicsDrawer,
  assistantScopeLabel,
  isAssistantTopicsVisible,
  useAssistantTopicsDirectory,
} from "./components/AssistantTopics";
import { resolveAssistantScope } from "./lib/assistantTopics";
import { MobileQuickBar, useQuickBarVisible } from "./components/MobileQuickBar";
import { WbViewportProvider } from "./WbViewportContext";
import { logoUrl as LOGO_URL } from "./lib/logo";
import { mergeRegistryProjects } from "./lib/projectRegistry.ts";
import HomePage from "./components/HomePage";
import WorkflowBoard from "./components/WorkflowBoard";
import Artifacts from "./components/Artifacts";
import SettingsTab from "./components/SettingsTab";
import { useMatrixProfile } from "./components/ProfileAvatarEditor";
import { MxcAvatar } from "./MxcAvatar";
import MessageSearch from "./components/MessageSearch";
import CommandPalette, {
  useCommandPaletteHotkey,
} from "./components/CommandPalette";
import ProjectFiles from "./components/ProjectFiles";
import { PackageIcon } from "./components/icons";
import NotificationCenter from "./components/NotificationCenter";
import WorkerChats from "./components/WorkerChats";
import ManagePage from "./manage/ManagePage";
import SkillCenter from "./components/SkillCenter";
import JoinSection from "./components/JoinSection";
import type { ManageSection, ManageSectionRequest } from "./manage/useManageNav";
import { AttentionDecisionModal } from "./components/AttentionDecisionModal";
import ControllerTokenGate from "./components/ControllerTokenGate";
import { TeamIcon, HomeIcon, MessageIcon, BellIcon, SearchIcon, FolderIcon, TargetIcon, TopologyIcon, DoorIcon } from "./components/icons";
import KnowledgeBase from "./components/KnowledgeBase";
import ModelsTab from "./ModelsTab";
import { WbTooltip } from "./components/WbTooltip";
import MdText from "./components/MdText";
// 0.5.2-beta7.4：构建期嵌入仓库根 CHANGELOG 原始内容（?raw = vite 构建期
// 内联；每次构建嵌入当时的 CHANGELOG——本版本条目自身即首个被嵌入者）。
import changelogRaw from "../../CHANGELOG.md?raw";
import changelogEnRaw from "../../CHANGELOG-en.md?raw";
import { useLang } from "./i18n";
import { PRIMARY, SelfCheckTab, WB_MAIN_CSS } from "./WorkbenchPageShared";
import { useWorkbenchTheme } from "./WorkbenchPageTheme";
import { useWorkbenchUi } from "./WorkbenchPageUi";
import { useWorkbenchMessages } from "./WorkbenchPageMessages";
import { useWorkbenchData } from "./WorkbenchPageData";
import { useWorkbenchEvents } from "./WorkbenchPageEvents";
import { useWorkbenchChatActions } from "./WorkbenchPageActions";
import { useWorkbenchChatLayout } from "./WorkbenchPageLayout";
import { ProjectWorkspace } from "./components/ProjectWorkspace";
import { ProjectOverview } from "./components/ProjectOverview";
import { ProjectSidebar } from "./components/ProjectSidebar";
import { ProjectRoomsColumn } from "./components/ProjectRoomsColumn";
import { ProjectWorkflowPanel } from "./components/ProjectWorkflowPanel";
import { ProjectHistoryPanel } from "./components/ProjectHistoryPanel";
import {
  ProjectMembersModal,
  type ProjectMembershipContext,
} from "./components/ProjectMembersModal";
import { WorkflowOverviewDrawer } from "./components/WorkflowOverviewDrawer";
import { WorkflowTopologyPage } from "./components/WorkflowTopologyPage";
import { TeamRoomsPanel } from "./components/TeamRoomsPanel";
import { resolveTabRoute, type WbManageSection } from "./lib/tabRoute";
import {
  gateManageSection,
  gateTopLevelTab,
  isManageSectionHiddenByCapabilities,
  isTopLevelTabHiddenByCapabilities,
} from "./lib/controllerCapabilities";
import { normalizeRoomId } from "./lib/projectRooms";
import {
  resetProjectOrgClientCaches,
  setProjectOrgOwner,
} from "./lib/projectOrgStore.ts";
import { isManagerCredentialRoom } from "./lib/secureInputRoom";
import { projectAclPrincipalCandidates } from "./lib/projectAcl";
import {
  buildProjectRoomIndex,
  buildTeamRoomIndex,
  extendProjectRoomIndex,
  splitInvites,
} from "./lib/roomAttribution";
import { describeJoinFailure, roomServerMismatch } from "./lib/matrixRoomErrors";
import { useWorkbenchDerived } from "./WorkbenchPageDerived";
import {
  onPendingNav,
  takePendingChatRoomId,
  takePendingProjectKey,
  usePendingStore,
} from "./pending/store";
import { selectPendingTally } from "./pending/tally";
import { mentionRoomPendingItem } from "./pending/mentionRoom";
import type { PendingItem } from "./pending/types";
import {
  findFirstUnreadRoom,
  findRoomByTarget,
  normalizeVoiceText,
  previousRoomId,
  rememberRecentRoom,
  type VoiceNavigationIntent,
  type VoiceRoomAction,
} from "./lib/voiceNavigation";
import type { TaskBoardFilter } from "./workflowboard/filter";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

/**
 * 17.6 补刀：minWindowTops 按房打标判定（与 messages 换房处理同一原则——
 * 跨房值不同房消费）。remount 首渲染时父侧 minWindowTops 还是旧房值
 * （reset 在 C1 父 layout 才落地），而 RoomChatCore 棘轮单向（只升不降）→
 * 旧值放行会永久抬高新房渲染窗（windowLimit）。仅当 messagesRoomId
 * （所属房标）与当前房一致时传原值，否则传 0。
 */
export function scopedMinWindowTops(
  messagesRoomId: string,
  roomId: string | undefined,
  value: number,
): number {
  return roomId !== undefined && messagesRoomId === roomId ? value : 0;
}

export default function WorkbenchPage() {
  const { t, themeCfg, tr, pluginVersion, connectorVersion, buildVersion } = useWorkbenchTheme();
  // beta9.85（缺陷 #19）：Changelog Modal 内容按 locale 选文档（zh = CHANGELOG.md / en = CHANGELOG-en.md）。
  const lang = useLang();

  const [config, setConfig] = React.useState<WorkbenchConfig | null>(null);
 // config 稳定镜像 ref——refreshConfig（deps=[]）
  // 读它判断首载/静默刷新，避免把 config 放进 useCallback deps（引用变化
  // 连锁重建下游全部回调）。
  const configRef = React.useRef<WorkbenchConfig | null>(null);
  configRef.current = config;
  // Y-22：项目分组文档的 owner 级导入标记需要当前 human 身份（config 到达后同步）。
  React.useEffect(() => {
    setProjectOrgOwner(config?.matrix?.user_id || "");
  }, [config?.matrix?.user_id]);
 // config 加载态——设置页「加载中/失败+重试」横幅
  // + 保存钮禁用（防默认态覆盖真数据）的数据源。
  const [configLoadState, setConfigLoadState] = React.useState<
    "loading" | "ready" | "failed"
  >("loading");
  const [changelogOpen, setChangelogOpen] = React.useState(false);
 // 登录态/凭据健康（30s 低频轮询；端点零外发请求，
  // 成本=一次进程内读——token 失效后 @通知静默全断，此前前端零感知）。
  const [authStatus, setAuthStatus] = React.useState<AuthStatus | null>(null);
 // 半连通（Controller 通 + Matrix 未登录）info 横幅的关闭态
 // ——持久化到 localStorage，避免每次重开插件都打扰（登录态轮询会重拉数据）。
 const [matrixNoneDismissed, setMatrixNoneDismissed] =
    React.useState<boolean>(() => {
      try {
        return (
          window.localStorage.getItem(
            "agentteams-qwenpaw-workbench:matrix-none-dismissed",
          ) === "1"
        );
      } catch {
        return false;
      }
    });

  const { activeRoom, setActiveRoom, tab, setTab, setTabState, rightTab, setRightTab, manageSection, setManageSection, readUiState, mergeUiState, writeUiState, initialUi, UI_STATE_KEY, wfMem, setWfMem, tabBarRef, tabFade, updateTabFade, scrollTabIntoView, paneRef, lastTeamForceAtRef } = useWorkbenchUi();

  // 管理（team）tab 激活态稳定 ref——ManagePage 的 30s 轮询门控读此 ref；
  // 数据层也用它门控 spawns 预取（见 WorkbenchPageData.loadSpawns）。
  // 声明在 useWorkbenchData 之前：ctx 需要传入该 ref。
  const teamActiveRef = React.useRef(false);
  teamActiveRef.current = tab === "team";

  // Team tab state
  const [rooms, setRooms] = React.useState<TeamRoom[]>([]);
  const [roomsLoading, setRoomsLoading] = React.useState(false);
  /** 待接受邀请（sync rooms.invite 段；接受/拒绝后 force 重同步）。 */
  const [invites, setInvites] = React.useState<InviteRoom[]>([]);
  /** 已静音房间（m.muted_room account data 聚合）。 */
  const [mutedRooms, setMutedRooms] = React.useState<string[]>([]);

  const [messages, setMessages] = React.useState<RoomMessage[]>([]);
  // messages 的 ref 镜像（pollMessages 去重用，避免闭包过期）。
  const messagesRef = React.useRef<RoomMessage[]>([]);

  React.useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  // R2 显式跳转：渲染窗口下界——「加载原消息」命中深层目标时抬升
  // （旁路释放后仍罩住目标行）；单向棘轮在 RoomChatCore，切房归零。
  const [minWindowTops, setMinWindowTops] = React.useState(0);
  // 消费（17.6 补刀：minWindowTops 旧值会把新房渲染窗棘轮永久抬高）。
  const [messagesRoomId, setMessagesRoomId] = React.useState<string>("");
  // // 换房间时消息状态必须整体重置。此前 messagesRef/messagesEnd 残留**上
  // 一个房间**的数据 → refreshMessages 的 mergeMessagePages(旧房全量,
  // 新房最新页) 把两房消息混进同一窗口（「乱了」），setCachedMessages
  // 再把混合体写进新房缓存（切回再「没了」）。Element 口径：timeline
  // 状态是 per-room 的——room_id 变化即归零，再拉/再恢复该房自己的缓存。
  // 17.6：useLayoutEffect——换房消息切换 paint 前落地（passive 时换房首帧
  // 仍是「新房头+旧房消息」陈旧帧，stick hook 前插锚定 effect 把旧房
  // firstId 记进 prevFirstIdRef，新房首批到达被误判前插）。
  React.useLayoutEffect(() => {
    // 切房有缓存则先恢复缓存（即时显示，
    // 不闪空态/「正在加载消息…」——旧逻辑归零后 1 帧内屏上无数据即闪
    // loading 文案）；无缓存照旧归零。I1 首窗重建仍在 refreshMessages
    // （缓存 end ?? 本页 end），I2 合并基底取缓存/在屏较长者——语义不变
    // （并消除一个潜在边界：旧房在屏条数 ≥ 新房缓存长度时，旧逻辑用空
    // 基底合并丢深历史）。
    const roomId = activeRoom?.room_id;
    const cached = roomId ? getCachedMessages(roomId) : undefined;
    setMessages(cached ? cached.messages : []);
    setMessagesEnd(cached ? (cached.end || "") : "");
    setHasMore(Boolean(cached?.end));
    setRoomError("");
    setMinWindowTops(0);
    setMessagesRoomId(roomId || "");
    messagesRef.current = cached ? cached.messages : [];
  }, [activeRoom?.room_id]);

  const [messagesLoading, setMessagesLoading] = React.useState(false);
  const [messagesEnd, setMessagesEnd] = React.useState("");
  const [hasMore, setHasMore] = React.useState(false);
  const [roomError, setRoomError] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [workflowEvents, setWorkflowEvents] = React.useState<WorkflowEvent[]>([]);
  // Registry rows keep empty/new projects selectable in the main pane, not
  // only in ProjectSidebar. One shared fetch feeds both consumers.
  const [projectRegistry, setProjectRegistry] = React.useState<
    Record<string, unknown>[]
  >([]);
  const [workflowLoading, setWorkflowLoading] = React.useState(false);
  // 正源状态——降级时工作流 tab 顶部横幅提示（不静默）。
  const [workflowSource, setWorkflowSource] = React.useState<
    "controller" | "rooms"
  >("controller");
  const [workflowFailReason, setWorkflowFailReason] = React.useState<
    "auth" | "not_deployed" | "error"
  >("error");
  // error 分支的真实上游错误（横幅展示，不再只显示「正源不可用」）。
  const [workflowFailDetail, setWorkflowFailDetail] = React.useState("");
  React.useEffect(() => {
    let alive = true;
    const load = () => {
      fetchProjectSummaries()
        .then((rows) => {
          if (alive) setProjectRegistry(rows);
        })
        .catch(() => {
          /* keep workflow rows when the registry endpoint is down */
        });
    };
    load();
    const timer = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  const [selectedRunId, setSelectedRunId] = React.useState("");
  // beta9.17 UI 层级改造：项目页右栏开合态提升到本层——顶部 tab 栏右侧的
  // 显式按钮是开合入口（ProjectWorkspace 内悬浮按钮已退役）。初值语义 =
  // 宽屏开 / 中窄屏关（与原内部 state 一致；窄屏自动收起逻辑仍在壳内）。
  // col1 子 tab（Projects | Chat）：Chat 是「项目外会话」视图，不显示项目右栏
  //（工作流/产物/历史 —— 单智能体工作流尚未设计），切回 Projects 恢复。
  const [col1Tab, setCol1Tab] = React.useState<"projects" | "chat">("projects");
  const [railOpen, setRailOpen] = React.useState<boolean>(
    () => window.innerWidth >= 1440,
  );
  // beta9.19 F2（beta9.20 定型）：任务看板独立页开合态——看板移出顶层 tab = 首页入口
  // 「任务看板」卡/旧 board 入口 resolveTabRoute("board") → home + openTaskBoard。
  // 非持久化（每次进工作台默认不弹看板，与顶层 tab 记忆解耦）。
  const [taskBoardOpen, setTaskBoardOpen] = React.useState(false);
  // beta9.41 P4：产物→MFGraph 定位（TaskInspectionDrawer「在产物中打开」→ 切产物 tab +
  // Artifacts 自动选中对应工作区行）。
  const [artifactsFocus, setArtifactsFocus] = React.useState<{
    wsId: string;
    path?: string;
  } | null>(null);
  // beta9.41 P11（TOPO-Q5 裁定）：首页「工作流」= 工作流总图面（全高 Drawer，
  // portfolio 级 AggregateTopology；项目节点点击 = 跳项目页）。
  const [wfOverviewOpen, setWfOverviewOpen] = React.useState(false);

  const [projectFilesRoom, setProjectFilesRoom] = React.useState<TeamRoom | null>(null);
  const [projectMembersOpen, setProjectMembersOpen] = React.useState(false);
  const openProjectFiles = React.useCallback(
    (room: TeamRoom) => setProjectFilesRoom(room),
    [],
  );

  const [workerTree, setWorkerTree] = React.useState<WorkerTreeTeam[]>([]);
  // 团队结构来源（"controller-workers" 正源 / "room-fallback" 房间聚合）
  // ——room-fallback 时管理页团队域出警示横幅、首页发起任务弹窗只留 Manager 入口。
  const [treeSource, setTreeSource] = React.useState<string>("");
  const [spawnLoading, setSpawnLoading] = React.useState(false);
  const [adminData, setAdminData] = React.useState<AdminData | null>(null);
  const [adminLoading, setAdminLoading] = React.useState(false);

  // beta9.28：TeamOverview embedded 退役（未选项目不再摊开全量房间列表）。
  // 「全部已读」入口随 main beta2 能力移植到 TeamRoomsPanel（团队级房间
  // 列表头部），页面层保留 state 与 useWorkbenchMessages 的实现接线。
  const [markingAllRead, setMarkingAllRead] = React.useState(false);

  // ── 分页：加载更早的消息（dir=b，from=窗口游标），前插 ──────────────
  // 收敛：I3 命中/兜底 + I4 空页走查收敛进
  // hist.walkFrom；组件侧只剩 I2 前插 + I6 落盘 + I3 预取续接 + I5 闸
  // 的 UI 镜像（loadingMore → RoomChat 顶部预载提示）。
  // 13.16/13.17 验收语义不变：滚动预载与手动按钮同窗双触发时 I5 闸
  // 保证同游标不双拉（重复前插同一页的根因）。
  const [loadingMore, setLoadingMore] = React.useState(false);

 // （13.12 「很多信息『已滚出历史』但 Element 里
  // 信息都在，看看 Element 怎么做的」）：引用条原消息不在已加载窗口时 →
  // 点「加载原消息」→ backfill 到原消息进窗口（不标死『滚出历史』）。
 // （R2 显式跳转，替换 13.14 B2 滚动接力）：旧版 = kickstart 一页
  // + 滚到顶/前插后自动续拉（接力节奏），游标/在飞闸/空页走查边界态
  // 导致「有时加载不出来」。新版 = 显式分页跳转：
  // ① 点「加载原消息」→ loadOriginal 显式循环串行翻页直到目标进窗口
  // （限页上限 ORIGINAL_PAGE_CAP，见 WorkbenchPageMessages/originalJump）；
  // ② 命中 → 抬渲染窗口下界（minWindowTops，旁路释放后深层目标不丢）+
  // 复用 jumpToEventId 定位 + 高亮（搜索跳转链路）；pendingOriginal
  // 旁路保持到定位完成（onJumpHandled → finishPendingOriginalJump）；
  // ③ 终止：目标进窗口（found）/ 到页上限或最早（exhausted → banner 落
  // /context 定位区兜底）/ 换目标或切房（cancelled）/ 30s 停滞看门狗
  // （cancelled，可再点）。
  const [pendingOriginalId, setPendingOriginalId] =
    React.useState<string | null>(null);

  const [globalSearchOpen, setGlobalSearchOpen] = React.useState(false);
  const [jumpToEventId, setJumpToEventId] = React.useState<string | null>(null);
  // ── 语音导航（Dashboard #425 / AT 1.3.1 navigation/resolve）──
  // 任务看板筛选（WorkflowBoard 受控）：voice 筛选/搜索与看板内「清除筛选」同源。
  const [voiceTaskFilter, setVoiceTaskFilter] =
    React.useState<TaskBoardFilter | null>(null);
  // 房间内一次性动作（滚底/成员面板/搜索当前会话）：下发给 RoomChat，回执即清。
  const [voiceRoomAction, setVoiceRoomAction] =
    React.useState<VoiceRoomAction | null>(null);
  // 已归档任务房对话框信号（聊天房间列表 TeamOverview 消费，+1 即开）。
  const [archivedRoomsSignal, setArchivedRoomsSignal] = React.useState(0);
  // 全局消息搜索预填词（语音 search all_messages / 找不到房间时兜底）。
  const [globalSearchInitial, setGlobalSearchInitial] = React.useState("");
  const voiceNavSeqRef = React.useRef(0);
  const voiceRecentRoomsRef = React.useRef<string[]>([]);
  // 最近打开的房间（previous_chat / recent_chat 用；只记已打开过的房）。
  React.useEffect(() => {
    const id = activeRoom?.room_id;
    if (!id) return;
    voiceRecentRoomsRef.current = rememberRecentRoom(
      voiceRecentRoomsRef.current,
      id,
    );
  }, [activeRoom?.room_id]);
  // 全局搜索关闭即清预填词（下次普通打开不带旧词）。
  React.useEffect(() => {
    if (!globalSearchOpen) setGlobalSearchInitial("");
  }, [globalSearchOpen]);

  const [inboxUnread, setInboxUnread] = React.useState(0);

  // // admin 取数连续失败计数——静默失败不再无感空面板，累计后在面板显 Alert+重试。
  const [adminFailCount, setAdminFailCount] = React.useState(0);

  const {
    markCurrentRead,
    refreshMessages,
    presetDisplayedRoom,
    loadMore,
    loadOriginal,
    finishPendingOriginalJump,
    pollMessages,
    openRoom,
    handleGlobalSearchOpenRoom,
    handleGotoRoom,
    memberRoles,
    memberWorkerNames,
    memberManagerNames,
    handleMarkAllRead,
    workerBadgeMap,
    workerSessionStates,
    messagesFromCache,
  } = useWorkbenchMessages({
    activeRoom,
    setActiveRoom,
    setTab,
    writeUiState,
    rooms,
    setRooms,
    workerTree,
    adminData,
    tr,
    messages,
    setMessages,
    messagesRef,
    messagesEnd,
    setMessagesEnd,
    setMessagesLoading,
    setHasMore,
    hasMore,
    setRoomError,
    setLoadingMore,
    setMarkingAllRead,
    pendingOriginalId,
    setPendingOriginalId,
    setMinWindowTops,
    setJumpToEventId,
    matrixUserId: config?.matrix?.user_id,
  });

  const {
    dismissMatrixNone,
    handleOpenProject,
    refreshConfig,
    refreshRooms,
    refreshTree,
    refreshWorkflow,
    controllerAuth,
    refreshControllerAuth,
    isAdmin,
    authReady,
    controllerCapabilities,
    refreshAdmin,
    attention,
    refreshAttention,
    onLoginSuccess,
  } = useWorkbenchData({
    activeRoom,
    config,
    setConfig,
    configRef,
    configLoadState,
    setConfigLoadState,
    setAuthStatus,
    setMatrixNoneDismissed,
    setRooms,
    setRoomsLoading,
    setInvites,
    setMutedRooms,
    setActiveRoom,
    initialUi,
    refreshMessages,
    presetDisplayedRoom,
    setWorkerTree,
    setTreeSource,
    setSpawnLoading,
    manageActiveRef: teamActiveRef,
    tab,
    messages,
    setWorkflowEvents,
    setWorkflowLoading,
    setWorkflowSource,
    setWorkflowFailReason,
    setWorkflowFailDetail,
    setAdminData,
    setAdminLoading,
    setAdminFailCount,
    setSelectedRunId,
    setTabState,
    writeUiState,
    tr,
  });

  // beta9.28：项目房间「未加入」行的显式加入动作 = Matrix join → 强制同步
  // 房间列表 → 打开聊天。项目 /rooms 数据是写入端权威结果，可能出现
  // 「项目已登记、当前账号尚未加入」的房间（项目群由 Controller 创建、
  // 管理员未受邀等）；旧 UI 这类行只有一行灰字、无任何动作。失败原因
  // 原样抛给行组件显式展示（不吞错、不谎报已加入）。
  const handleJoinRoom = React.useCallback(
    async (roomId: string): Promise<void> => {
      // beta9.33：预检 = 房间 ID 服务器名 vs 自身 MXID 服务器名。regtest 时代
      // 旧数据的房间 ID 携带旧服务器名（homeserver 无法路由 → 500
      // M_UNKNOWN "error sending request"）——本地直接拒绝，不发无谓请求。
      const remoteServer = roomServerMismatch(
        roomId,
        configRef.current?.matrix?.user_id || "",
      );
      if (remoteServer) {
        throw new Error(
          tr("该房间属于服务器 {s}（非本环境），无法加入", { s: remoteServer }),
        );
      }
      try {
        await acceptInvite(roomId);
      } catch (e) {
        // 403 私有房未邀请 / 401 token 失效等 → 语义化文案（见 lib 头注）。
        throw new Error(describeJoinFailure(e));
      }
      const payload = await fetchTeamsSync(true);
      setRooms(payload.rooms || []);
      setInvites(payload.invites || []);
      const fresh = (payload.rooms || []).find((r) => r.room_id === roomId);
      if (!fresh) {
        throw new Error(tr("已加入，但房间列表尚未同步——请稍后刷新重试"));
      }
      setActiveRoom(fresh);
      writeUiState("projects", roomId);
      setTab("projects");
      presetDisplayedRoom(roomId);
      void refreshMessages(fresh);
    },
    [refreshMessages, presetDisplayedRoom, setActiveRoom, setInvites, setRooms, setTab, tr, writeUiState],
  );

  // beta9.33：任务看板唯一入口 = 首页快捷操作行 / 命令面板 board key
  // （navigateToTab route.openTaskBoard 分支）；项目页右栏不再提供看板入口
  // （beta9.30 T1/T2 的 openTaskBoardPage 已无消费点，删除）。

  // 阶段 1「项目→房间」导航：项目页主区选中项目（概览）——持久化（"" = 未选中）；
  // 项目树展开态为会话级（不持久，刷新回收起默认态）。
  const [selectedProjectId, setSelectedProjectIdState] = React.useState<string>(
    () => initialUi.current?.selectedProject || "",
  );
  const setSelProject = React.useCallback(
    (runId: string) => {
      setSelectedProjectIdState(runId);
      mergeUiState({ selectedProject: runId });
    },
    [mergeUiState],
  );
  // beta9.43 P8：团队 scope（「群」级作用域）= 左栏 col1 过滤到该团队项目 +
  // B 面未选项目态渲染该团队「项目群」子图（"" = 全部团队）。与 selectedProject
  // 同一 ui-state-v2 持久化路径。
  const [selectedTeamId, setSelectedTeamIdState] = React.useState<string>(
    () => initialUi.current?.selectedTeam || "",
  );
  const setSelectedTeam = React.useCallback(
    (teamId: string) => {
      setSelectedTeamIdState(teamId);
      mergeUiState({ selectedTeam: teamId });
    },
    [mergeUiState],
  );
  const [expandedProjects, setExpandedProjects] = React.useState<
    Record<string, boolean>
  >({});
  const toggleExpandProject = React.useCallback((runId: string) => {
    setExpandedProjects((prev) => ({ ...prev, [runId]: !prev[runId] }));
  }, []);

  const openProject = React.useCallback(
    (runId: string) => {
      setRightTab("workflow");
      handleOpenProject(runId);
      // 阶段 1：同时选中该项目（主区概览）——深链 /projects/:uid 与房间内项目
      // pill 同路径；已开房间不受影响（中栏 chatRoomEl 优先于概览）。
      setSelProject(runId);
    },
    [setRightTab, handleOpenProject, setSelProject],
  );

  // attention 决策面（NMH §8）——顶栏 badge / 全局弹窗 / 通知页「待决策」
  // 子页签（10/26 原顶层聚合页并入通知页）共用一份数据（30s 轮询在
  // WorkbenchPageData，hasControllerAuth 门控）；本处只管弹窗开合 + 定位 +
  // 待答过滤 + 子页签状态。deployed=false（旧 controller）时不显示
  // badge/入口（诚实降级，不报错）。
  const [attentionOpen, setAttentionOpen] = React.useState(false);
  const [attentionIndex, setAttentionIndex] = React.useState(0);
  const attentionPending = React.useMemo(
    () =>
      (attention?.items || []).filter(
        (it) => !it.answered_locally && !it.resolved,
      ),
    [attention],
  );
  // 房间卡徽章：room_id → 待决策条数（resolveAttentionRoom 解析，
  // payload 自带 room_id 优先；解析不到的项不进任何卡片）。
  const attentionPendingByRoom = React.useMemo(() => {
    const m: Record<string, number> = {};
    for (const it of attentionPending) {
      const rid = resolveAttentionRoom(it);
      if (rid) m[rid] = (m[rid] || 0) + 1;
    }
    return m;
  }, [attentionPending]);
  const openAttention = React.useCallback((index: number) => {
    setAttentionIndex(index);
    setAttentionOpen(true);
  }, []);
  const openAttentionByItem = React.useCallback(
    (item: AttentionItem) => {
      const i = attentionPending.findIndex(
        (it) =>
          `${it.task_id}:${it.kind || "other"}:${it.attempt}` ===
          `${item.task_id}:${item.kind || "other"}:${item.attempt}`,
      );
      openAttention(i >= 0 ? i : 0);
    },
    [attentionPending, openAttention],
  );
  const handleOpenRoomAttention = React.useCallback(
    (room: TeamRoom) => {
      const first = attentionPending.find(
        (it) => resolveAttentionRoom(it) === room.room_id,
      );
      if (first) openAttentionByItem(first);
    },
    [attentionPending, openAttentionByItem],
  );
  // 「待决策」子页签（通知页内）——状态提到本层：顶栏 badge 点击 =
  // setTab("inbox") + 定位待决策子页；选择持久化进 ui-state（inboxSubTab
  // 字段），刷新后保持（旧顶层「待决策」tab 的持久化值由 useWorkbenchUi
  // 迁移收编到此）。
  const [attentionSubTab, setAttentionSubTabState] = React.useState(
    initialUi.current?.inboxSubTab === "attention",
  );
  const setAttentionSubTab = React.useCallback(
    (next: boolean) => {
      setAttentionSubTabState(next);
      mergeUiState({ inboxSubTab: next ? "attention" : "events" });
    },
    [mergeUiState],
  );

  // P0 人工介入闭环——统一「待处理」口径：顶栏 banner / 通知中心
  // 角标 / 通知中心列表都取这份 tally（selectPendingTally 单一口径，
  // 三处数字必相等）。mention 项按房间计（rooms.unread_highlight>0
  // 的房间数），不按消息条数。
  const pending = usePendingStore();
  const mentionRoomCount = React.useMemo(
    () => rooms.filter((r) => (r.unread_highlight || 0) > 0).length,
    [rooms],
  );
  const pendingTally = React.useMemo(
    () =>
      selectPendingTally(pending.items, pending.resolutions, mentionRoomCount),
    [pending.items, pending.resolutions, mentionRoomCount],
  );
  // @我 列表按房间级统一生成（一房一条，未打开房间也覆盖）；未读清零
  // 或 last_ts 换代后旧 id 全部 expire。rooms 未加载完不跑（首帧
  // rooms=[] 会把历史 mention 项全灭——房间状态未知时不动）。
  React.useEffect(() => {
    if (rooms.length === 0) return;
    const desired = new Map<string, PendingItem>();
    for (const r of rooms) {
      const item = mentionRoomPendingItem(r);
      if (item) desired.set(item.id, item);
    }
    const missing = [...desired.values()].filter(
      (item) => !pending.items.some((it) => it.id === item.id),
    );
    const stale = pending.items
      .filter((it) => it.kind === "mention" && !desired.has(it.id))
      .map((it) => it.id);
    if (missing.length > 0) pending.upsertMany(missing);
    if (stale.length > 0) pending.expire(stale);
  }, [rooms, pending]);
  React.useEffect(
    () =>
      onPendingNav(() => {
        const rid = takePendingChatRoomId();
        if (rid) handleGotoRoom(rid);
        const pk = takePendingProjectKey();
        if (pk) openProject(pk);
      }),
    [handleGotoRoom, openProject],
  );

  // 看板页房间深链回跳（cards.gotoRoom 写 sessionStorage 一次性键 + 内存
  // 指针双通道）：内存指针覆盖宿主 SPA 导航，sessionStorage 覆盖整页重载
  // 的跳转路径。房间列表就绪（roomsLoading=false 且非空）后消费——空列表
  // 时不消费，等列表装载完再跳，防 handleGotoRoom 落空。
  React.useEffect(() => {
    if (roomsLoading) return;
    if (rooms.length === 0) return;
    let rid: string | null = null;
    try {
      rid = sessionStorage.getItem("agentteams-wb-room-handoff");
    } catch {
      return; // 隐私模式 sessionStorage 不可读——内存指针路径已处理。
    }
    if (!rid) return;
    try {
      sessionStorage.removeItem("agentteams-wb-room-handoff");
    } catch {
      // 忽略删除失败（下次挂载再清）。
    }
    handleGotoRoom(rid);
  }, [roomsLoading, rooms, handleGotoRoom]);

  // 管理页 section 深链（一次性通道）：首页 SGLang 卡「去集群」等入口
  // 落管理页指定域。setTab("team") 后 ManagePage 消费 sectionRequest 并回执
  // onSectionRequestConsumed 清空（避免同域重复点击被吞）。
  // 命令面板复用同一通道：对象形态 = 域 + 实体（人员/团队/Worker/文件）。
  const [manageSectionReq, setManageSectionReq] =
    React.useState<ManageSectionRequest | null>(null);
  const requestManageSection = React.useCallback(
    (s: ManageSectionRequest) => {
      // 新功能域在旧 Controller 上不可用：深链请求直接落到兼容的团队域，
      // 既不下发隐藏域，也不回退任何旧通道（如旧 /kb/*）。
      const gated: ManageSectionRequest =
        typeof s === "string"
          ? (gateManageSection(s, controllerCapabilities) as ManageSection)
          : {
              ...s,
              section: gateManageSection(
                s.section,
                controllerCapabilities,
              ) as ManageSection,
            };
      setManageSectionReq(gated);
      setManageSection(typeof gated === "string" ? gated : gated.section);
      setTab("team");
      scrollTabIntoView("team");
    },
    [controllerCapabilities, setManageSection, setTab, scrollTabIntoView],
  );
  // P0-B item4：ManagePage 域变更上抛（稳定引用，不击穿 React.memo）。
  const handleManageSectionChange = React.useCallback(
    (s: WbManageSection) => setManageSection(s),
    [],
  );
  const clearManageSectionReq = React.useCallback(() => setManageSectionReq(null), []);
  // 回调 prop 稳定化（审计 F8）：HomePage/NotificationCenter 是 React.memo，
  // 内联箭头每次根渲染新引用 → 聊天消息/流式更新时隐藏大组件跟着整树
  // reconcile。改成稳定 useCallback，memo 真正生效。
  const handleGotoCluster = React.useCallback(
    () => requestManageSection("cluster"),
    [requestManageSection],
  );
  // 通知中心「刷新待决策」：稳定引用（refreshAttention 本身稳定）。
  const handleRefreshAttention = React.useCallback(() => {
    void refreshAttention(true);
  }, [refreshAttention]);

  // P0-5：顶层 tab 导航统一收口——旧入口（HomePage onGotoTab / 命令面板 /
  // 设置跳转）传旧 key 也能正确落到新 tab，并顺带选右栏子 tab / 管理域。
  const navigateToTab = React.useCallback(
    (rawKey: string) => {
      const route = resolveTabRoute(rawKey);
      if (route.rightTab) setRightTab(route.rightTab);
      // 管理域深链走 sectionRequest 通道：ManagePage 已挂载时只改 state 不会
      // 切换域（useManageNav 仅在挂载时消费 initialSection），首页快捷卡
      // 连点「知识库→技能中心→快速配置」曾因此停留在上一个域。
      if (route.manageSection) requestManageSection(route.manageSection);
      // beta9.19 F2：旧顶层 board key = 首页 + 任务看板独立页（openTaskBoard）。
      if (route.openTaskBoard) {
        void refreshWorkflow(true, true);
        setTaskBoardOpen(true);
      }
      const targetTab = gateTopLevelTab(route.tab, controllerCapabilities);
      setTab(targetTab);
      scrollTabIntoView(targetTab);
    },
    [
      controllerCapabilities,
      setRightTab,
      requestManageSection,
      setTab,
      scrollTabIntoView,
      refreshWorkflow,
    ],
  );
  const openManageSection = React.useCallback(
    // 与 navigateToTab 同一条 sectionRequest 深链通道：ManagePage 被 rc-tabs
    // 保活时只改 manageSection state 不会切换域（useManageNav 仅挂载时消费
    // initialSection）。全局页头「重新登录/重新验证」等入口依赖本函数。
    (section: WbManageSection) => requestManageSection(section),
    [requestManageSection],
  );
  const openSettings = React.useCallback(
    () => openManageSection("settings"),
    [openManageSection],
  );

  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const openPalette = React.useCallback(() => setPaletteOpen(true), []);
  const closePalette = React.useCallback(() => setPaletteOpen(false), []);
  useCommandPaletteHotkey(openPalette);

  const {
    sseState,
    notifyTick,
    setNotifyTick,
    knowledgeTick,
    setKnowledgeTick,
    chatsTick,
    chatsWorker,
    setChatsWorker,
    handleOpenWorkerChats,
  } = useWorkbenchEvents({
    tab,
    activeRoom,
    pollMessages,
    markCurrentRead,
    refreshRooms,
    refreshWorkflow,
    setRooms,
    setActiveRoom,
    rooms,
    messagesRef,
    setMessages,
    matrixUserId: config?.matrix?.user_id,
  });

  const {
    handleSend,
    handleRetryFailed,
    handleRemoveFailed,
    handleSendApproval,
    handleSendAddressed,
    handleReact,
    handleSendFiles,
    handleSendEdit,
    handleRedact,
    handleLeaveRoom,
    handleRoomArchived,
    handleRenameRoom,
    handleToggleMute,
    handleDm,
  } = useWorkbenchChatActions({
    activeRoom,
    config,
    mutedRooms,
    setMessages,
    setSending,
    refreshMessages,
    setActiveRoom,
    refreshRooms,
    setRooms,
    setMutedRooms,
    setTabState,
    writeUiState,
    tr,
  });

  const {
    narrow,
    vpValue,
    chatForceWide,
    setChatForceWidePersist,
    mainRef,
    onThreadPanelLayout,
    shellH,
    chatWide,
    chatListHidden,
    setChatListHiddenPersist,
    closeChatRoom,
    chatListToggleBtn,
    projSplitW,
    startProjSplitDrag,
    leftColRef,
    railW,
    setRailWPersist,
    startRailSplitDrag,
    railColRef,
  } = useWorkbenchChatLayout({
    t,
    tr,
    tab,
    readUiState,
    mergeUiState,
    UI_STATE_KEY,
    setActiveRoom,
    setRoomError,
    writeUiState,
  });

  const matrixProfile = useMatrixProfile();
  const {
    selfDisplayName,
    roomProjectByRoom,
    handleHomeOpenRoom,
    handleGotoTab,
    handleDmStable,
    openGlobalSearch,
    handleGlobalSearchClose,
    handleGlobalSearchOpenRoomOnly,
    gotoApprovals,
    gotoSettings,
    handleWfRefresh,
    handleWfViewChange,
    handleWfTopoRunChange,
    handleWfIntervened,
    handleRoomsRefresh,
    handleRoomsRefreshForce,
    handleInviteSettled,
    handleConfigChange,
    handleConfigRetry,
    handleChatBack,
    handleJumpHandled,
    noopStable,
    liveWorkflows,
    adminWorkers,
    selfCheckLayout,
  } = useWorkbenchDerived({
    config,
    rooms,
    workflowEvents,
    workflowSource,
    adminData,
    tab,
    setTab,
    navigateTab: navigateToTab,
    setActiveRoom,
    openRoom,
    handleDm,
    setGlobalSearchOpen,
    setJumpToEventId,
    refreshWorkflow,
    setWfMem,
    refreshRooms,
    refreshConfig,
    configLoadState,
    setConfigLoadState,
    closeChatRoom,
    chatWide,
    chatForceWide,
    setChatListHiddenPersist,
  });

  // 阶段 1 / beta1.5：项目被选中或展开时取权威 rooms 端点（fetchProjectRooms
  // 内置 15s 缓存）；null = 端点未部署（UI 从快照派生并标注），undefined = 尚未取（Spin）。
  const [roomsByProject, setRoomsByProject] = React.useState<
    Record<string, ProjectRoomsResponse | null | undefined>
  >({});
  const prevSelectedProjectRef = React.useRef<string>("");
  React.useEffect(() => {
    // Fetch authoritative rooms for expanded projects, and refresh the
    // selected project once when selection changes. The 15s cache/in-flight
    // dedup lives in fetchProjectRooms; this effect only decides when a
    // projection is needed, so it must not refetch on every workflow array
    // identity change.
    const selectedChanged = prevSelectedProjectRef.current !== selectedProjectId;
    prevSelectedProjectRef.current = selectedProjectId;
    const targets = workflowEvents.filter((ev) => {
      const active = expandedProjects[ev.runId] || ev.runId === selectedProjectId;
      if (!active) return false;
      if (!(ev.runId in roomsByProject)) return true;
      return selectedChanged && ev.runId === selectedProjectId;
    });
    if (targets.length === 0) return;
    let cancelled = false;
    for (const ev of targets) {
      void (async () => {
        try {
          const data = await fetchProjectRooms(ev.runId, ev.team_id);
          if (!cancelled)
            setRoomsByProject((prev) => ({ ...prev, [ev.runId]: data }));
        } catch {
          if (!cancelled)
            setRoomsByProject((prev) =>
              ev.runId in prev ? prev : { ...prev, [ev.runId]: null },
            );
        }
      })();
    }
    return () => {
      cancelled = true;
    };
  }, [expandedProjects, workflowEvents, roomsByProject, selectedProjectId]);

  // 换身份（账号切换/登录/导入配置）时清理所有“旧账号视角”的本地视图状态，
  // 再把数据面重置/重取交给数据 hook。只清 rooms/workflow 会残留旧房间、
  // 旧消息、旧项目选择和看板开合态。
  const handleIdentityReset = React.useCallback(() => {
    resetProjectOrgClientCaches();
    setActiveRoom(null);
    setMessages([]);
    messagesRef.current = [];
    setMessagesEnd("");
    setHasMore(false);
    setMessagesRoomId("");
    setSelectedProjectIdState("");
    mergeUiState({ selectedProject: "" });
    setSelectedTeamIdState("");
    mergeUiState({ selectedTeam: "" });
    setExpandedProjects({});
    setRoomsByProject({});
    setTaskBoardOpen(false);
    setWfOverviewOpen(false);
    setGlobalSearchOpen(false);
    setSelectedRunId("");
    setPendingOriginalId(null);
    setJumpToEventId(null);
    onLoginSuccess();
  }, [mergeUiState, onLoginSuccess]);

  // beta9.111（TOPO 要求「按左栏打开的项目/子项目/群区分内容与范围」）：
  // 打开项目群/任务房时按 room→project 归属自动选中所属项目，右栏拓扑
  // 随房间切换作用域；此前切房间不更新 selectedProjectId → 不同项目群
  // 显示同一张图。
  const openRoomScoped = React.useCallback(
    (rid: string): boolean => {
      const owner = roomProjectByRoom[rid];
      if (owner?.runId) setSelProject(owner.runId);
      return openRoom(rid);
    },
    [roomProjectByRoom, setSelProject, openRoom],
  );

  const quickBarVisible = useQuickBarVisible();
  const handleQuickBarSelect = React.useCallback(
    (key: string) => {
      const target = gateTopLevelTab(key, controllerCapabilities);
      setTab(target);
      scrollTabIntoView(target);
    },
    [controllerCapabilities, setTab, scrollTabIntoView],
  );

  // R2 显式跳转：跳转完成（定位高亮 / /context 兜底）→ 先释放 pending
  // 原消息（渲染窗口旁路关闭；下界已抬升，目标行不丢），再清跳转事件。
  const handleJumpHandledWrapped = React.useCallback(() => {
    finishPendingOriginalJump();
    handleJumpHandled();
  }, [finishPendingOriginalJump, handleJumpHandled]);

  // ── 语音导航执行器（Dashboard #425）：把 AT resolve 映射出的工作台意图落到
  // 现有页签/房间/筛选/搜索动作上。只导航/筛选/搜索/打开面板；绝不发送消息。
  // 返回 true=已处理；false=调用方（输入框）回落草稿，不丢识别结果。
  const handleVoiceRoomActionHandled = React.useCallback((id: number) => {
    setVoiceRoomAction((cur) => (cur && cur.id === id ? null : cur));
  }, []);

  const handleVoiceNavigation = React.useCallback(
    (intent: VoiceNavigationIntent): boolean => {
      const nextRoomAction = (
        scope: VoiceRoomAction["scope"],
        term?: string,
      ) => {
        voiceNavSeqRef.current += 1;
        setVoiceRoomAction({ id: voiceNavSeqRef.current, scope, term });
      };
      const openLatestRoom = (): boolean => {
        const recent = voiceRecentRoomsRef.current;
        const id = recent[recent.length - 1];
        if (!id || !rooms.some((r) => r.room_id === id)) return false;
        setTab("projects");
        return openRoom(id);
      };
      const openRoomByName = (target: string): boolean => {
        const found = findRoomByTarget(rooms, target);
        if (!found) {
          antd.message.warning(tr("未找到匹配的会话"));
          return true;
        }
        setTab("projects");
        openRoom(found.room_id);
        return true;
      };
      switch (intent.kind) {
        case "navigate": {
          if (intent.clearRoom) setActiveRoom(null);
          if (intent.manageSection) {
            // 语音 manageSection 用 main beta2 的 5 域键；beta9 信息架构没有
            // 独立「CRD 管理」域（CRD 编辑已并入团队设置/人员管理）→ 归团队域。
            const section =
              intent.manageSection === "crd" ? "team" : intent.manageSection;
            requestManageSection(
              intent.manageTeam
                ? { section, team: intent.manageTeam }
                : section,
            );
            return true;
          }
          if (intent.tab) {
            // 语音 intent 用 main 的 10-tab key（chat/workflow/artifacts/
            // knowledge/…）；beta9 起是 5-tab 信息架构（chat→项目、旧工作流/
            // 产物→项目右栏、知识库/模型/自检/配置→管理页域），统一走
            // navigateToTab 的旧 key→新 tab 迁移，不直接 setTab 未知 key。
            navigateToTab(intent.tab);
          }
          if (intent.wfView) setWfMem({ view: intent.wfView });
          if (intent.clearTaskFilter) setVoiceTaskFilter(null);
          if (intent.archivedRooms) setArchivedRoomsSignal((n) => n + 1);
          if (intent.inboxAttention) setAttentionSubTab(true);
          return !!intent.tab;
        }
        case "open_room": {
          if (intent.target) return openRoomByName(intent.target);
          if (!activeRoom) setTab("projects");
          return true;
        }
        case "filter_tasks": {
          // beta9：全局任务看板 = 首页入口打开的独立抽屉（不再有顶层
          // workflow tab）；筛选状态经受控 taskFilter 喂 WorkflowBoard。
          setTaskBoardOpen(true);
          setWfMem({ view: "board" });
          if (intent.filter === "reset") {
            setVoiceTaskFilter(null);
          } else {
            const status =
              intent.filter === "assignee" ? undefined : intent.filter;
            setVoiceTaskFilter({
              ...(status ? { status } : {}),
              ...(intent.assignee ? { assignee: intent.assignee } : {}),
            });
          }
          return true;
        }
        case "search_tasks": {
          setTaskBoardOpen(true);
          setWfMem({ view: "board" });
          setVoiceTaskFilter({ query: intent.query });
          return true;
        }
        case "search_files": {
          // 复用管理页一次性 section 深链：files 域 + 预填搜索词。
          requestManageSection({ section: "files", search: intent.query });
          return true;
        }
        case "search_messages": {
          const room = intent.room
            ? findRoomByTarget(rooms, intent.room)
            : activeRoom;
          if (intent.room && !room) {
            antd.message.warning(tr("未找到匹配的会话"));
          }
          if (room) {
            setTab("projects");
            if (room.room_id !== activeRoom?.room_id) openRoom(room.room_id);
            nextRoomAction("search", intent.query);
            return true;
          }
          // 无当前房间/房间未命中：全局消息搜索面板预填关键词。
          setGlobalSearchInitial(intent.query);
          setGlobalSearchOpen(true);
          return true;
        }
        case "task_view": {
          if (intent.current && !activeRoom) {
            antd.message.info(tr("请先打开一个任务会话"));
            return true;
          }
          setVoiceTaskFilter(intent.target ? { query: intent.target } : null);
          if (intent.view === "topology") {
            let runId = "";
            if (intent.current && activeRoom) {
              runId = roomProjectByRoom[activeRoom.room_id]?.runId || "";
            }
            if (!runId && intent.target) {
              const wanted = normalizeVoiceText(intent.target);
              const matched = workflowEvents.find((ev) => {
                const title = normalizeVoiceText(ev.title);
                return (
                  title === wanted ||
                  title.includes(wanted) ||
                  normalizeVoiceText(ev.runId) === wanted
                );
              });
              runId = matched?.runId || "";
            }
            if (runId) {
              // beta9：拓扑 = 项目页右栏「工作流」（项目作用域）——选中项目
              // 并打开右栏；未命中项目时回退首页「工作流总图」抽屉。
              setSelProject(runId);
              setRightTab("workflow");
              setRailOpen(true);
              setTab("projects");
              scrollTabIntoView("projects");
            } else {
              setWfOverviewOpen(true);
            }
          } else {
            setTaskBoardOpen(true);
            setWfMem({ view: "board" });
          }
          return true;
        }
        case "artifacts": {
          // beta9：全局产物管理 = 管理页「产物管理」全页域（不再有顶层
          // artifacts tab）；项目作用域产物在项目页右栏。
          requestManageSection("artifacts");
          if (intent.target) {
            antd.message.info(tr("产物页暂不支持按任务筛选，已展示全部产物"));
          }
          return true;
        }
        case "locate": {
          switch (intent.scope) {
            case "back": {
              if (activeRoom && tab === "projects") {
                setActiveRoom(null);
                return true;
              }
              if (tab !== "home") {
                setTab("home");
                scrollTabIntoView("home");
              }
              return true;
            }
            case "new_chat": {
              setTab("projects");
              setActiveRoom(null);
              return true;
            }
            case "main_chat": {
              setTab("projects");
              scrollTabIntoView("projects");
              return true;
            }
            case "recent_chat": {
              if (openLatestRoom()) return true;
              setTab("projects");
              return true;
            }
            case "previous_chat": {
              const prev = previousRoomId(
                voiceRecentRoomsRef.current,
                activeRoom?.room_id,
              );
              if (prev && rooms.some((r) => r.room_id === prev)) {
                setTab("projects");
                openRoom(prev);
                return true;
              }
              setTab("projects");
              return true;
            }
            case "first_unread": {
              const unread = findFirstUnreadRoom(rooms);
              if (unread) {
                setTab("projects");
                openRoom(unread.room_id);
                return true;
              }
              antd.message.info(tr("没有未读会话"));
              return true;
            }
            case "latest_message":
            case "latest_reply":
            case "members": {
              if (!activeRoom) return false;
              setTab("projects");
              nextRoomAction(
                intent.scope === "members" ? "members" : "latest_message",
              );
              return true;
            }
            case "attach":
              // 输入框本地处理（打开引用选择器）；此处不接手。
              return false;
          }
          return false;
        }
        // clarify 由输入框给中性提示；unsupported/ignore 由输入框回落草稿。
        default:
          return false;
      }
    },
    [
      activeRoom,
      navigateToTab,
      openRoom,
      requestManageSection,
      roomProjectByRoom,
      rooms,
      scrollTabIntoView,
      setActiveRoom,
      setAttentionSubTab,
      setGlobalSearchOpen,
      setRailOpen,
      setRightTab,
      setSelProject,
      setTab,
      setTaskBoardOpen,
      setWfMem,
      setWfOverviewOpen,
      tab,
      workflowEvents,
      tr,
    ],
  );

  // Controller token 验证成功（token 门弹窗）→ 能力/配置双刷新：
  // admin/tokenRequired 立即翻转，管理员面板无需等下一次轮询。
  const handleControllerAuthVerified = React.useCallback(() => {
    void refreshControllerAuth();
    handleConfigChange();
  }, [refreshControllerAuth, handleConfigChange]);

  // 点 Tab 即刷新（用户要求，所有 top tab）：rc-tabs 内容挂载后保活不卸载，
  // 切回不会自动重取——这里按 tab 显式触发对应数据刷新。
  // 首次运行（prev===""，=挂载/恢复的初始 tab，
  // tab 是持久化的——上次停在「团队管理」则首开即 team）也触发该 tab 的数据刷新。
  // 旧版 prev==="" 早退 = 持久化首开 team tab 时 admin 取数零触发（首屏只显拓扑
  // 的根因之二；isAdmin 翻转 effect 兜底能力就绪，本处兜底首访意图）。
  const prevTabRef = React.useRef("");
  // boolean prop `active={tab === "team"}` 每次切 tab 翻转 → 整树
  // 重渲落进切换帧（实测无 fetch 的 →管理 切换帧 61ms）；ref 身份
  // 恒定 → React.memo(ManagePage) 命中，切 tab 零重渲。
  // （teamActiveRef 已提前声明在 hook 调用之前，供数据层门控 spawns。）
  React.useEffect(() => {
    const prev = prevTabRef.current;
    prevTabRef.current = tab;
    if (prev === tab) return;
    switch (tab) {
      case "home":
        // 静默刷新（切 tab/自动刷新不闪页——rc-tabs 保活有旧数据在屏）
        void refreshRooms(true);
        void refreshConfig();
        void refreshWorkflow(true, true);
        void refreshTree(true);
        break;
      case "projects":
        // 项目页 = 会话 + 工作流/产物三栏（原 chat/workflow/artifacts 三 tab 合并）。
        void refreshRooms(true);
        if (activeRoom) void refreshMessages(activeRoom, true);
        void refreshWorkflow(true, true);
        break;
      case "inbox":
        setNotifyTick((n) => n + 1);
        break;
      case "team": {
        // 管理页（原 team/knowledge/selfcheck/models/settings 五 tab 合并）。
        // force 改 stale-first——30s 内免 force
        // （前端 15s TTL + 后端 60s 缓存已足够新），避免每次切 tab 全量
        // 回源；超过 30s 才强制取最新。
        const forceNow = Date.now() - lastTeamForceAtRef.current > 30000;
        if (forceNow) lastTeamForceAtRef.current = Date.now();
        void refreshTree(true, forceNow);
        void refreshAdmin(true);
        break;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // P0-5：管理页临时入口行切域 → 各域各自刷新（原各 tab 激活刷新语义保留）。
  React.useEffect(() => {
    if (tab !== "team") return;
    if (manageSection === "knowledge") setKnowledgeTick((n) => n + 1);
    else void refreshConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manageSection, tab]);

  // 记忆的管理域=models 但当前非管理员（config/能力已就绪）→ 回团队域。
  // config ready 前不判——管理员配置异步窗口内 isAdmin 短暂为 false，不能误踢。
  React.useEffect(() => {
    if (manageSection === "models" && !isAdmin && configLoadState === "ready") {
      setManageSection("team");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manageSection, isAdmin, configLoadState]);

  // 能力门控的持久化域：知识库 / 外部 Agent 在旧 Controller 上不存在。
  // 深层只改 state 不够（rc-tabs 保活），同时把持久化记忆改回兼容的团队域。
  React.useEffect(() => {
    if (
      isManageSectionHiddenByCapabilities(manageSection, controllerCapabilities)
    ) {
      setManageSection("team");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manageSection, controllerCapabilities, setManageSection]);

  // 「接入/纳管」是 .290 新入口：Controller 无外部 Agent 路由时 tab 隐藏，
  // 持久化的 join tab / 深链自动落回首页（不出现空内容区）。
  React.useEffect(() => {
    const target = gateTopLevelTab(tab, controllerCapabilities);
    if (target !== tab) setTab(target);
  }, [tab, controllerCapabilities, setTab]);

  // P6：聊天双元素提取（宽/窄屏两分支共用一份 JSX——props 长，禁止复制）。
  // 17.6：key=room_id——per-room 隔离锚：换房即整树 remount，房内状态
  // （贴底/锚定/话题/窗口/fileRefs 等）随房重建（开群即置底、话题面板
  // 不跨房残留）；draft 已有 per-room localStorage 持久化
  // （room-draft:${room_id}），无回归。
  // 17.6 补刀：minWindowTops 按房打标（同 messages 原则——跨房值不同房消费）：
  // remount 首渲染父侧 state 尚是旧房值（reset 在 C1 父 layout 才落地），
  // 子侧棘轮单向（只升不降）→ 不打标会永久抬高新房渲染窗（windowLimit）。
  // L1 admin 或 L2 human：管理面写入口（团队/Worker 头像；Controller 仍按
  // 团队归属/档位校验）。与 9.549 起的头像编辑入口同权。
  const canManage =
    !!isAdmin ||
    (controllerAuth?.state === "matrix_scoped" &&
      (controllerAuth.permissionLevel ?? 3) <= 2);
  const chatMinWindowTops = scopedMinWindowTops(
    messagesRoomId,
    activeRoom?.room_id,
    minWindowTops,
  );
  // 当前房间是否任务房（右栏/巡检/归档按任务房语义）：项目 taskDetails 或
  // 项目 rooms 端点标记 kind=task 命中即真（与 ProjectRoomsColumn 同一权威）。
  const activeRoomIsTaskRoom = React.useMemo(() => {
    if (!activeRoom) return false;
    const id = normalizeRoomId(activeRoom.room_id);
    if (!id) return false;
    for (const ev of workflowEvents) {
      for (const td of ev.taskDetails ?? []) {
        if (normalizeRoomId(td.room_id) === id) return true;
      }
      const rooms = roomsByProject[ev.runId]?.rooms ?? [];
      for (const rm of rooms) {
        if (rm.kind === "task" && normalizeRoomId(rm.room_id) === id) {
          return true;
        }
      }
    }
    return false;
  }, [activeRoom, workflowEvents, roomsByProject]);
  // 助手独立会话目录（#421）：仅人类 Matrix 身份 + Manager/团队 Leader 1:1
  // 房间才识别 scope；目录 403/404/409 → 入口隐藏，网络/5xx → 抽屉内中性提示。
  // 入口 = 聊天标题栏「独立会话」/窄屏 ⋯ 菜单；抽屉在页面尾部顶层挂载。
  const assistantScope = React.useMemo(() => {
    if (
      controllerAuth &&
      controllerAuth.state !== "matrix_l1" &&
      controllerAuth.state !== "matrix_scoped"
    ) {
      return null;
    }
    return resolveAssistantScope({
      room: activeRoom,
      userId: config?.matrix?.user_id,
      managerNamesByMxid: memberManagerNames,
      teams: workerTree,
    });
  }, [activeRoom, controllerAuth, config?.matrix?.user_id, memberManagerNames, workerTree]);
  const assistantTopics = useAssistantTopicsDirectory(assistantScope, {
    onOpenRoom: handleGotoRoom,
  });
  const assistantTopicsVisible = isAssistantTopicsVisible(assistantTopics.state);
  const assistantTopicsLabel = assistantScope
    ? assistantScopeLabel(assistantScope)
    : undefined;
  React.useEffect(() => {
    if (tab !== "chat") assistantTopics.store.closeDrawer();
  }, [tab, assistantTopics.store]);
  const chatRoomEl = activeRoom ? (
    <RoomChat
      key={activeRoom.room_id}
      room={activeRoom}
      messages={messages}
      liveWorkflows={liveWorkflows}
      loading={messagesLoading}
      sending={sending}
      hasMore={hasMore}
      onLoadOriginal={loadOriginal}
      pendingOriginal={pendingOriginalId}
      minWindowTops={chatMinWindowTops}
      user_id={config?.matrix?.user_id}
      errorNote={
        roomError === "not_found"
          ? tr("该房间历史暂时无法加载——可能是房间已失效，也可能是权限或服务端问题。可返回聊天页换其他房间。")
          : messagesFromCache
            ? tr("显示的是本地缓存——网络消息暂未更新")
            : ""
      }
 // 回调 prop 全部改用上方稳定化
      // useCallback 引用（内联箭头每次渲染新引用会击穿 RoomChat memo）。
      onSend={handleSend}
      onSendApproval={handleSendApproval}
      onSendAddressed={handleSendAddressed}
      taskRoom={activeRoomIsTaskRoom}
      secureInputEnabled={
        controllerAuth?.state === "matrix_l1" &&
        isManagerCredentialRoom(
          activeRoom,
          adminData?.managers,
          config?.matrix?.user_id,
        )
      }
      onSendFiles={handleSendFiles}
      onSendEdit={handleSendEdit}
      onRedact={handleRedact}
      onRetryFailed={handleRetryFailed}
      onRemoveFailed={handleRemoveFailed}
      onLeaveRoom={handleLeaveRoom}
      onRoomArchived={handleRoomArchived}
      onRenameRoom={handleRenameRoom}
      muted={activeRoom ? mutedRooms.includes(activeRoom.room_id) : false}
      onToggleMute={handleToggleMute}
      onReact={handleReact}
      onThreadPanelLayout={onThreadPanelLayout}
      onDm={handleDmStable}
      headerPrefix={chatListToggleBtn}
      onBack={handleChatBack}
      onNewTask={noopStable}
      onOpenWorkerChats={handleOpenWorkerChats}
      onLoadMore={loadMore}
      loadingMore={loadingMore}
      onPoll={pollMessages}
      jumpToEventId={jumpToEventId}
      onJumpHandled={handleJumpHandledWrapped}
      memberRoles={memberRoles}
      memberWorkerNames={memberWorkerNames}
      memberManagerNames={memberManagerNames}
      workerBadge={
        activeRoom ? workerBadgeMap[activeRoom.room_id] : undefined
      }
      sessionState={
        activeRoom ? workerSessionStates.byRoom[activeRoom.room_id] : undefined
      }
      workerMxids={workerSessionStates.workerMxids}
      workerSessionByMxid={workerSessionStates.byMxid}
      workers={adminWorkers}
      activityProject={
        activeRoom ? roomProjectByRoom[activeRoom.room_id] ?? null : null
      }
      onOpenProject={openProject}
      onWorkflowIntervened={handleWfIntervened}
      onOpenProjectFiles={openProjectFiles}
      attentionPending={attention?.deployed ? attentionPending : undefined}
      onOpenRoomAttention={handleOpenRoomAttention}
      rooms={rooms}
      teams={workerTree}
      canEditTeamAvatars={canManage}
      onSwitchRoom={openRoom}
      assistantTopicsAvailable={assistantTopicsVisible}
      onOpenAssistantTopics={assistantTopics.store.openDrawer}
      onVoiceNavigation={handleVoiceNavigation}
      voiceRoomAction={voiceRoomAction}
      onVoiceRoomActionHandled={handleVoiceRoomActionHandled}
    />
  ) : null;

  // beta9.28：未选中项目时 col2 = 团队级房间（TeamRoomsPanel）——按团队
  // 归属过滤 + 群/DM 分类，不再把 agentteams-matrix 全量房间直接摊开
  //（用户：不选择项目就看到所有房间 = 归属关系错）。
  // beta9.542 起：无论是否已有项目，未选项目时都保留团队级房间作为入口
  //（团队级群/DM 无项目归属，若只靠「选中项目」的 col2 就无处可见）。
  // 邀请归属（用户硬规则：未归属邀请不得出现）：可见 = 已归属项目房间
  // 或初始团队群（team.room_id）；其余隐藏并只上报计数。索引与
  // TeamRoomsPanel / 房间列表同一套写入端权威源，不做名称推断。
  const inviteAttribution = React.useMemo(() => {
    // 回填后的 res.project_rooms 绑定只出现在权威 /rooms 读面，workflow
    // 快照不会跟着变——把已取到的 /rooms 响应叠加进索引，避免刚回填的
    // 项目房间邀请被误判未归属。
    const extraRooms: Array<{
      runId: string;
      title: string;
      teamId?: string;
      kind: string;
      roomId: string;
    }> = [];
    for (const ev of workflowEvents) {
      const data = roomsByProject[ev.runId];
      if (!data) continue;
      for (const rm of data.rooms) {
        extraRooms.push({
          runId: ev.runId,
          title: ev.title || ev.runId,
          ...(ev.team_id ? { teamId: ev.team_id } : {}),
          kind: rm.kind,
          roomId: rm.room_id,
        });
      }
    }
    const pidx = extendProjectRoomIndex(
      buildProjectRoomIndex(workflowEvents),
      extraRooms,
    );
    const tidx = buildTeamRoomIndex(workerTree);
    return splitInvites(invites, pidx, tidx);
  }, [invites, workflowEvents, workerTree, roomsByProject]);
  // beta9.542：未选项目时始终给出「团队级房间」面板（按团队分组 + 群/DM 分类），
  // 不再因「已有项目」退回占位文案——否则新拉的团队级群/DM 无项目归属就无处可见
  // （用户：顶层改为项目后，新拉的群和 DM 找不到了）。面板本身只渲染能归属到
  // 团队的房间（来源未知仍过滤），不回到「全量房间摊开」。
  const teamRoomsEl = (
    <TeamRoomsPanel
      rooms={rooms}
      projects={workflowEvents}
      teams={workerTree}
      invites={invites}
      loading={roomsLoading}
      // AgentTeams 1.3.1 /task-rooms/archived：归档信号 + 任务房归档对话框
      // （从 main beta2 的 TeamOverview 移植到旧分支项目中心的团队级房间列表）。
      attentionPendingByRoom={
        attention?.deployed ? attentionPendingByRoom : undefined
      }
 // 回调 prop 稳定化（同 RoomChat）。
      onOpenRoom={openRoom}
      onJoinRoom={handleJoinRoom}
      onRefresh={handleRoomsRefresh}
      onRoomsRefreshForce={handleRoomsRefreshForce}
      onInviteSettled={handleInviteSettled}
      onMarkAllRead={handleMarkAllRead}
      markingAllRead={markingAllRead}
      archivedRoomsSignal={archivedRoomsSignal}
    />
  );
  // P0-5 / beta1.5：项目页窗口壳——左=两列（col1 项目列表 / col2 选中项目的
  // 群列表；未选中项目时 col2 = 团队级房间——beta9.28 起不复用全量会话
  // 列表）、中=聊天、右=工作流/产物。
  // 窄屏 <768 = 单窗 back-stack（项目列表 → 项目群 → 聊天）。
  // 未选房间的中栏占位（原 chat tab 占位页原样搬入）。
  const chatPlaceholderEl = (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        color: t.textSecondary,
      }}
    >
      <span style={{ display: "inline-flex" }}><MessageIcon size={34} /></span>
      <div style={{ fontSize: 13 }}>
        {chatListHidden
          ? tr("项目/群列表已隐藏——点左上角 ☰ 显示")
          : tr("选择左侧房间开始聊天")}
      </div>
    </div>
  );
  // 阶段 1：项目概览（主区）——选中项目才渲染；未选中 → null（中栏落回聊天/占位）。
  const projectEventsAll = React.useMemo(
    () => mergeRegistryProjects(workflowEvents, projectRegistry),
    [workflowEvents, projectRegistry],
  );
  const selectedProjectEv = React.useMemo(
    () =>
      projectEventsAll.find((ev) => ev.runId === selectedProjectId) ?? null,
    [projectEventsAll, selectedProjectId],
  );
  // 项目成员弹窗上下文：身份候选（Controller 名称 / Matrix 账号 / 同账号
  // Human CR 名）与可选的人员/团队候选。人员列表在 L2 下为空（L1-only），
  // 弹窗会退化为自由输入 principal；后端始终是权限权威。
  const projectMembersContext = React.useMemo<ProjectMembershipContext>(
    () => ({
      isAdmin,
      principalCandidates: projectAclPrincipalCandidates({
        controllerAuthName: controllerAuth?.name,
        matrixUserId: config?.matrix?.user_id,
        humans: adminData?.humans,
      }),
      humans: (adminData?.humans ?? []).map((human) => ({
        name: human.name,
        ...(human.displayName ? { displayName: human.displayName } : {}),
      })),
      teams: (adminData?.teams ?? []).map((team) => ({
        name: team.name,
        ...(team.teamName ? { displayName: team.teamName } : {}),
      })),
    }),
    [isAdmin, controllerAuth?.name, config?.matrix?.user_id, adminData],
  );
  // beta9.19 F4：房间作用域 = 「点开哪个项目/子项目/群就显示哪部分的工作流」。
  // 自动作用域：项目页打开属于当前项目的房间（activeRoom ∈ 项目房间集）→
  // 工作流右栏自动切到该房间的工作流部分。房间集 = 权威 /rooms 列表
  // （kind=project/source/task）∪ 快照字段（projectRoomId=项目群房 /
  // room_id=发起房）；非项目房间（普通团队会话等）→ scope undefined =
  // 项目作用域行为不变（不装作用域，避免误裁）。
  const scopeRoom = React.useMemo(() => {
    if (!activeRoom || !selectedProjectEv) return undefined;
    const aid = normalizeRoomId(activeRoom.room_id);
    if (!aid) return undefined;
    const ev = selectedProjectEv;
    const name = activeRoom.name || activeRoom.room_id;
    const projN = normalizeRoomId(ev.projectRoomId || "");
    const srcN = normalizeRoomId(ev.room_id || "");
    if (projN === aid) return { id: ev.projectRoomId || aid, name };
    if (srcN === aid) return { id: ev.room_id || aid, name };
    const auth = roomsByProject[ev.runId]?.rooms ?? [];
    const hit = auth.find((r) => normalizeRoomId(r.room_id) === aid);
    if (hit) return { id: hit.room_id, name };
    return undefined;
  }, [activeRoom, selectedProjectEv, roomsByProject]);
  // beta9.17 UI 层级改造：项目页右栏「工作流」= **当前项目**的工作流（项目作用域；
  // 数据来自全局快照 workflowEvents[runId]，零额外请求）。beta9.21：全局看板
  // 与工作流彻底分离（用户指令 2026-11-24：「看板的单独一个，和工作流不是一回事，
  // 不该放一起」）——右栏不再提供任何看板入口（beta9.20 残留的「打开全局看板」
  // 按钮移除）；任务看板唯一入口 = 首页快捷操作行「任务看板」按钮（独立页）。
  // 右栏「工作流」：选中项目走去掉项目根的 AggregateTopology，团队 scope 走完整聚合图；
  // 点项目/群走打开回调；任务看板入口仍只在首页快捷操作行。
  const workflowRailEl = (
    <ProjectWorkflowPanel
      project={selectedProjectEv}
      events={workflowEvents}
      scopeRoomId={scopeRoom?.id}
      scopeRoomName={scopeRoom?.name}
      teamScopeId={selectedTeamId || undefined}
      projectRooms={
        selectedProjectEv ? roomsByProject[selectedProjectEv.runId] : undefined
      }
      onOpenProject={openProject}
      onGotoRoom={handleGotoRoom}
      onOpenArtifacts={(locator) => {
        setArtifactsFocus({ wsId: locator.wsId, path: locator.path });
        setRightTab("artifacts");
        setRailOpen(true);
      }}
    />
  );
  // beta9.33：右栏「产物」= 左栏选中项目作用域（全项目+MFGraph 总面 =
  // 管理页「产物管理」域；未选项目 = 诚实空态，不再把全局面板塞进窄右栏）。
  // beta9.35 F-R1（v2）：projectRooms = 权威 /rooms 端点响应（选中即取，15s
  // 缓存）→ Artifacts 房间组 = 项目权威房间 ∩ 账号已加入房间。
  const artifactsRailEl = selectedProjectEv ? (
    <Artifacts
      rooms={rooms}
      project={selectedProjectEv}
      focus={artifactsFocus}
      projectRooms={
        roomsByProject[selectedProjectEv.runId] !== undefined
          ? roomsByProject[selectedProjectEv.runId]
          : undefined
      }
    />
  ) : (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        minHeight: 160,
        padding: 16,
        textAlign: "center",
        gap: 10,
      }}
    >
      <PackageIcon size={26} style={{ color: t.textSecondary, opacity: 0.45 }} />
      <antd.Typography.Text style={{ fontSize: 12.5, color: t.textSecondary }}>
        {tr("选中左侧项目后，这里显示该项目的产物")}
      </antd.Typography.Text>
    </div>
  );
  // 右栏「历史」= 当前项目的快照历史（对象存储干预快照，旧代际项目）与
  // 任务转换事件（服务域项目）。面板只在切到「历史」tab 时挂载，打开即回源，
  // 未选中项目 = 诚实空态（面板内处理）。
  const historyRailEl = <ProjectHistoryPanel project={selectedProjectEv} />;
  // beta9.17：看板 = 独立顶层视图（所有项目与任务 = 全局 WorkflowBoard 全宽渲染，
  // 看板/拓扑双视图 + 项目轨；此前塞在项目页右栏的全局板移到这里）。
  const boardTabChildren = (
    <div style={{ height: "100%", minHeight: 0, padding: 8, boxSizing: "border-box" }}>
      <WorkflowBoard
        events={workflowEvents}
        loading={workflowLoading}
        onRefresh={handleWfRefresh}
        highlightRunId={selectedRunId}
        source={workflowSource}
        failReason={workflowFailReason}
        failDetail={workflowFailDetail}
        view="board"
        onViewChange={handleWfViewChange}
        topoRun={wfMem.topoRun}
        onTopoRunChange={handleWfTopoRunChange}
        onGotoRoom={handleGotoRoom}
        taskFilter={voiceTaskFilter}
        onTaskFilterChange={setVoiceTaskFilter}
        l2Scoped={controllerAuth?.state === "matrix_scoped"}
      />
    </div>
  );
  const projectOverviewEl = selectedProjectEv ? (
    <ProjectOverview
      project={selectedProjectEv}
      rooms={rooms}
      roomsData={
        selectedProjectId in roomsByProject
          ? roomsByProject[selectedProjectId]
          : undefined
      }
      onBack={() => setSelProject("")}
      onOpenRoom={(rid) => {
        void openRoomScoped(rid);
      }}
      onOpenMembers={() => setProjectMembersOpen(true)}
      onOpenHistory={() => {
        setRightTab("history");
        setRailOpen(true);
      }}
      onJoinRoom={handleJoinRoom}
    />
  ) : null;
  // 阶段 1：项目页左栏——上=项目树（一级=项目，展开见该项目 rooms），
  // 下=项目房间/团队级房间（beta9.28：未选择项目时不再展示全量会话列表）。
  // Chat 团队分组头的「更换团队头像」入口与 Manage 的团队头像入口同权：
  // L1 admin，或 L2 human（团队归属由 Controller 在写时校验）。
  const canEditTeamAvatars =
    !!isAdmin ||
    (controllerAuth?.state === "matrix_scoped" &&
      (controllerAuth.permissionLevel ?? 3) <= 2);
  const projectSidebarEl = (
    <ProjectSidebar
      projects={workflowEvents}
      registryProjects={projectRegistry}
      loading={workflowLoading}
      rooms={rooms}
      selectedProjectId={selectedProjectId}
      expanded={expandedProjects}
      onToggleExpand={toggleExpandProject}
      onSelectProject={(rid) => {
        setSelProject(rid);
      }}
      onClearSelection={() => setSelProject("")}
      selectedTeamId={selectedTeamId}
      onSelectTeam={setSelectedTeam}
      onOpenRoom={(rid) => {
        void openRoomScoped(rid);
      }}
      onJoinRoom={handleJoinRoom}
      roomsByProject={roomsByProject}
      managers={adminData?.managers}
      onDm={handleDmStable}
      teams={workerTree}
      onRailTabChange={setCol1Tab}
      canEditTeamAvatars={canEditTeamAvatars}
      canEditManagerAvatars={isAdmin}
    >
      {teamRoomsEl}
    </ProjectSidebar>
  );
  const projectTabChildren = (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      {/* beta9.19 F1：L2 身份（controllerAuth.state === "matrix_scoped"）=
          权限契约的设计内结果（ACL-CROSS-VALIDATION.md L157/L238：L1/L2/L3
          是身份/能力属性；L2 在 accessibleTeams 内可用团队面，项目/任务面
          属 L1 平台身份契约）→ 中性 info 提示，非故障，不劝操作（配 admin
          token = 换身份，不是 L2 用法）。其他 state（invalid/unreachable/
          legacy 无 token/none）= 真故障，保留红 error；controllerAuth 未加载
          （null）= 临时态，保留红 Alert，加载后自纠正。 */}
      {workflowFailReason === "auth" ? (
        controllerAuth?.state === "matrix_scoped" ? (
          <antd.Alert
            type="info"
            showIcon
            style={{ margin: "8px 8px 0", flexShrink: 0 }}
            message={tr("当前身份为团队级（L2）")}
            description={tr("项目/任务面属于 L1 平台身份的权限契约，本身份下不可用（设计内行为，非故障）。团队级身份可使用团队面：团队 / Worker / 团队技能。")}
          />
        ) : (
          <antd.Alert
            type="error"
            showIcon
            style={{ margin: "8px 8px 0", flexShrink: 0 }}
            message={tr("项目列表获取失败（401/403 权限不足）")}
            description={tr("当前身份的 Matrix 账号没有项目/任务面读取权限。可在工作台「管理 → 配置」中配置 Controller 管理员 token（L1 身份），或更换有权限的身份后重试。")}
          />
        )
      ) : null}
      <div style={{ flex: "1 1 auto", minHeight: 0 }}>
    <ProjectWorkspace
      left={projectSidebarEl}
      center={chatRoomEl ?? projectOverviewEl}
      placeholder={chatPlaceholderEl}
      workflow={workflowRailEl}
      artifacts={artifactsRailEl}
      history={historyRailEl}
      onOpenMembers={
        selectedProjectEv ? () => setProjectMembersOpen(true) : undefined
      }
      rightTab={rightTab}
      onRightTabChange={setRightTab}
      railOpen={railOpen && col1Tab === "projects"}
      onRailOpenChange={setRailOpen}
      selectedProjectNode={
        selectedProjectEv ? (
          <ProjectRoomsColumn
            project={selectedProjectEv}
            rooms={rooms}
            data={
              selectedProjectId in roomsByProject
                ? roomsByProject[selectedProjectId]
                : undefined
            }
            onOpenRoom={(rid) => {
              void openRoom(rid);
            }}
            onJoinRoom={handleJoinRoom}
            onBackToAll={() => setSelProject("")}
          />
        ) : null
      }
      leftHidden={chatListHidden}
      leftWidth={projSplitW}
      onStartLeftDrag={startProjSplitDrag}
      leftColRef={leftColRef}
      railWidth={railW}
      onStartRailDrag={startRailSplitDrag}
      railColRef={railColRef}
      onRailWidthChange={setRailWPersist}
      leftToggle={chatListToggleBtn}
      onHideLeft={() => setChatListHiddenPersist(true)}
    />
      </div>
    </div>
  );

  // P0-B item4：管理页正式并入 ManageRail（团队/人员/文件/集群
  // + 知识库/模型/自检/配置全页域）——原「临时入口行」删除，恒 ManagePage。
  // 模型域仅管理员（ManageRail 行级门控 + ManagePage/WorkbenchPage 双守卫
  // 回退团队域）；知识库域切域刷新走上方 knowledgeTick 副作用。
  const teamTabChildren = (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <div style={{ flex: "1 1 auto", minHeight: 0 }}>
        <ManagePage
          teams={workerTree}
          admin={adminData}
          treeLoading={spawnLoading}
          adminLoading={adminLoading}
          adminFailCount={adminFailCount}
          onRefreshTree={refreshTree}
          onRefreshAdmin={refreshAdmin}
          onDm={handleDmStable}
          onOpenSettings={gotoSettings}
          hasToken={isAdmin}
          authReady={authReady}
          activeRef={teamActiveRef}
          treeSource={treeSource}
          workerSessionByName={workerSessionStates.byName}
          myUserId={config?.matrix?.user_id || ""}
          l1TokenMode={isAdmin && !config?.admin_username}
          rooms={rooms}
          attentionPendingByRoom={
            attention?.deployed ? attentionPendingByRoom : undefined
          }
          dashboardUrl={config?.dashboard_url || ""}
          sectionRequest={manageSectionReq}
          onSectionRequestConsumed={clearManageSectionReq}
          initialSection={manageSection}
          onSectionChange={handleManageSectionChange}
          isAdmin={isAdmin}
          controllerAuth={controllerAuth}
          controllerCapabilities={controllerCapabilities}
          renderKnowledge={() => (
            <KnowledgeBase refreshTick={knowledgeTick} l2={!isAdmin} />
          )}
          renderSkills={() => <SkillCenter l2={!isAdmin} />}
          renderModels={() => <ModelsTab />}
          renderSelfCheck={() => (
            <SelfCheckTab config={config} layout={selfCheckLayout} />
          )}
          renderSettings={() => (
            <SettingsTab
              onLoginSuccess={handleIdentityReset}
              config={config}
              configLoadState={configLoadState}
              onRetryConfig={handleConfigRetry}
              onConfigChange={handleConfigChange}
              chatForceWide={chatForceWide}
              onChatForceWideChange={setChatForceWidePersist}
              sseState={sseState}
            />
          )}
        />
      </div>
    </div>
  );

  // 顶栏 5 tab 标签（首页/项目/管理/接入纳管/通知）；接入/纳管面向本机
  // QwenPaw 助手，不是人类 L1/L2 登录入口。窄屏下 tab 栏可横向滚动。
  const tabLabel = (
    Icon: React.ComponentType<{ size?: number }>,
    label: string,
  ) => (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: narrow ? 4 : 6,
      }}
    >
      <Icon size={narrow ? 14 : 15} /> {label}
    </span>
  );

  return (
    <antd.ConfigProvider theme={themeCfg}>
    <WbViewportProvider value={vpValue}>
    <main
      ref={mainRef}
      className="wb-main"
      style={{
        // 容器相对高度（Element 模型）——shellH 实测：
        // ① iframe 宿主=iframe 视口 ② 定高父容器（OS 窗口 .content）=父
        // clientHeight ③ 不定高回退旧经验值 calc(100vh-64px)（经典页面：
        // 宿主 header 56px + 8px 边距，见宿主 layouts/index.module.less
        // .sider）。12.x 的纯 vh 经验值在 OS 窗口小于屏幕时溢出 → 整页滚。
        height: shellH != null ? `${shellH}px` : "calc(100vh - 64px)",
 // // 去掉 1160 硬上限——16:9 全屏两侧各 ~380px 留空。全宽自适应：
        // 内容随窗口伸缩（表格/网格自行 minmax(0,1fr) 收放）。
        width: "100%",
        padding: "12px 20px 16px",
        display: "flex",
        flexDirection: "column",
        gap: 12,
        boxSizing: "border-box",
        overflow: "hidden",
      }}
    >
 {/* 竖屏窄视口优化（团队管理竖屏用有点宽）——inline style
 无媒体查询能力，scoped CSS 注入；700px 断点=竖屏手机/窄窗。 */}
      <style>{WB_MAIN_CSS}</style>
      <header
        style={{
          flex: "0 0 auto",
          display: "flex",
          alignItems: "center",
          gap: 12,
          // 竖屏 header 降高：去标题省一行 + paddingBottom 10→6。
          // header 不隐藏——全屏手机挖孔摄像头会遮挡下方 tab 按钮，header 是安全缓冲。
          paddingBottom: narrow ? 6 : 10,
          borderBottom: `1px solid ${t.border}`,
        }}
      >
        {/* AgentTeams logo（左端）——竖屏 28→24。右边是头像昵称（flex:1 推开）。
    main 容器 20px L/R padding=圆角屏安全边距，别删。 */}
        <img
          src={LOGO_URL}
          width={narrow ? 24 : 28}
          height={narrow ? 24 : 28}
          alt="AgentTeams"
          style={{ display: "block", flexShrink: 0 }}
        />
        <div style={{ minWidth: 0 }}>
          {/* 竖屏：标题缩到 16px 一行（level3=24px 在手机上过高）+ 隐藏描述行
    （「多团队工作台（聊天/工作流/…）」与下方 tab 栏重复，版本在配置页可见）
    ——整块从约 3 行压到 1 行，省下约 200px 竖向空间。宽屏保持原样。 */}
          {/* 竖屏隐藏「AgentTeams 团队工作台」标题——logo 已代表品牌，
    标题省一行竖向空间；宽屏保留。div 在竖屏变空（版本行本就 !narrow），无害。 */}
          {!narrow && (
            <antd.Typography.Title
              level={3}
              style={{
                margin: 0,
                whiteSpace: "nowrap",
              }}
            >
              {tr("AT工作台")}
            </antd.Typography.Title>
          )}
          {!narrow && (
            <WbTooltip
              title={
                connectorVersion && connectorVersion !== buildVersion
                  ? tr("前端 {f} · 连接器 {b}", {
                      f: buildVersion,
                      b: connectorVersion,
                    })
                  : tr("插件版本 {v}", { v: pluginVersion })
              }
            >
              {/* 0.5.2-beta7.4：版本行可点击 → 更新日志 Modal（用户裁决
        「workbench beta 可见 CHANGELOG」；此前 UI 零引用 CHANGELOG） */}
              <antd.Typography.Text
                type="secondary"
                style={{ fontSize: 12, cursor: "pointer" }}
                onClick={() => setChangelogOpen(true)}
              >
                v{pluginVersion} —— {tr("多团队工作台（首页/项目/管理/通知）")}
              </antd.Typography.Text>
            </WbTooltip>
          )}
        </div>
        {/* 0.5.2-beta7.4：更新日志 Modal——内容 = 构建期嵌入的仓库根
    CHANGELOG.md 原文（MdText 零依赖渲染，maxLength 放开禁折叠）。 */}
        <antd.Modal
          open={changelogOpen}
          title={tr("更新日志")}
          footer={null}
          width={760}
          onCancel={() => setChangelogOpen(false)}
        >
          <div style={{ maxHeight: "62vh", overflowY: "auto", paddingRight: 8 }}>
            <MdText text={lang === "en" ? changelogEnRaw : changelogRaw} maxLength={700000} />
          </div>
        </antd.Modal>
        <div style={{ flex: 1 }} />
        {/* 全局命令面板入口（反向对齐 dashboard R1：顶栏搜索框 + ⌘K）。
    CommandPalette 挂在页面尾部（顶层一次），此处只做打开触发器。 */}
        {quickBarVisible && tab === "projects" ? (
          <WbTooltip
            title={
              railOpen
                ? tr("隐藏项目右栏（工作流/产物/历史）")
                : tr("显示项目右栏（工作流/产物/历史）")
            }
          >
            <button
              type="button"
              aria-label={
                railOpen
                  ? tr("隐藏项目右栏（工作流/产物/历史）")
                  : tr("显示项目右栏（工作流/产物/历史）")
              }
              onClick={() => setRailOpen(!railOpen)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 30,
                height: 30,
                border: `1px solid ${railOpen ? PRIMARY : t.border}`,
                color: railOpen ? PRIMARY : t.textSecondary,
                background: t.bg,
                borderRadius: 15,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <TopologyIcon size={14} />
            </button>
          </WbTooltip>
        ) : null}
        <WbTooltip title={tr("全局搜索")}>
          <button
            type="button"
            onClick={openPalette}
            aria-label={tr("全局搜索")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              height: 30,
              padding: narrow ? "0 8px" : "0 10px",
              border: `1px solid ${t.border}`,
              background: "transparent",
              borderRadius: 15,
              color: t.textSecondary,
              cursor: "pointer",
              fontSize: 12,
              flexShrink: 0,
            }}
          >
            <SearchIcon size={14} />
            {!narrow && <span>{tr("搜索")}</span>}
            {!narrow && (
              <span
                style={{
                  border: `1px solid ${t.border}`,
                  borderRadius: 5,
                  padding: "0 5px",
                  fontSize: 10.5,
                  lineHeight: "16px",
                }}
              >
                ⌘K
              </span>
            )}
          </button>
        </WbTooltip>
        {attention?.deployed && attentionPending.length > 0 ? (
          <WbTooltip title={`${tr("待决策")} · ${tr("点击直达")}`}>
            <button
              type="button"
              onClick={() => {
                setAttentionSubTab(true);
                setTab("inbox");
                scrollTabIntoView("inbox");
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                border: "none",
                background:
                  "color-mix(in srgb, var(--app-accent, #FF7F16) 10%, transparent)",
                color: PRIMARY,
                cursor: "pointer",
                padding: "4px 10px",
                borderRadius: 20,
                fontSize: 12,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              <TargetIcon size={14} />
              {tr("待决策")}
              <span
                style={{
                  background: PRIMARY,
                  color: "#fff",
                  borderRadius: 10,
                  fontSize: 10.5,
                  padding: "0 6px",
                  lineHeight: "16px",
                  fontWeight: 700,
                }}
              >
                {attentionPending.length}
              </span>
            </button>
          </WbTooltip>
        ) : null}
        {config?.matrix?.user_id ? (
          <WbTooltip title={tr("点击进入配置页")}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                cursor: "pointer",
                padding: "4px 10px",
                borderRadius: 20,
 background: "color-mix(in srgb, var(--app-accent, #FF7F16) 6%, transparent)",
              }}
              onClick={openSettings}
            >
              <MxcAvatar
                url={matrixProfile.profile?.avatar_url || ""}
                size="small"
                style={{ backgroundColor: "var(--app-accent, #FF7F16)", fontSize: 13 }}
              >
                {(matrixProfile.profile?.display_name || selfDisplayName || config.matrix.user_id.split(":")[0].replace(/^@/, "")).slice(0, 1).toUpperCase()}
              </MxcAvatar>
              {!quickBarVisible ? (
                <span style={{ fontSize: 12, color: t.textSecondary }}>
                  {matrixProfile.profile?.display_name ||
                    selfDisplayName ||
                    config.matrix.user_id.split(":")[0].replace(/^@/, "")}
                </span>
              ) : null}
            </div>
          </WbTooltip>
        ) : (
          <antd.Button size="small" onClick={openSettings}>
            {tr("登录")}
          </antd.Button>
        )}
      </header>

      {pendingTally.total > 0 ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flex: "0 0 auto",
            margin: quickBarVisible ? "6px 10px 0" : "10px 14px 0",
            padding: quickBarVisible ? "5px 10px" : "8px 14px",
            borderRadius: 10,
            background:
              "color-mix(in srgb, var(--app-accent, #FF7F16) 10%, transparent)",
            border: "1px solid color-mix(in srgb, var(--app-accent, #FF7F16) 35%, transparent)",
          }}
        >
          <TargetIcon size={quickBarVisible ? 15 : 18} />
          <span style={{ fontSize: quickBarVisible ? 12.5 : 13, color: t.text, fontWeight: 600 }}>
            {pendingTally.total} {tr("条待你处理")}
            {!quickBarVisible ? (
              <span style={{ color: t.textSecondary, fontWeight: 400 }}>
                {tr("（{i} 待干预 · {a} 待审批 · {c} 待介入 · {r} 个房间 @你）", {
                  i: pendingTally.interventions,
                  a: pendingTally.approvals,
                  c: pendingTally.interrupts,
                  r: pendingTally.mentionRooms,
                })}
              </span>
            ) : null}
          </span>
          <div style={{ flex: 1 }} />
          <antd.Button
            size="small"
            type="primary"
            onClick={() => {
              setAttentionSubTab(true);
              setTab("inbox");
              scrollTabIntoView("inbox");
            }}
          >
            {tr("去处理")}
          </antd.Button>
        </div>
      ) : null}

 {/* 登录态/凭据失效横幅——token 失效后 @通知静默
 全断、Higress 会话过期后 alias 层静默消失，此前前端零感知（产品
 盲点）。数据源=30s 轮询 /auth-status（零外发请求）。 */}
      {authStatus?.matrix_token === "invalid" && (
        <antd.Alert
          type="error"
          showIcon
          style={{ flex: "0 0 auto" }}
          message={tr("Matrix 登录已失效")}
          description={tr(
            "你的 Matrix 访问令牌已被服务器拒绝（通常是密码修改、设备被移除或管理员重置）。@提到我、通知与任务状态更新不可用——请重新登录后恢复。",
          )}
          action={
            <antd.Button size="small" danger onClick={openSettings}>
              {tr("重新登录")}
            </antd.Button>
          }
        />
      )}
      {authStatus?.console_session === "expired" && (
        <antd.Alert
          type="warning"
          showIcon
          style={{ flex: "0 0 auto" }}
          message={tr("Higress 管理会话已过期")}
          description={tr(
            "模型 alias 层的 Console 管理会话已失效——设置页用管理员账号密码重新验证后恢复。",
          )}
          action={
            <antd.Button size="small" onClick={openSettings}>
              {tr("重新验证")}
            </antd.Button>
          }
        />
      )}
      {/* 半连通 info 横幅——Controller 已连通（团队/工作流
      数据正常）但 Matrix 未登录（聊天/通知/@提醒/任务状态受限）。此前首页
      静默显示部分数据零提示（Pi 实测：1 team 正常 + 0 rooms 0 unread）。
      与上方两条不同：这是「可降级可用」而非「故障」，故 type=info + 可关闭，
      关闭态持久化避免每次重开打扰。 */}
      {authStatus?.matrix_token === "none" && !matrixNoneDismissed && (
        <antd.Alert
          type="info"
          showIcon
          closable
          onClose={() => dismissMatrixNone()}
          style={{ flex: "0 0 auto" }}
          message={tr("Matrix 未登录——部分功能受限")}
          description={tr(
            "团队 / 工作流等数据来自 Controller，显示正常；但聊天、通知、@提醒与任务状态同步需要 Matrix 账号。在「配置」页完成 Matrix 登录后功能即补齐。",
          )}
          action={
            <antd.Button size="small" onClick={openSettings}>
              {tr("登录")}
            </antd.Button>
          }
        />
      )}

      {/* Controller 双认证门——旧 Controller 1.2.6 / Matrix 身份被拒时
          弹管理员 token；Matrix L1 静默通过；网络失败只显示连接错误。 */}
      <ControllerTokenGate
        auth={controllerAuth}
        config={config}
        onVerified={handleControllerAuthVerified}
        onRefresh={() => void refreshControllerAuth()}
      />

 {/* 自定义 tab 栏（布局自控——antd Tabs 内部 DOM 不可控，
 高度链断导致头部不固定。自写 tab bar + 内容容器 flex 布局） */}
      <div
        ref={tabBarRef}
        data-wheel-x="1"
        onScroll={updateTabFade}
        className={`wb-top-tabs wb-tabs-fade-${tabFade}`}
        style={{
          flex: "0 0 auto",
          display: "flex",
          gap: 2,
          // 底边线移到下方兄弟元素——渐隐 mask 作用于元素全部内容
          // （含边框），留在容器内会被 mask 一起淡掉
          overflowX: "auto",
          scrollbarWidth: "none",
        }}
      >
        {[
          // beta9.19 F2：任务看板移出顶层 = 首页入口独立页（beta9.20）；
          // .290 新增「接入/纳管」用户入口（本机 QwenPaw 助手绑定）。
          { key: "home", label: tabLabel(HomeIcon, tr("首页")) },
          { key: "projects", label: tabLabel(FolderIcon, tr("项目")) },
          { key: "team", label: tabLabel(TeamIcon, tr("管理")) },
          { key: "join", label: tabLabel(DoorIcon, tr("接入/纳管")) },
          { key: "inbox", label: tabLabel(BellIcon, tr("通知")) },
        ]
          .filter(
            (item) =>
              !isTopLevelTabHiddenByCapabilities(item.key, controllerCapabilities),
          )
          .map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              data-tabkey={item.key}
              onClick={() => {
                setTab(item.key);
                scrollTabIntoView(item.key);
              }}
              style={{
                border: "none",
                background: "transparent",
                cursor: "pointer",
                padding: narrow ? "5px 6px" : "9px 14px",
                fontSize: narrow ? 12.5 : 13.5,
                whiteSpace: "nowrap",
                color: active ? PRIMARY : t.textSecondary,
                fontWeight: active ? 700 : 400,
                borderBottom: `2px solid ${active ? PRIMARY : "transparent"}`,
                transition: "color 0.15s, border-color 0.15s",
                display: "inline-flex",
                alignItems: "center",
                gap: narrow ? 4 : 6,
              }}
              onMouseEnter={(e) => {
                if (!active)
                  (e.currentTarget as HTMLElement).style.color = PRIMARY;
              }}
              onMouseLeave={(e) => {
                if (!active)
                  (e.currentTarget as HTMLElement).style.color =
                    t.textSecondary;
              }}
            >
              {item.label}
              {item.key === "inbox" && inboxUnread > 0 ? (
                <span
                  style={{
                    background: PRIMARY,
                    color: "#fff",
                    borderRadius: 10,
                    fontSize: 10.5,
                    padding: "0 6px",
                    lineHeight: "16px",
                    fontWeight: 700,
                  }}
                >
                  {inboxUnread > 99 ? "99+" : inboxUnread}
                </span>
              ) : null}
            </button>
          );
        })}
        {/* beta9.17：顶部显式按钮 = 项目页右栏（工作流/产物/历史）开合入口——
            替代已退役的右下角悬浮钮（用户指令「顶部加按钮」）。仅项目 tab
            显示：右栏只存在于项目页。 */}
        {tab === "projects" && col1Tab === "projects" ? (
          <button
            type="button"
            data-rail-toggle="1"
            aria-label={
              railOpen ? tr("隐藏项目右栏（工作流/产物/历史）") : tr("显示项目右栏（工作流/产物/历史）")
            }
            onClick={() => setRailOpen(!railOpen)}
            style={{
              marginLeft: "auto",
              flexShrink: 0,
              border: `1px solid ${railOpen ? PRIMARY : t.border}`,
              background: railOpen ? "transparent" : t.bg,
              color: railOpen ? PRIMARY : t.textSecondary,
              borderRadius: 12,
              cursor: "pointer",
              padding: "3px 10px",
              fontSize: 12,
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              transition: "color 0.15s, border-color 0.15s",
            }}
          >
            <TopologyIcon size={12} />
            {railOpen ? tr("收起项目右栏") : tr("展开项目右栏")}
          </button>
        ) : null}
      </div>
      <div style={{ flex: "0 0 auto", height: 1, background: t.border }} />

      {/* 内容区：flex 1 + 内部滚动——头部与 tab 栏固定，只有这里滚 */}
 {/* 切页轻过渡目标（paneRef）——
 内容区最外层容器 div（antd.Tabs 的直接包裹层，keep-alive
 面板不重挂，只对该层做一次 170ms 淡入上浮）。 */}
      <div
        ref={paneRef}
        style={{
          flex: "1 1 auto",
          minHeight: 0,
          /* ：本容器必须 flex 化——
 否则 Tabs 的 flex:1 空转 → content-holder 的 flex:1 整链塌陷，
 分栏左右仍不能独立滚动（12.10 只锁了 CSS 链，漏了这里）。 */
          display: "flex",
          flexDirection: "column",
          /* ：overflowX 锁死——宽叶子不撑出横向滚动，容器恒=视口宽；
 配合 scoped CSS min-width:0 断 flex/grid 撑宽链。 */
          overflowY: "auto",
          overflowX: "hidden",
          maxWidth: "100%",
          paddingTop: 12,
          // 快捷条固定在视口底部。只有主容器真的吃满视口时（iframe 宿主 /
          // 满高 shell）才需要 44+safe 的让位；直接嵌入在宿主页内时主容器
          // 已经结束在快捷条上方，再补 44 会制造整块空白（用户反馈）。
          paddingBottom: quickBarVisible
            ? shellH != null && Math.abs(shellH - window.innerHeight) <= 2
              ? "calc(44px + env(safe-area-inset-bottom, 0px))"
              : 4
            : undefined,
        }}
      >
      <antd.Tabs
        renderTabBar={() => null}
        activeKey={tab}
        onChange={setTab}
        style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
        items={[
          {
            key: "home",
            label: <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><HomeIcon size={15} /> {tr("首页")}</span>,
            // beta9.20 refactor：任务看板 = 独立页（非覆盖层）——openTaskBoard 激活时
            // 首页 tab 内容区独占渲染看板页（HomePage 卸载，不是「盖在首页上」=
            // 全局看板是单独的）。入口 = 首页快捷操作行「任务看板」按钮（用户指令
            // 2026-11-24：首页加个任务看板按钮；PROJECT-BOARD-NAV-REDESIGN-20261118
            // §B.3 路由表：home = 概览卡 + 「看板」按钮；看板 = 独立页）。
            // beta9.113：任务看板改为「从下往上的抽屉」（bottom Drawer，88vh）；
            // 看板页不再独占首页内容区——看板 UI 仍复用 dashboard 口径的
            // WorkflowBoard（BoardView 卡片）。
            children: taskBoardOpen ? null : (
              <HomePage
                rooms={rooms}
                accessibleTeams={controllerAuth?.accessibleTeams}
                // beta9.29：ACL 级别感知——L1（admin / Matrix-L1）在
                // authorizer.go L132-134 被设计内绕过团队 ACL，向导须展示全量；
                // L2 只展示 accessibleTeams 内团队（空 = 诚实空态）。
                isL1={
                  controllerAuth
                    ? controllerAuth.admin ||
                      controllerAuth.state === "matrix_l1"
                    : Boolean(config?.controller_token)
                }
                config={config}
                workflowEvents={workflowEvents}
                workerTree={workerTree}
                // 首页是项目页之外：点房间必须切「项目」tab+openRoom
                //（与通知中心 handleGotoRoom 同模式，跳转修复）。
                // 回调 prop 稳定化引用。
                onOpenRoom={handleHomeOpenRoom}
                onGotoTab={handleGotoTab}
                // 首页 SGLang 卡「去集群」→ 管理页集群管理域（一次性 section 深链）。
                onGotoCluster={handleGotoCluster}
                managers={adminData?.managers}
                // Team Admin 状态（发起任务弹窗标「未设置 Team Admin」）。
                teams={adminData?.teams}
                onDm={handleDmStable}
                treeSource={treeSource}
                inboxUnread={inboxUnread}
                knowledgeAvailable={
                  !isManageSectionHiddenByCapabilities(
                    "knowledge",
                    controllerCapabilities,
                  )
                }
                onGlobalSearch={openGlobalSearch}
                onWorkflowOverview={() => navigateToTab("workflow")}
              />
            ),
          },
          {
            key: "workflow",
            label: tr("工作流拓扑"),
            children: (
              <WorkflowTopologyPage
                events={workflowEvents}
                onSelectProject={(runId) => setSelProject(runId)}
                onOpenRoom={(roomId) => handleGotoRoom(roomId)}
              />
            ),
          },
          { key: "projects", label: tr("项目"), children: projectTabChildren },
          { key: "team", label: tr("管理"), children: teamTabChildren },
          ...(isTopLevelTabHiddenByCapabilities("join", controllerCapabilities)
            ? []
            : [
                {
                  key: "join",
                  label: tr("接入/纳管"),
                  children: <JoinSection />,
                },
              ]),
          {
            key: "inbox",
            label: (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <BellIcon size={15} /> {tr("通知")}
                {inboxUnread > 0 ? (
                  <antd.Badge
                    count={inboxUnread}
                    overflowCount={99}
                    size="small"
                    style={{ marginLeft: 6, backgroundColor: "var(--app-accent, #FF7F16)" }}
                  />
                ) : null}
              </span>
            ),
            children: (
              <NotificationCenter
                onUnreadCount={setInboxUnread}
                onGotoApprovals={gotoApprovals}
                onGotoRoom={handleGotoRoom}
                refreshTick={notifyTick}
                // 邀请：只传有归属的（已归属项目房间 / 初始团队群），
                // 未归属邀请不渲染、只上报计数（用户硬规则）。
                invites={inviteAttribution.visible}
                hiddenInvitesCount={inviteAttribution.hidden.length}
                onInviteSettled={handleInviteSettled}
                // 子页签状态持久化刷新后保持。
                attention={attention}
                attentionSubTab={attentionSubTab}
                onAttentionSubTabChange={setAttentionSubTab}
                onOpenAttentionItem={openAttentionByItem}
                onRefreshAttention={handleRefreshAttention}
                // 三源统一口径（与顶栏 banner 同一 selector——数字必相等）。
                tally={pendingTally}
                onOpenProject={openProject}
                myUserId={config?.matrix?.user_id || ""}
              />
            ),
          },
        ]}
      />

      </div>
      {/* 跨房间消息搜索：点击结果 → 打开房间 + 定位事件；
：群名搜索（微信式）→ 点击直达房间 */}
      <MessageSearch
        open={globalSearchOpen}
        onClose={handleGlobalSearchClose}
        onOpenRoom={handleGlobalSearchOpenRoom}
        rooms={rooms}
        onOpenRoomOnly={handleGlobalSearchOpenRoomOnly}
        initialQuery={globalSearchInitial}
      />
      <CommandPalette
        open={paletteOpen}
        onClose={closePalette}
        myUserId={config?.matrix?.user_id || ""}
        l2Scoped={controllerAuth?.state === "matrix_scoped"}
        onGotoTab={handleGotoTab}
        onOpenManage={requestManageSection}
        onOpenProject={openProject}
      />
      <WorkflowOverviewDrawer
        open={wfOverviewOpen}
        onClose={() => setWfOverviewOpen(false)}
        events={workflowEvents}
        onOpenProject={(runId) => openProject(runId)}
        onOpenRoom={(roomId) => handleGotoRoom(roomId)}
      />
      {/* beta9.113：任务看板 = 底部上拉抽屉（dashboard 口径看板卡 UI）。 */}
      <antd.Drawer
        placement="bottom"
        height="88vh"
        open={taskBoardOpen}
        onClose={() => setTaskBoardOpen(false)}
        title={
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <TargetIcon size={14} /> {tr("任务看板")}
          </span>
        }
        styles={{ body: { padding: 0, display: "flex", flexDirection: "column" } }}
        extra={
          <antd.Button size="small" onClick={() => setTaskBoardOpen(false)}>
            {tr("关闭")}
          </antd.Button>
        }
        destroyOnClose
      >
        {boardTabChildren}
      </antd.Drawer>
      <antd.Drawer
        title={
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <FolderIcon size={14} /> {tr("项目文件")}
          </span>
        }
        open={projectFilesRoom !== null}
        onClose={() => setProjectFilesRoom(null)}
        width={440}
        destroyOnClose
      >
        <ProjectFiles
          room={projectFilesRoom}
          workflowEvents={workflowEvents}
          onClose={() => setProjectFilesRoom(null)}
        />
      </antd.Drawer>
      {/* 头像 → Worker 会话抽屉（只读，#1295 端点 + 版本门；内容=会话列表
          → agent 上下文完整 session）。兄弟视图：SSE tick 只刷新此抽屉，
          不重渲聊天整树；切离 chat tab 即随门控消失（与挂载于聊天区时
          的卸载语义一致）。 */}
      {tab === "projects" && chatsWorker ? (
        // QwenPaw 会话口径五列表需要更宽（560→620）。
        <antd.Drawer
          open
          onClose={() => setChatsWorker(null)}
          width={620}
          title={`${chatsWorker} — ${tr("会话")}`}
          styles={{ body: { padding: 14, background: t.bg } }}
        >
          <WorkerChats
            workers={adminWorkers}
            fixedWorker={chatsWorker}
            refreshTick={chatsTick}
          />
        </antd.Drawer>
      ) : null}
      <AttentionDecisionModal
        open={attentionOpen}
        items={attentionPending}
        index={attentionIndex}
        onIndexChange={setAttentionIndex}
        onClose={() => setAttentionOpen(false)}
        onAnswered={() => void refreshAttention(false)}
        onGotoRoom={handleGotoRoom}
      />
      {/* 助手独立会话目录（#421）：Manager / 团队 Leader 1:1 房间标题栏
          「独立会话」打开；新建 / 切换 / 重命名 / 归档 / 恢复 / 永久删除。 */}
      <AssistantTopicsDrawer
        controller={assistantTopics}
        assistantLabel={assistantTopicsLabel}
      />
      {selectedProjectEv ? (
        <ProjectMembersModal
          open={projectMembersOpen}
          projectId={selectedProjectEv.runId}
          projectTitle={selectedProjectEv.title || selectedProjectEv.runId}
          onClose={() => setProjectMembersOpen(false)}
          onProjectLeft={() => {
            setSelProject("");
            setProjectMembersOpen(false);
            void refreshWorkflow(true, true);
          }}
          {...projectMembersContext}
        />
      ) : null}
      <MobileQuickBar
        visible={quickBarVisible}
        tab={tab}
        hiddenKeys={
          isTopLevelTabHiddenByCapabilities("join", controllerCapabilities)
            ? ["join"]
            : undefined
        }
        onSelect={handleQuickBarSelect}
      />
    </main>
    </WbViewportProvider>
    </antd.ConfigProvider>
  );
}
