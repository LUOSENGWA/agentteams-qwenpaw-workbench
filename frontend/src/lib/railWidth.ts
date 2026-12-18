// 项目页右栏（工作流/产物）宽度常量与 clamp（beta9.30 T6）。
// 纯函数抽离：WorkbenchPageLayout 持久化 + 单测共用同一口径。
// 左栏已有 380–680（projSplitW）；右栏默认 320、范围 280–640。

export const RAIL_WIDTH_DEFAULT = 320;
export const RAIL_WIDTH_MIN = 280;
export const RAIL_WIDTH_MAX = 640;

/** 右栏宽 clamp（非有限数 → 默认值；越界 → 边界）。 */
export function clampRailWidth(w: number | null | undefined): number {
  const n = typeof w === "number" ? w : Number(w);
  if (!Number.isFinite(n)) return RAIL_WIDTH_DEFAULT;
  return Math.min(RAIL_WIDTH_MAX, Math.max(RAIL_WIDTH_MIN, Math.round(n)));
}
