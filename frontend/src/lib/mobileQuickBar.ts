/**
 * mobileQuickBar.ts — 移动端底部快捷条纯函数层。
 *
 * 断点 ≤600px 显示（桌面不渲染）；顶层 tab key 必须与 WorkbenchPage
 * 一致（桌面/移动端同一套 IA）。beta9.19 起任务看板移出顶层 = 首页
 * 「任务看板」卡入口；beta9.290 新增 join = 接入/纳管。
 */

export const QUICK_BAR_MAX_WIDTH = 600;

export interface QuickBarItem {
  /** WorkbenchPage tab key（导航唯一契约）。 */
  key: string;
  /** 中文标签（渲染侧 tr()）；短标签用于窄底栏，避免英文两行。 */
  label: string;
  shortLabel?: string;
}

export const QUICK_BAR_ITEMS: QuickBarItem[] = [
  { key: "home", label: "首页" },
  { key: "projects", label: "项目" },
  { key: "team", label: "管理" },
  { key: "join", label: "接入/纳管", shortLabel: "接入" },
  { key: "inbox", label: "通知" },
];

/** ≤600px（且宽为有效正数）才显示底部快捷条。 */
export function shouldShowQuickBar(width: number): boolean {
  return Number.isFinite(width) && width > 0 && width <= QUICK_BAR_MAX_WIDTH;
}
