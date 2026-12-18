/**
 * ManageRail.tsx — 「管理」页左栏十域导航。
 *
 * P0-B item4 正式并入：团队 / CRD / 人员 / 文件 / 集群（原有五域）+
 * 知识库 / 模型（仅管理员）/ 自检 / 配置（原独立 tab，WorkbenchPage
 * 临时入口行已删，统一走本栏）。
 * L1 分权（0.5.1-beta1.3）：CRD / 人员 / 集群 = L1 管理面，L2 账号整行隐藏
 * （不再渲染「需要 L1」引导）；L1 行为不变。
 * beta9.38（2026-11-25，用户裁定 L2 也应有 KB/KG 管理）：知识库行开放给 L2
 * ——L2 数据面 = 控制器 #1208 workspace-files 团队作用域通道（只读、本团队
 * Agent；跨团队 404 天然隔离），与 dashboard knowledge 区同数据面；严格
 * publication-only 模型随 W4 Knowledge API（service）落地后收口。
 * 呈现（ManagePage 决定）：wide 内联 200 栏 / 四栏恒内联 160（收起 56
 * icon-only，collapsed=true，16.30）/ medium·narrow 抽屉覆盖。
 * 行高 ≥44 触控命中（.wb-touch 全局档只管 antd 控件，自写 button 在此自保）；
 * hover 高亮走 t.hoverBg（鼠标增强，触屏不依赖）。
 */
import type * as ReactNS from "react";

import { PRIMARY } from "../WorkbenchPageShared";
import { useThemeColors } from "../theme";
import { useT } from "../i18n";
import {
  BoltIcon,
  BrainIcon,
  CodeIcon,
  BoxIcon,
  DocIcon,
  FolderIcon,
  NotesIcon,
  RobotIcon,
  SearchIcon,
  SettingsIcon,
  TeamIcon,
  UsersIcon,
  WrenchIcon,
} from "../components/icons";
import type { ManageSection } from "./useManageNav";
import {
  isManageSectionHiddenByCapabilities,
  type ControllerCapabilities,
} from "../lib/controllerCapabilities";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

/** P0-B item4：九域正式并入 ManageRail（原「管理页临时入口行」的 4 个域
 * 从 WorkbenchPage 迁入本栏；models 行仅管理员可见）。 */
const RAIL_ITEMS: {
  key: ManageSection;
  label: string;
  Icon: ReactNS.ComponentType<{
    size?: number;
    style?: ReactNS.CSSProperties;
    className?: string;
  }>;
  /** 仅 L1 管理员可见（isAdmin=false → 整行不渲染；0.5.1-beta1.3 扩至
   *  CRD/人员/集群/知识库；beta9.38 知识库行解除——L2 经团队作用域
   *  workspace-files 通道只读本团队 Agent KB；beta9.46 TOPO-Q4 产物管理行
   *  解除——L2 见本团队 scope 产物（Artifacts visibleTeamIds，fail-closed））。
   * */
  adminOnly?: boolean;
}[] = [
  { key: "team", label: "团队管理", Icon: TeamIcon },
  { key: "crd", label: "CRD 管理", Icon: NotesIcon, adminOnly: true },
  { key: "people", label: "人员管理", Icon: UsersIcon, adminOnly: true },
  { key: "files", label: "文件管理", Icon: FolderIcon },
  // beta9.46 TOPO-Q4：产物管理对 L1+L2 开放（L2 = 团队 scope，数据过滤在
  // Artifacts visibleTeamIds；L1/L2 权限范围三源交叉验证见 state/r1-2
  // TOPOLOGY-GAP-AND-DELTA-20261126.md TOPO-Q4 裁决）。
  { key: "artifacts", label: "产物管理", Icon: BoxIcon },
  { key: "cluster", label: "集群管理", Icon: WrenchIcon, adminOnly: true },
  { key: "knowledge", label: "知识库", Icon: DocIcon },
  { key: "skills", label: "技能中心", Icon: BoltIcon },
  { key: "models", label: "模型", Icon: BrainIcon, adminOnly: true },
  { key: "selfcheck", label: "自检", Icon: SearchIcon },
  { key: "settings", label: "配置", Icon: SettingsIcon },
  // #1681 Phase 1：外部纳管 Agent / 接入码管理面（L1-only；C-1/C-2/C-3/C-7
  // 走既有通用 Controller 代理）。
  { key: "external", label: "外部 Agent", Icon: RobotIcon, adminOnly: true },
  // 全局编码执行记录（dashboard 对齐项：仅 L1；数据面 = Controller /api/v1/coding-runs 只读）。
  { key: "codingruns", label: "编码执行", Icon: CodeIcon, adminOnly: true },
];

export default function ManageRail({
  section,
  onSelect,
  collapsed = false,
  isAdmin = true,
  capabilities,
}: {
  section: ManageSection;
  onSelect: (s: ManageSection) => void;
  /** L1 门控：非 L1隐藏全部 adminOnly 行（模型/CRD/人员/集群）。
   *  默认 true（内部调用者都是 WorkbenchPage 门控后的上下文；显式传 false 时行级过滤）。 */
  isAdmin?: boolean;
  /** 四栏收起态（16.30）：icon-only，按钮居中（56px 栏），
   * title/aria-label 承载标签；非收起态行为完全不变。 */
  collapsed?: boolean;
  /** Controller 能力探测结果（旧 Controller 隐藏知识库 / 外部 Agent 新域）。 */
  capabilities?: ControllerCapabilities;
}) {
  const t = useThemeColors();
  const tr = useT();
  return (
    <nav
      aria-label={tr("管理导航")}
      style={{ display: "flex", flexDirection: "column", gap: 4, width: "100%" }}
    >
      {RAIL_ITEMS.filter(
        (item) =>
          (!item.adminOnly || isAdmin) &&
          !isManageSectionHiddenByCapabilities(item.key, capabilities),
      ).map(
        ({ key, label, Icon }) => {
        const active = section === key;
        return (
          <button
            key={key}
            type="button"
            aria-current={active ? "page" : undefined}
            title={collapsed ? tr(label) : undefined}
            aria-label={collapsed ? tr(label) : undefined}
            onClick={() => onSelect(key)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: collapsed ? "center" : undefined,
              gap: 10,
              minHeight: 44,
              padding: collapsed ? 0 : "0 12px",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
              width: "100%",
              textAlign: "left",
              fontSize: 13.5,
              fontWeight: active ? 700 : 400,
              color: active ? PRIMARY : t.textSecondary,
              background: active ? t.accentBg : "transparent",
            }}
            onMouseEnter={(e) => {
              if (!active) e.currentTarget.style.background = t.hoverBg;
            }}
            onMouseLeave={(e) => {
              if (!active) e.currentTarget.style.background = "transparent";
            }}
          >
            <Icon size={16} />
            {!collapsed ? tr(label) : null}
          </button>
        );
        },
      )}
    </nav>
  );
}
