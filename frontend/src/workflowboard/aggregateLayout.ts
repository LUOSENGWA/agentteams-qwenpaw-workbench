import type { AggKind, AggNode } from "./aggregateModel";
export type { AggKind, AggNode } from "./aggregateModel";

export const COL_W = 224;
export const ROW_H = 54;
export const PAD = 20;
/** Compact rail padding (CSS px); keeps two 124px cards legible at ~100% in 304px. */
export const PAD_COMPACT = 8;
export const CARD_H = 48;
/** Compact rail cards use two title lines; still fits 8 rows in a 304px rail at ~100%. */
export const CARD_H_COMPACT = 56;
export const CARD_W: Record<AggKind, number> = {
  project: 178,
  subproject: 170,
  room: 160,
  workflow: 156,
};
/** Narrow rails use compact cards so at least two siblings can share a row. */
export const CARD_W_COMPACT: Record<AggKind, number> = {
  project: 124,
  subproject: 124,
  room: 124,
  workflow: 124,
};

type Pos = { x: number; y: number };

export type AggGroupLabel = { id: string; name: string; x: number; y: number };

/** 分组标签锚到该组第一个可见项目根节点的实际位置；根树打包后不同组的
 * 标签跟随各自项目，不再全部挤在画布左边缘/同一 y。 */
export function layoutAggGroupLabels(
  nodes: Map<string, AggNode>,
  visible: Set<string>,
  pos: Map<string, Pos>,
  projectGroupOf: (projectId: string) => string,
  orgGroups: { id: string; name: string }[],
  ungroupedLabel: string,
): AggGroupLabel[] {
  const labels: AggGroupLabel[] = [];
  const seen = new Set<string>();
  nodes.forEach((n) => {
    if (n.kind !== "project" || !visible.has(n.id)) return;
    const gid = projectGroupOf(n.projectId) || "__none__";
    if (seen.has(gid)) return;
    seen.add(gid);
    const name =
      gid === "__none__"
        ? ungroupedLabel
        : orgGroups.find((g) => g.id === gid)?.name || gid;
    const p = pos.get(n.id);
    if (p) labels.push({ id: gid, name, x: p.x, y: p.y });
  });
  return labels;
}

/** 分层树布局：横向 = 层级从左到右、叶子按 y 顺序排；纵向 = 层级从上到下、
 * 叶子按 x 顺序排。每个项目根节点是一棵独立的可见子树，按包围盒多列打包，
 * 避免大量项目时排成一条超长单列；空树/单树保持原有朝向语义。 */
