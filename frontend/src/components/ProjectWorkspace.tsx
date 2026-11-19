// ProjectWorkspace.tsx — 项目页三栏壳（P0-5 四 tab 收敛）。
//
// 布局权威 = UI 规格 20261117：左栏＝会话/项目列表（搜索+排序在列表组件内）、
// 中栏＝聊天、右栏＝「工作流 / 产物」子 tab。P0 不重做视觉，只做壳重排：
// - 宽屏（≥800，与聊天分栏同源判定）：左栏可折叠/可拖宽（复用聊天 tab 记忆）
//   + 中栏 + 右栏（窗口 ≥1024 常驻侧栏；<1024 收为可开合侧板/Drawer）；
// - 窄屏（<800）：沿用微信式单屏语义——列表页 ↔ 全屏聊天；
//   右栏内容收进 Drawer（右下角悬浮按钮开合），不挤占聊天宽度。
//
// 槽位（left/center/workflow/artifacts）由 WorkbenchPage 注入现有组件，
// 本壳不取数、不改业务状态——降低 P0 风险，便于 P1 换数据源。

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
  /** 宽屏判定（≥800，与聊天分栏同源）。 */
  wide: boolean;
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
    wide,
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
  const sideRail = wide && winW >= RIGHT_RAIL_MIN_WIN;
  // 右栏开合：初值按「常驻侧栏」形态；窄窗/Drawer 形态默认收起。
  const [railOpen, setRailOpen] = React.useState<boolean>(
    () => window.innerWidth >= RIGHT_RAIL_MIN_WIN,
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

  if (!wide) {
    // 窄屏微信式单屏：有选中房间 = 全屏聊天，否则列表页；右栏走 Drawer。
    return (
      <div style={{ height: "100%", minHeight: 0, position: "relative" }}>
        {center ?? left}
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
              title={tr("隐藏房间列表")}
              aria-label={tr("隐藏房间列表")}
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
            title={tr("拖动调整房间列表宽度")}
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
