// 项目任务 DAG 分层布局（纯函数，自 components/WorkflowDag.tsx 抽出：
// node --test / vitest 直接加载；WorkflowDagSvg 只做 SVG 渲染）。
//
// 朝向（beta9.30 T4，用户指令「窄屏纵向 / 宽屏横向」）：
// - horizontal（默认）= 现状：层序纵向堆叠（layer → y），同层节点横向排开
//   （index → x）；
// - vertical = 轴向互换（layer → x，同层节点纵向堆叠 index → y）——
//   即同一 byLayer 数据按转置轴排布，供窄面板（<560px）使用纵向流。
// 两朝向共用同一套节点尺寸/间距常量；坐标对应关系由单测固化。

export type DagOrientation = "horizontal" | "vertical";

/** 布局输入节点：只需 id + 依赖深度（层号）。 */
export interface DagLayoutNode {
  id: string;
  layer: number;
}

export interface DagLayoutOptions {
  nodeWidth?: number;
  nodeHeight?: number;
  gapX?: number;
  gapY?: number;
  padding?: number;
}

export interface DagLayout {
  width: number;
  height: number;
  positions: Map<string, { x: number; y: number }>;
}

export const DAG_DEFAULT_OPTIONS: Required<DagLayoutOptions> = {
  nodeWidth: 200,
  nodeHeight: 44,
  gapX: 24,
  gapY: 64,
  padding: 12,
};

/**
 * 分层布局：
 * - horizontal：层行从上到下（层内水平排列、整行居中——现状观感）；
 * - vertical：层列从左到右（层内垂直排列、整列居中——纵向流）。
 */
export function layoutProjectDag(
  nodes: DagLayoutNode[],
  options: DagLayoutOptions = {},
  orientation: DagOrientation = "horizontal",
): DagLayout {
  const { nodeWidth, nodeHeight, gapX, gapY, padding } = {
    ...DAG_DEFAULT_OPTIONS,
    ...options,
  };

  const byLayer = new Map<number, DagLayoutNode[]>();
  for (const n of nodes) {
    const arr = byLayer.get(n.layer) ?? [];
    arr.push(n);
    byLayer.set(n.layer, arr);
  }
  const layers = Array.from(byLayer.keys()).sort((a, b) => a - b);
  const positions = new Map<string, { x: number; y: number }>();
  if (layers.length === 0) return { width: 0, height: 0, positions };

  // 每层的“主轴长度”（层内节点排开的长度）与最大行/列尺寸。
  const layerExtents = layers.map((layer) => {
    const cnt = (byLayer.get(layer) ?? []).length;
    return orientation === "horizontal"
      ? cnt * nodeWidth + Math.max(0, cnt - 1) * gapX
      : cnt * nodeHeight + Math.max(0, cnt - 1) * gapY;
  });
  const maxExtent = Math.max(...layerExtents);

  layers.forEach((layer, li) => {
    const layerNodes = byLayer.get(layer) ?? [];
    const offset = (maxExtent - layerExtents[li]) / 2; // 层整体居中
    let cursor = padding + offset;
    for (const n of layerNodes) {
      if (orientation === "horizontal") {
        // layer → y；层内 index → x。
        positions.set(n.id, { x: cursor, y: li * gapY + 8 });
        cursor += nodeWidth + gapX;
      } else {
        // layer → x；层内 index → y（转置轴）。
        positions.set(n.id, { x: li * (nodeWidth + gapX) + padding, y: cursor });
        cursor += nodeHeight + gapY;
      }
    }
  });

  const width =
    orientation === "horizontal"
      ? maxExtent + 2 * padding
      : layers.length * nodeWidth +
        Math.max(0, layers.length - 1) * gapX +
        2 * padding;
  const height =
    orientation === "horizontal"
      ? layers.length * gapY + nodeHeight
      : maxExtent + 2 * padding;
  return { width, height, positions };
}
