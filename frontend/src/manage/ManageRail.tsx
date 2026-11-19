/**
 * ManageRail.tsx — 「管理」页左栏九域导航（L0）。
 *
 * P0-B item4 正式并入：团队 / CRD / 人员 / 文件 / 集群（原有五域）+
 * 知识库 / 模型（仅管理员）/ 自检 / 配置（原独立 tab，WorkbenchPage
 * 临时入口行已删，统一走本栏）。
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
  BrainIcon,
  DocIcon,
  FolderIcon,
  NotesIcon,
  SearchIcon,
  SettingsIcon,
  TeamIcon,
  UsersIcon,
  WrenchIcon,
} from "../components/icons";
import type { ManageSection } from "./useManageNav";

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
  /** 仅管理员可见（沿用原独立 tab 的模型门控）。 */
  adminOnly?: boolean;
}[] = [
  { key: "team", label: "团队管理", Icon: TeamIcon },
  { key: "crd", label: "CRD 管理", Icon: NotesIcon },
  { key: "people", label: "人员管理", Icon: UsersIcon },
  { key: "files", label: "文件管理", Icon: FolderIcon },
  { key: "cluster", label: "集群管理", Icon: WrenchIcon },
  { key: "knowledge", label: "知识库", Icon: DocIcon },
  { key: "models", label: "模型", Icon: BrainIcon, adminOnly: true },
  { key: "selfcheck", label: "自检", Icon: SearchIcon },
  { key: "settings", label: "配置", Icon: SettingsIcon },
];

export default function ManageRail({
  section,
  onSelect,
  collapsed = false,
  isAdmin = true,
}: {
  section: ManageSection;
  onSelect: (s: ManageSection) => void;
  /** 管理员门控：非管理员隐藏 adminOnly 行（模型）。默认 true（内部调用者
   * 都是 WorkbenchPage 门控后的上下文；显式传 false 时行级过滤）。 */
  isAdmin?: boolean;
  /** 四栏收起态（16.30）：icon-only，按钮居中（56px 栏），
   * title/aria-label 承载标签；非收起态行为完全不变。 */
  collapsed?: boolean;
}) {
  const t = useThemeColors();
  const tr = useT();
  return (
    <nav
      aria-label={tr("管理导航")}
      style={{ display: "flex", flexDirection: "column", gap: 4, width: "100%" }}
    >
      {RAIL_ITEMS.filter((item) => !item.adminOnly || isAdmin).map(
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
