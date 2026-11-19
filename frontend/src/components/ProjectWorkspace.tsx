// ProjectWorkspace.tsx — 项目页窗口壳（P0-5 四 tab 收敛；0.5.1-beta1.5 窗口模型）。
//
// 布局权威 = UI 规格 20261117 + 02-UI规格 §窗口模型（每个顶 tab = 独立窗口，
// 按屏宽适配）。项目 tab 窗口 = 左栏两列（col1 项目 / col2 该项目群）+ 中栏
// 聊天 + 右栏「工作流 / 产物」：
// - 宽屏（≥1280）：四区并排；右栏常驻侧栏；
// - 中屏（768–1279）：收右栏为 Drawer（悬浮钮开合）；左栏两列保留；
// - 窄屏（<768）：单窗全屏 back-stack——项目列表 → 项目群（selectedProjectNode）
//   → 全屏聊天（center）；右栏 Drawer。
// 聊天自身分栏阈值（800）与窗口 tier 阈值不同源——本壳只用 tier。
//
// 槽位（left/center/selectedProjectNode/workflow/artifacts）由 WorkbenchPage
// 注入现有组件，本壳不取数、不改业务状态。

import type * as ReactNS from "react";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { PRIMARY } from "./RoomChatShared";
import { BoxIcon, CloseIcon, TopologyIcon } from "./icons";
import type { WbRightTab } from "../lib/tabRoute";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

/** 右栏常驻侧栏的最小窗口宽（UI 规格：1024 以下收为可开合侧板）。 */
export const RIGHT_RAIL_MIN_WIN = 1024;
/** 侧栏宽（P1 再做可拖拽）。 */
const RAIL_WIDTH = 320;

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
  /** 右栏子 tab（持久化于 WorkbenchPage ui-state）。 */
  rightTab: WbRightTab;
  onRightTabChange: (next: WbRightTab) => void;
  /** 窄屏 back-stack 中间层：选中项目的群列表（全屏）；null/undefined = 无选中。 */
  selectedProjectNode?: ReactNS.ReactNode | null;
  /** 左栏折叠态（复用聊天 tab 的 chatListHidden 记忆）。 */
  leftHidden: boolean;
  /** 左栏宽（复用 chatSplitW）。 */
  leftWidth: number;
  /** 左栏拖宽（复用 startChatSplitDrag）。 */
  onStartLeftDrag: (e: ReactNS.MouseEvent) => void;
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
    rightTab,
    onRightTabChange,
    selectedProjectNode,
    leftHidden,
    leftWidth,
    onStartLeftDrag,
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
  // 窗口模型 tier（02-UI规格 §窗口模型断点）：≥1280 多栏 / 768–1279 收右栏与
  // 次列 / <768 单窗全屏。右栏侧栏形态只给宽屏（中屏收 Drawer）。
  const tier: "wide" | "mid" | "narrow" =
    winW >= 1280 ? "wide" : winW >= 768 ? "mid" : "narrow";
  // 宽屏加载后拖入窄屏：Drawer 初值 true 会残留为全宽覆盖层（Drawer portal
  // 到 body，还会盖过其它 keep-alive tab）——进入窄屏 tier 自动收起；悬浮钮
  // 仍可重新打开（窄屏右栏唯一入口）。
  React.useEffect(() => {
    if (tier === "narrow") setRailOpen(false);
  }, [tier]);
  const sideRail = tier === "wide";
  // 右栏开合：初值按「常驻侧栏」形态；Drawer 形态默认收起。
  const [railOpen, setRailOpen] = React.useState<boolean>(
    () => window.innerWidth >= 1280,
  );
  const railVisible = sideRail && railOpen;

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
          gap: 2,
          padding: "2px 6px",
          borderBottom: `1px solid ${t.border}`,
          flex: "0 0 auto",
        }}
      >
        {railTabBtn("workflow", tr("工作流"), TopologyIcon)}
        {railTabBtn("artifacts", tr("产物"), BoxIcon)}
        <div style={{ flex: 1 }} />
        <button
          type="button"
          onClick={() => setRailOpen(false)}
          aria-label={tr("收起")}
          title={tr("收起")}
          style={{
            border: "none",
            background: "transparent",
            cursor: "pointer",
            color: t.textSecondary,
            display: "inline-flex",
            alignItems: "center",
            padding: 4,
          }}
        >
          <CloseIcon size={13} />
        </button>
      </div>
      <div style={{ flex: "1 1 auto", minHeight: 0, overflow: "auto" }}>
        {rightTab === "workflow" ? workflow : artifacts}
      </div>
    </div>
  );

  // 右栏收起/非侧栏形态：右下角悬浮开合钮（不遮挡聊天头与移动端快捷条——
  // main 内容区底部已为快捷条留 60px padding）。
  const railToggle = (
    <button
      type="button"
      onClick={() => setRailOpen(true)}
      aria-label={tr("展开")}
      title={`${tr("展开")} ${tr("工作流")} / ${tr("产物")}`}
      style={{
        position: "absolute",
        right: 12,
        bottom: 12,
        zIndex: 20,
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        height: 30,
        padding: "0 10px",
        border: `1px solid ${t.border}`,
        borderRadius: 15,
        background: t.bg,
        color: t.textSecondary,
        cursor: "pointer",
        fontSize: 12,
        boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
      }}
    >
      <TopologyIcon size={13} /> {tr("工作流")} / {tr("产物")}
    </button>
  );

  // 非侧栏（<1024 / 窄屏）右栏 = Drawer。
  const railDrawer = !sideRail ? (
    <antd.Drawer
      open={railOpen}
      onClose={() => setRailOpen(false)}
      placement="right"
      width={Math.min(420, Math.max(280, Math.round(winW * 0.92)))}
      styles={{ body: { padding: 0, display: "flex", flexDirection: "column" } }}
      title={null}
      closable={false}
    >
      <div style={{ height: "100%", minHeight: 0 }}>{rail}</div>
    </antd.Drawer>
  ) : null;

  if (tier === "narrow") {
    // 窄屏单窗 back-stack：全屏聊天（center）> 选中项目群（selectedProjectNode）
    // > 项目列表（left，ProjectSidebar 窄屏自渲染 col1）。
    // 返回路径：聊天 onBack → 项目群 ‹ 返回 → 项目列表（再点选中项取消）。
    return (
      <div style={{ height: "100%", minHeight: 0, position: "relative" }}>
        {center ?? (selectedProjectNode ?? left)}
        {!railVisible ? railToggle : null}
        {railDrawer}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100%", minHeight: 0, position: "relative" }}>
      {!leftHidden ? (
        <>
          <div
            style={{
              position: "relative",
              width: leftWidth,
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
        {!railVisible ? railToggle : null}
      </div>
      {railVisible ? (
        <aside
          style={{
            width: RAIL_WIDTH,
            flexShrink: 0,
            minHeight: 0,
            borderLeft: `1px solid ${t.border}`,
            display: "flex",
            flexDirection: "column",
          }}
        >
          {rail}
        </aside>
      ) : null}
      {railDrawer}
    </div>
  );
}