export function layoutAggTree(
  nodes: Map<string, AggNode>,
  visible: Set<string>,
  orientation: "horizontal" | "vertical" = "horizontal",
  wrapWidth = 1160,
  cardWidths: Record<AggKind, number> = CARD_W,
): { pos: Map<string, Pos>; edges: { from: string; to: string }[]; width: number; height: number } {
  const roots: string[] = [];
  nodes.forEach((n) => {
    if (!n.parent && visible.has(n.id)) roots.push(n.id);
  });
  const vertical = orientation === "vertical";
  const rowStep = vertical ? (cardWidths.workflow < CARD_W.workflow ? CARD_H_COMPACT : CARD_H) + 36 : ROW_H;
  const colStep = vertical ? cardWidths.workflow + 24 : COL_W;
  type TreeLayout = {
    pos: Map<string, Pos>;
    edges: { from: string; to: string }[];
    width: number;
    height: number;
  };
  const compactCards = cardWidths.workflow < CARD_W.workflow;
  const pad = compactCards ? PAD_COMPACT : PAD;
  const cardH = compactCards ? CARD_H_COMPACT : CARD_H;
  const vGapX = compactCards ? 12 : 24;
  const vGapY = 28;
  const vParentGap = 36;
  /** Vertical trees wrap siblings into rows inside wrapWidth. Each subtree is
   * a rectangular block, so a tall/wide project still fits a narrow rail
   * instead of one endless horizontal lane row. */
  const layoutVerticalRootTree = (rootId: string): TreeLayout => {
    const limit = Math.max(cardWidths.project, wrapWidth);
    const build = (id: string): TreeLayout => {
      const n = nodes.get(id)!;
      const kids = n.children.filter((child) => visible.has(child));
      if (kids.length === 0) {
        return {
          pos: new Map([[id, { x: 0, y: 0 }]]),
          edges: [],
          width: cardWidths[n.kind],
          height: cardH,
        };
      }
      // Sandglass's down map stacks leaf work under its parent column. In a
      // vertical aggregate this keeps a room/task-group subtree only as wide
      // as its cards instead of summing side-by-side tasks; sibling task
      // groups can then share rows under the project root. Project roots keep
      // their own row wrapping so a portfolio stays an overview grid.
      const leafKids =
        n.kind !== "project" &&
        kids.every((kid) => {
          const child = nodes.get(kid);
          return !child || !child.children.some((c) => visible.has(c));
        });
      type Item = { id: string; x: number; tree: TreeLayout };
      type Row = { items: Item[]; width: number; height: number };
      const rows: Row[] = [];
      let current: Item[] = [];
      let cursor = 0;
      let rowWidth = 0;
      let rowHeight = 0;
      const flush = () => {
        if (current.length === 0) return;
        rows.push({ items: current, width: rowWidth, height: rowHeight });
        current = [];
        cursor = 0;
        rowWidth = 0;
        rowHeight = 0;
      };
      kids.forEach((kid) => {
        const tree = build(kid);
        const next = cursor + (current.length > 0 ? vGapX : 0) + tree.width;
        if (current.length > 0 && (leafKids || next > limit)) flush();
        const x = current.length > 0 ? cursor + vGapX : 0;
        current.push({ id: kid, x, tree });
        cursor = x + tree.width;
        rowWidth = Math.max(rowWidth, cursor);
        rowHeight = Math.max(rowHeight, tree.height);
      });
      flush();
      const maxRowWidth = rows.reduce((m, row) => Math.max(m, row.width), 0);
      const blockWidth = Math.max(cardWidths[n.kind], maxRowWidth);
      const pos = new Map<string, Pos>([
        [id, { x: (blockWidth - cardWidths[n.kind]) / 2, y: 0 }],
      ]);
      const edges: { from: string; to: string }[] = [];
      let y = cardH + vParentGap;
      rows.forEach((row) => {
        const startX = (blockWidth - row.width) / 2;
        row.items.forEach((item) => {
          item.tree.pos.forEach((p, nodeId) => {
            pos.set(nodeId, { x: startX + item.x + p.x, y: y + p.y });
          });
          item.tree.edges.forEach((edge) => edges.push(edge));
          edges.push({ from: id, to: item.id });
        });
        y += row.height + vGapY;
      });
      return { pos, edges, width: blockWidth, height: y - vGapY };
    };
    return build(rootId);
  };
  const layoutRootTree = (rootId: string): TreeLayout => {
    if (vertical) return layoutVerticalRootTree(rootId);
    const pos = new Map<string, Pos>();
    const edges: { from: string; to: string }[] = [];
    let laneCursor = 0;
    const place = (id: string, depth: number): number => {
      const n = nodes.get(id)!;
      const kids = n.children.filter((child) => visible.has(child));
      let lane: number;
      if (kids.length === 0) {
        lane = laneCursor * (vertical ? colStep : ROW_H);
        laneCursor += 1;
      } else {
        const childLanes: number[] = [];
        kids.forEach((child) => {
          edges.push({ from: id, to: child });
          childLanes.push(place(child, depth + 1));
        });
        lane = (childLanes[0] + childLanes[childLanes.length - 1]) / 2;
      }
      pos.set(id, vertical ? { x: lane, y: depth * rowStep } : { x: depth * COL_W, y: lane });
      return lane;
    };
    place(rootId, 0);
    let maxX = 0;
    let maxY = 0;
    pos.forEach((p, id) => {
      const n = nodes.get(id)!;
      maxX = Math.max(maxX, p.x + cardWidths[n.kind]);
      maxY = Math.max(maxY, p.y + cardH);
    });
    return { pos, edges, width: Math.max(1, maxX), height: Math.max(1, maxY) };
  };
  if (!roots.length) {
    return { pos: new Map(), edges: [], width: pad * 2, height: pad * 2 };
  }
  const pos = new Map<string, Pos>();
  const edges: { from: string; to: string }[] = [];
  const gap = compactCards ? 8 : 28;
  let cursorX = 0;
  let cursorY = 0;
  let rowHeight = 0;
  let maxWidth = 0;
  roots.forEach((root) => {
    const tree = layoutRootTree(root);
    if (cursorX > 0 && cursorX + tree.width > wrapWidth) {
      cursorX = 0;
      cursorY += rowHeight + gap;
      rowHeight = 0;
    }
    tree.pos.forEach((p, id) => {
      pos.set(id, { x: pad + cursorX + p.x, y: pad + cursorY + p.y });
    });
    tree.edges.forEach((edge) => edges.push(edge));
    cursorX += tree.width + gap;
    rowHeight = Math.max(rowHeight, tree.height);
    maxWidth = Math.max(maxWidth, cursorX - gap);
  });
  return {
    pos,
    edges,
    width: maxWidth + pad * 2,
    height: cursorY + rowHeight + pad * 2,
  };
}
