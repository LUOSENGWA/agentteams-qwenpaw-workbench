// ProjectWorkspace.tsx — 项目页窗口壳（P0-5 四 tab 收敛；0.5.1-beta1.5 窗口模型）。
//
// 布局权威 = UI 规格 20261117 + 02-UI规格 §窗口模型（每个顶 tab = 独立窗口，
// 按屏宽适配）。项目 tab 窗口 = 左栏两列（col1 项目 / col2 该项目群）+ 中栏
// 聊天 + 右栏「工作流 / 产物 / 历史」：
// - 宽屏（≥1280）：四区并排；右栏常驻侧栏；
// - 中屏（768–1279）：收右栏为 Drawer（悬浮钮开合）；左栏两列保留；
// - 窄屏（<768）：单窗全屏 back-stack——项目列表 → 项目群（selectedProjectNode）
//   → 全屏聊天（center）；右栏 Drawer。
// 聊天自身分栏阈值（800）与窗口 tier 阈值不同源——本壳只用 tier。
//
// 槽位（left/center/selectedProjectNode/workflow/artifacts/history）由 WorkbenchPage
// 注入现有组件，本壳不取数、不改业务状态。

import type * as ReactNS from "react";
import { useT } from "../i18n";
import { computeProjectWorkspaceLayout } from "../lib/projectWorkspaceLayout";
import { useThemeColors } from "../theme";
import { PRIMARY } from "./RoomChatShared";
import { BoxIcon, CloseIcon, HistoryIcon, TopologyIcon } from "./icons";
import type { WbRightTab } from "../lib/tabRoute";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

/** 右栏常驻侧栏的最小窗口宽（UI 规格：1024 以下收为可开合侧板）。 */
export const RIGHT_RAIL_MIN_WIN = 1024;

export interface ProjectWorkspaceProps {
  /** 左栏：会话列表（TeamOverview，含搜索/排序/邀请）。 */
  left: ReactNS.ReactNode;
  /** 中栏：聊天（未选房间为 null）。 */
  center: ReactNS.ReactNode | null;
  /** 中栏占位（未选房间的空态）。 */
  placeholder: ReactNS.ReactNode;
  /** 右栏：工作流。 */
  workflow: ReactNS.ReactNode;
  /** 右栏：产物。 */
  artifacts: ReactNS.ReactNode;
  /** 右栏：项目历史（快照历史 + 任务转换事件）。 */
  history: ReactNS.ReactNode;
  /** 打开项目成员/ACL 弹窗（页面持有弹窗）；undefined = 未选中项目时隐藏。 */
  onOpenMembers?: () => void;
  /** 右栏子 tab（持久化于 WorkbenchPage ui-state）。 */
  rightTab: WbRightTab;
  onRightTabChange: (next: WbRightTab) => void;
  /** 右栏开合（beta9.17 UI 层级改造：父级持有——顶部按钮开合入口，
   * 本壳只渲染形态；初值语义 = 宽屏开 / 中窄屏关，由父级负责）。 */
  railOpen: boolean;
  onRailOpenChange: (v: boolean) => void;
  /** beta9.30 T6：右栏宽（持久化于 ui-state.railW；280–640，默认 320）。 */
  railWidth: number;
  /** 右栏宽拖拽开始（父级 mousemove/mouseup + 落盘）。 */
  onStartRailDrag: (e: ReactNS.MouseEvent) => void;
  /** 右栏宽键盘步进（←/→，Shift=大步）——写回父级并持久化。 */
  onRailWidthChange: (w: number) => void;
  /** 右栏 <aside> 元素 ref——父级拖拽期直接改 DOM width（零 re-render）。 */
  railColRef?: ReactNS.MutableRefObject<HTMLElement | null>;
  /** 窄屏 back-stack 中间层：选中项目的群列表（全屏）；null/undefined = 无选中。 */
  selectedProjectNode?: ReactNS.ReactNode | null;
  /** 左栏折叠态（复用聊天 tab 的 chatListHidden 记忆）。 */
  leftHidden: boolean;
  /** 左栏宽（复用 chatSplitW）。 */
  leftWidth: number;
  /** 左栏拖宽（父级 startProjSplitDrag：拖拽期直改 DOM，松手提交）。 */
  onStartLeftDrag: (e: ReactNS.MouseEvent) => void;
  /** 左栏元素 ref——父级拖拽期直接改 DOM width（零 re-render）。 */
  leftColRef?: ReactNS.MutableRefObject<HTMLDivElement | null>;
  /** 左栏隐藏时浮在左上的「显示房间列表」按钮（聊天 tab 既有）。 */
  leftToggle: ReactNS.ReactNode;
  /** 左栏折叠（宽屏）——与聊天 tab 的「隐藏房间列表」同一持久化字段。 */
  onHideLeft: () => void;
}

