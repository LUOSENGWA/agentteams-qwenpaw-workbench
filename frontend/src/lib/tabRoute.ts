/**
 * tabRoute.ts — 顶层 tab 路由与持久化迁移纯函数层（P0-5 四 tab 收敛；
 * 0.5.2-beta9.19：任务看板移出顶层 tab = 首页入口「任务看板」独立页（beta9.20 定型），
 * 顶栏回到 4 tab；工作流（项目/房间作用域）与任务看板 = 两个东西，
 * 用户指令 2026-11-24「工作流和任务看板是两个东西，任务看板移出到
 * 首页入口」，权威）。
 *
 * 现行信息架构：顶栏 4 个 tab——首页(home) / 项目(projects) / 管理(team)
 * / 通知(inbox)。任务看板 = 全局任务板（跨所有项目）由首页「任务看板」
 * 入口打开的独立页（openTaskBoard 路由旗标；首页 tab 内容区独占渲染、HomePage 卸载）；beta9.21 起为唯一入口（项目页右栏不再有看板按钮）；项目页右栏「工作流」
 * = 当前项目/房间作用域视图。
 * 旧 10 tab 的 chat/workflow/artifacts 收进「项目」页（工作流/产物=右栏子 tab），
 * knowledge/selfcheck/models/settings 收进「管理」页（页内临时入口行）。
 * 旧顶层 board tab（beta9.17）→ home + openTaskBoard（迁移不破旧持久化）。
 *
 * 本层只做「旧 key → 新 key + 子状态」的纯映射：
 * - 渲染侧（WorkbenchPage）用去程映射装配 tab；
 * - 持久化（localStorage ui-state）用同一函数做一次性迁移，避免旧用户
 *   打开插件落到 activeKey 无匹配的空白内容区；
 * - 未知 key 一律落 home（诚实兜底，不白屏）。
 *
 * 运行：node --test tests/tab-route.test.mts
 */

/** 顶层 tab key（导航唯一契约，与 WorkbenchPage/移动端快捷条共用）。
 * beta9.19 起任务看板移出顶层 = 首页入口独立页（见 openTaskBoard）；
 * beta9.290 新增「接入/纳管」(join) 用户入口（本机 QwenPaw 助手绑定）。 */
export type WbTabKey = "home" | "projects" | "team" | "join" | "inbox";

/** 项目页右栏子 tab（工作流 / 产物 / 历史——三者都是选中项目的次级只读面）。 */
export type WbRightTab = "workflow" | "artifacts" | "history";

/** 管理页域（P0-B item4：5→9，与 ManagePage/useManageNav 同构——
 * 前 5 为 ManageRail 栏内域，后 4 为全页域；原 P0 临时入口行已删。
 * beta9.33：+「产物管理」全页域（MFGraph 产物总管理面，L1-only）→ 9→10。 */
export type WbManageSection =
  | "team"
  | "crd"
  | "people"
  | "cluster"
  | "files"
  | "knowledge"
  | "models"
  | "selfcheck"
  | "settings"
  | "artifacts"
  | "external"
  | "codingruns"
  | "skills";

/** 顶层 tab 顺序 = 顶栏/移动端快捷条渲染顺序（权威 IA：首页/项目/管理/
 * 接入纳管/通知；beta9.19 起任务看板 = 首页入口，不在顶层）。 */
export const WB_TAB_KEYS: readonly WbTabKey[] = ["home", "projects", "team", "join", "inbox"];

export const WB_RIGHT_TABS: readonly WbRightTab[] = ["workflow", "artifacts", "history"];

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
  "artifacts",
  "external",
  "codingruns",
  "skills",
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
  /** beta9.19：顺带打开首页入口「任务看板」独立页（旧顶层 board tab 迁移 / 入口跳转）。 */
  openTaskBoard?: boolean;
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
    // beta9.19：任务看板移出顶层 = 首页入口独立页。旧持久化 key "board"
    // （beta9.17 期间写入的 ui-state）与旧入口（beta9.20 项目页「去看板」按钮，
    // beta9.21 已移除）一律落首页 + 打开独立页——迁移不破，语义不丢。
    case "board":
      return { tab: "home", openTaskBoard: true };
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
    // 本机 QwenPaw 助手接入/纳管入口（不是人类登录）。
    case "join":
    case "onboarding":
      return { tab: "join" };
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
      return { tab: "team", manageSection: "skills" };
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
