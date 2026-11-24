/**
 * mobileQuickBar.ts — 移动端底部快捷条纯函数层（R2）。
 *
 * 断点 ≤600px 显示（桌面不渲染）；顶层 tab key 必须与 WorkbenchPage
 * 一致（桌面/移动端同一套 IA）。beta9.17 起五项 = 首页/项目/看板/管理/通知
 * （看板 = 独立全局任务板顶层 tab）。
 */

export const QUICK_BAR_MAX_WIDTH = 600;

export interface QuickBarItem {
  /** WorkbenchPage tab key（导航唯一契约）。 */
  key: string;
  /** 中文标签（渲染侧 tr()）。 */
  label: string;
}

export const QUICK_BAR_ITEMS: QuickBarItem[] = [
  { key: "home", label: "首页" },
  { key: "projects", label: "项目" },
  { key: "board", label: "看板" },
  { key: "team", label: "管理" },
  { key: "inbox", label: "通知" },
];

/** ≤600px（且宽为有效正数）才显示底部快捷条。 */
export function shouldShowQuickBar(width: number): boolean {
  return Number.isFinite(width) && width > 0 && width <= QUICK_BAR_MAX_WIDTH;
}
