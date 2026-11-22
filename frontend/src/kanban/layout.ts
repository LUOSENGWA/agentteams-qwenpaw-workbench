// 看板容器宽度断点（纯函数——把 dashboard 的 Tailwind 视口断点翻译成
// workbench 的容器宽度断点）。
//
// 为什么必须容器宽度而不是视口宽度：dashboard 是 Next.js 全屏页，Tailwind
// md/lg/xl 直接按视口宽触发；workbench 嵌在宿主控制台里，视口宽 ≠ 看板容器
// 宽（手机横屏 667px 视口里看板容器可能只有 380px）。workbench 全仓既定口径
// （workflowboard/boardMode.ts 同款）= ResizeObserver 实测容器宽，断点按
// 容器宽切。这里沿用同一口径，只把 dashboard 的断点值平移过来：
//
//   dashboard md:768  → flowCols 1→3（任务流程行三列起步）
//   dashboard xl:1280 → flowCols 3→5（任务流程行五列铺满）
//   dashboard lg:1024 → 双栏项目视图（左列表/右详情）
//
// 列高：dashboard 看板列固定 h-360px + 内部滚动（不随内容长高）；
// 移动端（容器 <768）dashboard 仍是 360px——保持。
// 项目视图高度：dashboard 用 h-[calc(100vh-220px)] 视口锚定；workbench
// 容器化后改用容器高（实测）锚定，同语义。

export interface KanbanLayout {
  flowCols: number;
  attentionCols: number;
  /** 是否双栏项目视图（左列表 + 右详情）；否则上下堆叠。 */
  projectTwoPane: boolean;
  /** 列高（px；固定 360，列内滚动）。 */
  columnHeight: number;
  /** 项目视图整体高度（px；容器高锚定，传容器实测高）。 */
  projectViewHeight: number;
  /** 项目列表区最大高（px；移动端限高 + 滚动，桌面撑满）。 */
  projectListMaxH: number;
  projectDetailMaxH: number;
}

const MD = 768;
const LG = 1024;
const XL = 1280;

/** 容器宽 + 容器高 → 布局参数。width/height 由 KanbanPage 的 ResizeObserver
 * 实测传入（与 boardMode.ts 同一测量面）。 */
export function kanbanLayout(width: number, height: number): KanbanLayout {
  return {
    flowCols: width >= XL ? 5 : width >= MD ? 3 : 1,
    attentionCols: width >= MD ? 3 : 1,
    projectTwoPane: width >= LG,
    columnHeight: 360,
    // dashboard h-[calc(100vh-220px)]：视口锚定 → 容器锚定同值。
    projectViewHeight: Math.max(320, height - 220),
    projectListMaxH: width >= LG ? Math.max(120, height - 220) : 384,
    projectDetailMaxH: width >= LG ? Math.max(120, height - 260) : 384,
  };
}