export function ProjectWorkspace(props: ProjectWorkspaceProps) {
  const {
    left,
    center,
    placeholder,
    workflow,
    artifacts,
    history,
    onOpenMembers,
    rightTab,
    onRightTabChange,
    railOpen,
    onRailOpenChange,
    railWidth,
    onStartRailDrag,
    onRailWidthChange,
    railColRef,
    selectedProjectNode,
    leftHidden,
    leftWidth,
    onStartLeftDrag,
    leftColRef,
    leftToggle,
    onHideLeft,
  } = props;
  const tr = useT();
  const t = useThemeColors();
  // 窗口宽只服务「侧栏 vs Drawer」一个阈值判定——用 resize 监听转 state
  //（rAF 合并，拖窗不逐像素重渲整树）。
  const [winW, setWinW] = React.useState<number>(() => window.innerWidth);
  React.useEffect(() => {
    let raf = 0;
    const onResize = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setWinW(window.innerWidth);
      });
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  // 内容驱动布局：聊天最小宽 560；项目左栏可收窄、右栏可退 Drawer。
  // 1024 以下单窗，避免 768 平板上出现 191px 聊天列。
  const workspaceLayout = computeProjectWorkspaceLayout({
    winW,
    leftWidth,
    railWidth,
  });
  const tier = workspaceLayout.tier;
  const effectiveLeftWidth = workspaceLayout.leftW;
  // 宽屏加载后拖入窄屏：Drawer 开态会残留为全宽覆盖层（Drawer portal
  // 到 body，还会盖过其它 keep-alive tab）——进入窄屏 tier 自动收起；
  // 顶部按钮仍可重新打开（beta9.17：开合入口 = 父级顶部按钮，不再有悬浮钮）。
  React.useEffect(() => {
    if (tier === "narrow") onRailOpenChange(false);
  }, [tier, onRailOpenChange]);
  const sideRail = tier === "wide";
  // 右栏开合 = 父级受控（beta9.17 UI 层级改造：初值语义 宽屏开/中窄屏关
  // 由 WorkbenchPage 负责；本壳只按 tier 决定侧栏 vs Drawer 形态）。
  const railVisible = sideRail && railOpen;
  // beta9.30 T5：右栏面板「展开」大窗口（Drawer 宽 min(960px,68vw)）——
  // 内容 = 同一面板节点（workflow/artifacts/history 按 rightTab），不复制实现。
  // 收起 = 回侧栏/常规 Drawer 形态；关闭面板仍走既有 X。tier=narrow
  // （右栏本来就是近全屏 Drawer）不显示展开入口。
  const [railExpanded, setRailExpanded] = React.useState(false);
  // beta9.112：项目页工作流/产物大抽屉宽度可拖动 + 记忆（默认 90% 宽）。
  const [bigW, setBigW] = React.useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem("wb.wfDrawerW") || "");
      if (Number.isFinite(saved) && saved >= 480) return saved;
    } catch {
      /* localStorage 不可用 → 用默认值 */
    }
    return Math.round(window.innerWidth * 0.9);
  });
  const bigWRef = React.useRef(bigW);
  bigWRef.current = bigW;
  const startBigDrag = React.useCallback((ev: ReactNS.MouseEvent) => {
    ev.preventDefault();
    const move = (e: MouseEvent) => {
      const w = Math.min(window.innerWidth - 40, Math.max(480, window.innerWidth - e.clientX));
      setBigW(Math.round(w));
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      try {
        window.localStorage.setItem("wb.wfDrawerW", String(bigWRef.current));
      } catch {
        /* 忽略持久化失败 */
      }
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }, []);
  const canExpand = tier !== "narrow";
  React.useEffect(() => {
    if (!canExpand || !railOpen) setRailExpanded(false);
  }, [canExpand, railOpen]);

  const railTabBtn = (
    key: WbRightTab,
    label: string,
    Icon: ReactNS.ComponentType<{ size?: number }>,
  ) => {
    const active = rightTab === key;
    return (
      <button
        key={key}
        type="button"
        data-rail-tab={key}
        onClick={() => onRightTabChange(key)}
        style={{
          border: "none",
          background: "transparent",
          cursor: "pointer",
          padding: "6px 10px",
          fontSize: 12.5,
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          color: active ? PRIMARY : t.textSecondary,
          fontWeight: active ? 700 : 400,
          borderBottom: `2px solid ${active ? PRIMARY : "transparent"}`,
          whiteSpace: "nowrap",
          flexShrink: 0,
        }}
      >
        <Icon size={14} /> {label}
      </button>
    );
  };

  const rail = (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0, background: t.bg }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          rowGap: 2,
          gap: 2,
          padding: "2px 6px",
          borderBottom: `1px solid ${t.border}`,
          flex: "0 0 auto",
        }}
      >
        {railTabBtn("workflow", tr("工作流"), TopologyIcon)}
        {railTabBtn("artifacts", tr("产物"), BoxIcon)}
        {railTabBtn("history", tr("历史"), HistoryIcon)}
        <div style={{ flex: 1 }} />
        {onOpenMembers ? (
          <button
            type="button"
            onClick={onOpenMembers}
            title={tr("项目成员")}
            style={{
              border: `1px solid ${t.border}`,
              background: "transparent",
              cursor: "pointer",
              color: t.textSecondary,
              borderRadius: 6,
              fontSize: 11,
              padding: "1px 6px",
              lineHeight: "16px",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            {tr("成员")}
          </button>
        ) : null}
        {/* beta9.30 T5：展开大窗口 / 收起回面板（narrow tier 不显示展开—— 
            右栏已是近全屏 Drawer，无更大形态）。文案各一个字。 */}
        {canExpand ? (
          railExpanded ? (
            <button
              type="button"
              onClick={() => setRailExpanded(false)}
              title={tr("收起")}
              style={{
                border: `1px solid ${t.border}`,
                background: "transparent",
                cursor: "pointer",
                color: t.textSecondary,
                borderRadius: 6,
                fontSize: 11,
                padding: "1px 6px",
                lineHeight: "16px",
              }}
            >
              {tr("收起")}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setRailExpanded(true)}
              title={tr("展开")}
              style={{
                border: `1px solid ${t.border}`,
                background: "transparent",
                cursor: "pointer",
                color: t.textSecondary,
                borderRadius: 6,
                fontSize: 11,
                padding: "1px 6px",
                lineHeight: "16px",
              }}
            >
              {tr("展开")}
            </button>
          )
        ) : null}
        <button
          type="button"
          onClick={() => {
            setRailExpanded(false);
            onRailOpenChange(false);
          }}
          aria-label={tr("关闭")}
          title={tr("关闭")}
          style={{
            border: "none",
            background: "transparent",
            cursor: "pointer",
            color: t.textSecondary,
            display: "inline-flex",
            alignItems: "center",
            padding: 4,
            flexShrink: 0,
          }}
        >
          <CloseIcon size={13} />
        </button>
      </div>
      <div style={{ flex: "1 1 auto", minHeight: 0, overflow: "auto" }}>
        {rightTab === "workflow" ? workflow : rightTab === "artifacts" ? artifacts : history}
      </div>
    </div>
  );

  // beta9.17 UI 层级改造：悬浮开合钮退役（用户指令「看板和工作流不要缩成一个
  // 悬浮按钮，要么顶部加按钮要么做成弹窗」）——开合入口 = 父级 tab 栏右侧的
  // 显式按钮（顶部按钮方案）；本壳不再渲染任何悬浮元素。

  // 非侧栏（<1024 / 窄屏）右栏 = Drawer；beta9.30 展开态换大窗口 Drawer。
  const railDrawer = !sideRail && railOpen && !railExpanded ? (
    <antd.Drawer
      open={railOpen}
      onClose={() => onRailOpenChange(false)}
      placement="right"
      width={Math.min(420, Math.max(280, Math.round(winW * 0.92)))}
      styles={{ body: { padding: 0, display: "flex", flexDirection: "column" } }}
      title={null}
      closable={false}
    >
      <div style={{ height: "100%", minHeight: 0 }}>{rail}</div>
    </antd.Drawer>
  ) : null;
  // beta9.30 T5：大窗口 = 右侧全高 Drawer，宽 min(960px, 68vw)；内容 =
  // 同一个 rail 节点（workflow/artifacts 面板实例），不复制实现。
  const railBigDrawer = railExpanded && railOpen ? (
    <antd.Drawer
      open
      onClose={() => setRailExpanded(false)}
      placement="right"
      width={bigW}
      styles={{ body: { padding: 0, display: "flex", flexDirection: "column" } }}
      title={null}
      closable={false}
    >
      <div style={{ height: "100%", minHeight: 0, position: "relative" }}>
        <div
          onMouseDown={startBigDrag}
          title={tr("拖动调整宽度")}
          style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, cursor: "col-resize", zIndex: 10 }}
        />
        <div style={{ height: "100%", minHeight: 0 }}>{rail}</div>
      </div>
    </antd.Drawer>
  ) : null;

  if (tier === "narrow") {
    // 窄屏单窗 back-stack：全屏聊天（center）> 选中项目群（selectedProjectNode）
    // > 项目列表（left，ProjectSidebar 窄屏自渲染 col1）。
    // 返回路径：聊天 onBack → 项目群 ‹ 返回 → 项目列表（再点选中项取消）。
    return (
      <div style={{ height: "100%", minHeight: 0, position: "relative" }}>
        {center ?? (selectedProjectNode ?? left)}
        {railDrawer}
        {railBigDrawer}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100%", minHeight: 0, position: "relative" }}>
      {!leftHidden ? (
        <>
          <div
            ref={leftColRef}
            style={{
              position: "relative",
              width: effectiveLeftWidth,
              flexShrink: 0,
              minWidth: 0,
              overflowY: "auto",
              overscrollBehavior: "contain",
              borderRight: `1px solid ${t.border}`,
            }}
          >
            {left}
            <button
              type="button"
              onClick={onHideLeft}
              title={tr("隐藏项目/群列表")}
              aria-label={tr("隐藏项目/群列表")}
              style={{
                position: "absolute",
                top: 8,
                right: 8,
                zIndex: 10,
                border: `1px solid ${t.border}`,
                background: t.bg,
                color: t.textSecondary,
                borderRadius: 6,
                cursor: "pointer",
                padding: "2px 7px",
                fontSize: 12,
                lineHeight: "18px",
              }}
            >
              ⟨
            </button>
          </div>
          <div
            onMouseDown={onStartLeftDrag}
            title={tr("拖动调整项目/群列表宽度")}
            style={{ width: 5, flexShrink: 0, cursor: "col-resize", background: "transparent" }}
          />
        </>
      ) : null}
      <div style={{ flex: 1, minWidth: 0, position: "relative", minHeight: 0 }}>
        {leftHidden && !center ? (
          <div style={{ position: "absolute", top: 10, left: 10, zIndex: 10 }}>{leftToggle}</div>
        ) : null}
        {center ?? placeholder}
      </div>
      {railVisible && !railExpanded ? (
        <>
          {/* beta9.30 T6：右栏宽拖拽 handle（rail 左缘 5px；a11y 同左栏
              分隔条——role=separator + ←/→ 调宽，Shift=大步）。 */}
          <div
            onMouseDown={onStartRailDrag}
            onKeyDown={(e: ReactNS.KeyboardEvent<HTMLDivElement>) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              e.preventDefault();
              const step = e.shiftKey ? 40 : 10;
              onRailWidthChange(
                railWidth + (e.key === "ArrowRight" ? step : -step),
              );
            }}
            role="separator"
            aria-orientation="vertical"
            aria-label={tr("拖动调整工作流/产物栏宽度")}
            aria-valuenow={railWidth}
            aria-valuemin={280}
            aria-valuemax={640}
            tabIndex={0}
            title={tr("拖动调整工作流/产物栏宽度")}
            style={{
              width: 5,
              flexShrink: 0,
              cursor: "col-resize",
              background: "transparent",
              borderLeft: `1px solid ${t.border}`,
            }}
          />
          <aside
            ref={railColRef}
            style={{
              width: railWidth,
              flexShrink: 0,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {rail}
          </aside>
        </>
      ) : null}
      {railDrawer}
      {railBigDrawer}
    </div>
  );
}
