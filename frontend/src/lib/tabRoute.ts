/**
 * tabRoute.ts — 顶层 tab 路由与持久化迁移纯函数层（P0-5 四 tab 收敛；
 * 0.5.2-beta9.17 UI 层级改造扩为 5 tab：看板 = 独立全局视图）。
 *
 * 现行信息架构（UI 规格 20261117 + 用户指令 2026-11-24「看板是独立的，
 * 所有的项目和任务，所以不要和工作流放一起」，权威）：顶栏 5 个 tab——
 * 首页(home) / 项目(projects) / 看板(board) / 管理(team) / 通知(inbox)。
 * 看板 = 全局任务板（跨所有项目）独立顶层视图；项目页右栏「工作流」
 * = 当前项目作用域视图（不再是全局板）。
 * 旧 10 tab 的 chat/workflow/artifacts 收进「项目」页（工作流/产物=右栏子 tab），
 * knowledge/selfcheck/models/settings 收进「管理」页（页内临时入口行）。
 *
 * 本层只做「旧 key → 新 key + 子状态」的纯映射：
 * - 渲染侧（WorkbenchPage）用去程映射装配 tab；
 * - 持久化（localStorage ui-state）用同一函数做一次性迁移，避免旧用户
 *   打开插件落到 activeKey 无匹配的空白内容区；
 * - 未知 key 一律落 home（诚实兜底，不白屏）。
 *
 * 运行：node --test tests/tab-route.test.mts
 */

/** 顶层 tab key（导航唯一契约，与 WorkbenchPage/移动端快捷条共用）。 */
export type WbTabKey = "home" | "projects" | "board" | "team" | "inbox";

/** 项目页右栏子 tab。 */
export type WbRightTab = "workflow" | "artifacts";

/** 管理页域（P0-B item4：5→9，与 ManagePage/useManageNav 同构——
 * 前 5 为 ManageRail 栏内域，后 4 为全页域；原 P0 临时入口行已删）。 */
export type WbManageSection =
  | "team"
  | "crd"
  | "people"
  | "cluster"
  | "files"
  | "knowledge"
  | "models"
  | "selfcheck"
  | "settings";

/** 顶层 tab 顺序 = 顶栏/移动端快捷条渲染顺序（权威 IA：首页/项目/看板/管理/通知）。 */
export const WB_TAB_KEYS: readonly WbTabKey[] = ["home", "projects", "board", "team", "inbox"];

export const WB_RIGHT_TABS: readonly WbRightTab[] = ["workflow", "artifacts"];

export const WB_MANAGE_SECTIONS: readonly WbManageSection[] = [
  "team",
  "crd",
  "people",
  "cluster",
  "files",
  "knowledge",
  "models",
  "selfcheck",
  "settings",
];

export interface TabRoute {
  /** 新顶层 tab。 */
  tab: WbTabKey;
  /** 需要顺带选中的右栏子 tab（仅旧 workflow/artifacts tab 迁移时给出）。 */
  rightTab?: WbRightTab;
  /** 需要顺带选中的管理页域（旧 knowledge/models/selfcheck/settings tab 迁移时给出）。 */
  manageSection?: WbManageSection;
  /** 旧「待决策」tab 收编进通知页待决策子页。 */
  attentionSubTab?: boolean;
}

/** 未知/空 key 落 home。 */
export function resolveTabRoute(raw: string | null | undefined): TabRoute {
  switch (raw) {
    case "home":
      return { tab: "home" };
    // 旧聊天 tab + 新项目 tab 同落项目页（右栏保持上次记忆）。
    case "chat":
    case "projects":
      return { tab: "projects" };
    // beta9.17 新增：看板 = 独立顶层 tab（全局任务板，原顶层 workflow tab
    // 的直连——旧顶层 workflow tab 已并入项目页右栏，此为全新入口）。
    case "board":
      return { tab: "board" };
    case "workflow":
      return { tab: "projects", rightTab: "workflow" };
    case "artifacts":
      return { tab: "projects", rightTab: "artifacts" };
    case "inbox":
      return { tab: "inbox" };
    case "attention":
      return { tab: "inbox", attentionSubTab: true };
    case "team":
      return { tab: "team" };
    case "knowledge":
      return { tab: "team", manageSection: "knowledge" };
    case "models":
      return { tab: "team", manageSection: "models" };
    case "selfcheck":
      return { tab: "team", manageSection: "selfcheck" };
    case "settings":
      return { tab: "team", manageSection: "settings" };
    // 10/26-10/29 下线归并的旧 tab（技能中心/运维/审计）：管理页兜底。
    case "skill-center":
    case "skills":
    case "ops":
    case "audit":
      return { tab: "team" };
    default:
      return { tab: "home" };
  }
}

export function isWbTabKey(raw: string | null | undefined): raw is WbTabKey {
  return !!raw && (WB_TAB_KEYS as readonly string[]).includes(raw);
}

export function normalizeRightTab(raw: string | null | undefined): WbRightTab | undefined {
  return !!raw && (WB_RIGHT_TABS as readonly string[]).includes(raw)
    ? (raw as WbRightTab)
    : undefined;
}

export function normalizeManageSection(
  raw: string | null | undefined,
): WbManageSection | undefined {
  return !!raw && (WB_MANAGE_SECTIONS as readonly string[]).includes(raw)
    ? (raw as WbManageSection)
    : undefined;
}
