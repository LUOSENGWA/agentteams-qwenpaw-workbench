// WorkbenchPage 拆分模块——tab/房间/UI 状态记忆。
// 自 WorkbenchPage 单体原样搬移（技术债批次 D3b）；逻辑零改动，
// 壳持有的 React state 经 ctx 传入，标识符保持原名。

import { type TeamRoom } from "./api";
import { readStartupPref } from "./components/SettingsTab";
import { setActiveTab as setActiveTabState } from "./tabActivity";
import {
  normalizeManageSection,
  normalizeRightTab,
  resolveTabRoute,
  type WbManageSection,
  type WbRightTab,
} from "./lib/tabRoute";

const host = window.QwenPaw.host;
const React = host.React;

export function useWorkbenchUi() {

 // ── 状态记忆：重开插件恢复上次 tab + 房间 + 话题 + 面板宽度 ──
  // tab key 随名字归位（房间 team→chat、管理 spawn→team）——
  // storage key 升 v2 区分新旧格式：否则新版写入的 "team"（管理）会被
  // 旧迁移表误判成 "chat"（房间）。旧 key 只读一次做迁移，迁完即删。
  const UI_STATE_KEY = "agentteams-qwenpaw-workbench:ui-state-v2";
  const UI_STATE_KEY_LEGACY = "agentteams-qwenpaw-workbench:ui-state";
  /** 旧 v1 storage tab key 迁移：admin→team、spawn→team（管理）、team（旧=房间）→chat。
      之后再统一过 lib/tabRoute.resolveTabRoute（10 tab → 4 tab 收编），本表只处理
      v1 里与现行 key 同名的历史语义差异（legacy "team"=房间，v2 "team"=管理）。 */
  const UI_TAB_MIGRATION: Record<string, string> = {
    admin: "team",
    spawn: "team",
    team: "chat",
  };
  const readUiState = (
    key: string,
  ): {
    tab?: string;
    roomId?: string;
    wfView?: string;
    wfTopo?: string;
    // P6：聊天分栏宽度（string 存储，读取时 Number 化）+ 房间列折叠状态。
    chatSplitW?: string;
    chatListHidden?: string;
    // 12.14：强制左右分栏开关（忽略宽度判定）。
    chatForceWide?: string;
    // 10/26：通知页子页签（"events" 事件流 / "attention" 待决策；
    // 「待决策」原顶层 tab 并入通知页后持久化子页签选择）。
    inboxSubTab?: string;
    // P0-5：项目页右栏子 tab（workflow / artifacts）+ 管理页域（team/…/settings）。
    rightTab?: string;
    manageSection?: string;
    // 阶段 1：项目页选中项目（概览）——"" = 未选中。
    selectedProject?: string;
    // beta9.43 P8：项目页团队 scope（"群"级）——"" = 全部团队。
    selectedTeam?: string;
  } => {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as ReturnType<typeof readUiState>;
      return typeof parsed === "object" && parsed ? parsed : {};
    } catch {
      return {};
    }
  };
  // 合并写——对象扩了 wfView/wfTopo 字段，切大 tab 不能把
  // 工作流页记忆冲掉（读旧值→合并→写回；storage 不可用静默跳过）。
  const mergeUiState = React.useCallback(
    (patch: Record<string, string>) => {
      try {
        const prev = readUiState(UI_STATE_KEY);
        window.localStorage.setItem(
          UI_STATE_KEY,
          JSON.stringify({ ...prev, ...patch }),
        );
      } catch {
        /* storage 不可用则跳过 */
      }
    },
    [],
  );
  const writeUiState = React.useCallback(
    (tabKey: string, roomId: string | null) => {
      mergeUiState({ tab: tabKey, roomId: roomId || "" });
    },
    [mergeUiState],
  );
  const initialUi = React.useRef<
    {
      tab?: string;
      roomId?: string;
      wfView?: string;
      wfTopo?: string;
      chatSplitW?: string;
      chatListHidden?: string;
      chatForceWide?: string;
      inboxSubTab?: string;
      rightTab?: string;
      manageSection?: string;
      selectedProject?: string;
      selectedTeam?: string;
    } | null
  >(null);
  if (initialUi.current === null) {
    initialUi.current = readUiState(UI_STATE_KEY);
    // P0-5 四 tab 收编迁移：旧 10 tab 持久化值一次性落到 4 tab
    // （chat/workflow/artifacts→projects 并记忆右栏子 tab；
    //  knowledge/selfcheck/models/settings→team 并记忆管理域；
    //  attention→inbox 并定位待决策子页；未知→home）。
    // 写回后 tab 已是新 key → 幂等，下次启动不再迁移。
    const staleTab = initialUi.current.tab;
    if (staleTab) {
      const route = resolveTabRoute(staleTab);
      const next = {
        ...initialUi.current,
        tab: route.tab,
        rightTab:
          route.rightTab ?? normalizeRightTab(initialUi.current.rightTab),
        manageSection:
          route.manageSection ??
          normalizeManageSection(initialUi.current.manageSection),
        // 「待决策」并入通知页——旧 tab 持久化值落通知页并定位待决策
        // 子页（与顶栏 badge 点击进入同落点）。
        ...(route.attentionSubTab ? { inboxSubTab: "attention" } : null),
      };
      if (JSON.stringify(next) !== JSON.stringify(initialUi.current)) {
        initialUi.current = next;
        try {
          window.localStorage.setItem(
            UI_STATE_KEY,
            JSON.stringify(initialUi.current),
          );
        } catch {
          /* storage 不可用则忽略 */
        }
      }
    }
    if (!initialUi.current.tab) {
      // 升级后首次：读旧 key 迁移（admin/spawn=管理→team，team=房间→chat），
      // 立即写回 v2 再删旧 key，防下次启动回退首页。
      const legacy = readUiState(UI_STATE_KEY_LEGACY);
      if (legacy.tab) {
        const route = resolveTabRoute(UI_TAB_MIGRATION[legacy.tab] ?? legacy.tab);
        const migrated = {
          ...legacy,
          tab: route.tab,
          ...(route.rightTab ? { rightTab: route.rightTab } : null),
          ...(route.manageSection ? { manageSection: route.manageSection } : null),
          ...(route.attentionSubTab ? { inboxSubTab: "attention" } : null),
        };
        initialUi.current = migrated;
        try {
          window.localStorage.setItem(UI_STATE_KEY, JSON.stringify(migrated));
          window.localStorage.removeItem(UI_STATE_KEY_LEGACY);
        } catch {
          /* storage 不可用则跳过（回退首页兜底） */
        }
      }
    }
  }
  const [activeRoom, setActiveRoom] = React.useState<TeamRoom | null>(null);
  // 启动偏好："home" → 强制首页；"last"（默认）→ 恢复上次 tab（无记忆回退首页）。
  const [tab, setTabState] = React.useState(
    readStartupPref() === "home" ? "home" : initialUi.current.tab || "home",
  );
  // P0-5：项目页右栏子 tab / 管理页域——持久化到同一 ui-state 对象
  // （旧 tab 迁移时由上方 initialUi 一并带出记忆）。
  const [rightTab, setRightTabState] = React.useState<WbRightTab>(
    () => normalizeRightTab(initialUi.current?.rightTab) ?? "workflow",
  );
  const setRightTab = React.useCallback(
    (next: WbRightTab) => {
      setRightTabState(next);
      mergeUiState({ rightTab: next });
    },
    [mergeUiState],
  );
  const [manageSection, setManageSectionState] = React.useState<WbManageSection>(
    () => normalizeManageSection(initialUi.current?.manageSection) ?? "team",
  );
  const setManageSection = React.useCallback(
    (next: WbManageSection) => {
      setManageSectionState(next);
      mergeUiState({ manageSection: next });
    },
    [mergeUiState],
  );
  const setTab = React.useCallback(
    (next: string) => {
 // 切换=非紧急更新——重渲染不阻塞
      // 点击反馈与输入（React 18 concurrent；memo 后渲染本身也变快）。
      // P0-5：入口统一收口到 4 tab——旧 key（chat/workflow/settings…）经
      // resolveTabRoute 归一，防任何调用方漏改导致 activeKey 无匹配白屏。
      const tabKey = resolveTabRoute(next).tab;
      React.startTransition(() => setTabState(tabKey));
      writeUiState(tabKey, activeRoom?.room_id || null);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeRoom, writeUiState],
  );

  // ══ tab 栏窄屏横滚渐隐（P1）══
  // 11 个 tab 在 390px 竖屏只装 ~4 个——overflowX 横滚本已有但无任何
  // 视觉提示（scrollbar 隐藏）→ 用户不知道后面还有。业界做法
  // （shadcn scroll-fade / 各 tab 库）= 边缘渐隐；scroll-driven
  // animation（animation-timeline）iOS Safari 支持太晚 → 用
  // 兼容稳妥的「mask-image 固定渐变 + scroll 事件切态」：
  // 左缘可滚=左边渐隐，右缘可滚=右边渐隐，滚到头该侧消失。
  const tabBarRef = React.useRef<HTMLDivElement | null>(null);
  const [tabFade, setTabFade] = React.useState<
    "both" | "l" | "r" | "none"
  >("none");
  const updateTabFade = React.useCallback(() => {
    const el = tabBarRef.current;
    if (!el) return;
    const canL = el.scrollLeft > 2;
    const canR = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setTabFade(canL && canR ? "both" : canL ? "l" : canR ? "r" : "none");
  }, []);
  React.useEffect(() => {
    updateTabFade();
    window.addEventListener("resize", updateTabFade);
    return () => window.removeEventListener("resize", updateTabFade);
  }, [updateTabFade]);
  // 切 tab 后把目标 tab 滚入可见区（横滚栏 UX 必备——否则点了「配置」
  // 高亮在屏外，用户以为没选中）。
  const scrollTabIntoView = React.useCallback((key: string) => {
    requestAnimationFrame(() => {
      const el = tabBarRef.current?.querySelector<HTMLElement>(
        `[data-tabkey="${key}"]`,
      );
      el?.scrollIntoView({ inline: "nearest", block: "nearest" });
    });
  }, []);
 // 活跃 tab 单源（tabActivity）同步——各消费方
  // （useTabActive 布尔快照：HomePage/NotificationCenter/OpsPanel/RoomChat
 // 轮询门；从 useActiveTab 字符串快照切换）
  // 以本组件的 tab 状态为准，直接 setState 驱动（setTabState 直改处亦覆盖）。
  React.useEffect(() => {
    setActiveTabState(tab);
  }, [tab]);
 // 切页轻过渡（transform/opacity，仅 WAAPI）——
  // 170ms 淡入 + 4px 上浮；不加 key 重挂（keep-alive
  // 面板的状态/滚动位置不受影响），动画结束 transform 自动还原。
  // 10/30 定案：插件页内动效不跟随系统「减少动态效果」设置
  //（原 matchMedia 守卫已删——开了系统设置不等于关插件动效）。
  const paneRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const el = paneRef.current;
    if (!el) return;
    try {
      // 10/30 二轮：170ms/4px/0.55 起手幅度肉眼几乎不可见（用户反馈
      // 「还是没动画」）——加长到 280ms、位移 12px、从全透明起手，
      // 曲线改 easeOutQuint（快速进入后缓停），观感明确但不拖沓。
      el.animate(
        [
          { opacity: 0, transform: "translateY(12px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    } catch {
      /* noop */
    }
  }, [tab]);
  // team tab 强制刷新的节流时间戳。
  const lastTeamForceAtRef = React.useRef(0);
  // 工作流页 tab 记忆（与大 tab 同一 ui-state 对象 wfView/wfTopo，合并不新造
  // key）。beta9.30 起：任务看板页恒 board（拓扑面移至项目页右栏），wfView
  // 旧持久化值仅兼容读、不再下发渲染；wfTopo 保留字段以兼容既有 props。
  // 「mermaid」视图退役并入拓扑——旧持久化值
  // wfView="mermaid"（13.21 装过 13.21 的用户）迁移到 "topo"（拓扑内可切
  // Mermaid 样式，体验不丢）。
  // 10/26：list/card 视图退役（只留看板/拓扑）——旧持久化值
  // wfView="list"/"card" 兼容回退 "board"，默认视图改 "board"。
  const WF_VIEW_VALUES = ["board", "topo"];
  const [wfMem, setWfMemState] = React.useState<{
    view: string;
    topoRun: string;
  }>(() => {
    const u = initialUi.current ?? {};
    const savedView =
      u.wfView === "mermaid"
        ? "topo"
        : u.wfView === "list" || u.wfView === "card"
          ? "board"
          : (u.wfView || "");
    return {
      view: WF_VIEW_VALUES.includes(savedView) ? savedView : "board",
      topoRun: typeof u.wfTopo === "string" ? u.wfTopo : "",
    };
  });
  const setWfMem = React.useCallback(
    (patch: { view?: string; topoRun?: string }) => {
      setWfMemState((cur) => {
        const next = { ...cur, ...patch };
        mergeUiState({ wfView: next.view, wfTopo: next.topoRun });
        return next;
      });
    },
    [mergeUiState],
  );
  return {
    activeRoom,
    setActiveRoom,
    tab,
    setTab,
    setTabState,
    rightTab,
    setRightTab,
    manageSection,
    setManageSection,
    readUiState,
    mergeUiState,
    writeUiState,
    initialUi,
    UI_STATE_KEY,
    wfMem,
    setWfMem,
    tabBarRef,
    tabFade,
    updateTabFade,
    scrollTabIntoView,
    paneRef,
    lastTeamForceAtRef,
  };
}